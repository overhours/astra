import {fleet} from './catalogue.js'
export const LANE=3.84,MAX_SPEED=fleet[0].boostMax
export const NITRO_RESTART=.18
// Scale launch and grip relative to the Vesper R. Speed limits are absolute.
const base=fleet[0]
export function tuning(spec){
 return {spec,limits:spec.gears,top:spec.boostMax,cruise:spec.max,
  launch:spec.launch/base.launch,boost:spec.hp/base.hp,aero:spec.aero/base.aero,
  brakes:spec.brakes/base.brakes,grip:spec.handling,roll:1/spec.stability}
}
const clamp=(x,a=0,b=1)=>Math.max(a,Math.min(b,x))
const smooth=(x,y,k,dt)=>x+(y-x)*(1-Math.exp(-k*dt))
export const types=[
 {w:1.91,l:4.75,speed:25}, // saloon
 {w:2.02,l:4.91,speed:22}, // SUV
 {w:2.01,l:4.44,speed:31}, // coupe
 {w:2.49,l:9.65,speed:18} // box truck
]
const colours=['#bfc1cb','#303347','#ffe2bc','#c2834f','#265797','#292532','#fbc24a','#d4e2ec','#31929a','#793445']
// Density, signalling and recovery change by mode. Physics and safe lane reservations stay shared.
export const difficulties={
 easy:{name:'Easy',spacing:1.46,ramp:8100,pairs:.42,merge:.085,warning:1.18,recovery:1.36,combo:6},
 normal:{name:'Normal',spacing:1,ramp:5200,pairs:1,merge:.215,warning:.68,recovery:1,combo:4.5},
 hard:{name:'Hard',spacing:.76,ramp:3300,pairs:1.46,merge:.36,warning:.54,recovery:.77,combo:3.2}
}
const lowerBound=(cars,o)=>{
 let a=0,b=cars.length
 while(a<b){const m=a+b>>1;if(cars[m].o<o)a=m+1;else b=m}
 return a
}
// Light traffic for a race of the given length: one car per lane every 140–380 m, right lanes slower.
export function schedule(seed,length){
 let s=seed>>>0||1
 const r=()=>(s=Math.imul(s^s>>>15,1|s)+0x6d2b79f5>>>0,((s^s>>>13)>>>0)/4294967296)
 return [-2,-1,0,1,2].map(lane=>{
  const speed=27-lane*2.2,cars=[]
  // Cover the road from the grid to well past the finish line, wherever the cars have moved by then.
  for(let o=70+r()*180;o<length+3000;o+=140+r()*240){
   const n=r()
   cars.push({o,type:lane>0&&n>.8?3:n<.35?0:n<.65?1:2,color:colours[Math.floor(r()*colours.length)]})
  }
  return {lane,speed,cars}
 })
}
export class Race{
 constructor(random=Math.random){
  this.random=random
  this.car=tuning(base)
  this.difficulty=difficulties.normal
  this.traffic=Array.from({length:32},()=>({active:false}))
  this.reset()
 }
 setCar(id,spec=fleet[id]){this.car=tuning(spec)}
 reset(mode,drift=this.driftMode??false,versus=null){
  this.driftMode=drift
  // A head-to-head race: both players compute the same traffic from a shared seed and clock.
  this.versus=versus&&{...versus,lanes:schedule(versus.seed,versus.length)}
  this.finished=0;this.ghost=0
  this.slipAngle=0;this.slipRate=0;this.bodyYaw=0;this.drifting=false
  this.stylePoints=0;this.slideMetres=0;this.driftPasses=0;this.precision=0
  if(mode!==undefined)this.difficulty=Object.hasOwn(difficulties,mode)?difficulties[mode]:difficulties.normal
  Object.assign(this,{x:0,v:0,vx:0,steer:0,heading:0,yawRate:0,slide:0,rollRate:0,roll:0,pitch:0,accel:0,gear:1,rpm:0,shiftTime:0,boost:false,nitro:1,nitroLock:false,
   braking:false,hit:null,wx:0,spin:0,spinRate:0,elapsed:0,distance:0,points:0,bonus:0,passes:0,near:0,combo:0,bestCombo:0,comboLeft:0,peak:0,survived:0,finishDistance:0,scrape:0,crashed:false,impactSide:0,trafficTick:0,spawnAt:0})
  this.traffic.forEach(c=>c.active=false)
  if(this.versus){this.x=versus.x??0;return}
  const grid=[[-1,-19,0],[1,-33,1],[-2,-64,2],[2,-94,3],[0,-126,1],[-1,-167,3],[2,-189,0],[-2,-224,1],[1,-254,0]]
  for(let [lane,z,type] of grid){
    const start=z*this.difficulty.spacing
    if(start< -280)continue
    const c=this.addCar(lane,start,type)
    c.cooldown+=4
    if(z> -43)c.speed=c.desired=c.cruise=lane<0?20.5:22.4
  }
 }
 addCar(lane,z,type){
  const c=this.traffic.find(c=>!c.active)
  if(!c)return
  const style=types[type]
  const cruise=style.speed+this.random()*6-lane*.91
  Object.assign(c,{active:true,police:false,lane,target:lane,x:lane*LANE,z,type,...style,
   color:colours[Math.floor(this.random()*colours.length)],speed:cruise,desired:cruise,cruise,
   cooldown:.89+this.random()*2.1,change:0,duration:0,intent:0,indicator:0,signalAt:0,turn:0,
   driftGap:Infinity,closest:99,passed:false,sounded:false,braking:false,wx:0,bumped:0})
  return c
 }
 spawn(){
  const difficulty=clamp(this.distance/this.difficulty.ramp*.65+this.v/240)
  const r=this.random
  const lane=Math.floor(r()*5)-2
  let z=-286
  for(const c of this.traffic){
   if(!c.active)continue
   if(c.z<z+11 || (c.target===lane&&c.z<z+39))return
  }
  const n=r()
  this.addCar(lane,z,n<.27?0:n<.57?1:n<.85?2:3)
  if(r()<(.19+difficulty*.27)*this.difficulty.pairs){
   const l=(lane+2+1+Math.floor(r()*4))%5-2
   if(!this.traffic.some(c=>c.active&&c.target===l&&c.z<z+41))
    this.addCar(l,z-3,r()<.55?0:1)
  }
  this.spawnAt=this.distance+(43-22*difficulty+r()*18)*this.difficulty.spacing
 }
 safe(c,lane){
  if(Math.abs(lane)>2)return false
  // Reserve both lanes for the full duration of a merge, including the indicator phase.
  if(Math.abs(this.x-lane*LANE)<3.1 && Math.abs(c.z-3)<18+Math.max(0,this.v-c.speed)*1.33)return false
  return !this.traffic.some(o=>o.active&&o!==c&&(o.target===lane||o.lane===lane)
    && (Math.abs(c.z-o.z)<24||Math.abs(c.z-o.z+(o.speed-c.speed)*2.5)<22))
 }
 driveAI(c){
  let speed=c.cruise
  for(const o of this.traffic){
   if(o===c||!o.active||o.z>=c.z)continue
   if(o.lane!==c.target&&o.target!==c.target&&o.lane!==c.lane&&o.target!==c.lane)continue
   const gap=c.z-o.z-(c.l+o.l)*.5
   speed=Math.min(speed,Math.max(0,o.speed+(gap-10)*.61))
  }
  if(!c.duration&&!c.intent&&c.cooldown<=0&&c.z< -49&&c.z> -221){
   // Patrols try to cover the driver's lane, with the same signalling,
   // closing-speed checks and abort rules as every other lane change.
   const dir=c.police?Math.sign(Math.round(this.x/LANE)-c.lane):this.random()>.5?1:-1
   if(c.police?dir!==0:speed<c.cruise-1||this.random()<this.difficulty.merge)for(const d of c.police?[dir]:[dir,-dir]){
    if(!this.safe(c,c.lane+d))continue
    c.target=c.lane+d;c.intent=this.difficulty.warning
    c.indicator=d;c.signalAt=this.elapsed;break
   }
   c.cooldown=.93
  }
  c.desired=speed
  c.braking=speed<c.speed-1
 }
 advanceCar(c,dt,think,emit){
  if(think||c.desired===undefined)this.driveAI(c)
  c.speed+=clamp(c.desired-c.speed,-6*dt,2*dt)
  // Cars already behind the player yield if the player slows in their lane.
  const headway=c.z-2.15-c.l*.5
  if(headway>0&&Math.abs(c.x-this.x)<1.18+c.w*.5&&c.speed>this.v){
   c.speed=Math.min(c.speed,this.v+Math.max(0,headway-1)*.84)
   if(headway<5)c.braking=true
  }
  c.cooldown-=dt
  if(c.intent>0){
   c.intent=Math.max(0,c.intent-dt)
   if(!c.intent){
    if(this.safe(c,c.target)){
     c.duration=1.95+this.random()*.88;c.change=0
    }else{c.target=c.lane;c.indicator=0}
   }
  }
  if(c.duration){
   c.change=clamp(c.change+dt/c.duration)
   const t=c.change
   c.x=LANE*(c.lane+(c.target-c.lane)*t*t*(3-2*t))
   c.turn=-(c.target-c.lane)*LANE*6*t*(1-t)/c.duration/Math.max(7,c.speed)
   if(t===1){c.lane=c.target;c.duration=0;c.cooldown=7+this.random()*8;c.indicator=0}
  }
  const dv=this.v-c.speed
  c.z+=dv*dt
  if(c.z>19||c.z< -335){c.active=false;return}
  const dx=Math.abs(c.x-this.x)
  let halfLength=2.12+c.l*.48,halfWidth=.922+c.w*.474
  let edge=dx-halfWidth
  if(this.driftMode){
   // Project the rotated chassis and the traffic box onto both sets of axes.
   const sin=Math.sin(this.bodyYaw),cos=Math.cos(this.bodyYaw),s=Math.abs(sin),h=Math.abs(cos)
   const u=this.car.spec.width*.46,l=this.car.spec.length*.45,w=c.w*.474,d=c.l*.48
   halfLength=l*h+u*s+d
   const x=c.x-this.x
   edge=Math.max(dx-u*h-l*s-w,Math.abs(x*cos-c.z*sin)-u-w*h-d*s,Math.abs(x*sin+c.z*cos)-l-w*s-d*h)
   if(c.z< -halfLength)c.driftGap=Infinity
   if(this.drifting&&dv>3&&Math.abs(c.z)<halfLength*.86)c.driftGap=Math.min(c.driftGap,Math.max(0,edge))
  }
  if(Math.abs(c.z)<halfLength){
   c.closest=Math.min(c.closest,edge)
   const corner=clamp(Math.abs(c.z)-halfLength+.65)*.42
   if(edge< -corner){
    this.hit=c;this.crash(c.x-this.x,emit);return
   }
  }
  if(c.z< -halfLength)c.closest=99
  if(c.z> -6&&c.z<3&&!c.sounded&&dv>3){
   c.sounded=true
   if(dx<8)emit('passby',c.x-this.x,dv)
  }
  if(c.z>halfLength&&!c.passed&&dv>0){
   c.passed=true
   this.passes++
   if(this.driftMode){
    // Remember the slide at closest approach, even if the driver straightens before clearing the bumper.
    if(c.driftGap>2.4)return
    const tight=c.driftGap<.85
    this.driftPasses++
    this.combo=Math.min(10,this.combo+1)
    this.comboLeft=this.difficulty.combo
    this.bestCombo=Math.max(this.bestCombo,this.combo)
    const extra=tight?250*this.combo:0,reward=300*this.combo+extra
    this.bonus+=reward;this.precision+=extra
    if(tight)this.near++
    this.nitro=clamp(this.nitro+(tight?.21:.12))
    emit('driftPass',reward,this.combo,tight)
    return
   }
   if(c.closest<1.12&&this.v*3.6>=105&&dv>6){
    this.near++
    this.combo=Math.min(10,this.combo+1)
    this.comboLeft=this.difficulty.combo
    this.bestCombo=Math.max(this.bestCombo,this.combo)
    const reward=350*this.combo
    this.bonus+=reward
    this.nitro=clamp(this.nitro+.195)
    emit('near',reward,this.combo)
   }else{
    this.bonus+=100
    this.nitro=clamp(this.nitro+.045)
    emit('overtake',100)
   }
  }
 }
 crash(side,emit){
  if(this.crashed)return
  this.points=Math.floor(this.driftMode?this.stylePoints:this.distance*.74)+this.bonus
  this.crashed=true;this.impactSide=Math.sign(side)||1;this.boost=false;this.survived=this.elapsed;this.finishDistance=this.distance
  this.braking=true
  if(this.driftMode){this.spin=this.bodyYaw;this.drifting=false}
  const c=this.hit
  // Where the player was struck, relative to the player's centre, and how hard.
  const [hw,hl]=[this.car.spec.width*.5,this.car.spec.length*.5]
  let contact={x:this.impactSide*hw,z:-hl*.45,nx:-this.impactSide,nz:.35,force:Math.max(6,this.v*.5)}
  if(c){
   const lateral=hw+c.w*.5-Math.abs(c.x-this.x)<hl+c.l*.5-Math.abs(c.z)
   if(lateral){
    contact={x:this.impactSide*hw,z:clamp(c.z,-hl,hl),nx:-this.impactSide,nz:0,
     force:Math.max(4,Math.abs(this.vx)+Math.abs(this.v-c.speed)*.18)}
   }else{
    const direction=Math.sign(c.z)||-1
    contact={x:clamp(c.x-this.x,-hw,hw),z:direction*hl,nx:0,nz:-direction,force:Math.max(4,Math.abs(this.v-c.speed))}
    // Momentum exchange with low restitution. A truck takes much less of the impulse.
    const mass=[1.08,1.45,.96,4.6][c.type]
    const impulse=(this.v-c.speed)*1.12/(1+mass)
    c.speed=Math.max(0,c.speed+impulse)
    this.v=Math.max(0,this.v-mass*impulse)
   }
   c.turn=this.impactSide*.21;c.braking=true;c.indicator=0;c.duration=0;c.wx=this.impactSide*1.2
  }
  // Offset strikes turn the car. A centred nose impact mainly compresses the suspension.
  const arm=(contact.z*contact.nx-contact.x*contact.nz)/hl
  this.severity=clamp(contact.force/32,.13,1)
  this.kick=contact.nz
  this.spinRate=clamp(arm*(1.2+5.6*this.severity)-this.yawRate*.35,-4.7,4.7)
  this.wx=clamp(this.vx*.24+contact.nx*(1.8+4*this.severity)-contact.x*this.severity,-6,6)
  if(c)c.wx=-this.wx*(c.type===3?.16:.64)
  emit('crash',this.impactSide,contact)
 }
 // Race traffic is a pure function of the seed and race clock, so both players see the same cars.
 // Cars keep their lane at a fixed speed. Only the player can hit them.
 shareTraffic(emit=()=>{}){
  const t=this.elapsed,d=this.distance,seen=new Set()
  this.versus.lanes.forEach((lane,i)=>{
   const shift=lane.speed*t
   // Offsets are sorted. Visit only the cars between 25 m behind and 320 m ahead.
   let k=lowerBound(lane.cars,d-25-shift)
   for(;k<lane.cars.length&&lane.cars[k].o+shift<=d+320;k++){
    const car=lane.cars[k],id=i*100000+k
    seen.add(id)
    let c=this.traffic.find(c=>c.active&&c.id===id)
    if(!c){
     c=this.traffic.find(c=>!c.active)
     if(!c)continue
     Object.assign(c,{active:true,police:false,id,lane:lane.lane,target:lane.lane,x:lane.lane*LANE,type:car.type,...types[car.type],
      color:car.color,speed:lane.speed,turn:0,indicator:0,braking:false,wx:0,bumped:0,duration:0,passed:false,sounded:false,closest:99})
    }
    c.z=d-car.o-shift
    if(c.z>3)continue
    const dx=Math.abs(c.x-this.x),halfLength=2.12+c.l*.48,edge=dx-.922-c.w*.474
    if(Math.abs(c.z)<halfLength&&edge< -clamp(Math.abs(c.z)-halfLength+.65)*.42){
     // A ghost stays one until it is clear of the car it is passing through.
     if(this.ghost){this.ghost=Math.max(this.ghost,.25);continue}
     this.hit=c;this.crash(c.x-this.x,emit);return
    }
    if(this.ghost)continue
    if(c.z> -6&&!c.sounded&&this.v-c.speed>3){c.sounded=true;if(dx<8)emit('passby',c.x-this.x,this.v-c.speed)}
   }
  })
  for(const c of this.traffic)if(c.active&&!seen.has(c.id))c.active=false
 }
 // Back on the road after a wreck: straight, in the clearest lane, briefly passing through traffic.
 respawn(){
  const blocked=lane=>this.traffic.some(c=>c.active&&c.lane===lane&&c.z> -45&&c.z<12)
  const lane=[0,-1,1,-2,2].map(l=>Math.round(this.x/LANE)+l).find(l=>Math.abs(l)<=2&&!blocked(l))??0
  Object.assign(this,{crashed:false,hit:null,x:lane*LANE,v:Math.max(this.v,16),vx:0,wx:0,heading:0,yawRate:0,spin:0,spinRate:0,
   slipAngle:0,slipRate:0,bodyYaw:0,roll:0,rollRate:0,steer:0,scrape:0,boost:false,ghost:2})
  // The wreck pushed cars around locally. Put them back on the shared schedule.
  this.traffic.forEach(c=>c.active=false)
 }
 // Half extents of the player's footprint, widened as the car spins.
 footprint(){
  const s=Math.abs(Math.sin(this.spin)),c=Math.abs(Math.cos(this.spin))
  const w=this.car.spec.width*.5,l=this.car.spec.length*.5
  return [c*w+s*l,s*w+c*l]
 }
 // After a crash nothing is a ghost: the player slides and spins, traffic brakes,
 // and every car is pushed out of every other car it touches.
 wreck(dt,emit=()=>{}){
  this.v=Math.max(0,this.v*Math.exp(-dt*(this.hit?.82:1.55))-dt*5.4)
  this.vx*=Math.exp(-dt*5)
  this.heading*=Math.exp(-dt*5)
  this.pitch*=Math.exp(-dt*6)
  this.roll*=Math.exp(-dt*6)
  this.wx*=Math.exp(-dt*2.2)
  this.spinRate*=Math.exp(-dt*(this.v>2?1.58:5))
  this.spin+=this.spinRate*dt
  this.x+=this.wx*dt
  // The barrier face sits where a straight car touches it at x=9.93.
  const [pw,pl]=this.footprint(),wall=9.93+this.car.spec.width*.5-pw
  this.scrape=0
  if(Math.abs(this.x)>wall){this.x=Math.sign(this.x)*wall;this.wx*=-.3;this.scrape=Math.sign(this.x)}
  this.distance+=this.v*dt
  this.elapsed+=dt
  const cars=this.traffic.filter(c=>c.active)
  for(const c of cars){
   // Drivers alongside and behind stand on the brakes.
   if(c!==this.hit&&c.z>-7&&c.speed>this.v){c.speed=Math.max(this.v,c.speed-34*dt);c.braking=true}
   c.wx*=Math.exp(-dt*3)
   c.x=clamp(c.x+c.wx*dt,-8.6,8.6)
   c.z+=(this.v-c.speed)*dt
   c.bumped=Math.max(0,c.bumped-dt)
  }
  const player={x:this.x,z:0,w:pw*2,l:pl*2,speed:this.v,wx:this.wx,bumped:1}
  const bodies=[player,...cars]
  for(let i=0;i<bodies.length;i++)for(let j=i+1;j<bodies.length;j++){
   const a=bodies[i],b=bodies[j]
   const dx=b.x-a.x,dz=b.z-a.z
   const px=(a.w+b.w)*.5-Math.abs(dx),pz=(a.l+b.l)*.5-Math.abs(dz)
   if(px<=0||pz<=0)continue
   let hit
   if(pz<px){
    // Nose to tail: separate along the road and share speed, the car in front ends up faster.
    const s=Math.sign(dz)||1,share=a===player?1:.5
    b.z+=s*pz*share;if(a!==player)a.z-=s*pz*.5
    hit=Math.abs(a.speed-b.speed)
    const mean=(a.speed+b.speed)/2
    if((b.speed-a.speed)*s>0){const rebound=Math.min(hit*.08,1.1);b.speed=Math.max(0,mean-s*rebound);a.speed=Math.max(0,mean+s*rebound)}
   }else{
    // Side to side: push apart and send both sliding away from each other.
    const s=Math.sign(dx)||1
    a.x-=s*px*.5;b.x+=s*px*.5
    hit=Math.abs(a.wx-b.wx)+1
    if((b.wx-a.wx)*s<0){
     const kick=Math.max(1.4,Math.abs(a.wx-b.wx)*.55)
     a.wx=-s*kick;b.wx=s*kick
    }
    if(a===player)this.spinRate=clamp(this.spinRate-s*clamp(dz/pl,-1,1)*Math.min(hit*.16,.85),-5,5)
    else a.turn=-s*.12
    b.turn=s*.12
   }
   b.braking=true
   if(hit>1.5&&b.bumped<=0){
    b.bumped=.4
    // For the player, report the contact point on its own box and the push direction into it.
    let contact=null
    if(a===player){
     const side=pz>=px
     const sx=Math.sign(dx)||1,sz=Math.sign(dz)||1
     contact=side?{x:sx*pw,z:clamp(dz,-pl,pl),nx:-sx,nz:0,force:hit}:{x:clamp(dx,-pw,pw),z:sz*pl,nx:0,nz:-sz,force:hit}
    }
    emit('bump',(a.x+b.x)*.5-this.x,hit,contact)
   }
  }
  this.x=player.x;this.v=Math.max(0,player.speed);this.wx=player.wx
  if(Math.abs(this.x)>wall){this.x=Math.sign(this.x)*wall;this.wx*=-.3;this.scrape=Math.sign(this.x)}
 }
 driftStep(dt,keys){
  const speed=clamp((this.v-10)/15)
  const lock=keys.handbrake&&speed>0
  const turn=this.steer,opposite=turn*this.slipAngle<-.015
  // Rear slip has its own inertia. Opposite lock catches the tail sooner than coasting.
  const aim=turn*speed*(lock ? .56 : (keys.gas||this.boost) ? .32 : .16)
  const spring=opposite?12:lock?9:Math.abs(turn)<.1?5:8
  this.slipRate+=(spring*spring*(aim-this.slipAngle)-1.7*spring*this.slipRate)*dt
  this.slipAngle=clamp(this.slipAngle+this.slipRate*dt,-.64,.64)
  const travel=Math.atan2(this.vx,Math.max(1,this.v))
  this.bodyYaw=-travel-this.slipAngle
  const angle=Math.abs(this.slipAngle)
  this.v=Math.max(0,this.v-dt*((lock?4.1:0)+angle*5.2))
  this.drifting=this.v>=20&&angle>=.14&&Math.abs(this.vx)>1
  if(this.drifting){
   const metres=this.v*dt
   this.slideMetres+=metres
   this.stylePoints+=metres*(1.6+angle*8)*(1+Math.max(0,this.combo-1)*.15)
  }
 }
 step(dt,keys,emit=()=>{}){
  if(this.crashed)return
  this.elapsed+=dt
  this.comboLeft=Math.max(0,this.comboLeft-dt)
  if(!this.comboLeft)this.combo=0
  this.braking=(keys.brake||this.driftMode&&keys.handbrake)&&this.v>0
  if(!keys.nitro||this.nitro>=NITRO_RESTART)this.nitroLock=false
  this.boost=keys.nitro&&!keys.brake&&!(this.driftMode&&keys.handbrake)&&this.nitro>0&&!this.nitroLock
  if(this.boost){
   this.nitro=clamp(this.nitro-dt*.232/(this.car.spec.nitroCapacity??1))
   if(this.nitro===0)this.nitroLock=true
  }else this.nitro=clamp(this.nitro+dt*(.015+this.v*.00032)*this.difficulty.recovery)
  let throttle=keys.gas||this.elapsed<1.4
  this.shiftTime=Math.max(0,this.shiftTime-dt)
  const v=this.v
  const car=this.car,limits=car.limits
  const drag=1.24+.00052*car.aero*v*v
  // Keep the launch curve, then sustain wheel power through the upper gears.
  const blend=clamp((v-28)/32)
  const launch=13.4*car.launch-.119*v
  const high=drag+car.launch*(9.4-6.6*(v/car.cruise)**2)
  const drive=launch+(high-launch)*blend*blend*(3-2*blend)
  const accel=this.boost?22.5*Math.sqrt(car.boost):throttle?drive:0
  let next=v+dt*(keys.brake?-24*car.brakes-drag:accel*(this.shiftTime>0?.42:1)-drag)
  // Shed excess nitro speed progressively while the driver keeps the throttle down.
  if(!this.boost&&throttle&&!keys.brake){
   next=v>car.cruise?Math.max(car.cruise,v-dt*(1.8+.58*(v-car.cruise))):Math.min(next,car.cruise)
  }
  this.v=clamp(next,0,car.top)
  if(!keys.gas&&!this.boost&&!throttle)this.v=Math.max(0,this.v-1.19*dt)
  this.accel=smooth(this.accel,(this.v-v)/dt,8,dt)
  const kph=this.v*3.6
  if((this.gear<limits.length-1&&kph>limits[this.gear])||(this.gear>1&&kph<limits[this.gear-1]-12)){
   const up=kph>limits[this.gear]
   this.gear+=up?1:-1
   this.shiftTime=.135;emit('shift',this.gear,up)
  }
  const base=this.gear===1?.13:this.gear===limits.length-1?.76:.57
  this.rpm=clamp(base+(1-base)*(kph-limits[this.gear-1])/(limits[this.gear]-limits[this.gear-1]),.12,1)
  this.peak=Math.max(this.peak,this.v)
  const axis=(keys.right?1:0)-(keys.left?1:0)
  // The wheel winds on gradually, unwinds a little faster, and snaps across when reversing.
  this.steer=smooth(this.steer,axis,!axis?26:this.steer*axis<0?18:8.5,dt)
  // The nose turns first (a damped spring on heading), then the tyres carry the body sideways.
  const reach=Math.min(8.25,4.89+v*.055)*car.grip*clamp(v/5)
  // A real car only turns as it rolls, so at walking pace the nose can't swing far or fast.
  const lock=.2+.16*clamp(v/16)
  const aim=Math.asin(clamp(this.steer*reach/Math.max(v,1),-lock,lock))
  const w=22*Math.sqrt(car.grip)/(1+v*.0025)*(.45+.55*clamp(v/14))
  this.yawRate+=(w*w*(aim-this.heading)-1.56*w*this.yawRate)*dt
  this.heading+=this.yawRate*dt
  const vx=this.vx
  const grip=this.driftMode?8.5-4.5*clamp(Math.abs(this.slipAngle)*2):24
  this.vx=smooth(vx,v*Math.sin(this.heading),grip*car.grip,dt)
  if(this.driftMode)this.driftStep(dt,keys)
  this.slide=smooth(this.slide,(this.vx-vx)/dt,14,dt)
  this.x+=this.vx*dt
  // Body roll is an underdamped spring fed by steering load and sideways acceleration, so it rocks on release.
  const lean=-.052*car.roll*clamp(v/19)*(.55*this.steer+.6*clamp(this.slide/40,-1,1))
  this.rollRate+=(90*(lean-this.roll)-8.5*this.rollRate)*dt
  this.roll+=this.rollRate*dt
  this.pitch=smooth(this.pitch,this.accel*.00161,9,dt)
  this.distance+=this.v*dt
  const flank=this.driftMode?(Math.abs(Math.sin(this.bodyYaw))*car.spec.length+(Math.abs(Math.cos(this.bodyYaw))-1)*car.spec.width)*.5:0
  if(Math.abs(this.x)+flank>9.93){this.crash(this.x,emit);return}
  if(this.versus){
   this.ghost=Math.max(0,this.ghost-dt)
   if(!this.finished&&this.distance>=this.versus.length)this.finished=this.elapsed
   this.shareTraffic(emit)
   return
  }
  this.trafficTick-=dt
  const think=this.trafficTick<=0
  if(think)this.trafficTick=.15
  // If the player idles, outgoing traffic can leave an empty highway.
  if(this.distance>=this.spawnAt||(think&&Number.isFinite(this.spawnAt)&&!this.traffic.some(c=>c.active&&c.z<0)))this.spawn()
  for(const c of this.traffic)if(c.active&&!this.crashed)this.advanceCar(c,dt,think,emit)
  this.points=Math.floor(this.driftMode?this.stylePoints:this.distance*.74)+this.bonus
 }
}
