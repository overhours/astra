import test from 'node:test'
import assert from 'node:assert/strict'
import {Race} from '../src/race.js'
import {Pursuit} from '../src/pursuit.js'

test('pursuit units never carry over into highway, drift or 1v1 traffic',()=>{
 const r=new Race(()=>.17)
 const chase=new Pursuit(r,'normal')
 assert.ok(r.traffic.some(c=>c.active&&c.police))
 for(const args of [['normal',false],['hard',true],['normal',false,{seed:47,length:3000}]]){
  r.reset(...args);r.step(1/120,{})
  assert.ok(r.traffic.every(c=>!c.active||!c.police))
 }
 assert.equal(chase.result,'')
})
test('pursuit requires distance and separation and near misses delay the tail',()=>{
 const r=new Race(),p=new Pursuit(r,'hard')
 r.elapsed=40;r.v=80;r.distance=3001;p.gap=33;p.speed=80
 p.step(r,.01)
 assert.equal(p.result,'')
 assert.equal(p.heat,5)
 r.near++;p.step(r,.1)
 assert.ok(p.speed<80)
 p.gap=82;p.step(r,.01)
 assert.equal(p.result,'Escaped')
 assert.equal(r.finishDistance,3001)
})
test('a driver can break contact before capture and is caught if they stop',()=>{
 const r=new Race(),p=new Pursuit(r,'easy')
 p.gap=0;r.elapsed=4
 for(let i=0;i<250;i++)p.step(r,1/120)
 assert.ok(p.capture>2&&!p.result)
 r.v=80
 for(let i=0;i<170;i++)p.step(r,1/120)
 assert.equal(p.capture,0)
 r.v=0
 for(let i=0;i<3000;i++)p.step(r,1/120)
 assert.equal(p.result,'Busted')
})
