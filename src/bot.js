import {Race,LANE} from './race.js'

// pace caps speed as a share of the car's cruising speed (above 1 it boosts past it), look is how
// far ahead it reads traffic (m), react is how often it rethinks (s), brake is the deceleration it
// counts on (m/s², the car manages about 27), nitro is how keen it is to boost, fast is the bonus
// in metres it gives each lane further left (traffic there is quicker), and miss is the chance per
// decision that it overlooks the car in front. wide lets it cut across two lanes at once.
// clear is how long (s) it allows to slide out of a lane it is leaving.
export const botLevels={
 easy:{name:'Easy',pace:.9,look:120,react:.3,brake:17,nitro:.2,fast:0,miss:.02,wide:false,clear:1},
 normal:{name:'Normal',pace:1.1,look:200,react:.16,brake:23,nitro:.6,fast:3,miss:.004,wide:true,clear:.7},
 hard:{name:'Hard',pace:1.2,look:300,react:.06,brake:27,nitro:1,fast:5,miss:0,wide:true,clear:.5}
}

// A computer driver on the same shared traffic as the player, using the same physics.
export class Bot{
 constructor(level,versus,spec){
  this.level=botLevels[level]??botLevels.normal
  this.race=new Race(()=>.5)
  this.race.setCar(0,spec)
  this.race.reset('normal',false,versus)
  this.race.traffic.forEach(c=>c.active=false)
  this.keys={gas:true,brake:false,left:false,right:false,nitro:false}
  this.lane=Math.round(this.race.x/LANE)
  this.think=0;this.wreck=0;this.seed=versus.seed|0||1
 }
 random(){
  this.seed=(Math.imul(this.seed,1664525)+1013904223)>>>0
  return this.seed/4294967296
 }
 // Bumper-to-bumper room to the nearest car ahead in a lane, within the bot's sight, and
 // how fast the bot is closing on it. Infinite room when the lane is clear.
 gap(lane,behind=0){
  let room=Infinity,speed=0
  for(const c of this.race.traffic){
   if(!c.active||Math.abs(c.x-lane*LANE)>2.6||c.z>=behind||-c.z>this.level.look)continue
   const d=-c.z-c.l*.5-2.4
   if(d<room){room=d;speed=c.speed}
  }
  return [room,Math.max(0,this.race.v-speed)]
 }
 decide(){
  const r=this.race,l=this.level
  // Spare room beyond what it takes to stop at this closing speed, after the bot reacts.
  const margin=([room,closing])=>room-(5+closing*closing/(2*l.brake)+closing*l.react)
  // Partway across two lanes, give up if the middle lane's traffic has closed the gap.
  const at=Math.round(r.x/LANE),step=at+Math.sign(this.lane-at)
  if(step!==this.lane&&step!==at){const g=this.gap(step,7);if(g[0]<8+g[1]*.8)this.lane=at}
  const now=this.gap(this.lane)
  const here=this.random()<l.miss?l.look:Math.min(l.look,margin(now))
  // Good drivers don't slow for traffic, they change lanes: take the lane with the most room,
  // favouring quicker lanes, with a little loyalty to the current one so it doesn't weave.
  // Edge lanes leave one way out, so they count for a little less.
  const bias=n=>-n*l.fast-(Math.abs(n)===2?15:0)
  const value=n=>{
   if(Math.abs(n)>2)return -Infinity
   if(n===this.lane)return here+20+bias(n)
   const g=this.gap(n,7)
   // Something alongside or just behind in that lane: not now.
   if(g[0]<3)return -Infinity
   return Math.min(l.look,margin(g))+bias(n)
  }
  let best=this.lane,top=value(best)
  for(const n of [this.lane-1,this.lane+1]){const v=value(n);if(v>top){best=n;top=v}}
  // Two lanes over, cutting across the middle lane ahead of its traffic.
  if(l.wide)for(const d of [-1,1]){
   const mid=this.gap(this.lane+d,7),v=value(this.lane+2*d)-25
   if(mid[0]>8+mid[1]*.8&&v>top){best=this.lane+2*d;top=v}
  }
  this.lane=best
  // Mid lane change the car still blocks the lanes it is crossing. It only has to stay clear of
  // their traffic for the half second it takes to slide out, not be able to stop behind it.
  const lanes=new Set([this.lane,Math.round((r.x-1.2)/LANE),Math.round((r.x+1.2)/LANE)])
  const worst=Math.min(...[...lanes].map(n=>{const g=this.gap(n);return n===this.lane?margin(g):g[0]-g[1]*l.clear-3}))
  const cap=Math.min(r.car.top,r.car.cruise*l.pace)
  this.keys.brake=worst<0&&r.v>12
  this.keys.gas=worst>8&&r.v<cap
  this.keys.nitro=this.keys.gas&&worst>60&&this.random()<l.nitro
 }
 steer(){
  const r=this.race,err=this.lane*LANE-r.x-r.vx*.32
  this.keys.right=err>.25
  this.keys.left=err< -.25
 }
 // Run the bot's race up to the shared clock.
 advance(target){
  const r=this.race
  for(let n=0;n<60&&r.elapsed<target;n++){
   if(r.crashed){
    r.wreck(1/120)
    if((this.wreck+=1/120)>2.4){this.wreck=0;r.respawn();this.lane=Math.round(r.x/LANE)}
    continue
   }
   if((this.think-=1/120)<=0){this.think=this.level.react;this.decide()}
   this.steer()
   if(r.finished)Object.assign(this.keys,{gas:false,nitro:false,brake:r.v>4})
   r.step(1/120,this.keys)
  }
 }
 // The same shape of state a human rival sends over the network.
 state(){
  const r=this.race
  return {d:r.distance,x:r.x,v:r.v,h:-r.heading*.85+r.spin,r:r.roll,p:r.pitch,st:r.steer,b:r.boost,k:r.braking,g:r.ghost>0&&r.ghost<9,c:r.crashed}
 }
}
