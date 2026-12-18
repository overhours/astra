import {LANE} from './race.js'

export const trailBonus={easy:2,normal:3,hard:5}
const spacing=18,count=5,lead=168

// Use a separate random stream so trying a different line never changes traffic.
export class Trails{
 constructor(){this.reset('normal')}
 reset(level,seed=1){
  this.seed=seed
  this.reward=trailBonus[level]
  this.items=[]
  this.pickups=[]
  this.earned=this.perfect=this.collected=this.lastLane=this.index=0
  this.lastHit=-Infinity
  this.next=46
 }
 random(){
  this.seed=(Math.imul(this.seed,1664525)+1013904223)>>>0
  return this.seed/4294967296
 }
 plan(r){
  const at=this.next
  let lane=0,end=0,best=Infinity
  // Prefer open lanes at the expected time of arrival. Traffic can still
  // change its mind, so no trail is required to finish or bank the run.
  if(this.index){
   const bend=this.index%3===2
   for(let a=-2;a<=2;a++){
    if(Math.abs(a-this.lastLane)>(r.v>78?1:2))continue
    const b=bend?a+(a===2?-1:a===-2?1:this.random()<.5?-1:1):a
    let cost=this.random()*1.7+(a===this.lastLane?1.5:0)
    for(const car of r.traffic){
     if(!car.active)continue
     for(let i=0;i<count;i++){
      const ahead=at+i*spacing-r.distance
      const time=ahead/Math.max(46,r.v)
      const gap=Math.abs(ahead+car.z-time*car.speed)
      if(gap>22)continue
      const x=(a+(b-a)*i/(count-1))*LANE
      if(Math.min(Math.abs(car.x-x),Math.abs(car.target*LANE-x))<2.7)cost+=(22-gap)*.25
     }
    }
    if(cost<best){best=cost;lane=a;end=b}
   }
  }
  const trail={hits:0}
  for(let i=0;i<count;i++){
   const u=i/(count-1)
   // A slight sweep inside straight lanes keeps the five coins readable
   // from the low chase camera without requiring a steering correction.
   const sweep=lane===end?Math.sin(2*Math.PI*u)*.81:0
   const x=LANE*(lane+(end-lane)*u*u*(3-2*u))+sweep
   this.items.push({x,at:at+i*spacing,z:r.distance-at-i*spacing,trail})
  }
  this.lastLane=end
  this.index++
  this.next+=174+Math.floor(this.random()*45)
 }
 update(r){
  // Keep the forward queue small even if a replay seeks across many km.
  if(this.next<r.distance-100)this.next=r.distance+50
  while(this.next<=r.distance+lead)this.plan(r)
  let n=0
  const reach=r.car.spec.width*.5+.54+Math.abs(Math.sin(r.bodyYaw))*1.25
  for(const coin of this.items){
   coin.z=r.distance-coin.at
   if(coin.z>2)continue
   if(coin.z>=-2.4&&Math.abs(coin.x-r.x)<=reach){
    const hits=++coin.trail.hits,bonus=hits===count?this.reward:0
    const amount=1+bonus+(r.drifting?1:0)
    this.lastHit=r.elapsed
    this.earned+=amount
    this.collected++
    if(bonus)this.perfect++
    this.pickups.push({x:coin.x,at:coin.at,time:r.elapsed,speed:r.v,amount,hits,bonus,drift:r.drifting})
   }else this.items[n++]=coin
  }
  this.items.length=n
 }
}
