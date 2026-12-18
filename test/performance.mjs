// Run after test/studio.mjs. Reports application frame times, including GPU flush.
import {chromium} from 'playwright-core'
import {pathToFileURL} from 'node:url'
const browser=await chromium.launch({channel:'chrome',headless:true,args:['--enable-unsafe-swiftshader','--disable-background-timer-throttling']})
try{
const w=+process.env.W||1920,h=+process.env.H||1080
const page=await browser.newPage({viewport:{width:w,height:h}})
page.on('pageerror',e=>console.log('ERROR',String(e)))
page.on('console',e=>{if(e.type()==='error')console.log(e.text().slice(0,810))})
await page.addInitScript(()=>{
 const request=window.requestAnimationFrame
 window.requestAnimationFrame=fn=>{
  if(fn.name!=='frame')return request(fn)
 }
})
await page.goto(pathToFileURL('.test/lab.html').href)
console.log('W',w,'H',h)
for (let p of JSON.parse(process.env.PERF||'[[2,"dry",2],[2,"wet",2],[2,"rain",3],[1,"dry",1],[0,"dry",0]]')){
 const output=await page.evaluate(async ([q,weather,reflections])=>{
  const {renderer,frame,race}=lab
  lab.draw(114,{quality:q,weather,light:weather==='dry'?'sunset':'night',reflections})
  const gl=renderer.getContext()
  const gpu=gl.getParameter(gl.getExtension('WEBGL_debug_renderer_info').UNMASKED_RENDERER_WEBGL)
  renderer.info.autoReset=false
  let draws=0,tris=0,times=[]
  const read=new Uint8Array(4)
  let time=performance.now()
  for(let i=0;i<128;i++){
   renderer.info.reset()
   const begin=performance.now()
   race.v=54;race.crashed=false;race.traffic.forEach(o=>{if(o.active&&o.lane===0)o.active=false})
   frame(time+=16.667)
   gl.readPixels(2,2,1,1,gl.RGBA,gl.UNSIGNED_BYTE,read)
   if(i>=18){
    times.push(performance.now()-begin)
    draws+=renderer.info.render.calls
    tris+=renderer.info.render.triangles
   }
  }
  times.sort((a,b)=>a-b)
  return {gpu,ms:[times[55],times[101],times[times.length-1]].map(n=>n.toFixed(1)),calls:Math.round(draws/times.length),triangles:Math.round(tris/times.length)}
 },p)
 console.log(p,output)
}
// The first crash can stall on effects the driver hasn't seen yet. Measure
// the whole impact frame including the GPU, then compare two quick retries.
console.log('Impacts',await page.evaluate(()=>{
 const {renderer,race,frame}=lab,gl=renderer.getContext(),pixel=new Uint8Array(4)
 let time=performance.now()
 function tick(){
  const start=performance.now()
  frame(time+=1000/60)
  gl.readPixels(2,2,1,1,gl.RGBA,gl.UNSIGNED_BYTE,pixel)
  return +(performance.now()-start).toFixed(1)
 }
 return Array.from({length:3},()=>{
  lab.begin()
  lab.draw(112,{velocity:65,quality:2,light:'sunset',weather:'dry',view:0})
  race.spawnAt=Infinity
  for(let i=0;i<40;i++)tick()
  const before=renderer.info.programs.length
  const target=race.addCar(0,-4.5,0)
  target.speed=target.desired=target.cruise=17;target.x=.5
  const hit=tick()
  if(!race.crashed)throw Error('Missed the test collision')
  const next=Array.from({length:24},tick)
  return {hitMs:hit,followingMaxMs:Math.max(...next),newPrograms:renderer.info.programs.length-before}
 })
}))
}finally{await browser.close()}
