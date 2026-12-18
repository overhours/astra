import test from 'node:test'
import assert from 'node:assert/strict'
import {Race,schedule} from '../src/race.js'

const versus={seed:1234,length:3000}
const keys={gas:true}

test('both players see the same traffic wherever each of them is',()=>{
 assert.deepEqual(schedule(1234,3000),schedule(1234,3000))
 assert.notDeepEqual(schedule(1234,3000),schedule(99,3000))
 const a=new Race(),b=new Race()
 a.reset('normal',false,versus);b.reset('normal',false,versus)
 a.ghost=b.ghost=Infinity
 for(let i=0;i<600;i++){a.step(1/120,keys);b.step(1/120,{})}
 assert.equal(a.elapsed,b.elapsed)
 assert.ok(a.distance>b.distance+20)
 const at=r=>new Map(r.traffic.filter(c=>c.active).map(c=>[c.id,r.distance-c.z]))
 const pa=at(a),pb=at(b)
 let shared=0
 for(const [id,s] of pa)if(pb.has(id)){shared++;assert.ok(Math.abs(s-pb.get(id))<1e-6)}
 assert.ok(shared>3,'Cars ahead of both players should match')
})

test('light traffic: about one car every 50 m across the road',()=>{
 const cars=schedule(7,10000).reduce((n,l)=>n+l.cars.filter(c=>c.o<10000).length,0)
 assert.ok(cars>150&&cars<260,cars)
})

test('crossing the line records the finish time, a wreck respawns you clear and briefly ghosted',()=>{
 const r=new Race()
 r.reset('normal',false,{seed:5,length:400})
 r.ghost=Infinity
 while(!r.finished&&r.elapsed<60)r.step(1/120,keys)
 assert.ok(r.finished>0&&r.distance>=400)
 r.ghost=0
 const lane=r.versus.lanes[2]
 // Park in the middle lane just behind a car and drive into it.
 r.x=0
 r.distance=lane.cars[3].o+lane.speed*r.elapsed-8
 let crashed=false
 for(let i=0;i<240&&!crashed;i++){r.step(1/120,keys);crashed=r.crashed}
 assert.ok(crashed,'Hitting race traffic wrecks the car')
 r.respawn()
 assert.equal(r.crashed,false)
 assert.equal(r.ghost,2)
 r.step(1/120,keys)
 assert.ok(!r.traffic.some(c=>c.active&&c.lane===Math.round(r.x/3.84)&&c.z> -10&&c.z<5),'Respawn lane is clear')
})
