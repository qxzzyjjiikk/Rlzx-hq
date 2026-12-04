import { chromium, expect } from '/workspace/rlzx-hq/packages/app/node_modules/@playwright/test'
import { mkdir } from 'node:fs/promises'
const out='/workspace/rlzx-activity-preview'
await mkdir(out,{recursive:true})
const browser=await chromium.launch({headless:true,executablePath:'/usr/bin/chromium',args:['--no-sandbox','--disable-dev-shm-usage']})
try {
 const page=await browser.newPage({viewport:{width:640,height:460},deviceScaleFactor:1.5,colorScheme:'dark',reducedMotion:'no-preference'})
 page.on('pageerror',error=>console.log('PAGE ERROR',error.message))
 page.on('console',message=>{if(message.type()==='error')console.log('CONSOLE ERROR',message.text())})
 await page.goto('http://127.0.0.1:6219/?id=components-markdown--compact-result&globals=theme:dark')
 await expect(page.locator('#story-root')).toBeVisible({timeout:30000})
 await page.evaluate(async()=>{
  const {mountToolActivity}=await import('/@fs/workspace/rlzx-hq/packages/session-ui/component-tests/basic-tool.fixture.tsx')
  mountToolActivity()
  document.querySelector('#story-root').style.display='none'
 })
 const panel=page.getByTestId('tool-activity-fixture')
 const icons=panel.locator('[data-component="tool-activity-icon"]')
 await expect(icons).toHaveCount(4)
 await expect.poll(()=>icons.evaluateAll(nodes=>nodes.map(node=>node.getAnimations().length))).toEqual([1,1,1,1])
 await page.evaluate(()=>document.fonts.ready)
 for(let frame=0;frame<30;frame++){
  await icons.evaluateAll((nodes,time)=>{for(const node of nodes)for(const animation of node.getAnimations()){animation.pause();animation.currentTime=time}},frame*100)
  await panel.screenshot({path:`${out}/frame-${String(frame).padStart(3,'0')}.png`})
 }
 await panel.getByLabel('Activity status').selectOption('completed')
 await expect.poll(()=>icons.evaluateAll(nodes=>nodes.map(node=>node.getAnimations().length))).toEqual([0,0,0,0])
 await panel.screenshot({path:out+'/completed.png'})
 for(let frame=30;frame<40;frame++)await Bun.write(`${out}/frame-${String(frame).padStart(3,'0')}.png`,Bun.file(out+'/completed.png'))
 await Bun.write(out+'/README.txt','Preview of actual production tool-row components driven by explicit test statuses. No files were read, commands executed, model thoughts generated or searches submitted by this animation. 3 seconds running, 1 second completed; the same UI binds to runtime state in the application.\n')
 console.log('Captured 40 frames from production activity components: running to completed.')
}finally{await browser.close()}
