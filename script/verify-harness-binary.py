"""Offline-provider smoke against the compiled CLI, isolated config and real HTTP API."""
import argparse
import base64
import json
import os
from pathlib import Path
import queue
import re
import secrets
import subprocess
import tempfile
import threading
import time
import urllib.error
import urllib.parse
import urllib.request

parser = argparse.ArgumentParser()
parser.add_argument("--binary", required=True)
parser.add_argument("--plugin-path")
args = parser.parse_args()
repository = Path(__file__).resolve().parent.parent
binary = Path(args.binary).resolve()
plugin_path = Path(args.plugin_path).resolve() if args.plugin_path else repository / "packages/rlzx-harness"
with tempfile.TemporaryDirectory(prefix="rlzx-binary-smoke-", dir="/dev/shm") as temporary:
    root = Path(temporary)
    project = root / "project"
    config = root / "config"
    project.mkdir()
    config.mkdir()
    (project / "package.json").write_text(json.dumps({"packageManager": "bun@1.4.4", "scripts": {"build": "echo actual-build-profile"}}))
    (config / "opencode.json").write_text(json.dumps({
        "experimental": {"harness_control": True, "build_center": True},
        "plugins": [{"package": plugin_path.as_uri()}],
    }))
    password = secrets.token_urlsafe(24)
    environment = {key: value for key, value in os.environ.items() if not re.search(r"(?:API_KEY|TOKEN|SECRET|PASSWORD|CREDENTIAL|AUTHORIZATION)", key, re.I)}
    environment.update({
        "OPENCODE_PASSWORD": password,
        "OPENCODE_CONFIG_DIR": str(config),
        "OPENCODE_DISABLE_MODELS_FETCH": "1",
        "OPENCODE_DISABLE_PROJECT_CONFIG": "1",
        "OPENCODE_DISABLE_CLAUDE_CODE": "1",
        "OPENCODE_DISABLE_AUTOUPDATE": "1",
        "XDG_DATA_HOME": str(root / "data"),
        "XDG_STATE_HOME": str(root / "state"),
        "XDG_CACHE_HOME": str(root / "cache"),
        "XDG_CONFIG_HOME": str(root / "xdg-config"),
    })
    started_at = time.perf_counter()
    process = subprocess.Popen([str(binary), "serve", "--hostname", "127.0.0.1", "--port", "0"], cwd=project, env=environment, stdout=subprocess.PIPE, stderr=subprocess.STDOUT, text=True)
    lines = queue.Queue()
    captured = []

    def read_output():
        for line in process.stdout:
            captured.append(line)
            lines.put(line)

    reader = threading.Thread(target=read_output, daemon=True)
    reader.start()
    try:
        deadline = time.monotonic() + 90
        origin = None
        while time.monotonic() < deadline:
            if process.poll() is not None:
                raise RuntimeError("Compiled server exited before listening: " + "".join(captured[-8:]))
            try:
                line = lines.get(timeout=1)
            except queue.Empty:
                continue
            match = re.search(r"server listening on (http://127\.0\.0\.1:\d+)", line)
            if match:
                origin = match.group(1)
                break
        if origin is None:
            raise RuntimeError("Compiled server did not become ready")
        authorization = "Basic " + base64.b64encode(("opencode:" + password).encode()).decode()

        def request(path, authenticated=True):
            headers = {"Authorization": authorization} if authenticated else {}
            try:
                with urllib.request.urlopen(urllib.request.Request(origin + path, headers=headers), timeout=5) as response:
                    return response.status, response.read()
            except urllib.error.HTTPError as error:
                return error.code, error.read()

        assert request("/api/info", False)[0] == 401
        status, response = request("/api/info")
        assert status == 200
        version = json.loads(response)["version"]
        status, html = request("/")
        assert status == 200 and b"<html" in html.lower()
        scope = urllib.parse.urlencode({"location[directory]": str(project)})
        plugin = None
        while time.monotonic() < deadline:
            status, body = request("/api/plugin?" + scope)
            assert status == 200
            plugin = next((item for item in json.loads(body)["data"] if item.get("id") == "rlzx.harness"), None)
            if plugin and plugin["state"]["status"] == "failed":
                raise RuntimeError("Harness activation failed: " + plugin["state"]["error"])
            if plugin and plugin["state"]["status"] == "active":
                break
            time.sleep(0.1)
        assert plugin and plugin["state"]["status"] == "active", "Harness plugin not active"
        status, body = request("/api/config?" + scope)
        assert status == 200
        assert any(entry.get("info", {}).get("experimental", {}).get("harness_control") is True for entry in json.loads(body))
        status, body = request("/api/experimental/build/profiles?" + scope)
        assert status == 200 and json.loads(body)["data"][0]["id"] == "build"
        memory = Path(f"/proc/{process.pid}/status").read_text()
        peak = re.search(r"^VmHWM:\s+(\d+) kB$", memory, re.M)
        cpu = Path(f"/proc/{process.pid}/stat").read_text().rsplit(") ", 1)[1].split()
        print(json.dumps({
            "result": "passed", "version": version,
            "unauthenticatedAPI": 401, "authenticatedAPI": 200, "embeddedWebUI": 200,
            "harnessPlugin": "active", "runtimeControl": True, "buildProfile": "build",
            "paidModelTrials": "not run", "providerCredentials": "not inherited",
            "observedSmokeDurationMs": round((time.perf_counter() - started_at) * 1000),
            "serverProcessPeakRSSBytes": int(peak.group(1)) * 1024 if peak else None,
            "serverProcessCPUMs": round((int(cpu[11]) + int(cpu[12])) * 1000 / os.sysconf("SC_CLK_TCK")),
            "performanceScope": "One isolated Linux startup/HTTP smoke, no inference; excludes child processes and is not a controlled task-speed benchmark",
        }, indent=2))
    finally:
        process.terminate()
        try:
            process.wait(timeout=10)
        except subprocess.TimeoutExpired:
            process.kill()
            process.wait(timeout=5)
        reader.join(timeout=2)
