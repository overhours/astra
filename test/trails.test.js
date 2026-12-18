import {test} from 'node:test'
import assert from 'node:assert/strict'
import {Race} from '../src/race.js'
import {Trails,COIN} from '../src/trails.js'

test('the opening coin pays once even at full boost, doubled while drifting',()=>{
 const race=new Race(),trails=new Trails()
 for(const drift of [true,false]){
  race.reset('normal',drift)
  trails.reset()
  race.drifting=drift
  for(let i=0;i<=130;i++){
   race.distance=i*1.08
   trails.update(race)
   trails.update(race)
  }
  assert.equal(trails.lastHit.amount,drift?10:5)
  assert.equal(trails.earned,drift?2*COIN:COIN)
  assert.equal(trails.coin,null)
  trails.reset()
  assert.equal(trails.lastHit,null)
 }
})
test('missing the coin pays nothing and clears it from the road',()=>{
 const race=new Race(),trails=new Trails()
 for(let i=0;i<150;i++){
  race.distance=i
  race.x=4
  trails.update(race)
 }
 assert.equal(trails.earned,0)
 assert.equal(trails.lastHit,null)
 assert.equal(trails.coin,null)
})
test('a single coin appears every 800–1200 m across repeated circuits',()=>{
 const race=new Race(()=>.123),trails=new Trails()
 // Clear road: stationary traffic in the spawn grid would keep penalising the same lanes.
 race.traffic.forEach(car=>car.active=false)
 const lanes=new Set(),seen=new Set()
 for(let i=0;i<100000;i+=3){
  race.distance=i
  trails.update(race)
  const coin=trails.coin
  if(coin){
   assert.ok(Math.abs(coin.x)<9&&coin.z<=2&&coin.z>=-240)
   lanes.add(Math.round(coin.x/3.84));seen.add(coin.at)
  }
 }
 assert.equal(lanes.size,5)
 assert.ok(seen.size>80&&seen.size<126)
 const positions=[...seen]
 assert.equal(positions[0],46)
 for(let i=1;i<positions.length;i++){
  const gap=positions[i]-positions[i-1]
  assert.ok(gap>=800&&gap<=1200)
 }
})
