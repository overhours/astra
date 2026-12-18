import bank from './bank.js'

const limit=x=>Math.max(0,Math.min(1,x))
const vary=()=>.94+Math.random()*.12
const set=(param,x,t,fade=.042)=>param.setTargetAtTime(x,t,fade)
const ramp=(x,a,b)=>limit((x-a)/(b-a))
const motors=['idle','low','mid','load','intake']

export class Engine{
 constructor(enabled,volume=1){this.enabled=enabled;this.volume=volume}
 level(){return this.enabled?.68*this.volume**1.6:0}
 init(){
  if(!this.enabled)return
  if(this.ctx){this.ctx.resume();return}
  const ctx=this.ctx=new AudioContext()
  const master=this.master=ctx.createGain()
  master.gain.value=this.level()
  const limiter=ctx.createDynamicsCompressor()
  limiter.threshold.value=-11;limiter.ratio.value=6;limiter.knee.value=8
  limiter.attack.value=.003;limiter.release.value=.17
  master.connect(limiter);limiter.connect(ctx.destination)
  this.samples={}
  for(const [key,encoded] of Object.entries(bank)){
   const pcm=atob(encoded),buf=ctx.createBuffer(1,pcm.length/2,24000)
   const out=buf.getChannelData(0)
   for(let i=0;i<out.length;i++){
    const word=pcm.charCodeAt(i*2)+256*pcm.charCodeAt(i*2+1)
    out[i]=(word>=32768?word-65536:word)/32768
   }
   this.samples[key]=buf
  }
  const air=this.samples.air=ctx.createBuffer(1,ctx.sampleRate*4,ctx.sampleRate)
  const data=air.getChannelData(0)
  // Local RNG keeps the audio bed independent of traffic generation.
  let seed=485
  // Independent drops in each ear with the same total power as a mono pan.
  const rain=this.samples.rain=ctx.createBuffer(2,data.length,ctx.sampleRate)
  for(const channel of [data,rain.getChannelData(0),rain.getChannelData(1)]){
   const scale=channel===data?1:Math.SQRT1_2
   for(let i=0;i<channel.length;i++){
    seed=(Math.imul(seed,1664525)+1013904223)>>>0
    channel[i]=(seed/2147483648-1)*scale
   }
  }
  // Short, inharmonic metal ring for installations.
  const ring=this.samples.coin=ctx.createBuffer(1,Math.floor(ctx.sampleRate*.34),ctx.sampleRate)
  const samples=ring.getChannelData(0)
  for(let i=0;i<samples.length;i++){
   const t=i/ctx.sampleRate,phase=t*Math.PI*2*830.61
   samples[i]=Math.sin(phase)*Math.exp(-14*t)*.56+Math.sin(phase*2.015)*Math.exp(-24*t)*.28+Math.sin(phase*3.69)*Math.exp(-53*t)*.15
  }
  this.shots=new Set()
  this.loops={}
  for(const name of motors)this.loop(name,name,'lowpass',2300,name==='intake'?-.32:.08)
  this.loop('tyres','rubber','lowpass',3700,0)
  this.loop('wind','air','lowpass',510,-.53)
  this.loop('road','air','lowpass',167,.45)
  this.loop('spray','rain','bandpass',3200,0)
  this.loop('turbo','air','bandpass',1450,-.24)
  this.loop('hiss','air','bandpass',4300,.36)
  // Short, dark tunnel return. Feed it from engine and road only.
  const echo=ctx.createDelay(.3),tone=ctx.createBiquadFilter(),send=this.echo=ctx.createGain()
  echo.delayTime.value=.108;tone.frequency.value=1470;send.gain.value=0
  for(const key of [...motors,'road'])this.loops[key].gain.connect(echo)
  echo.connect(tone);tone.connect(send);send.connect(master)
 }
 loop(key,sample,type,hz,pan){
  const c=this.ctx,source=c.createBufferSource(),filter=c.createBiquadFilter()
  const gain=c.createGain(),stereo=c.createStereoPanner()
  source.buffer=this.samples[sample];source.loop=true
  filter.type=type;filter.frequency.value=hz;filter.Q.value=.62
  gain.gain.value=0;stereo.pan.value=pan
  source.connect(filter);filter.connect(gain);gain.connect(stereo);stereo.connect(this.master)
  source.start(0,sample==='air'?Math.abs(pan)*3:0)
  this.loops[key]={source,gain,filter,stereo}
 }
 mix(key,vol,rate=1,hz,fade=.045,pan){
  const {source,gain,filter,stereo}=this.loops[key],t=this.ctx.currentTime
  set(gain.gain,vol,t,fade)
  set(source.playbackRate,rate,t,.035)
  if(hz)set(filter.frequency,hz,t)
  if(pan!==undefined)set(stereo.pan,pan,t)
 }
 toggle(){
  this.enabled=!this.enabled
  if(this.enabled)this.init()
  else this.stop()
  if(this.ctx)set(this.master.gain,this.level(),this.ctx.currentTime,.016)
 }
 setVolume(v){
  this.volume=v
  if(this.ctx)set(this.master.gain,this.level(),this.ctx.currentTime)
 }
 stop(){
  if(!this.ctx)return
  this.update(false)
  const t=this.ctx.currentTime
  for(const {node,amp} of this.shots){
   amp.cancelAndHoldAtTime(t)
   amp.linearRampToValueAtTime(0,t+.023)
   node.stop(t+.026)
  }
  this.shots.clear()
 }
 // All one-shots have their own start time, position and release. A new run
 // cancels pending aftershocks as well as the sounds already playing.
 play(name,vol,rate=1,pan=0,delay=0,duration=Infinity,hz=10000,attack=.003){
  const c=this.ctx,node=c.createBufferSource(),stereo=c.createStereoPanner()
  const filter=c.createBiquadFilter(),gain=c.createGain(),amp=gain.gain
  node.buffer=this.samples[name];node.playbackRate.value=rate
  const t=c.currentTime+delay,len=Math.min(duration,node.buffer.duration/rate)
  filter.frequency.value=hz;stereo.pan.value=Math.max(-1,Math.min(1,pan))
  amp.value=0;amp.setValueAtTime(0,t)
  amp.linearRampToValueAtTime(vol,t+Math.min(attack,len*.42))
  amp.setValueAtTime(vol,t+len*.54);amp.linearRampToValueAtTime(0,t+len)
  node.connect(filter);filter.connect(gain);gain.connect(stereo);stereo.connect(this.master)
  const shot={node,amp}
  this.shots.add(shot)
  node.onended=()=>this.shots.delete(shot)
  node.start(t,name==='air'?Math.random():0);node.stop(t+len)
  return node
 }
 event(type,a,b){
  if(!this.ctx||!this.enabled)return
  const p=(...args)=>this.play(...args)
  if(type==='install'){
   p('latch',.37,.84)
   p('coin',.22,1.26,0,.09)
   p('coin',.19,1.888,0,.154)
  }else if(type==='crash'){
   const k=.29+.71*limit((b?.force||10)/34),side=a*.56
   this.stop()
   p('metal',1.23*k,.63*vary(),side)
   p('crumple',.72*k,.88*vary(),side*.35,.012)
   p('snap',.83*k,.74*vary(),side,.044)
   p('thud',1.03*k,.55,0,.074)
   // Reflections off the opposite wall arrive later, with the top end rolled off.
   p('metal',.28*k,.54,-side,.137,.9,930)
   p('crumple',.21*k,.63,-side,.223,1.6,740)
   if(k>.48)p('glass',.76*k,.92*vary(),-side,.082)
   p('rattle',.55*k,.69*vary(),-side,.29)
   for(let i=0;i<4;i++)p('chips',k*.36/(1+i*.65),.78+Math.random()*.56,Math.random()*1.8-.9,.37+i*.39+Math.random()*.12)
  }else if(type==='bump'){
   const v=limit(b/24)
   p('metal',.72*v,vary(),a/4);p('snap',.46*v,.76*vary(),a/4,.057)
  }else if(type==='escape'){
   p('air',.22,1.14,0,0,1.36)
   p('coin',.26,1.18,-.18,.08)
   p('coin',.24,1.77,.18,.21)
   p('coin',.2,2.36,0,.35)
  }else if(type==='capture'){
   p('thud',.69,.58)
   p('latch',.41,.83,.1,.26)
   p('latch',.22,1.18,-.1,.38)
  }else if(type==='finish'){
   // A low panel thump on the title, then the last little pieces settling.
   p('thud',.63,.48,0,.025)
   p('metal',.29,.39,-.13,.033,1.2,365)
   // A distant car recedes behind the results, leaving the wreck to cool.
   const traffic=p('mid',.18,.96,-.54,.28,2.08,540,.67)
   traffic.playbackRate.exponentialRampToValueAtTime(.61,this.ctx.currentTime+1.98)
   p('air',.22,1,-.4,.22,2.36,480,.79)
   p('rattle',.18,.69,.44,.18)
   p('chips',.09,.83,-.53,.66)
   p('latch',.11,.75,-.28,1.03,.18,2150)
  }else if(type==='start'||type==='retry'){
   this.stop()
   const retry=type==='retry'
   if(retry)p('air',.22,1,-.25,0,.26,810,.11)
   p('latch',.28,1.13,-.31,0,.16)
   p('ignition',.32,1.25,.18,.044,.29)
   const pitch=a===8?.72:a===6?.96:.84
   const rev=p('blip',retry?.38:.32,pitch,.05,.14,.74,3000,.09)
   const t=this.ctx.currentTime
   rev.playbackRate.setValueAtTime(pitch,t+.36)
   rev.playbackRate.exponentialRampToValueAtTime(pitch*.85,t+.87)
   if(retry){
    const exhaust=p('mid',.38,.81*pitch,-.19,.07,.85,1250,.22)
    exhaust.playbackRate.exponentialRampToValueAtTime(1.18*pitch,t+.39)
    exhaust.playbackRate.exponentialRampToValueAtTime(.83*pitch,t+.92)
   }
  }else if(type==='passby'){
   const v=limit(b/35)*limit(3.85/Math.abs(a)),pan=a/4
   const node=p('mid',v*.39,1.22,pan,0,.61,1750,.15)
   node.playbackRate.exponentialRampToValueAtTime(.73,this.ctx.currentTime+.45)
   p('air',v*.41,1,pan,0,.57,1020,.17)
  }else if(type==='near'||type==='driftPass'){
   p('air',.16,1,0,0,.3,1700,.05)
  }else if(type==='shift'){
   p('latch',.23,.78*vary(),-.2,0,.14,2300)
   p('metal',.15,.84,.11,.027,.13,1050)
   if(b)p('snap',.19,.75*vary(),.24,.09,.17,1750)
   else p('blip',.26,1.14,0,0,.22,1950,.03)
  }else if(type==='boost')p('air',.34,1,0,0,.45,1450,.08)
  else if(type==='click')p('latch',.18,1.46*vary(),0,0,.083,3400)
 }
 wreck(r,time,rain,tunnel=0){
  if(!this.ctx||!this.enabled)return
  const slide=limit(r.v/21),steam=limit(time*1.5)*Math.exp(-time*.19)
  this.mix('tyres',slide*(.096+.21*limit(Math.abs(r.spinRate)))*Math.exp(-time*.53)*(1-.45*rain),.62+.29*slide,2250,.095)
  this.mix('road',slide*.38,1,160+220*slide)
  this.mix('hiss',.043*steam+.21*slide*Math.abs(r.scrape),1,r.scrape?1720:3650,.12)
  this.mix('spray',rain*.047*(1-.91*tunnel),1,2100)
  this.mix('idle',.33*Math.exp(-time*2.9),.64+.65*slide,710)
 }
 // A filtered two-horn wail. Share the engine master so pause, volume
 // changes and the global mute switch also apply to the siren.
 patrolAudio(chase,elapsed){
  if(!chase&&!this.siren)return
  const ctx=this.ctx,t=ctx.currentTime
  if(!this.siren){
   const gain=ctx.createGain(),filter=ctx.createBiquadFilter()
   gain.gain.value=0;filter.frequency.value=1850
   filter.connect(gain);gain.connect(this.master)
   const horns=[1,1.013].map(ratio=>{
    const osc=ctx.createOscillator()
    osc.type='triangle';osc.detune.value=Math.log2(ratio)*1200
    osc.connect(filter);osc.start()
    return osc
   })
   this.siren={gain,horns}
  }
  const {gain,horns}=this.siren
  if(!chase){set(gain.gain,0,t,.025);return}
  const proximity=1-limit(chase.gap/170)
  const hz=855-301*Math.cos(elapsed*2.95)+26*Math.sin(elapsed*7)
  for(const horn of horns)set(horn.frequency,hz,t,.035)
  set(gain.gain,.009+.063*proximity**2,t,.11)
 }
 update(active,state,gas,rain=0,tunnel=0,chase=null){
  if(!this.ctx)return
  const t=this.ctx.currentTime
  this.patrolAudio(active&&this.enabled?chase:null,state?.elapsed)
  if(!active){
   for(const l of Object.values(this.loops))set(l.gain.gain,0,t,.019)
   set(this.echo.gain,0,t,.017)
   return
  }
  if(!this.enabled)return
  const {v,rpm,boost,braking,steer,shiftTime}=state
  const {cylinders,redline}=state.car.spec
  const throttle=(gas||boost)&&!braking,load=throttle?1:.35
  const rev=limit((rpm-.13)/.87),speed=limit(v/110)
  const pitch=(redline/8740)**.65
  const drive=(shiftTime>0?.32:1)*(boost?1.14:1)
  const open=throttle?1:.51,fade=shiftTime>0?.014:.052
  // Crossfade overlapping RPM bands. Keep exhaust weight on lift-off while
  // the much brighter induction layer follows the throttle butterflies.
  this.mix('idle',.45*(1-ramp(rev,.02,.31))*drive,.93+rev*2.75,1200,fade)
  this.mix('low',(.09+.61*ramp(rev,0,.22))*(1-.78*ramp(rev,.32,.85))*drive*(cylinders===8?1.22:1),pitch*(.68+1.6*rev),open*1900,fade)
  this.mix('mid',(.47+.32*load)*ramp(rev,.1,.47)*drive,pitch*(.54+rev*1.04),open*2400,fade)
  this.mix('load',.59*load*ramp(rev,.32,.79)*drive,pitch*(.38+.741*rev),open*4450,fade)
  this.mix('intake',(cylinders===6?.62:.41)*load*ramp(rev,.22,.78)*drive,pitch*(.51+rev*.964),open*3900,fade)
  this.mix('wind',.59*speed**1.47,1,360+speed*1110)
  this.mix('road',.64*Math.sqrt(speed),1,124+speed*156)
  // Match the residual tyre mist under cover while the road stays wet.
  this.mix('spray',rain*(.034+.15*speed)*(1-.91*tunnel),1,2450)
  this.mix('turbo',boost?.19:0,1,1180+rev*1300)
  const slip=state.drifting?limit(.38+Math.abs(state.slipAngle)*1.25):limit(v/17)*Math.max(braking?.7:0,ramp(Math.abs(steer),.57,1)*limit(v/43))
  this.mix('tyres',slip*(.36-.15*rain),.78+.26*speed,3600,.058,steer*.38)
  set(this.echo.gain,tunnel*.33,t,.1)
 }
}
