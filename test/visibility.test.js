import assert from 'node:assert/strict'
import {test} from 'node:test'
import * as T from 'three'
import {visibility} from '../src/visibility.js'
import {centerAt,gradeAt,travelPath,seaLevelAt,roadSlopeAt} from '../src/route.js'
import {Race} from '../src/race.js'
import {skidMarks} from '../src/skid.js'

test('drift marks upload the nearby rear tracks and preserve the full trail for a wreck',()=>{
 const scene=new T.Scene(),marks=skidMarks(scene),r=new Race()
 const mesh=scene.children[0],g=mesh.geometry,pos=g.attributes.position
 r.reset('normal',true)
 const draw=sliding=>{r.distance++;marks.update(r,0,0,sliding)}
 for(let i=0;i<300;i++)draw(true)
 const indices=()=>Array.from(g.index.array.subarray(0,g.drawRange.count))
 const near=indices()
 assert.ok(near.length>0&&near.length<30*12)
 assert.ok(near.every(j=>j%8>=4),'Only the rear tyres mark a drift')
 assert.ok(Math.max(...near.map(i=>pos.getZ(i)))>=17)
 assert.ok(pos.updateRanges[0].count<pos.array.length/4)
 assert.equal(g.index.updateRanges[0].count,near.length)
 r.crashed=true
 draw(true);draw(true)
 const all=indices()
 assert.ok(Math.max(...all.map(i=>pos.getZ(i)))>240,'Keep contacts across ring wrap')
 assert.ok(all.slice(-24).some(j=>j%8<4),'The front tyres can skid on impact')
 marks.clear()
 draw(true);draw(false);draw(true)
 assert.equal(g.drawRange.count,0,'A gap between slides must stay unpainted')
 draw(true)
 assert.equal(g.drawRange.count,24)
})

test('waterfront foundations follow the water plane over hills and across laps',()=>{
 for(const m of [0,750,2230,3780,6395,39218]){
  travelPath(m)
  for(let z=-410;z<72;z+=11){
   const water=seaLevelAt(m)+roadSlopeAt(m)*z
   const shore=seaLevelAt(m-z)+gradeAt(z)
   assert.ok(Math.abs(water-shore)<1e-9)
  }
 }
})

test('forward streaming drops rear and side objects and preserves intersecting bounds',()=>{
 travelPath(0)
 const cam=new T.PerspectiveCamera(50,16/9,.07,640)
 cam.position.set(0,1.8,6)
 const view=visibility()
 view.update(cam,true)
 assert.equal(view.visible(0,1,23,2,1,3),false)
 assert.equal(view.visible(-70,1,-9,8,10,4),false)
 assert.ok(view.visible(0,1,-20,1,1,2))
 assert.ok(view.visible(11,2,-4,7,7,5))
 view.update(cam,false)
 assert.ok(view.visible(0,1,23,2,1,3))
})
test('no visible point is lost over bends, hill crests, steering or aspect ratios',()=>{
 const cam=new T.PerspectiveCamera(59,1,.07,640)
 const v=visibility(),pt=new T.Vector3()
 let checked=0
 for(const aspect of [.66,1.333,1.78,2.39]){
  cam.aspect=aspect;cam.updateProjectionMatrix()
  for(let m=0;m<12900;m+=53){
   travelPath(m)
   cam.position.set(8*Math.sin(m),2,6.36)
   cam.rotation.set(-.119,.09*Math.cos(m),.03,'YXZ')
   v.update(cam,true)
   for(let z=-480;z<=8;z+=7)for(const x of [-169,-57,-14,0,15,46,167]){
    pt.set(x+centerAt(z),1+gradeAt(z),z).project(cam)
    if(Math.max(Math.abs(pt.x),Math.abs(pt.y),Math.abs(pt.z))>1)continue
    assert.ok(v.visible(x,1,z,1,1,1))
    checked++
   }
  }
 }
 assert.ok(checked>100000)
})
test('a tunnel hides side streets but keeps what the exit frames',()=>{
 const view=visibility(),camera=new T.PerspectiveCamera(50,1.78,.07,640)
 camera.position.set(0,2,6)
 travelPath(1800)
 view.update(camera,true,1800)
 assert.equal(view.visible(96,2,-158,6,5,8),false)
 const x=centerAt(-120)*164/126-centerAt(-158)
 assert.ok(view.visible(x,2,-158,6,5,8))
 view.update(camera,true,1940)
 assert.ok(view.visible(96,2,-158,6,5,8))
})
test('stalled merging traffic never creates invalid transforms',()=>{
 const r=new Race()
 const c=r.traffic[0]
 Object.assign(c,{duration:2,change:.4,target:0,speed:0,desired:0})
 r.advanceCar(c,1/120,false,()=>{})
 assert.ok(Number.isFinite(c.turn)&&Math.abs(c.turn)<.5)
})
test('crossing an adjacent lane dents the flank and freezes the scored distance',()=>{
 const r=new Race()
 const c=r.traffic[0]
 Object.assign(c,{x:1.82,z:0,speed:21})
 Object.assign(r,{hit:c,distance:729,v:36,vx:7})
 let normal
 r.crash(c.x,(_,__,contact)=>normal=contact)
 assert.equal(normal.nx,-1);assert.equal(normal.nz,0)
 r.wreck(.01)
 assert.equal(r.finishDistance,729);assert.ok(r.distance>729)
 r.reset();assert.equal(r.finishDistance,0)
})
test('rear impacts push the leading vehicle forward',()=>{
 const r=new Race()
 const c=r.traffic[0]
 Object.assign(c,{x:0,z:4.31,speed:36})
 Object.assign(r,{hit:c,v:16})
 r.crash(0,()=>{})
 assert.ok(r.v>c.speed)
})
test('traffic returns after idling even before the next distance threshold',()=>{
 const r=new Race()
 r.traffic.forEach(c=>c.active=false)
 r.spawnAt=60
 r.step(1/120,{brake:true})
 assert.ok(r.traffic.some(c=>c.active&&c.z<0))
})
