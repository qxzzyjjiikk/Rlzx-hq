import { chromium, expect } from '/workspace/rlzx-hq/packages/app/node_modules/@playwright/test'
import { mkdtemp, mkdir } from 'node:fs/promises'
import { join, resolve } from 'node:path'
import { tmpdir } from 'node:os'
const state=await mkdtemp(join(tmpdir(),'rlzx-preview-'))
const root='/workspace/rlzx-hq'
const dist=resolve(root,'packages/app/dist')
const shots='/workspace/rlzx-sidebar-preview'
await mkdir(shots,{recursive:true})
const password=crypto.randomUUID()
const env={...process.env, XDG_CONFIG_HOME:join(state,'config'),XDG_DATA_HOME:join(state,'data'),XDG_CACHE_HOME:join(state,'cache'),XDG_STATE_HOME:join(state,'state'),OPENCODE_CONFIG_DIR:join(state,'config/opencode'),OPENCODE_DB:join(state,'preview.db'),OPENCODE_PASSWORD:password}
for (const key of Object.keys(env)) if (/API_KEY|ACCESS_TOKEN|AUTH_TOKEN|SECRET/.test(key)) delete env[key]
const log=Bun.file(join(state,'server.log'))
const backend=Bun.spawn(['/dev/shm/rlzx-reading-cli-dist/cli-linux-x64-baseline/bin/opencode','serve','--hostname','127.0.0.1','--port','4318'],{cwd:root,env,stdout:log,stderr:log})
const authorization='Basic '+Buffer.from('opencode:'+password).toString('base64')
let browser
let proxy
try {
 let ready=false
 for(let i=0;i<120;i++) {
  try {const response=await fetch('http://127.0.0.1:4318/api/info',{headers:{authorization}});if(response.ok){ready=true;break}}catch{}
  await Bun.sleep(250)
 }
 if(!ready)throw new Error('Backend did not become ready')
 proxy=Bun.serve({hostname:'127.0.0.1',port:4317,idleTimeout:120,async fetch(request){
  const url=new URL(request.url)
  if(url.pathname.startsWith('/api/')){
   const headers=new Headers(request.headers);headers.set('authorization',authorization);headers.delete('host')
   const upstream=await fetch('http://127.0.0.1:4318'+url.pathname+url.search,{method:request.method,headers,body:['GET','HEAD'].includes(request.method)?undefined:request.body,redirect:'manual'})
   const responseHeaders=new Headers(upstream.headers);responseHeaders.delete('content-encoding');responseHeaders.delete('content-length')
   return new Response(upstream.body,{status:upstream.status,headers:responseHeaders})
  }
  const path=resolve(dist,'.'+decodeURIComponent(url.pathname))
  if(path.startsWith(dist+'/')){const file=Bun.file(path);if(await file.exists())return new Response(file)}
  return new Response(Bun.file(join(dist,'index.html')),{headers:{'content-type':'text/html'}})
 }})
 browser=await chromium.launch({headless:true,executablePath:'/usr/bin/chromium',args:['--no-sandbox','--disable-dev-shm-usage']})
 const context=await browser.newContext({viewport:{width:1440,height:1000},deviceScaleFactor:1,colorScheme:'dark',serviceWorkers:'block'})
 const page=await context.newPage()
 const checks=[]
 const errors=[]
 page.on('pageerror',error=>errors.push(error.message))
 await page.goto('http://127.0.0.1:4317/',{waitUntil:'domcontentloaded'})
 for(const name of ['MCP','Tools','Skills','Agents'])await expect(page.getByRole('button',{name,exact:true})).toBeVisible({timeout:20000})
 checks.push('Four separate sidebar buttons are visible')
 await page.getByRole('button',{name:'New session',exact:true}).last().click()
 await expect(page.getByRole('heading',{name:'What are we building?',exact:true})).toBeVisible({timeout:20000})
 await expect(page.getByRole('button',{name:'Choose agent',exact:true})).toBeVisible({timeout:20000})
 await page.evaluate(()=>document.fonts.ready)
 await page.locator('h1').click()
 await page.screenshot({path:shots+'/sidebar.png',fullPage:true})
 await page.getByRole('button',{name:'Tools',exact:true}).click()
 await expect(page.getByPlaceholder('Search commands',{exact:true})).toBeVisible()
 checks.push('Tools opens the real command search')
 await page.keyboard.press('Escape')
 await page.getByRole('button',{name:'Skills',exact:true}).click()
 await expect(page).toHaveURL(/subtab=skills/)
 await expect(page.getByRole('tab',{name:'Skills',exact:true})).toHaveAttribute('aria-selected','true')
 checks.push('Skills opens Extensions with the Skills tab selected')
 await page.getByRole('button',{name:'MCP',exact:true}).click()
 await expect(page).toHaveURL(/subtab=mcps/)
 await expect(page.getByRole('tab',{name:'MCPs',exact:true})).toHaveAttribute('aria-selected','true')
 checks.push('MCP opens Extensions with the MCPs tab selected')
 await page.getByRole('button',{name:'Agents',exact:true}).click()
 await expect(page.getByRole('heading',{name:'Choose a folder for your agent',exact:true})).toBeVisible()
 await page.screenshot({path:shots+'/agents-folder-picker.png',fullPage:true})
 await page.keyboard.press('Escape')
 await expect(page.getByRole('heading',{name:'Choose a folder for your agent',exact:true})).toBeHidden()
 checks.push('Agents opens the real directory picker; cancelling closes it')
 const selected=join(state,'agent-workspace')
 await mkdir(selected,{recursive:true})
 await Bun.write(join(selected,'README.md'),'Temporary workspace for the RLZX sidebar UI smoke. No model prompts are submitted.\n')
 await page.getByRole('button',{name:'Agents',exact:true}).click()
 const picker=page.getByRole('dialog').filter({has:page.getByRole('heading',{name:'Choose a folder for your agent',exact:true})})
 await picker.getByRole('combobox').fill(selected)
 await picker.getByRole('combobox').press('Enter')
 await expect(picker.getByRole('button',{name:'Select folder',exact:true})).toBeEnabled()
 await picker.getByRole('button',{name:'Select folder',exact:true}).click()
 await expect(page).toHaveURL(/new-session.*draftId=/,{timeout:20000})
 await expect(page.getByRole('heading',{name:'What are we building?',exact:true})).toBeVisible({timeout:20000})
 await expect(page.getByText('agent-workspace',{exact:true}).first()).toBeVisible({timeout:20000})
 checks.push('Choosing a real folder opens a new draft in that workspace')
 expect(errors).toEqual([])
 const result={passed:true,checks,provider_prompts_sent:0,page_errors:errors,viewport:{width:1440,height:1000},native_desktop_picker_tested:false}
 await Bun.write(shots+'/result.json',JSON.stringify(result,null,2))
 console.log(JSON.stringify(result,null,2))
 await browser.close();browser=undefined
}catch(error){if(browser){const pages=browser.contexts().flatMap(context=>context.pages());for(const page of pages){console.log('FAILURE PAGE',await page.locator('body').innerText());await page.screenshot({path:shots+'/failure.png',fullPage:true}).catch(()=>{})}}throw error}finally{if(browser)await browser.close();proxy?.stop(true);backend.kill();await backend.exited}
