// Deterministic keyboard input in the standalone build, then a tour of the
// procedural scenery using an instrumented copy in memory.
import { chromium } from 'playwright-core'
import { pathToFileURL } from 'node:url'
import { build } from 'esbuild'
import { readFileSync,mkdirSync } from 'node:fs'
import { strict as assert } from 'node:assert'

function lyricPreview(scene,camera,T){
 const mesh=scene.children.find(o=>o.isGroup&&o.renderOrder===101).children.find(m=>m.visible)
 if(!mesh)return null
 const origin=mesh.getWorldPosition(new T.Vector3()).project(camera)
 const {map,style}=mesh.material.uniforms
 return {x:origin.x,y:origin.y,version:map.value.version,style:style.value}
}

function checkSignals(scene,showTraffic,Race){
 const r=new Race(()=>.01)
 r.traffic.forEach(c=>c.active=false)
 const car=r.addCar(0,-108,0)
 const count=()=>{
  showTraffic(r.traffic,r.elapsed)
  return scene.children.reduce((n,o)=>n+(o.isInstancedMesh&&o.visible?o.count:0),0)
 }
 const unlit=count()
 // Start a merge while a global blink clock would be dark.
 r.elapsed=.49;car.cooldown=0;r.driveAI(car)
 const first=count()-unlit
 r.elapsed+=.4
 const dark=count()-unlit
 car.braking=true
 const braking=count()-unlit
 r.elapsed+=.25
 return [first,dark,braking,count()-unlit]
}

function checkPickup(T,coinField,Race,Trails){
 const scene=new T.Scene(),draw=coinField(scene),race=new Race(),trails=new Trails()
 const counts=[]
 for(const t of [0,.1,.41]){
  race.elapsed=t
  race.distance=45+t*30
  race.v=30
  trails.update(race)
  draw(trails,race,2)
  counts.push(scene.children.reduce((n,o)=>n+o.count,0))
 }
 return counts
}

function checkSpray(T,scene,race,player,precip){
 const cloud=scene.children.find(o=>o.geometry?.attributes.spray)
 const wheel=cloud.geometry.attributes.wheel
 const gaps=[]
 race.traffic.forEach(c=>c.active=false)
 const ahead=race.addCar(0,-44,0)
 race.distance=1896;race.v=ahead.speed=48;race.x=2.1
 player.car.position.set(race.x,0,0)
 for(const [id,yaw] of [[0,-.53],[1,.45],[2,1.9]]){
  race.setCar(id)
  player.car.rotation.y=yaw
  precip(race,{weather:'rain'},false,yaw)
  const spec=race.car.spec
  for(const i of [0,1]){
   const p=player.car.localToWorld(new T.Vector3((2*i-1)*spec.track[1],0,spec.rear))
   gaps.push(Math.hypot(wheel.getX(i)-p.x,wheel.getY(i)-p.z))
  }
 }
 return {error:Math.max(...gaps),inside:wheel.getZ(0),outside:wheel.getZ(2)}
}

