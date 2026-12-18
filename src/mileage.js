// Coins are paid for road covered: one per stretch, banked as it is earned so a crash keeps it.
export const METERS_PER_COIN=100

export class Mileage{
 constructor(){this.reset()}
 reset(){this.earned=0}
 // Returns the coins newly due since the last call.
 update(r){
  const due=Math.floor(r.distance/METERS_PER_COIN)-this.earned
  if(due<=0)return 0
  this.earned+=due
  return due
 }
}
