import {chromium} from 'playwright-core'
import {pathToFileURL} from 'node:url'
import assert from 'node:assert/strict'
const browser=await chromium.launch({channel:'chrome',headless:true})
try{
 const page=await browser.newPage()
 page.setDefaultTimeout(12000)
 const errors=[]
 page.on('pageerror',e=>errors.push(String(e)))
 page.on('response',r=>{if(r.status()>=400)errors.push(r.url()+' '+r.status())})
 const base=process.argv[2]||pathToFileURL('docs/index.html').href
 await page.goto(base)
 const shot=n=>page.screenshot({path:'.test/site-'+n+'.jpg',quality:92})
 const moving=(s='#heroVideo')=>page.waitForFunction(sel=>document.querySelector(sel).currentTime>.1&&!document.querySelector(sel).paused,s)
 await moving()
 await page.click('#playback')
 for(const [width,height] of [[1440,900],[1366,768],[390,844],[768,1024],[320,670],[1920,810]]){
  await page.setViewportSize({width,height})
  await page.evaluate(()=>document.fonts.ready)
  await page.waitForTimeout(280)
  await shot(width)
  assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),'overflow '+width)
  if(width===390){
   await page.click('#hamburger')
   assert.ok(await page.isVisible('nav'))
   await page.keyboard.press('Escape')
  }
 }
 await page.setViewportSize({width:1280,height:760})
 await page.click('#playback')
 for(let i=0;i<3;i++){
  await page.click('.deck .next')
  await moving()
 }
 for(const id of ['highway','drift']){
  await page.click('[data-film='+id+']')
  await moving('dialog video')
  await page.keyboard.press('Escape')
 }
 await page.click('summary')
 await page.click('.cars button:nth-child(3)')
 assert.equal(await page.textContent('.vehicle h2'),'Zenith X')
 await page.click('.grid button')
 await page.keyboard.press('ArrowRight')
 assert.match(await page.textContent('.caption strong'),/Marina/)
 await page.click('.close')
 await page.evaluate(()=>window.scrollTo({top:0,behavior:'instant'}))
 await page.click('.primary')
 await page.waitForSelector('#start',{timeout:30000})
 await page.click('#start')
 await page.waitForSelector('#hud')
 assert.deepEqual(errors,[])
 console.log('Layout, video playback, navigation, gallery, garage and race start passed',base)
}finally{await browser.close()}