// Deterministic keyboard input in the standalone build, then a tour of the
// procedural scenery using an instrumented copy in memory.
import { chromium } from 'playwright-core'
import { pathToFileURL } from 'node:url'
import { build } from 'esbuild'
import { readFileSync,mkdirSync } from 'node:fs'
import { strict as assert } from 'node:assert'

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
 assert.equal(await page.textContent('#row1'),'Regular passes')
 assert.ok(+await page.textContent('#missPts')>=350)
 const regular=Number(await page.textContent('#passPts'))/100
 assert.equal(await page.textContent('#passed'),'×'+regular)
 await k.press('r');await frames(2)
 assert.ok(+await page.textContent('#km')<6)
 console.log('Keyboard near miss, collision and restart checked')
 const code=readFileSync('src/game.js','utf8').replace('function bindKeys(){','window.tour=(m,nitro=1)=>{race.distance=m;race.v=46;race.nitro=nitro;race.traffic.forEach(o=>o.active=false);race.spawnAt=Infinity}; function bindKeys(){')
 const probe='\nwindow.checkDents=()=>('+checkDents.toString()+')(T,renderer,player)'+
  '\nwindow.checkSpray=()=>('+checkSpray.toString()+')(T,scene,race,player,precip)'
 const result=await build({stdin:{contents:code+probe,resolveDir:process.cwd()+'/src'},write:false,minify:true,bundle:true})
 const html=readFileSync('.test/preview.html','utf8').replace(/<script>[^]*?<\/script>/,()=>'<script>'+result.outputFiles[0].text+'</script>')
 await page.goto('about:blank')
 await page.setContent(html)
 await frames(2);await k.down('w')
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
 await k.up('Shift')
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
