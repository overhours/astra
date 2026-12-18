// Pursuit is a solo race. The trailing unit follows at its own speed, while
// the rolling roadblocks use the normal traffic collision and lane solver.
export const escapeAt=3000,requiredLead=80
export class Pursuit{
 constructor(race,level){
  this.pressure={easy:-6,normal:0,hard:5}[level]??0
  this.gap=36;this.speed=0;this.capture=0;this.heat=1;this.result=''
  this.next=190;this.near=0;this.delay=0
  for(const car of race.traffic)if(car.active&&car.type===0)this.dispatch(car)
 }
 dispatch(c){
  c.police=true;c.color='#101928'
  c.cruise=32+this.heat*2
  c.cooldown=.35
 }
 step(r,dt){
  if(this.result||r.crashed)return
  this.heat=Math.min(5,1+Math.floor(r.distance/600))
  // Reserve incoming saloons before they reach the player. Don't spawn
  // obstacles over occupied lanes or change a nearby car's appearance.
  if(r.distance>=this.next){
   const car=r.traffic.find(c=>c.active&&!c.police&&c.z< -145&&c.type===0)
   if(car){
    this.dispatch(car)
    this.next=r.distance+310-this.heat*35-this.pressure*5
   }
  }
  if(r.near>this.near){this.near=r.near;this.delay=1.6}
  this.delay=Math.max(0,this.delay-dt)
  const cap=80+this.heat*3+this.pressure
  const target=r.elapsed<1.6?0:Math.min(cap,r.v+7+this.pressure*.5+this.heat)-(this.delay?20:0)
  this.speed+=Math.max(-22*dt,Math.min(13*dt,target-this.speed))
  this.speed=Math.max(0,this.speed)
  this.gap=Math.max(0,Math.min(160,this.gap+(r.v-this.speed)*dt))
  this.capture=Math.max(0,this.capture+dt*(this.gap<7?1:-2))
  if(this.capture>=3)this.result='Busted'
  else if(r.distance>=escapeAt&&this.gap>=requiredLead)this.result='Escaped'
  if(this.result){
   r.survived=r.elapsed;r.finishDistance=r.distance
   r.boost=false
   if(this.result==='Busted'){
    this.tail={active:true,police:true,type:0,color:'#101928',turn:0,x:r.x,z:5.6}
   }
  }
 }
}