// Run inside the test bundle. Isolate the painted shell with the paint scratches
// turned off, so a changed image must come from the metal itself.
function checkDents(T,renderer,player){
 const target=new T.WebGLRenderTarget(256,128)
 const scene=new T.Scene(),eye=new T.PerspectiveCamera(25,2,.1,16)
 eye.position.set(4,2,-5);eye.lookAt(0,.55,0)
 scene.add(new T.HemisphereLight(0xffffff,0x505050,2))
 const previous=renderer.getRenderTarget()
 renderer.setRenderTarget(target)
 const pixels=mesh=>{
  scene.add(mesh);renderer.render(scene,eye);scene.remove(mesh)
  const data=new Uint8Array(256*128*4)
  renderer.readRenderTargetPixels(target,0,0,256,128,data)
  return data
 }
 const changes=(a,b)=>a.reduce((n,v,i)=>n+(v!==b[i]),0)
 player.car.position.set(0,0,0);player.car.rotation.set(0,0,0)
 player.shell.rotation.set(0,0,0);player.shell.position.y=0
 const results=[]
 for(const id of [0,1,2]){
  player.configure(id)
  const panel=player.shell.getObjectByProperty('isMesh',true).parent.children.find(o=>o.material?.userData.scars)
  const skin=new T.Mesh(panel.geometry,panel.material),depth=new T.Mesh(panel.geometry,panel.customDepthMaterial)
  const clean=pixels(skin),shadow=pixels(depth)
  const version=panel.geometry.attributes.position.version
  player.damage(new T.Vector3(.4,.6,-2.25),new T.Vector3(0,0,1),1.8)
  panel.material.userData.scars.forEach(s=>s.w=0)
  const dent=changes(clean,pixels(skin)),shade=changes(shadow,pixels(depth))
  player.repair()
  results.push([dent,shade,changes(clean,pixels(skin)),changes(shadow,pixels(depth)),panel.geometry.attributes.position.version-version])
 }
 renderer.setRenderTarget(previous);target.dispose()
 return results
}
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
 await page.emulateMedia({reducedMotion:'reduce'})
 await frames(2)
 await k.down('w');await k.down('Shift')
 const readable=()=>page.locator('#points').evaluate(n=>!n.hidden&&getComputedStyle(n).opacity==='1'&&getComputedStyle(n).animationName==='none')
 await frames(15)
 assert.ok(await readable(),'GO should stay readable without motion')
 await frames(34)
 assert.ok(await page.isHidden('#points'),'GO must expire without a CSS animation')
 await k.down('a');await frames(7);await k.up('a')
 await frames(40)
 assert.match(await page.textContent('#points'),/Near miss/i)
 assert.ok(await readable(),'Reduced motion must keep the near miss award visible')
 await shot('near')
 // The results open once the wreck has played out, about 6 s after the crash.
 await page.evaluate(()=>{for(let i=0;i<240&&document.getElementById('overlay').hidden;i++)tick(1)})
 await k.up('w');await k.up('Shift')
 assert.match(await page.textContent('#title'),/wrecked/i)
 assert.equal(await page.textContent('#row1'),'Regular passes')
 assert.ok(+await page.textContent('#missPts')>=350)
 assert.equal(await page.textContent('#final'),await page.textContent('#score strong'),'Show the final score immediately with reduced motion')
 await page.emulateMedia({reducedMotion:'no-preference'})
 const regular=Number(await page.textContent('#passPts'))/100
 assert.equal(await page.textContent('#passed'),'×'+regular)
 await k.press('r');await frames(2)
 assert.ok(+await page.textContent('#km')<6)
 console.log('Keyboard near miss, collision and restart checked')
 const code=readFileSync('src/game.js','utf8').replace('function bindKeys(){','window.tour=(m,nitro=1)=>{race.distance=m;race.v=46;race.nitro=nitro;race.traffic.forEach(o=>o.active=false);race.spawnAt=Infinity}; function bindKeys(){')
 const probe=`
 const draw=post.draw
 let draws=0
 window.hudWrites=()=>{
  const observer=new MutationObserver(()=>{})
  observer.observe(document.getElementById('hud'),{childList:true,subtree:true,attributes:true})
  driveUI()
  const writes=observer.takeRecords().length
  observer.disconnect()
  return writes
 }
 post.draw=(...args)=>{
  window.launch={z:camera.position.z,boost:args[3],draws:++draws,elapsed:race.elapsed}
  return draw(...args)
 }`+
  '\nwindow.checkPickup=()=>('+checkPickup.toString()+')(T,coinField,Race,Trails)'+
  '\nwindow.checkSignals=()=>('+checkSignals.toString()+')(scene,showTraffic,Race)'+
  '\nwindow.lyricPreview=()=>('+lyricPreview.toString()+')(scene,camera,T)'+
  '\nwindow.checkDents=()=>('+checkDents.toString()+')(T,renderer,player)'+
  '\nwindow.checkSpray=()=>('+checkSpray.toString()+')(T,scene,race,player,precip)'
 const result=await build({stdin:{contents:code+probe,resolveDir:process.cwd()+'/src'},write:false,minify:true,bundle:true})
 const html=readFileSync('.test/preview.html','utf8').replace(/<script>[^]*?<\/script>/,()=>'<script>'+result.outputFiles[0].text+'</script>')
 await page.goto('about:blank')
 await page.setContent(html)
 await frames(2)
 assert.equal(await page.evaluate(()=>{
  const original=window.fetch
  let requests=0
  window.fetch=()=>{requests++;return new Promise(()=>{})}
  try{window.astraNowPlaying({artist:'A',title:'Late update',position:12,playing:true})}
  finally{window.fetch=original}
  return requests
 }),0,'Ignore late desktop updates when lyrics are disabled')
 await page.click('#settings');await page.click('#lyricsOpen')
 await frames(15)
 const preview=()=>page.evaluate(()=>lyricPreview())
 const initial=await preview()
 assert.ok(initial.x<-.25&&initial.y>0&&!await page.isVisible('#menu'))
 await page.locator('#lyricHeight').press('End')
 await page.click('[data-color="#ff2f6d"]');await frames(2)
 const raised=await preview()
 assert.ok(raised.y>initial.y)
 assert.equal(raised.version,initial.version,'Colour and height need no new text texture')
 await page.selectOption('#lyricStyle','laser');await frames(2)
 const laser=await preview()
 assert.ok(laser.version>raised.version&&laser.style===2)
 await k.press('Escape');await frames(2)
 assert.equal(await preview(),null,'Sample lyrics must not leak into the game')
 await k.press('Escape')
 await page.click('#garageOpen');await frames(2)
 const orbit=await page.evaluate(()=>launch.z)
 const plate=page.locator('#plate')
 await plate.fill('a!bc-7?#');await frames(2)
 assert.equal(await plate.inputValue(),'ABC-7')
 assert.ok(await page.evaluate(()=>launch.z>4&&launch.z<5),'Frame the rear plate while editing')
 await k.press('Home');await k.press('ArrowRight');await k.press('z');await k.press('9')
 assert.equal(await plate.inputValue(),'AZ9BC-7','Formatting preserves the caret')
 await k.press('Enter');await frames(1)
 assert.ok(Math.abs(await page.evaluate(()=>launch.z)-orbit)<.01,'Return to the original orbit')
 await page.click('#nextCar');await page.click('#prevCar')
 assert.equal(await plate.inputValue(),'AZ9BC-7')
 await plate.fill('   ');await k.press('Escape')
 assert.equal(await plate.inputValue(),'ASTRA')
 await k.press('Escape');await k.down('ShiftRight')
 await k.down('w');await frames(8)
 assert.ok(await page.locator('#hud').evaluate(o=>o.classList.contains('boost')),'Holding Shift before W should launch with nitro')
 assert.ok(await page.evaluate(()=>launch.z<0&&launch.boost<.01),'Keep the launch shot sharp')
 await k.press('c');await frames(1)
 assert.ok(await page.evaluate(()=>launch.z>7&&launch.boost>.5),'Camera selection cancels the launch shot')
 await k.press('c');await k.press('Escape');await page.click('#quit')
 await k.up('w');await k.up('ShiftRight')
 await k.down('w');await k.down('Shift');await frames(12)
 assert.ok(await page.evaluate(()=>launch.z<0&&launch.boost>.5),'Hood starts facing forward with boost')
 await k.press('c');await frames(1)
 assert.ok(await page.evaluate(()=>launch.z>5&&launch.boost>.5),'Do not replay the launch shot when leaving hood view')
 await k.up('Shift')
 console.log('Launch, hood and chase camera changes under nitro checked')
 await k.press('p');await frames(1)
 assert.equal(await page.locator('#points').evaluate(n=>getComputedStyle(n).animationPlayState),'paused')
 const frozen=await page.evaluate(()=>launch)
 await frames(32)
 assert.deepEqual(await page.evaluate(()=>launch),frozen,'Static pause must not keep rendering the road')
 await page.click('[data-action=settings]');await frames(1)
 await page.selectOption('#view','2');await frames(1)
 assert.ok(await page.evaluate(()=>launch.z<0),'Paused settings should redraw the chosen camera')
 await page.selectOption('#view','0')
 await page.click('#lyricsOpen');await frames(14)
 assert.ok(await preview(),'Keep the sky preview running while paused')
 await k.press('Escape');await k.press('Escape');await frames(3)
 assert.equal(await preview(),null)
 await k.press('p');await frames(1)
 const resumed=await page.evaluate(()=>launch.elapsed)
 assert.ok(resumed>frozen.elapsed&&resumed-frozen.elapsed<.043,'Resume advances one frame, without paused time')
 console.log('Paused rendering, camera, lyric preview and simulation clock checked')
 for(const m of [380,674,711,785,1292,2250,2890,3835,4320,4671,39218]){
  await page.evaluate(m=>tour(m),m)
  await frames(2)
  if(m===1292)assert.equal(await page.textContent('#district'),'Meridian')
  if(m===39218)assert.equal(await page.textContent('#district'),'Horizon Bridge')
  await shot('tour'+m)
 }
 console.log('Scenery tour complete')
 await page.evaluate(()=>tour(112,.001))
 await k.down('Shift');await frames(3)
 assert.equal(await page.textContent('#nitro span'),'Boost at 18%')
 await page.screenshot({path:'.test/charging.jpg',quality:95,animations:'disabled'})
 await page.evaluate(()=>tour(112,.18))
 await frames(1)
 assert.equal(await page.textContent('#nitro span'),'Nitro')
 assert.ok(await page.locator('#hud').evaluate(el=>el.classList.contains('boost')))
 assert.equal(await page.evaluate(()=>hudWrites()),0,'Unchanged race telemetry should not rewrite the HUD')
 await k.up('Shift')
 assert.deepEqual(await page.evaluate(()=>checkPickup()),[16,16,0],'Pickup fragments should outlast the coin and then clear')
 assert.deepEqual(await page.evaluate(()=>checkSignals()),[1,0,3,4],'Independent indicator, paired brake lamps and high stop lamp')
 const dents=await page.evaluate(()=>window.checkDents())
 for(const [dent,shadow,reset,resetShadow,uploads] of dents){
  assert.ok(dent>100&&shadow>100,'Paint and shadow must both deform')
  assert.deepEqual([reset,resetShadow,uploads],[0,0,0])
 }
 console.log('All three bodies and depth passes dent and repair without vertex uploads')
 const spray=await page.evaluate(()=>window.checkSpray())
 assert.ok(spray.error<1e-5,'Spray must start at the rotated rear tyre contacts')
 assert.ok(spray.inside<.1&&spray.outside>.9,'Traffic beyond the tunnel exit should already throw spray')
 console.log('Rear axle spray and tunnel shelter checked')
 assert.deepEqual(errors,[])
}finally{await browser.close()}
