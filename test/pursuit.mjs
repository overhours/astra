import {chromium} from 'playwright-core'
import {pathToFileURL} from 'node:url'
import assert from 'node:assert/strict'

const browser=await chromium.launch({channel:'chrome',headless:true})
try{
 const errors=[],page=await browser.newPage({viewport:{width:1280,height:720}})
 page.on('pageerror',e=>errors.push(String(e)))
 page.on('console',m=>{if(m.type()==='error')errors.push(m.text())})
 await page.addInitScript(()=>{
  let t=0,q=[]
  window.requestAnimationFrame=f=>q.push(f)
  window.tick=n=>{while(n--){
   const batch=q;q=[];t+=1000/24;batch.forEach(f=>f(t))
  }}
 })
 const tick=n=>page.evaluate(n=>tick(n),n),key=page.keyboard
 const click=s=>page.click(s,{timeout:4000})
 const shot=async name=>{
  await page.screenshot({path:'.test/'+name+'.jpg',quality:94})
  assert.deepEqual(errors,[])
 }
 await page.goto(pathToFileURL('.test/preview.html').href)
 await tick(4);await click('#settings');await click('#lyricsOpen');await tick(36)
 await shot('aurora')
 for(const style of ['spotlight','neon','skywriting','laser']){
  await page.selectOption('#lyricStyle',style);await tick(3);await shot(style)
 }
 await key.press('Escape');await key.press('Escape')
 await click('[data-mode=pursuit]');await tick(4);await page.waitForTimeout(900);await shot('policeMenu')
 await click('#start');await tick(46);await shot('pursuit')
 assert.ok(await page.isVisible('#pursuitHud'))
 await key.press('Escape');await tick(15)
 assert.ok(await page.isVisible('#quit'))
 await click('#ok');await tick(400)
 assert.equal(await page.textContent('#title'),'Busted')
 await page.waitForTimeout(1050);await shot('busted')
 await key.press('r');await key.down('w');await tick(107);await shot('patrol')
 await key.up('w');await key.press('Escape');await click('#quit')
 await click('[data-mode=highway]');await click('#start');await tick(3)
 assert.ok(await page.isHidden('#pursuitHud'))
 assert.deepEqual(errors,[])
 console.log('All lyric styles, pursuit start, pause, capture, retry and highway isolation passed')
}finally{await browser.close()}
