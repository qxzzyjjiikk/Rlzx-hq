import { chromium, expect } from '/workspace/rlzx-hq/packages/app/node_modules/@playwright/test'
import { mkdtemp, mkdir, rm } from 'node:fs/promises'
import { join, resolve } from 'node:path'
import { tmpdir, networkInterfaces } from 'node:os'

const root='/workspace/rlzx-hq'
const state=await mkdtemp(join(tmpdir(),'rlzx-server-browser-'))
const shots='/workspace/rlzx-server-preview'
await mkdir(shots,{recursive:true})
const hostname=Object.values(networkInterfaces()).flat().find(item=>item?.family==='IPv4'&&!item.internal)?.address ?? '127.0.0.1'
process.env.NO_PROXY=[process.env.NO_PROXY,hostname].filter(Boolean).join(',')
process.env.no_proxy=process.env.NO_PROXY
const reserve=Bun.serve({hostname,port:0,fetch:()=>new Response()})
const backendPort=reserve.port
reserve.stop(true)
const base=`http://${hostname}:${backendPort}`
const password=crypto.randomUUID()
const env={...process.env,XDG_CONFIG_HOME:join(state,'config'),XDG_DATA_HOME:join(state,'data'),XDG_CACHE_HOME:join(state,'cache'),XDG_STATE_HOME:join(state,'state'),OPENCODE_CONFIG_DIR:join(state,'config/opencode'),OPENCODE_DB:join(state,'preview.db'),OPENCODE_PASSWORD:password,OPENCODE_DISABLE_MODELS_FETCH:'true'}
for(const key of Object.keys(env))if(/API_KEY|ACCESS_TOKEN|AUTH_TOKEN|SECRET/.test(key))delete env[key]
const log=Bun.file(join(state,'server.log'))
const backend=Bun.spawn([process.env.RLZX_CLI_BINARY??'/dev/shm/rlzx-reading-cli-dist/cli-linux-x64-baseline/bin/opencode','serve','--hostname',hostname,'--port',String(backendPort)],{cwd:root,env,stdout:log,stderr:log})
const authorization='Basic '+Buffer.from('opencode:'+password).toString('base64')
let browser: Awaited<ReturnType<typeof chromium.launch>> | undefined
let proxy: ReturnType<typeof Bun.serve> | undefined
const errors: string[]=[]
try {
  const deadline=Date.now()+30_000
  while(true){
    try{if((await fetch(base+'/api/info',{headers:{authorization}})).ok)break}catch{}
    if(backend.exitCode!==null||Date.now()>deadline){console.log((await log.text()).replaceAll(password,'<redacted>'));throw new Error('Isolated source-built server did not start')}
    await Bun.sleep(100)
  }
  expect((await fetch(base+'/api/info')).status).toBe(401)
  const dist=resolve(root,'packages/app/dist')
  let pairRequests=0
  let infoFailures=0
  proxy=Bun.serve({hostname:'127.0.0.1',port:0,idleTimeout:120,async fetch(request){
    const url=new URL(request.url)
    if(url.pathname.startsWith('/api/')){
      if(url.pathname==='/api/pair')pairRequests++
      if(url.pathname==='/api/info'&&infoFailures>0){infoFailures--;return new Response('Unavailable',{status:503})}
      const headers=new Headers(request.headers);headers.set('authorization',authorization);headers.delete('host')
      const upstream=await fetch(base+url.pathname+url.search,{method:request.method,headers,body:['GET','HEAD'].includes(request.method)?undefined:request.body,redirect:'manual'})
      const next=new Headers(upstream.headers);next.delete('content-encoding');next.delete('content-length')
      return new Response(upstream.body,{status:upstream.status,headers:next})
    }
    const file=resolve(dist,'.'+decodeURIComponent(url.pathname))
    if(file.startsWith(dist+'/')&&await Bun.file(file).exists())return new Response(Bun.file(file))
    return new Response(Bun.file(join(dist,'index.html')),{headers:{'content-type':'text/html'}})
  }})
  const front=`http://127.0.0.1:${proxy.port}`
  browser=await chromium.launch({headless:true,executablePath:'/usr/bin/chromium',args:['--no-sandbox','--disable-dev-shm-usage']})
  const context=await browser.newContext({viewport:{width:1440,height:1000},locale:'en-US',colorScheme:'dark',serviceWorkers:'block'})
  await context.grantPermissions(['clipboard-read','clipboard-write'])
  const page=await context.newPage()
  page.on('pageerror',error=>errors.push(error.message))
  await page.goto(front)
  const nav=page.getByRole('button',{name:'Server',exact:true})
  await expect(nav).toBeVisible({timeout:30_000})
  await nav.click()
  const dialog=page.getByRole('dialog').filter({has:page.getByRole('heading',{name:'Server',exact:true})})
  await expect(dialog.getByRole('textbox',{name:'Server URL',exact:true})).toBeVisible({timeout:15_000})
  expect(pairRequests).toBe(0)
  await expect(dialog.getByText('This computer only',{exact:true})).toBeVisible()
  await dialog.getByRole('radio').last().check()
  await expect(dialog.getByRole('textbox',{name:'Server URL',exact:true})).toHaveValue(base)
  await dialog.getByRole('button',{name:'Copy URL',exact:true}).click()
  await expect.poll(()=>page.evaluate(()=>navigator.clipboard.readText())).toBe(base)
  await dialog.getByRole('button',{name:'Create sign-in link',exact:true}).click()
  const field=dialog.getByRole('textbox',{name:'Browser sign-in link',exact:true})
  await expect(field).toBeVisible()
  const link=await field.inputValue()
  expect(link).toMatch(new RegExp('^'+base.replace(/[.*+?^${}()|[\]\\]/g,'\\$&')+'/auth/connect/[A-Za-z0-9_-]+$'))
  expect(link).not.toContain(password)
  const popupPromise=context.waitForEvent('page')
  await field.locator('..').getByRole('button',{name:'Open in browser',exact:true}).click()
  const popup=await popupPromise
  await popup.waitForURL(base+'/',{timeout:15_000})
  await expect.poll(()=>popup.evaluate(()=>fetch('/api/info').then(response=>response.status))).toBe(200)
  if(process.env.RLZX_CLI_BINARY)await expect(popup.getByRole('button',{name:'Server',exact:true})).toBeVisible({timeout:20_000})
  const second=await browser.newContext()
  const used=await second.request.get(link,{headers:{accept:'text/html'}})
  expect(used.status()).toBe(401)
  await second.close()
  await popup.close()
  await page.evaluate(()=>document.fonts.ready.then(()=>undefined))
  await page.screenshot({path:shots+'/desktop.png',fullPage:true})
  await page.keyboard.press('Escape')
  infoFailures=1
  await nav.click()
  await expect(dialog.getByRole('alert')).toBeVisible()
  await dialog.getByRole('button',{name:'Try again',exact:true}).click()
  await expect(dialog.getByRole('textbox',{name:'Server URL',exact:true})).toBeVisible()
  await page.keyboard.press('Escape')
  await page.setViewportSize({width:390,height:844})
  const toggle=page.getByRole('button',{name:/Toggle sidebar|Open sidebar/}).first()
  if(!await nav.isVisible()&&await toggle.isVisible())await toggle.click()
  await expect(nav).toBeVisible()
  await nav.click()
  await expect(dialog.getByRole('textbox',{name:'Server URL',exact:true})).toBeVisible()
  const bounds=await dialog.boundingBox()
  if(!bounds||bounds.x<0||bounds.x+bounds.width>391)throw new Error('Server panel overflows the phone viewport')
  await page.screenshot({path:shots+'/mobile.png',fullPage:true})
  const phone=await browser.newContext({viewport:{width:390,height:844},isMobile:true,hasTouch:true,locale:'th-TH',colorScheme:'dark',serviceWorkers:'block'})
  const thai=await phone.newPage()
  thai.on('pageerror',error=>errors.push(error.message))
  await thai.goto(front)
  await expect(thai.getByRole('button',{name:'เซิร์ฟเวอร์',exact:true})).toBeVisible({timeout:20_000})
  await thai.getByRole('button',{name:'เซิร์ฟเวอร์',exact:true}).tap()
  await expect(thai.getByRole('textbox',{name:'URL เซิร์ฟเวอร์',exact:true})).toBeVisible()
  await thai.screenshot({path:shots+'/mobile-thai.png',fullPage:true})
  await phone.close()
  expect(errors).toEqual([])
  const result={passed:true,checks:['Sidebar Server button opens actual server URLs','No pairing code generated until requested','Local vs network labels match endpoints','Clipboard copies selected network URL','Pairing uses the native authenticated API','Opening link signs an independent browser in with a cookie','Spent link rejected with 401','Read failure can be retried','Panel fits a 390px phone viewport'],pairRequests,providerPromptsSent:0,pageErrors:errors,nativePhoneHardwareTested:false,browserDeviceWidth:390}
  await Bun.write(shots+'/result.json',JSON.stringify(result,null,2)+'\n')
  console.log(JSON.stringify(result,null,2))
}catch(error){
  if(browser)for(const context of browser.contexts())for(const page of context.pages()){
    console.log('FAILURE PAGE', (await page.locator('body').innerText().catch(()=>'' )).replaceAll(password,'<redacted>'))
    await page.screenshot({path:shots+'/failure.png',fullPage:true}).catch(()=>{})
  }
  throw error
}finally{
  await browser?.close()
  proxy?.stop(true)
  backend.kill()
  await backend.exited
  await rm(state,{recursive:true,force:true})
}
