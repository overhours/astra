import { chromium } from 'playwright-core'
import { pathToFileURL } from 'node:url'
import assert from 'node:assert/strict'

const browser=await chromium.launch({channel:'chrome',headless:true,args:['--enable-unsafe-swiftshader']})
try{
 const page=await browser.newPage({viewport:{width:1280,height:720}})
 const errors=[]
 page.on('pageerror',e=>errors.push(String(e)))
 page.on('console',m=>{if(['error','warning'].includes(m.type()))errors.push(m.text())})
 await page.addInitScript(()=>{
  let timestamp=0,queue=[]
  window.requestAnimationFrame=fn=>queue.push(fn)
  window.tick=n=>{for(let i=0;i<n;i++){
   const run=queue;queue=[];timestamp+=1000/30
   run.forEach(fn=>fn(timestamp))
  }}
 })
 const frames=n=>page.evaluate(n=>tick(n),n)
 const shot=id=>page.screenshot({path:'.test/'+id+'.jpg',quality:95})
 const k=page.keyboard
 await page.goto(pathToFileURL('.test/preview.html').href)
 await frames(2)
 await page.click('[data-mode=drift]')
 await page.waitForTimeout(850);await shot('driftMenu')
 await page.click('#controls')
 assert.ok(await page.isVisible('#handbrake'))
 await k.press('Escape')
 await k.down('w');await k.down('Shift')
 await frames(74)
 assert.equal(+await page.textContent('#score strong'),0)
 await k.down('Space');await k.down('d')
 await frames(13)
 assert.ok(await page.isVisible('#driftMeter'))
 assert.ok(+await page.textContent('#score strong')>0)
 await shot('slide')
 await k.up('d');await k.down('a')
 await frames(18);await shot('transfer')
 await k.up('a');await k.up('Space')
 await frames(12)
 assert.equal(await page.getAttribute('#streak','data-combo'),'×2')
 await shot('driftChain')
 await k.down('a');await frames(245)
 for(const key of ['a','Shift','w'])await k.up(key)
 assert.match(await page.textContent('#title'),/wrecked/i)
 assert.equal(await page.textContent('#row1'),'Drift passes')
 assert.equal(await page.textContent('#passed'),'×2')
 const total=await page.evaluate(()=>['distPts','passPts','missPts'].reduce((n,id)=>n+Number(document.getElementById(id).textContent),0))
 assert.equal(Number(await page.textContent('#final')),total)
 await page.waitForTimeout(1500);await shot('driftEnd')
 await k.press('r');await frames(2)
 assert.equal(+await page.textContent('#score strong'),0)
 assert.ok(!await page.isVisible('#driftMeter'))
 await k.press('Escape');await page.click('#quit')
 await page.reload();await frames(2)
 assert.ok(+await page.textContent('#record b')>0)
 await k.press('m')
 assert.equal(+await page.textContent('#record b'),0)
 assert.deepEqual(errors,[])
 console.log('Drift input, transfer, chain, crash, reset and separate records passed')
}finally{await browser.close()}
