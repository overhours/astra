import {test} from 'node:test'
import assert from 'node:assert/strict'
import {Race} from '../src/race.js'
import {Trails,COIN} from '../src/trails.js'

test('the opening coin pays once even at full boost, doubled while drifting',()=>{
 const race=new Race(),trails=new Trails()
 for(const drift of [true,false]){
  race.reset('normal',drift)
  trails.reset('normal')
  race.drifting=drift
  for(let i=0;i<=130;i++){
   race.distance=i*1.08
   trails.update(race)
   trails.update(race)
  }
  assert.equal(trails.collected,1)
  assert.equal(trails.earned,drift?2*COIN:COIN)
 }
})
test('missing the coin pays nothing, reset clears the queue and earnings',()=>{
 const race=new Race(),trails=new Trails()
 for(let i=0;i<150;i++){
  race.distance=i
  race.x=4
  trails.update(race)
 }
 assert.equal(trails.earned,0)
 trails.reset('easy')
 assert.equal(trails.earned,0)
 assert.equal(trails.pickups.length,0)
 assert.equal(trails.items.length,0)
})
test('coins stay rare and stream a bounded queue across repeated circuits',()=>{
 const race=new Race(()=>.123),trails=new Trails()
 // Clear road: stationary traffic in the spawn grid would keep penalising the same lanes.
 race.traffic.forEach(car=>car.active=false)
 const lanes=new Set(),seen=new Set()
 for(let i=0;i<100000;i+=3){
  race.distance=i
  trails.update(race)
  trails.pickups.length=0
  assert.ok(trails.items.length<=1)
  for(const coin of trails.items){
   assert.ok(Math.abs(coin.x)<9&&coin.z<=2&&coin.z>=-240)
   lanes.add(Math.round(coin.x/3.84));seen.add(coin.at)
  }
 }
 assert.equal(lanes.size,5)
 assert.ok(seen.size>80&&seen.size<126)
})
