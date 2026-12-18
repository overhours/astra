import test from 'node:test'
import assert from 'node:assert/strict'
import * as T from 'three'
import {crashEffects} from '../src/sparks.js'

test('empty effects stay idle and a crash uploads only the live instances',()=>{
 const scene=new T.Scene(),fx=crashEffects(scene)
 const pools=scene.children.filter(o=>o.isInstancedMesh)
 const smoke=scene.children.find(o=>o.isPoints).geometry.attributes.position
 const versions=()=>[smoke.version,...pools.flatMap(o=>[o.instanceMatrix.version,o.instanceColor.version])]
 const initial=versions()
 fx.update(.01,48)
 assert.deepEqual(versions(),initial)
 fx.burst(new T.Vector3(0,.6,-2),new T.Vector3(0,0,1),22,new T.Color('red'))
 fx.update(.01,48)
 for(const o of pools){
  assert.ok(o.visible&&o.count>0)
  for(const attr of [o.instanceMatrix,o.instanceColor]){
   assert.deepEqual(attr.updateRanges,[{start:0,count:o.count*attr.itemSize}])
  }
 }
 const last=versions()
 fx.clear();fx.update(.01,48)
 assert.deepEqual(versions(),last)
 assert.ok(pools.every(o=>!o.visible&&o.count===0))
})

test('expired smoke never uploads invalid alpha to the HDR or mirror pass',()=>{
 const scene=new T.Scene(),fx=crashEffects(scene)
 const g=scene.children.find(o=>o.isPoints).geometry
 fx.smoke(new T.Vector3(),2,1)
 fx.update(.02,3)
 assert.ok(g.drawRange.count>0)
 for(let i=0;i<160;i++){
  fx.update(.023,3)
  for(let j=0;j<g.drawRange.count;j++){
   const a=g.attributes.alpha.getX(j)
   assert.ok(a>=0&&a<=1,'Invalid smoke opacity '+a)
  }
 }
 assert.equal(g.drawRange.count,0)
 fx.smoke(new T.Vector3(),2,1)
 fx.update(4,0)
 assert.equal(g.drawRange.count,0)
})
import {Race} from '../src/race.js'
test('offset hits spin in opposite directions and heavier vehicles slow the player more',()=>{
 function strike(x,type){
  const r=new Race()
  r.traffic.forEach(c=>c.active=false)
  r.v=60
  const c=r.hit=r.addCar(0,type===3?-7.1:-4.67,type)
  c.x=x;c.speed=18
  r.crash(x,()=>{})
  for(let i=0;i<120;i++)r.wreck(1/120)
  return r
 }
 const a=strike(.87,0),b=strike(-.87,0),truck=strike(.87,3)
 assert.ok(Math.abs(a.spin)>.5&&a.spin*b.spin<0)
 assert.ok(truck.v<a.v)
 for(let i=0;i<800;i++)a.wreck(1/120)
 assert.equal(a.v,0)
})

import {skidMarks} from '../src/skid.js'
test('restart removes detached parts, skid marks and smoke from the scene',()=>{
 const scene=new T.Scene(),fx=crashEffects(scene),marks=skidMarks(scene),r=new Race()
 const original=scene.children.length
 fx.prime();marks.prime()
 fx.clear();marks.clear()
 assert.ok(scene.children.every(o=>o.isLight||!o.visible))
 fx.throwPart(new T.Mesh(new T.BoxGeometry(2,.1,.2)),new T.Vector3(0,0,1),21)
 fx.smoke(new T.Vector3(),1,.5)
 fx.update(.02,14)
 marks.update(r,0,1)
 r.distance=2
 marks.update(r,.2,1)
 const tracks=scene.children.find(o=>o.isMesh&&!o.isInstancedMesh)
 assert.ok(tracks.visible&&tracks.geometry.drawRange.count>0)
 assert.equal(scene.children.length,original+1)
 fx.clear();marks.clear()
 assert.equal(scene.children.length,original)
 assert.ok(!tracks.visible&&!scene.children.find(o=>o.isPoints).visible)
})
