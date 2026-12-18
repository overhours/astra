import {LANE} from './race.js'

export const COIN=5
const lead=168

// One rare coin at a time. A separate random stream, so trying a different line never changes traffic.
export class Trails{
 constructor(){this.reset()}
 reset(level,seed=1){
  this.seed=seed
  this.items=[]
  this.pickups=[]
  this.earned=this.collected=this.lastLane=this.index=0
  this.lastHit=-Infinity
  this.next=46
 }
 random(){
  this.seed=(Math.imul(this.seed,1664525)+1013904223)>>>0
  return this.seed/4294967296
 }
 plan(r){
  const at=this.next
  let lane=0,best=Infinity
  // Prefer a lane that should be open when the car arrives. Traffic can still change its mind.
  if(this.index)for(let a=-2;a<=2;a++){
   let cost=this.random()*1.7+(a===this.lastLane?1.5:0)
   for(const car of r.traffic){
    if(!car.active)continue
    const ahead=at-r.distance
    const gap=Math.abs(ahead+car.z-ahead/Math.max(46,r.v)*car.speed)
    if(gap<=22&&Math.min(Math.abs(car.x-a*LANE),Math.abs((car.target-a)*LANE))<2.7)cost+=(22-gap)*.25
   }
   if(cost<best){best=cost;lane=a}
  }
  this.items.push({x:lane*LANE,at,z:r.distance-at})
  this.lastLane=lane
  this.index++
  this.next+=800+Math.floor(this.random()*400)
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
    const amount=COIN*(r.drifting?2:1)
    this.lastHit=r.elapsed
    this.earned+=amount
    this.collected++
    this.pickups.push({x:coin.x,at:coin.at,time:r.elapsed,speed:r.v,amount,drift:r.drifting})
   }else this.items[n++]=coin
  }
  this.items.length=n
 }
}
