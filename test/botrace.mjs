// Race the Hard bot over 3 km, with a pause in the middle that must freeze both cars.
import {chromium} from 'playwright-core'
import {pathToFileURL} from 'node:url'
import assert from 'node:assert/strict'
import {RELAY_URL} from '../src/versus.js'
const browser=await chromium.launch({channel:'chrome',headless:true})
try{
 const ctx=await browser.newContext({viewport:{width:960,height:540}})
 await ctx.addInitScript(()=>{localStorage['astra.quality']='0';localStorage['astra.raceLength']='3000'})
 const page=await ctx.newPage(),errors=[]
 page.on('pageerror',e=>errors.push(String(e)))
 page.on('console',m=>{if(m.type()==='error')errors.push(m.text())})
 await page.goto(pathToFileURL('.test/preview.html').href)
 await page.waitForTimeout(800)
 await page.click('#versusOpen')
 // Exercise the menu without opening a socket or changing the deployed URL.
 const checkFriendButtons=async enabled=>{
  for(const id of ['hostRace','joinRace'])assert.equal(await page.isEnabled('#'+id),enabled,id+' should follow relay configuration')
 }
 await checkFriendButtons(!RELAY_URL.includes('YOUR-ACCOUNT'))
 for(const [address,enabled] of [['wss://YOUR-ACCOUNT.invalid',false],['ws://127.0.0.1:8787',true]]){
  await page.goto(pathToFileURL('.test/preview.html').href+'?relay='+encodeURIComponent(address))
  await page.click('#versusOpen')
  await checkFriendButtons(enabled)
 }
 await page.click('[data-bot=hard]')
 await page.click('#botRace')
 await page.waitForFunction(()=>document.getElementById('overlay').hidden&&!document.getElementById('hud').hidden)
 await page.keyboard.down('w');await page.keyboard.down('Shift')
 await page.waitForFunction(()=>/\d+ M/.test(document.querySelector('#score b').textContent),null,{timeout:10000})
 await page.waitForTimeout(6000)
 await page.screenshot({path:'.test/bot-race.jpg',quality:90})
 await page.keyboard.press('Escape')
 const gap=()=>page.textContent('#score b')
 const before=await gap()
 await page.waitForTimeout(2500)
 assert.equal(await gap(),before,'Pausing a bot race freezes both cars')
 await page.click('#ok')
 // Pausing releases held keys, as in every mode.
 await page.keyboard.up('w');await page.keyboard.up('Shift');await page.keyboard.down('w');await page.keyboard.down('Shift')
 await page.waitForFunction(()=>document.getElementById('title').textContent==='Finish'&&!document.getElementById('overlay').hidden,null,{timeout:300000})
 const rows=await page.textContent('#raceTimes')
 assert.match(rows,/Hard bot/)
 await page.screenshot({path:'.test/bot-result.jpg',quality:90})
 console.log('Bot race: '+await page.textContent('#place')+' · '+rows)
 await page.click('#ok')
 await page.waitForFunction(()=>document.getElementById('overlay').hidden&&/^0\.\d\d \//.test(document.getElementById('distance').textContent))
 console.log('Bot rematch restarted, pause froze both cars')
 assert.deepEqual(errors,[])
}finally{await browser.close()}
