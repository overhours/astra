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
}finally{await browser.close()}
