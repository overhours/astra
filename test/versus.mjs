// Two players race each other through a local relay: `cd server && npm run dev` first.
import {chromium} from 'playwright-core'
import {pathToFileURL} from 'node:url'
import assert from 'node:assert/strict'
const relay=process.env.RELAY||'ws://127.0.0.1:8787'
const url=pathToFileURL('.test/preview.html').href+'?relay='+encodeURIComponent(relay)
const browser=await chromium.launch({channel:'chrome',headless:true,args:['--disable-background-timer-throttling','--disable-renderer-backgrounding']})
const errors=[]
async function player(){
 const ctx=await browser.newContext({viewport:{width:960,height:540}})
 await ctx.addInitScript(()=>{localStorage['astra.quality']='0';localStorage['astra.raceLength']='3000'})
 const page=await ctx.newPage()
 page.on('pageerror',e=>errors.push(String(e)))
 page.on('console',m=>{if(m.type()==='error')errors.push(m.text())})
 await page.goto(url)
 await page.waitForTimeout(800)
 return page
}
const text=(p,id)=>p.textContent('#'+id)
try{
 const a=await player(),b=await player()
 await a.click('#versusOpen')
 assert.equal(await text(a,'title'),'1v1 Race')
 await a.click('#hostRace')
 await a.waitForFunction(()=>/^[A-Z0-9]{5}$/.test(document.getElementById('codeText').textContent)&&!document.getElementById('raceCode').hidden)
 const code=await text(a,'codeText')
 await b.click('#versusOpen')
 await b.fill('#joinCode','ZZZZZ')
 await b.click('#joinRace')
 await b.waitForFunction(()=>/No race with that code/.test(document.getElementById('versusStatus').textContent))
 await b.fill('#joinCode',code.toLowerCase())
 await b.click('#joinRace')
 for(const p of [a,b])await p.waitForFunction(()=>document.getElementById('overlay').hidden&&!document.getElementById('hud').hidden,null,{timeout:10000})
 assert.match(await text(a,'distance'),/\/ 3 KM/)
 for(const p of [a,b]){await p.keyboard.down('w');await p.keyboard.down('Shift')}
 // Both see each other: the gap readout needs the rival's state.
 for(const p of [a,b])await p.waitForFunction(()=>/\d+ M/.test(document.querySelector('#score b').textContent),null,{timeout:15000})
 await a.screenshot({path:'.test/versus-host.jpg',quality:90})
 console.log('Code, join, countdown and live rival checked')
 // A wrong code was refused above. Now race to the line, 3 km with wrecks and respawns.
 for(const p of [a,b])await p.waitForFunction(()=>document.getElementById('title').textContent==='Finish'&&!document.getElementById('overlay').hidden,null,{timeout:240000})
 const places=[await text(a,'place'),await text(b,'place')].sort()
 assert.deepEqual(places,['1st','2nd'])
 await b.screenshot({path:'.test/versus-result.jpg',quality:90})
 console.log('Both finished:',await text(a,'raceTimes'),'|',await text(b,'raceTimes'))
 for(const p of [a,b]){await p.keyboard.up('w');await p.keyboard.up('Shift');await p.click('#ok')}
 for(const p of [a,b])await p.waitForFunction(()=>document.getElementById('overlay').hidden&&/^0\.\d\d \//.test(document.getElementById('distance').textContent),null,{timeout:10000})
 console.log('Rematch restarted both games')
 await b.keyboard.press('Escape')
 await b.click('#quit')
 await a.waitForFunction(()=>/left/.test(document.getElementById('points').textContent),null,{timeout:10000})
 console.log('Leaving is reported to the other player')
 assert.deepEqual(errors,[])
}finally{await browser.close()}
