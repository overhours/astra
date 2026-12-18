import * as T from 'three'
import {pack,occlusion,pi} from './geometry.js'
import {fleet} from './catalogue.js'
import {finishKit} from './finishes.js'
import {wheelsFor} from './wheels.js'
import {shellProfile,mainShell} from './sculpt.js'
import {panels} from './panels.js'
import {tail,aeroParts} from './tail.js'
import {nose} from './nose.js'

// Additive cones fed into the HDR bloom: a blue-white core inside an orange sheath.
const flameCone=new T.ConeGeometry(1,1,14,1,true).rotateX(pi/2).translate(0,0,.5)
const flameMaterial=hex=>new T.MeshBasicMaterial({color:hex,transparent:true,opacity:0,
 blending:T.AdditiveBlending,depthWrite:false,side:T.DoubleSide,fog:false})
function flames(frame,pipes,core,sheath){
 return pipes.map(({x,y,z,r,width})=>{
  const inner=new T.Mesh(flameCone,core),outer=new T.Mesh(flameCone,sheath)
  for(const o of [inner,outer]){o.position.set(x,y,z);o.visible=false;frame.add(o)}
  return {inner,outer,r,width}
 })
}

export function supercar(){
 const car=new T.Group(),shell=new T.Group()
 const m=finishKit(),wheels=wheelsFor(fleet,m)
 const shapes=[]
 car.add(shell,wheels.group)
 occlusion(car,3.22,6.49);occlusion(car,2.64,5.56)
 let selected=-1,total=0,heat=0,pop=0,brake=0
 const core=flameMaterial(new T.Color(0x8fcfff).multiplyScalar(3.2)),sheath=flameMaterial(new T.Color(0xff5a16).multiplyScalar(2.4))
 const red=m.red.color.clone(),led=m.led.color.clone(),white=m.white.color.clone(),ice=m.ice.color.clone()
 // Crash damage: original vertex data of every dented geometry, and how broken each end's lamps are.
 const pristine=new Map(),hurt={front:0,rear:0},sites=[],torn=[]
 const local=new T.Vector3(),dir=new T.Vector3(),v=new T.Vector3(),n=new T.Vector3(),inv=new T.Matrix4()
 const e1=new T.Vector3(),e2=new T.Vector3(),ea=new T.Vector3(),eb=new T.Vector3(),turn=new T.Quaternion()
 const faceNormal=(a,i0,i1,i2,out)=>{
  ea.set(a[i1*3]-a[i0*3],a[i1*3+1]-a[i0*3+1],a[i1*3+2]-a[i0*3+2])
  eb.set(a[i2*3]-a[i0*3],a[i2*3+1]-a[i0*3+1],a[i2*3+2]-a[i0*3+2])
  return out.crossVectors(ea,eb)
 }
 function make(id){
  const g=new T.Group()
  const dark=new T.Group(),light=new T.Group()
  const b=shellProfile(id)
  mainShell(g,m,b)
  panels(g,m,b,dark,light)
  nose(g,m,b)
  const pipes=tail(g,m,b)
  const wings=[0,1,2].map(k=>pack(aeroParts(m,b,k)))
  const roofs=[pack(dark),pack(light)]
  const frame=pack(g)
  frame.add(...roofs,...wings)
  frame.traverse(o=>{if(o.isMesh){o.castShadow=true;o.receiveShadow=true}})
  return {frame,roofs,pipes,wings,jets:flames(frame,pipes,core,sheath)}
 }
 function configure(id,build=fleet[id].factory){
  if(id!==selected){
   shell.clear()
   selected=id
   // Bounds up front, so the first crash doesn't pay for them mid-frame.
   if(!shapes[id]){shapes[id]=make(id);shapes[id].frame.traverse(o=>o.geometry?.computeBoundingSphere())}
   shell.add(shapes[id].frame)
  }
  m.apply(build)
  shapes[id].roofs.forEach((o,i)=>o.visible=build.roof===i)
  shapes[id].wings.forEach((o,i)=>o.visible=build.wing===i)
  wheels.fit(id,build.wheels)
 }
 configure(0)
 return {car,shell,wheels,configure,paint:m.body.color,
  // A short backfire on upshifts under load.
  backfire(){pop=Math.max(pop,.75+Math.random()*.25)},
  // Crush the bodywork around a world-space impact point. dirWorld points into the car; amount runs 0..2.
  // Returns any part knocked clean off, already placed in world space, for the caller to throw.
  damage(point,dirWorld,amount){
   car.updateMatrixWorld(true)
   car.worldToLocal(local.copy(point))
   const end=local.z<0?'front':'rear',endHit=Math.abs(car.worldToLocal(dir.copy(dirWorld).add(car.position)).z)>.6
   hurt[end]=Math.min(1,hurt[end]+amount*.6)
   // Remember where it was hit so the wreck can smoke from there.
   const scars=m.body.userData.scars
   const scar=scars.find(s=>s.w>0&&local.distanceTo(s)<.72)||scars.find(s=>!s.w)
   if(scar)scar.set(local.x,local.y,local.z,Math.max(scar.w,.49+.37*amount))
   const near=sites.find(s=>s.p.distanceTo(local)<.8)
   if(near)near.h=Math.min(2,near.h+amount);else if(amount>.3)sites.push({p:local.clone().setY(.75),h:amount})
   let part=null
   const wing=shapes[selected].wings.find(o=>o.visible)
   if(wing?.children.length&&end==='rear'&&amount>.7){
    // A heavy rear hit rips the wing off its mounts.
    part=wing.clone();wing.matrixWorld.decompose(part.position,part.quaternion,part.scale)
    wing.visible=false;torn.push(wing)
   }
   // Sheet metal: one smooth bowl with a long crease through it, no per-vertex noise,
   // so panels stay continuous and fold rather than shred.
   const R=.7+amount*.45,depth=.08+amount*.2
   shapes[selected].frame.traverse(o=>{
    const g=o.geometry,pos=g?.attributes.position
    if(!o.isMesh||!pos)return
    inv.copy(o.matrixWorld).invert()
    local.copy(point).applyMatrix4(inv)
    dir.copy(dirWorld).transformDirection(inv)
    g.boundingSphere??g.computeBoundingSphere()
    if(g.boundingSphere.center.distanceTo(local)>g.boundingSphere.radius+R)return
    if(!pristine.has(g))pristine.set(g,{pos:pos.array.slice(),nor:g.attributes.normal?.array.slice()})
    let moved=false
    // Remember which points this hit moved, so only their triangles need new lighting.
    const hit=new Uint8Array(pos.count)
    const arr=pos.array,RR=R*R
    for(let i=0;i<pos.count;i++){
     const dx=arr[i*3]-local.x,dy=(arr[i*3+1]-local.y)*1.3,dz=arr[i*3+2]-local.z
     const dd=dx*dx+dy*dy+dz*dz
     if(dd>=RR)continue
     v.fromBufferAttribute(pos,i)
     const d=Math.sqrt(dd)
     const f=.5+.5*Math.cos(Math.PI*d/R)
     // Distance back from the contact along the push; the crease sits about 40 cm in.
     const along=dx*dir.x+dy/1.3*dir.y+dz*dir.z
     const crease=Math.exp(-(((along-.4)/.18)**2))
     v.addScaledVector(dir,depth*f)
     if(endHit&&v.y>local.y-.05)v.y+=depth*crease*f*.9
     else v.addScaledVector(dir,depth*crease*f*.35)
     pos.setXYZ(i,v.x,v.y,v.z)
     hit[i]=1;moved=true
    }
    if(!moved)return
    pos.needsUpdate=true
    const nor=g.attributes.normal,{pos:p0,nor:n0}=pristine.get(g)
    if(!nor||!n0)return
    // Re-light the bent metal: turn each original normal by how much its triangle was tilted.
    const idx=g.index,tris=(idx?idx.count:pos.count)/3
    for(let t=0;t<tris;t++){
     const i0=idx?idx.getX(t*3):t*3,i1=idx?idx.getX(t*3+1):t*3+1,i2=idx?idx.getX(t*3+2):t*3+2
     if(!hit[i0]&&!hit[i1]&&!hit[i2])continue
     faceNormal(p0,i0,i1,i2,e1);faceNormal(pos.array,i0,i1,i2,e2)
     if(e1.lengthSq()<1e-12||e2.lengthSq()<1e-12)continue
     turn.setFromUnitVectors(e1.normalize(),e2.normalize())
     for(let k=0;k<3;k++){
      const i=k===0?i0:k===1?i1:i2
      n.set(n0[i*3],n0[i*3+1],n0[i*3+2]).applyQuaternion(turn)
      nor.setXYZ(i,n.x,n.y,n.z)
     }
    }
    nor.needsUpdate=true
   })
   return part
  },
  // Points in car space where the wreck is hurt badly enough to smoke, with how badly.
  sites,
  repair(){
   heat=pop=brake=0
   for(const s of m.body.userData.scars)s.w=0
   torn.forEach(o=>o.visible=true);torn.length=0;sites.length=0
   for(const [g,{pos,nor}] of pristine){
    g.attributes.position.array.set(pos);g.attributes.position.needsUpdate=true
    if(nor){g.attributes.normal.array.set(nor);g.attributes.normal.needsUpdate=true}
   }
   pristine.clear();hurt.front=hurt.rear=0
  },
  update(dt,v,steer,braking,boost,t){
  total+=dt*v
  wheels.update(total,steer*.162)
  brake+=((braking?1:0)-brake)*(1-Math.exp(-dt*(braking?22:9)))
  // Smashed lamps dim and stutter like a loose connection.
  const flick=h=>h<.25?1:Math.random()<h*.18?.04:1-h*.55
  const rear=flick(hurt.rear),front=flick(hurt.front)
  m.red.color.copy(red).multiplyScalar((1+1.7*brake)*rear)
  m.led.color.copy(led).multiplyScalar((1+1.1*brake)*rear)
  m.white.color.copy(white).multiplyScalar(front)
  m.ice.color.copy(ice).multiplyScalar(front)
  heat+=((boost?1:0)-heat)*(1-Math.exp(-dt*(boost?14:6)))
  pop*=Math.exp(-dt*16)
  const fire=Math.max(heat,pop)
  core.opacity=sheath.opacity=Math.min(1,fire*1.3)
  for(const {inner,outer,r,width} of shapes[selected].jets){
   const flicker=.75+Math.random()*.5,length=(heat*(.34+v*.0032)+pop*.26)*flicker
   inner.visible=outer.visible=fire>.02
   inner.scale.set(r*.46*width,r*.46,length*.7)
   outer.scale.set(r*.78*width,r*.78,length*1.25)
  }
 }}
}
