// Capture the site's media from the game with a fixed clock and a tracking camera.
// node test/capture.mjs [shot names] requires Chrome and FFmpeg. No changes to the game bundle.
import { chromium } from 'playwright-core'
import { build } from 'esbuild'
import { readFileSync,writeFileSync,mkdirSync } from 'node:fs'
import { spawn,execFileSync } from 'node:child_process'
import { once } from 'node:events'
import { pathToFileURL } from 'node:url'
const shots={
 sunset:[0,16,'sunset','wet',180,'track'],
 marina:[1,3080,'blue','wet',165,'track'],
 channel:[2,670,'sunset','dry',150,'track'],
 highway:[0,288,'blue','wet',120,'drive'],
 drift:[0,0,'sunset','dry',126,'drift'],
 pursuit:[0,0,'blue','wet',114,'pursuit'],
 duel:[2,0,'sunset','dry',120,'duel'],
 vesper:[0,215,'blue','wet',1,'garage'],
 caldera:[1,215,'blue','wet',1,'garage'],
 zenith:[2,215,'blue','wet',1,'garage'],
 skyline:[2,2250,'sunset','wet',1,'front'],
 neon:[0,3180,'night','rain',1,'drive'],
 bore:[1,1690,'blue','wet',1,'drive'],
 coast:[2,763,'day','dry',1,'drive']
}
const read=f=>readFileSync(f,'utf8')
const capture=`
window.prepareShot=([id,at,light,weather,count,view])=>{
 leaveVersus()
 carId=id;applyCar();selectMode(view==='pursuit'||view==='drift'?view:'highway')
 Object.assign(config,{light,weather,quality:2,view:0,shake:false});resize()
 engine.enabled=false;begin();held.clear()
 race.distance=at;intro=drift?0:9
 if(view==='duel'){
  mode='menu';raceBot();versus.startAt=performance.now();versus.phase='racing'
  intro=9;held.add('KeyW')
 }else if(view==='pursuit'){
  race.traffic.forEach(c=>c.active=false)
  race.spawnAt=Infinity
  for(const [lane,z] of [[-1,-12],[1,-43],[-2,-95]]){
   const unit=race.addCar(lane,z,0)
   chase.dispatch(unit)
   unit.cooldown=6
  }
  race.addCar(2,-72,1)
  race.v=47;held.add('KeyW')
 }else if(!drift){
  race.traffic.forEach(c=>c.active=false)
  race.spawnAt=Infinity
  if(view==='drive'){
   for(const [l,z,k] of [[-1,-18,0],[1,-39,1],[2,-82,3],[-2,-111,2],[1,-157,0],[-1,-203,2],[2,-248,1]])race.addCar(l,z,k)
  }
  race.v=view==='drive'?48:view==='track'?29:0
 }
 if(drift||view==='drive')held.add('KeyW')
 if(drift)held.add('ShiftLeft')
 reflection.refresh()
 window.shotCamera=()=>{
  const t=window.f/count
  if(view==='track'){
   const x=-3.45+.57*Math.sin(t*3.14)
   camera.position.set(x,1.27+.10*Math.cos(t*3.14),6.62)
   camera.lookAt(x+.299-.071*Math.sin(t*3.14),camera.position.y-.044,5.62)
   fov(39)
  }else if(view==='garage'||view==='front'){
   camera.position.set(-5.4,1.39,-4.67)
   camera.lookAt(0,.62,0);fov(29)
  }
 }
 window.nextShot=i=>{
  window.f=i
  if(view==='duel')versus.startAt=performance.now()-(i+1)*1000/30
  if(drift){
   if(i===74){held.add('Space');held.add('KeyD')}
   if(i===87){held.delete('KeyD');held.add('KeyA')}
   if(i===105){held.delete('KeyA');held.delete('Space')}
  }
  frame(previous+1000/30)
  if(race.crashed)throw Error('collision during capture')
  return renderer.domElement.toDataURL('image/jpeg',.96).split(',')[1]
 }
}
`
const code=read('src/game.js').replace(' climate.update(r.distance,clock',' window.shotCamera?.(); climate.update(r.distance,clock').replace('viewFilter.update(camera,!r.crashed','viewFilter.update(camera,false')+capture
const built=await build({stdin:{contents:code,resolveDir:process.cwd()+'/src'},bundle:true,write:false})
mkdirSync('.test',{recursive:true})
const html=read('src/page.html').replace('/*js*/',()=>built.outputFiles[0].text)
writeFileSync('.test/film.html',html)
const browser=await chromium.launch({channel:'chrome',headless:true,args:['--enable-unsafe-swiftshader']})
try{
 const page=await browser.newPage({viewport:{width:1600,height:900}})
 const errors=[]
 page.on('pageerror',e=>errors.push(e.message))
 page.on('console',m=>{if(m.type()==='error')errors.push(m.text())})
 await page.addInitScript(()=>{window.requestAnimationFrame=()=>0;let s=548;Math.random=()=>((s=Math.imul(s,1664525)+1013904223)>>>0)/4294967296})
 await page.goto(pathToFileURL('.test/film.html').href)
 for(const [name,shot] of Object.entries(shots)){
  if(process.argv.length>2&&!process.argv.slice(2).includes(name))continue
  const base='docs/assets/'+name,frames=process.env.STILLS?1:shot[4]
  await page.evaluate(s=>prepareShot(s),shot)
  const enc=frames>1?spawn('ffmpeg',['-loglevel','error','-y','-f','image2pipe','-framerate','30','-vcodec','mjpeg','-i','-','-c:v','libx264','-vf','scale=1280:720:flags=lanczos','-preset','medium','-crf','23','-maxrate','6M','-bufsize','8M','-pix_fmt','yuv420p','-movflags','+faststart','-an',base+'.mp4'],{stdio:['pipe','ignore','inherit']}):null
  for(let i=0;i<frames;i++){
   const frame=Buffer.from(await page.evaluate(i=>nextShot(i),i),'base64')
   if(i===(frames>1?({drift:86,pursuit:9,duel:66}[name]??0):0))execFileSync('ffmpeg',['-loglevel','error','-y','-i','-','-quality','94',base+'.webp'],{input:frame})
   if(enc&&!enc.stdin.write(frame))await once(enc.stdin,'drain')
   if(errors.length)throw Error(errors.join(' ').slice(0,800))
  }
  if(enc){enc.stdin.end();if((await once(enc,'close'))[0])throw Error(name)}
  console.log(name,frames)
 }
}finally{await browser.close()}
