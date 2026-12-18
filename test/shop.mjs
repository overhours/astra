import {chromium} from 'playwright-core'
import {pathToFileURL} from 'node:url'
import assert from 'node:assert/strict'
const browser=await chromium.launch({channel:'chrome',headless:true})
try{
 const errors=[]
 const page=await browser.newPage({viewport:{width:1280,height:720}})
 page.on('pageerror',e=>errors.push(String(e)))
 page.on('console',m=>{if(m.type()==='error')errors.push(m.text())})
 await page.addInitScript(()=>{
  let time=0,queue=[]
  window.requestAnimationFrame=fn=>queue.push(fn)
  window.tick=n=>{for(let i=0;i<n;i++){
   const current=queue;queue=[];time+=1000/24
   current.forEach(f=>f(time))
  }}
 })
 const tick=n=>page.evaluate(n=>window.tick(n),n)
 const shot=name=>page.screenshot({path:'.test/'+name+'.jpg',quality:94,animations:'disabled'})
 const text=id=>page.textContent('#'+id)
 const click=id=>page.locator('#'+id).click()
 const key=page.keyboard
 await page.goto(pathToFileURL('.test/preview.html').href)
 // Start with some savings so each run's distance pay can be checked against them.
 await page.evaluate(()=>localStorage['astra.economy']=JSON.stringify({balance:18}))
 await page.reload()
 await tick(2)
 await click('shopOpen')
 await tick(4)
 assert.ok(await page.isDisabled('#shopBuy'))
 assert.match(await page.textContent('.shopTip'),/\+1 every 100 m driven/)
 assert.equal(await text('shopTest'),'396 → 408 km/h')
 await page.setViewportSize({width:320,height:640})
 await tick(2)
 assert.ok(await page.locator('.shopPanel').evaluate(p=>p.scrollHeight<=p.clientHeight&&p.scrollWidth<=p.clientWidth))
 await page.setViewportSize({width:1280,height:720})
 await key.press('Escape')
 await key.down('w')
 await key.down('Shift')
 let saved=18
 for(let i=1;i<=3;i++){
  if(i>1){await key.up('w');await key.up('Shift');await key.press('r');await key.down('w');await key.down('Shift')}
  for(let j=0;j<20&&+await text('runCoins')<2;j++)await tick(8)
  const run=+await text('runCoins')
  assert.ok(run>=2,'Distance should pay coins')
  saved+=run
  assert.equal(await page.evaluate(()=>JSON.parse(localStorage['astra.economy']).balance),saved)
  if(i===1)await shot('perfect')
 }
 await tick(170)
 await key.up('w');await key.up('Shift')
 assert.ok(await page.isVisible('#payout'))
 await shot('earnings')
 const bounds=await page.locator('#ok').boundingBox()
 assert.ok(bounds.y+bounds.height<720*.93,'Retry must stay above the letterbox')
 const menu=await page.locator('#quit').boundingBox()
 const column=await page.locator('#modal').boundingBox()
 assert.ok(menu.x+menu.width<=column.x+column.width+1,'Results actions must fit their column')
 await page.setViewportSize({width:320,height:640})
 for(const id of ['title','ok','toGarage','quit']){
  assert.ok(await page.locator('#'+id).evaluate(el=>{
   const range=document.createRange()
   range.selectNodeContents(el)
   const text=range.getBoundingClientRect(),box=el.getBoundingClientRect()
   return text.left>=box.left-1&&text.right<=box.right+1
  }),id+' must fit in portrait, including the keycap')
 }
 await page.setViewportSize({width:1280,height:720})
 await click('payout')
 await tick(4)
 const initial=+await text('shopBalance')
 await shot('upgrades')
 await click('shopBuy')
 assert.equal(+await text('shopBalance'),initial-20)
 assert.match(await text('shopLevel'),/Level 1/)
 await key.press('ArrowRight')
 assert.match(await text('shopName'),/Caldera/)
 assert.match(await text('shopLevel'),/Level 0/)
 await key.press('Escape')
 assert.match(await text('rideSpec'),/372 km/)
 await page.reload()
 await tick(2)
 assert.equal(+await text('balance'),initial-20)
 await click('garageOpen')
 assert.match(await text('statTop'),/372 km/)
 for(const [width,height] of [[320,640],[540,960],[768,1024],[1024,768],[1920,810],[1280,720]]){
  await page.setViewportSize({width,height})
  assert.ok(await page.locator('#garage').evaluate(g=>g.scrollHeight<=g.clientHeight&&g.scrollWidth<=g.clientWidth),
   'Garage controls must fit at '+width+'×'+height)
 }
 await key.press('u')
 await tick(3)
 assert.ok(await page.isVisible('#shop'))
 await key.press('ArrowDown')
 assert.match(await text('shopLevel'),/Engine/)
 assert.equal(await text('shopTest'),(await text('statSprint')).split(' ')[0]+' → 2.66 s')
 await key.press('ArrowDown')
 assert.match(await text('shopTest'),/^\d+\.\d → \d+\.\d m$/)
 await click('shopBack')
 assert.ok(await page.isVisible('#garage'))
 assert.deepEqual(errors,[])
 console.log('Earned distance coins on three runs, banked across retries, purchased a transmission after crash and verified garage, car switching and reload')
}finally{await browser.close()}
