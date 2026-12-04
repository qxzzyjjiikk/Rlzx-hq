"""Record baseline commands without changing upstream source or using provider credentials."""
import datetime
import json
import os
from pathlib import Path
import re
import signal
import subprocess
import sys
import time

name, cwd, limit, *command = sys.argv[1:]
root = Path(__file__).resolve().parent
environment = {
    key: value for key, value in os.environ.items()
    if not re.search(r"(?:^|_)(?:API_KEY|TOKEN|SECRET|PASSWORD|CREDENTIALS?|AUTHORIZATION)$", key, re.I)
}
environment.update({"GITHUB_ACTIONS": "false", "RECORD": "false", "DO_NOT_TRACK": "1"})
started = datetime.datetime.now(datetime.timezone.utc).isoformat()
before = time.monotonic()
timed_out = False
log = root / (name + ".log")
with log.open("w") as output:
    process = subprocess.Popen(command, cwd=cwd, env=environment, stdout=output,
                               stderr=subprocess.STDOUT, start_new_session=True)
    try:
        code = process.wait(timeout=int(limit))
    except subprocess.TimeoutExpired:
        timed_out = True
        os.killpg(process.pid, signal.SIGTERM)
        try:
            code = process.wait(timeout=10)
        except subprocess.TimeoutExpired:
            os.killpg(process.pid, signal.SIGKILL)
            code = process.wait()
result = {
    "name": name, "cwd": cwd, "command": command, "started_at_utc": started,
    "finished_at_utc": datetime.datetime.now(datetime.timezone.utc).isoformat(),
    "duration_seconds": round(time.monotonic() - before, 3), "exit_code": code,
    "timed_out": timed_out, "log": str(log), "provider_credentials_removed": True,
}
(root / (name + ".json")).write_text(json.dumps(result, indent=2) + "\n")
print(json.dumps(result, indent=2), flush=True)
print("\n".join(log.read_text(errors="replace").splitlines()[-14:]), flush=True)
sys.exit(code if code >= 0 else 1)
