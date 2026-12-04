"""Load the real RLZX extension in an isolated authenticated source-built server. No model call."""
from pathlib import Path
import base64, json, os, secrets, signal, socket, subprocess, tempfile, time
import urllib.request, urllib.error, urllib.parse

root = Path(os.environ.get('RLZX_SOURCE_ROOT','/workspace/rlzx-hq'))
evidence = Path(__file__).resolve().parent
binary = Path(os.environ.get('RLZX_CLI_BINARY','/dev/shm/rlzx-reading-cli-dist/cli-linux-x64-baseline/bin/opencode'))
with tempfile.TemporaryDirectory(prefix='rlzx-harness-engine-') as temporary:
    state = Path(temporary)
    workspace = state / 'project'
    workspace.mkdir()
    (workspace / 'package.json').write_text(json.dumps({'name':'smoke-project','scripts':{'test':'bun test'}}))
    config = state / 'opencode.json'
    config.write_text(json.dumps({'plugins':[{'package':(root / 'packages/rlzx-harness').as_uri()}]}))
    env = {k:v for k,v in os.environ.items() if not any(x in k for x in ['API_KEY','ACCESS_TOKEN','AUTH_TOKEN','SECRET','PASSWORD'])}
    for key, folder in [('XDG_CONFIG_HOME','config'),('XDG_DATA_HOME','data'),('XDG_CACHE_HOME','cache'),('XDG_STATE_HOME','state')]:
        env[key] = str(state / folder)
    env['OPENCODE_CONFIG_DIR'] = str(state / 'config/opencode')
    env['OPENCODE_CONFIG'] = str(config)
    env['OPENCODE_DB'] = str(state / 'engine.db')
    password = secrets.token_urlsafe(32)
    env['OPENCODE_PASSWORD'] = password
    with socket.socket() as sock:
        sock.bind(('127.0.0.1',0))
        port = sock.getsockname()[1]
    headers = {'Authorization':'Basic '+base64.b64encode(('opencode:'+password).encode()).decode()}
    url = f'http://127.0.0.1:{port}'
    def get(path):
        with urllib.request.urlopen(urllib.request.Request(url+path,headers=headers),timeout=3) as response:
            return json.load(response)
    result = {'provider_prompts_sent':0, 'isolated_state':True, 'bound_to_loopback':True}
    with (state/'server.log').open('w') as output:
        process = subprocess.Popen([str(binary),'serve','--hostname','127.0.0.1','--port',str(port)],cwd=workspace,env=env,stdout=output,stderr=subprocess.STDOUT,start_new_session=True)
        try:
            deadline = time.monotonic()+45
            while True:
                try:
                    get('/api/info')
                    break
                except (urllib.error.URLError, TimeoutError, ConnectionError):
                    if process.poll() is not None or time.monotonic()>deadline:
                        raise RuntimeError('Isolated server did not start')
                    time.sleep(.1)
            try:
                urllib.request.urlopen(url+'/api/info',timeout=3)
                raise AssertionError('Unauthenticated endpoint unexpectedly accessible')
            except urllib.error.HTTPError as error:
                assert error.code==401
                result['unauthenticated_status']=error.code
            query='?'+urllib.parse.urlencode({'location[directory]':str(workspace)})
            deadline=time.monotonic()+45
            while True:
                response=get('/api/plugin'+query)
                plugins=response['data'] if isinstance(response,dict) else response
                matched=[p for p in plugins if p.get('id')=='rlzx.harness' or p.get('source',{}).get('target')==(root/'packages/rlzx-harness').as_uri()]
                if matched and matched[0]['state']['status']=='active':
                    result['plugin']=matched[0]
                    break
                if any(p['state']['status']=='failed' for p in matched) or time.monotonic()>deadline:
                    raise AssertionError('RLZX plugin not active: '+json.dumps(matched or plugins))
                time.sleep(.1)
            result['passed']=True
        finally:
            if process.poll() is None:
                os.killpg(process.pid,signal.SIGTERM)
                try:process.wait(timeout=8)
                except subprocess.TimeoutExpired:
                    os.killpg(process.pid,signal.SIGKILL)
                    process.wait()
            log=(state/'server.log').read_text(errors='replace').replace(password,'<redacted>')
            (evidence/'rlzx-harness-server-redacted.log').write_text(log)
    (evidence/'rlzx-harness-engine-result.json').write_text(json.dumps(result,indent=2)+'\n')
    print(json.dumps(result,indent=2))
