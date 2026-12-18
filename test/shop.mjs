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
 // Three rare coins alone can't afford the first part, so start with some savings.
 await page.evaluate(()=>localStorage['astra.economy']=JSON.stringify({balance:10}))
 await page.reload()
 await tick(2)
 await click('shopOpen')
 await tick(4)
 assert.ok(await page.isDisabled('#shopBuy'))
 await key.press('Escape')
 await key.down('w')
 await key.down('Shift')
 for(let i=1;i<=3;i++){
  if(i>1){await key.up('w');await key.up('Shift');await key.press('r');await key.down('w');await key.down('Shift')}
  for(let j=0;j<13&&+await text('runCoins')<5;j++)await tick(8)
  assert.equal(await text('runCoins'),'5')
  assert.equal(await page.evaluate(()=>JSON.parse(localStorage['astra.economy']).balance),10+5*i)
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
 await key.press('u')
 await tick(3)
 assert.ok(await page.isVisible('#shop'))
 await key.press('ArrowDown')
 assert.match(await text('shopLevel'),/Engine/)
 await click('shopBack')
 assert.ok(await page.isVisible('#garage'))
 assert.deepEqual(errors,[])
 console.log('Collected three rare coins, banked across retries, purchased a transmission after crash and verified garage, car switching and reload')
}finally{await browser.close()}
