import {test} from 'node:test'
import assert from 'node:assert/strict'
import {Race} from '../src/race.js'
import {Trails,trailBonus} from '../src/trails.js'

test('every opening trail pays exactly once even at full boost, with a bonus per difficulty',()=>{
 const race=new Race(),trails=new Trails()
 for(const [level,bonus] of Object.entries(trailBonus)){
  for(const drift of [true,false]){
   race.reset(level,drift)
   trails.reset(level)
   race.drifting=drift
   for(let i=0;i<=130;i++){
    race.distance=i*1.08
    trails.update(race)
    trails.update(race)
   }
   assert.equal(trails.collected,5)
   assert.equal(trails.earned,(drift?10:5)+bonus)
   assert.equal(trails.perfect,1)
  }
 }
})
test('skipping a coin loses the completion bonus, reset clears the queue and earnings',()=>{
 const race=new Race(),trails=new Trails()
 for(let i=0;i<150;i++){
  race.distance=i
  race.x=i>58&&i<70?4:0
  trails.update(race)
 }
 assert.equal(trails.earned,4)
 assert.equal(trails.perfect,0)
 trails.reset('easy')
 assert.equal(trails.earned,0)
 assert.equal(trails.pickups.length,0)
 assert.equal(trails.items.length,0)
})
test('trails stream a bounded queue across repeated circuits',()=>{
 const race=new Race(()=>.123),trails=new Trails()
 // Test all five lanes on a clear road. Stationary traffic in the spawn
 // grid would continuously penalise the same lanes in the route planner.
 race.traffic.forEach(car=>car.active=false)
 const lanes=new Set()
 for(let i=0;i<100000;i+=3){
  race.distance=i
  trails.update(race)
  trails.pickups.length=0
  assert.ok(trails.items.length<=10)
  for(const coin of trails.items){
   assert.ok(Math.abs(coin.x)<9&&coin.z<=2&&coin.z>=-240)
   lanes.add(Math.round(coin.x/3.84))
  }
 }
 assert.equal(lanes.size,5)
})
