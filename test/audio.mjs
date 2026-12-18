import {chromium} from 'playwright-core'
import {build} from 'esbuild'
import {mkdirSync,writeFileSync} from 'node:fs'
import assert from 'node:assert/strict'
const script=await build({entryPoints:['src/audio.js'],bundle:true,format:'iife',globalName:'sound',write:false})
const browser=await chromium.launch({channel:'chrome',headless:true})
try{
 const page=await browser.newPage()
 await page.addScriptTag({content:script.outputFiles[0].text})
 for(const rate of [44100,48000])for(const wreck of [false,true]){
  const result=await page.evaluate(async({rate,wreck})=>{
   const c=new OfflineAudioContext(2,rate*2,rate)
   window.AudioContext=function(){return c}
   const e=new sound.Engine(true,1)
   e.init()
   // Isolate the rain but keep the production stereo path through the limiter.
   for(const [key,loop] of Object.entries(e.loops))if(key!=='spray')loop.source.disconnect()
   const play=tunnel=>wreck?e.wreck({v:0,spinRate:0,scrape:0},2,1,tunnel):
    e.update(true,{car:{spec:{cylinders:10,redline:8740}},v:52,rpm:.6,steer:0},true,1,tunnel)
   play(0)
   const entry=c.suspend(1).then(()=>{play(1);return c.resume()})
   const buf=await c.startRendering(),l=buf.getChannelData(0),r=buf.getChannelData(1)
   await entry
   let a=0,b=0,ab=0,covered=0
   for(let i=rate/2;i<rate;i++){
    a+=l[i]*l[i];b+=r[i]*r[i];ab+=l[i]*r[i]
    covered+=l[i+rate]**2+r[i+rate]**2
   }
   return {rate,wreck,deltaDb:10*Math.log10(a/b),correlation:ab/Math.sqrt(a*b),tunnelDb:10*Math.log10(covered/(a+b))}
  },{rate,wreck})
  console.log(result)
  assert.ok(Math.abs(result.deltaDb)<.5&&Math.abs(result.correlation)<.15)
  assert.ok(result.tunnelDb< -18&&result.tunnelDb> -24)
 }
 const {pcm,peak,rms}=await page.evaluate(async()=>{
  let seed=250
  Math.random=()=>((seed=Math.imul(seed,1664525)+1013904223)>>>0)/4294967296
  const rate=24000,c=new OfflineAudioContext(2,rate*11,rate)
  window.AudioContext=function(){return c}
  const e=new sound.Engine(true,1)
  e.init()
  const spec={cylinders:10,redline:8740}
  const steps=Array.from({length:220},(_,i)=>c.suspend(i/20).then(()=>{
   const t=i/20
   if(i===0)e.event('start',10)
   if(i===46)e.event('shift',2,true)
   if(i===57)e.event('install')
   if(i===68)e.event('passby',-3,27)
   if(i===90)e.event('crash',1,{force:36})
   if(i===99)e.event('bump',-2,12)
   if(i===154)e.event('finish')
   if(i===179)e.event('retry',10)
   if(i===209)e.stop()
   if(i>=209)return c.resume()
   if(i>=90&&i<179)e.wreck({v:39*Math.exp(-(t-4.5)),spinRate:2*Math.exp(-(t-4.5)),scrape:0},(t-4.5)*.55,.2)
   else{
    const rpm=t<2.3?Math.min(1,.13+Math.max(t-.6,0)*.51):t<5?.57+(t-2.3)*.18:.13
    e.update(true,{car:{spec},v:t<5?t*9:0,rpm,steer:0,shiftTime:i>=46&&i<49?.1:0},t>.6&&t<5)
   }
   return c.resume()
  }))
  const buf=await c.startRendering()
  await Promise.all(steps)
  const l=buf.getChannelData(0),r=buf.getChannelData(1),rms=[]
  let peak=0,pcm=''
  for(let i=0;i<l.length;i++){
   for(const x of [l[i],r[i]]){
    const n=Math.round(x*32767)
    pcm+=String.fromCharCode(n&255,(n>>8)&255)
    peak=Math.max(peak,Math.abs(x))
   }
   const j=Math.floor(i/(rate/4))
   rms[j]=(rms[j]||0)+(l[i]**2+r[i]**2)*2/rate
  }
  return {pcm:btoa(pcm),peak,rms:rms.map(v=>Math.round(10*Math.log10(v+1e-12)))}
 })
 console.log({peak,rms})
 const bytes=Buffer.from(pcm,'base64'),head=Buffer.alloc(44)
 head.write('RIFF');head.writeUInt32LE(bytes.length+36,4);head.write('WAVEfmt ',8)
 head.writeUInt32LE(16,16);head.writeUInt16LE(1,20);head.writeUInt16LE(2,22)
 head.writeUInt32LE(24000,24);head.writeUInt32LE(96000,28);head.writeUInt16LE(4,32)
 head.writeUInt16LE(16,34);head.write('data',36);head.writeUInt32LE(bytes.length,40)
 mkdirSync('.test',{recursive:true})
 writeFileSync('.test/mix.wav',Buffer.concat([head,bytes]))
 assert.ok(peak>.1&&peak<1)
 for(const i of [1,7,18,19,31,36,38])assert.ok(rms[i]>-55,'unexpected silence at '+i/4)
 assert.ok(rms.at(-1)<-75,'audio still playing after stop')
}finally{await browser.close()}
