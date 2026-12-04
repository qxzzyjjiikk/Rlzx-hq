import { chromium, expect } from '/workspace/rlzx-hq/packages/app/node_modules/@playwright/test'
import { mkdir } from 'node:fs/promises'

const out='/workspace/rlzx-terminal-preview'
await mkdir(out,{recursive:true})
const browser=await chromium.launch({headless:true,executablePath:'/usr/bin/chromium',args:['--no-sandbox','--disable-dev-shm-usage']})
const errors: string[]=[]
try {
  const page=await browser.newPage({viewport:{width:1100,height:800},deviceScaleFactor:2,colorScheme:'dark'})
  page.on('pageerror',error=>errors.push(error.message))
  await page.goto('http://127.0.0.1:6219/?id=current-session-terminal-work--expanded-shell&globals=theme:dark')
  const card=page.locator('#story-root [data-component="bash-output"][data-variant="shell"]').first()
  await expect(card).toBeVisible({timeout:30000})
  await page.evaluate(()=>document.fonts.ready.then(()=>undefined))
  await expect(card.locator('[data-slot="bash-window-lights"] > span')).toHaveCount(3)
  await expect(card.locator('[data-slot="bash-window-title"]')).toContainText('RLZX HQ')
  const colors=await card.locator('[data-slot="bash-window-lights"] > span').evaluateAll(nodes=>nodes.map(node=>getComputedStyle(node).backgroundColor))
  await card.screenshot({path:out+'/desktop.png'})
  await page.setViewportSize({width:390,height:844})
  const bounds=await card.boundingBox()
  if(!bounds || bounds.x<0 || bounds.x+bounds.width>391)throw new Error('Terminal extends past mobile viewport')
  await card.screenshot({path:out+'/mobile.png'})
  await page.goto('http://127.0.0.1:6219/?id=current-session-terminal-work--expanded-shell&globals=theme:light')
  await expect(card).toBeVisible({timeout:30000})
  await page.evaluate(()=>document.fonts.ready.then(()=>undefined))
  await card.screenshot({path:out+'/mobile-light.png'})
  if(errors.length)throw new Error(errors.join('\n'))
  await Bun.write(out+'/result.json',JSON.stringify({passed:true,colors,mobileWidth:bounds.width,viewportWidth:390,pageErrors:errors,productionComponent:true,fixtureData:true,providerPromptsSent:0},null,2)+'\n')
  console.log(await Bun.file(out+'/result.json').text())
} finally {await browser.close()}
