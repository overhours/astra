import * as T from 'three'
import {pack,occlusion} from './geometry.js'
import {fleet} from './catalogue.js'
import {bodyDamage} from './damage.js'
import {finishKit} from './finishes.js'
import {wheelsFor} from './wheels.js'
import {shellProfile,mainShell} from './sculpt.js'
import {panels} from './panels.js'
import {tail,aeroParts} from './tail.js'
import {nose} from './nose.js'
import {exhaust} from './exhaust.js'

export function supercar(){
 const car=new T.Group(),shell=new T.Group()
 const m=finishKit(),damage=bodyDamage()
 // The wheels rotate in their own coordinates. Keep the shared finishes on
 // their original programs and only bend the packed body and its shadow.
 const wheelCoats={...m}
 for(const name of ['aluminium','black','carbon','chrome','dark','ice','rubber','titanium','trim']){
  const source=m[name],copy=wheelCoats[name]=source.clone()
  copy.onBeforeCompile=source.onBeforeCompile
  copy.customProgramCacheKey=source.customProgramCacheKey
 }
 const wheels=wheelsFor(fleet,wheelCoats)
 const shapes=[]
 car.add(shell,wheels.group)
 occlusion(car,3.22,6.49);occlusion(car,2.64,5.56)
 let selected=-1,total=0,heat=0,pop=0,brake=0
 const red=m.red.color.clone(),led=m.led.color.clone(),white=m.white.color.clone(),ice=m.ice.color.clone()
 const hurt={front:0,rear:0},sites=[],torn=[]
 const local=new T.Vector3(),dir=new T.Vector3(),inv=new T.Matrix4()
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
  frame.traverse(o=>{if(o.isMesh){o.castShadow=true;o.receiveShadow=true;damage.attach(o)}})
  return {frame,roofs,wings,jets:exhaust(frame,pipes)}
 }
 function configure(id,build=fleet[id].factory){
  if(id!==selected){
   shell.clear()
   selected=id
   shapes[id]??=make(id)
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
   heat=pop=0
   shell.updateWorldMatrix(true,false)
   inv.copy(shell.matrixWorld).invert()
   local.copy(point).applyMatrix4(inv)
   dir.copy(dirWorld).transformDirection(inv)
   damage.hit(local,dir,amount)
   const end=local.z<0?'front':'rear'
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
    wing.updateWorldMatrix(true,false)
    part=wing.clone();wing.matrixWorld.decompose(part.position,part.quaternion,part.scale)
    wing.visible=false;torn.push(wing)
   }
   return part
  },
  // Points in car space where the wreck is hurt badly enough to smoke, with how badly.
  sites,
  repair(){
   heat=pop=brake=0
   for(const s of m.body.userData.scars)s.w=0
   torn.forEach(o=>o.visible=true);torn.length=0;sites.length=0
   damage.clear();hurt.front=hurt.rear=0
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
  shapes[selected].jets(heat,pop,v,t)
 }}
}
