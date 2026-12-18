import * as T from 'three'
import {supercar} from './car.js'
import {centerAt,gradeAt} from './route.js'
import {box,canvasMap,paint} from './geometry.js'

// Place an object on the bent road at z, metres from the player (negative is ahead).
function onRoad(o,x,z){
 const dx=centerAt(z-1)-centerAt(z),dy=gradeAt(z-1)-gradeAt(z)
 o.position.set(x+centerAt(z),gradeAt(z),z)
 o.rotation.order='YXZ'
 o.rotation.set(Math.atan(dy),-Math.atan(dx),0)
}

// The other player's car, drawn from their last reported state and carried forward at their speed.
export function rival(scene){
 const r=supercar()
 r.car.visible=false
 scene.add(r.car)
 let state=null,at=0,x=0
 return {
  configure:(id,build)=>r.configure(id,build),
  feed(s,now){if(!state)x=s.x;state=s;at=now},
  clear(){state=null;r.car.visible=false},
  // Returns where the rival is relative to the player, or null before any state arrives.
  update(dt,now,distance,clock){
   if(!state){r.car.visible=false;return null}
   const d=state.d+state.v*Math.min(.25,(now-at)/1000)
   x+=(state.x-x)*(1-Math.exp(-dt*14))
   const z=distance-d
   r.car.visible=z>-600&&z<40&&(!state.g||Math.floor(clock*8)%2===0)
   if(r.car.visible){
    onRoad(r.car,x,z)
    r.car.rotation.y+=state.h
    r.shell.rotation.set(state.p,0,state.r)
    r.update(dt,state.v,state.st,state.k,state.b,clock)
   }
   return {d,z,x,v:state.v,ghost:state.g,crashed:state.c}
  }
 }
}

// A steel gantry with a chequered banner over the finish line, and the line itself painted on the road.
export function finishLine(scene){
 const g=new T.Group(),steel=paint(0x3a3d48,.7,.38)
 const flag=canvasMap(512,64,c=>{
  for(let i=0;i<32;i++)for(let j=0;j<4;j++){c.fillStyle=(i+j)%2?'#121218':'#efede6';c.fillRect(i*16,j*16,16,16)}
 })
 for(const s of [-1,1])box(g,steel,.42,6.6,.42,s*10.9,3.3,0)
 box(g,steel,22.2,.36,.5,0,6.45,0)
 box(g,paint(0xffffff,0,.7,{map:flag}),20.6,1.5,.08,0,5.45,0)
 const line=new T.Mesh(new T.PlaneGeometry(19.8,1.6),new T.MeshStandardMaterial({map:canvasMap(512,32,c=>{
  for(let i=0;i<64;i++)for(let j=0;j<4;j++){c.fillStyle=(i+j)%2?'#141419':'#e6e3dc';c.fillRect(i*8,j*8,8,8)}
 }),roughness:.8}))
 line.rotation.x=-Math.PI/2;line.position.y=.02
 g.add(line)
 g.traverse(o=>{if(o.isMesh)o.receiveShadow=o.castShadow=o!==line})
 g.visible=false
 scene.add(g)
 return z=>{
  g.visible=z>-600&&z<60
  if(g.visible)onRoad(g,0,z)
 }
}
