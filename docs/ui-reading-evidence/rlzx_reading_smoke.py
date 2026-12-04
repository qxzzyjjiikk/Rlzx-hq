"""Smoke the locally compiled upstream server, without submitting a model prompt."""
from pathlib import Path
import base64
import json
import os
import secrets
import signal
import socket
import subprocess
import tempfile
import time
import urllib.error
import urllib.request

root = Path(__file__).resolve().parent
binary = Path('/dev/shm/rlzx-reading-cli-dist/cli-linux-x64-baseline/bin/opencode')
password = secrets.token_urlsafe(32)
with tempfile.TemporaryDirectory(prefix='rlzx-baseline-smoke-') as temporary:
    directory = Path(temporary)
    environment = dict(os.environ)
    for key, folder in [('XDG_CONFIG_HOME','config'), ('XDG_DATA_HOME','data'),
                        ('XDG_CACHE_HOME','cache'), ('XDG_STATE_HOME','state')]:
        environment[key] = str(directory / folder)
    environment['OPENCODE_CONFIG_DIR'] = str(directory / 'config/opencode')
    environment['OPENCODE_DB'] = str(directory / 'baseline.db')
    environment['OPENCODE_PASSWORD'] = password
    with socket.socket() as sock:
        sock.bind(('127.0.0.1', 0))
        port = sock.getsockname()[1]
    command = [str(binary), 'serve', '--hostname', '127.0.0.1', '--port', str(port)]
    url = f'http://127.0.0.1:{port}'
    encoded = base64.b64encode(('opencode:' + password).encode()).decode()
    headers = {'Authorization': 'Basic ' + encoded}
    result = {'command': command, 'provider_prompts_sent': 0, 'private_runtime': True}
    with (directory / 'server.log').open('w') as output:
        process = subprocess.Popen(command, cwd=directory, env=environment,
                                   stdout=output, stderr=subprocess.STDOUT, start_new_session=True)
        try:
            deadline = time.monotonic() + 40
            while True:
                try:
                    with urllib.request.urlopen(urllib.request.Request(url + '/api/info', headers=headers), timeout=2) as response:
                        info = json.load(response)
                        result['authenticated_info_status'] = response.status
                        result['server_info'] = info
                    break
                except (urllib.error.URLError, TimeoutError, ConnectionError):
                    if process.poll() is not None or time.monotonic() > deadline:
                        raise RuntimeError('Source-built server did not become ready')
                    time.sleep(0.1)
            try:
                urllib.request.urlopen(url + '/api/info', timeout=5)
                raise AssertionError('Unauthenticated API request unexpectedly succeeded')
            except urllib.error.HTTPError as error:
                result['unauthenticated_info_status'] = error.code
                assert error.code == 401
            with urllib.request.urlopen(urllib.request.Request(url + '/', headers=headers), timeout=5) as response:
                html = response.read().decode()
                result['embedded_web_status'] = response.status
                assert '<html' in html.lower() and '<script' in html.lower()
                assert '<title data-sm>RLZX HQ</title>' in html
                result['rlzx_html_title'] = True
            with urllib.request.urlopen(urllib.request.Request(url + '/site.webmanifest', headers=headers), timeout=5) as response:
                manifest = json.load(response)
                assert manifest['name'] == 'RLZX HQ'
                result['rlzx_manifest_name'] = manifest['name']
            with urllib.request.urlopen(urllib.request.Request(url + '/api/event', headers=headers), timeout=5) as response:
                lines = []
                for _ in range(8):
                    line = response.readline().decode()
                    lines.append(line)
                    if 'server.connected' in line:
                        break
                result['sse_connected_event'] = any('server.connected' in line for line in lines)
                assert result['sse_connected_event']
            import hashlib
            sources = json.loads(Path('/workspace/rlzx-hq/packages/app/public/assets/rlzx-reading/SOURCES.json').read_text())
            result['served_fonts'] = []
            for item in sources['files']:
                if not item['file'].endswith('.ttf'):
                    continue
                with urllib.request.urlopen(urllib.request.Request(url + '/assets/rlzx-reading/' + item['file'], headers=headers), timeout=5) as response:
                    data = response.read()
                    assert hashlib.sha256(data).hexdigest() == item['sha256']
                    result['served_fonts'].append(item['file'])
            result['passed'] = True
        finally:
            if process.poll() is None:
                os.killpg(process.pid, signal.SIGTERM)
                try:
                    process.wait(timeout=8)
                except subprocess.TimeoutExpired:
                    os.killpg(process.pid, signal.SIGKILL)
                    process.wait()
            text = (directory / 'server.log').read_text(errors='replace').replace(password, '<redacted>')
            (root / 'rlzx-reading-server-redacted.log').write_text(text)
    (root / 'rlzx-reading-smoke-result.json').write_text(json.dumps(result, indent=2) + '\n')
    print(json.dumps(result, indent=2))
