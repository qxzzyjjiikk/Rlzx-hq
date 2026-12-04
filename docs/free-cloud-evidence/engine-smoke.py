from pathlib import Path
import base64,json,os,secrets,socket,subprocess,tempfile,time,urllib.request,urllib.parse
root=Path('/workspace/rlzx-hq')
with tempfile.TemporaryDirectory(prefix='rlzx-free-cloud-') as temporary:
 state=Path(temporary)
 env=dict(os.environ)
 for key in list(env):
  if any(x in key for x in ['API_KEY','ACCESS_TOKEN','AUTH_TOKEN','SECRET']):env.pop(key)
 for key,folder in [('XDG_CONFIG_HOME','config'),('XDG_DATA_HOME','data'),('XDG_CACHE_HOME','cache'),('XDG_STATE_HOME','state')]:env[key]=str(state/folder)
 env['OPENCODE_CONFIG_DIR']=str(state/'config/opencode')
 env['OPENCODE_DB']=str(state/'test.db')
 env['OPENCODE_CONFIG']=str(root/'config/rlzx-free-cloud.json')
 password=secrets.token_urlsafe(32);env['OPENCODE_PASSWORD']=password
 with socket.socket() as s:s.bind(('127.0.0.1',0));port=s.getsockname()[1]
 headers={'Authorization':'Basic '+base64.b64encode(('opencode:'+password).encode()).decode()}
 url=f'http://127.0.0.1:{port}'
 def get(path):
  with urllib.request.urlopen(urllib.request.Request(url+path,headers=headers),timeout=15) as r:return json.load(r)
 with (state/'server.log').open('w') as output:
  process=subprocess.Popen(['/dev/shm/rlzx-reading-cli-dist/cli-linux-x64-baseline/bin/opencode','serve','--hostname','127.0.0.1','--port',str(port)],cwd=root,env=env,stdout=output,stderr=subprocess.STDOUT)
  try:
   for _ in range(120):
    try:get('/api/info');break
    except Exception:
     if process.poll() is not None:raise RuntimeError('Source-built server exited')
     time.sleep(.25)
   query='?'+urllib.parse.urlencode({'location[directory]':str(root)})
   entries=get('/api/config'+query)
   selected=[e for e in entries if e.get('info',{}).get('providers',{}).get('openrouter',{}).get('models',{}).get('openrouter/free')]
   assert selected,'Free cloud configuration was not loaded'
   model=selected[-1]['info']['providers']['openrouter']['models']['openrouter/free']
   assert model['body']['provider']['max_price']=={'prompt':0,'completion':0,'request':0,'image':0}
   models=get('/api/model'+query)['data']
   found=[m for m in models if m.get('id')=='openrouter/free' or m.get('modelID')=='openrouter/free']
   result={'passed':True,'config_loaded':True,'price_ceiling_zero':True,'advertised_models_in_engine':len(found),'inference_tested':False,'reason':'OpenRouter API key must be connected through Providers','provider_prompts_sent':0}
   Path('/workspace/rlzx-evidence/rlzx-free-cloud-result.json').write_text(json.dumps(result,indent=2)+'\n')
   print(json.dumps(result,indent=2))
  finally:
   process.terminate()
   try:process.wait(timeout=8)
   except subprocess.TimeoutExpired:process.kill();process.wait()
