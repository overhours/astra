// Deterministic keyboard input in the standalone build, then a tour of the
// procedural scenery using an instrumented copy in memory.
import { chromium } from 'playwright-core'
import { pathToFileURL } from 'node:url'
import { build } from 'esbuild'
import { readFileSync,mkdirSync } from 'node:fs'
import { strict as assert } from 'node:assert'
mkdirSync('.test',{recursive:true})
const browser=await chromium.launch({channel:'chrome',headless:true,args:['--enable-unsafe-swiftshader']})
try{
 const errors=[]
 const page=await browser.newPage({viewport:{width:1280,height:720}})
 page.on('pageerror',e=>errors.push(String(e)))
 page.on('console',m=>{if(['warning','error'].includes(m.type()))errors.push(m.text())})
 await page.addInitScript(()=>{
  // Like a browser: every callback queued before a frame runs once in that frame (the game loop and the score count-up).
  let timestamp=0,queue=[]
  window.requestAnimationFrame=fn=>queue.push(fn)
  window.tick=(n)=>{for(let i=0;i<n;i++){const run=queue;queue=[];timestamp+=1000/30;run.forEach(fn=>fn(timestamp))}}
 })
 await page.goto(pathToFileURL('.test/preview.html').href)
 const frames=n=>page.evaluate(n=>tick(n),n)
 const shot=id=>page.screenshot({path:'.test/'+id+'.jpg',quality:95})
 const k=page.keyboard
 await frames(2)
 await k.down('w');await k.down('Shift')
 await frames(49)
 await k.down('a');await frames(7);await k.up('a')
 await frames(40)
 assert.match(await page.textContent('#points'),/Near miss/i)
 await shot('near')
 // The results open once the wreck has played out, about 6 s after the crash.
 await frames(240)
 await k.up('w');await k.up('Shift')
 assert.match(await page.textContent('#title'),/wrecked/i)
 await k.press('r');await frames(2)
 assert.ok(+await page.textContent('#km')<6)
 console.log('Keyboard near miss, collision and restart checked')
 const code=readFileSync('src/game.js','utf8').replace('function bindKeys(){','window.tour=m=>{race.distance=m;race.v=46;race.traffic.forEach(o=>o.active=false);race.spawnAt=Infinity}; function bindKeys(){')
 const result=await build({stdin:{contents:code,resolveDir:process.cwd()+'/src'},write:false,minify:true,bundle:true})
 const html=readFileSync('.test/preview.html','utf8').replace(/<script>[^]*?<\/script>/,()=>'<script>'+result.outputFiles[0].text+'</script>')
 await page.goto('about:blank')
 await page.setContent(html)
 await frames(2);await k.down('w')
 for(const m of [380,674,711,785,1292,4671,39218]){
  await page.evaluate(m=>tour(m),m)
  await frames(2)
  if(m===1292)assert.equal(await page.textContent('#district'),'Meridian')
  if(m===39218)assert.equal(await page.textContent('#district'),'Horizon Bridge')
  await shot('tour'+m)
 }
 console.log('Scenery tour complete')
 assert.deepEqual(errors,[])
}finally{await browser.close()}
