// The website's build bay: the game's own car builder, run one stage at a time, so scrolling fits the real parts.
// Built to docs/assembly.js with `npm run build:site`.
import * as T from 'three'
import {RoomEnvironment} from 'three/addons/environments/RoomEnvironment.js'
import {pack,occlusion} from './geometry.js'
import {fleet} from './catalogue.js'
import {finishKit} from './finishes.js'
import {wheelsFor} from './wheels.js'
import {shellProfile,mainShell} from './sculpt.js'
import {panels} from './panels.js'
import {tail,aeroParts} from './tail.js'
import {nose} from './nose.js'

const clamp=x=>Math.min(1,Math.max(0,x))
// A hoist slowing as the part seats: fast in, no bounce.
const seat=x=>1-(1-clamp(x))**3

export function bay(canvas,id=0){
 const renderer=new T.WebGLRenderer({canvas,antialias:true,alpha:true})
 renderer.setPixelRatio(Math.min(devicePixelRatio,2))
 renderer.toneMapping=T.ACESFilmicToneMapping
 renderer.toneMappingExposure=1.05
 renderer.shadowMap.enabled=true
 const scene=new T.Scene()
 scene.environment=new T.PMREMGenerator(renderer).fromScene(new RoomEnvironment(),.04).texture
 scene.environmentIntensity=.55
 const camera=new T.PerspectiveCamera(30,1,.1,80)
 // The workshop's back wall is out of the lamp's reach; dust and dark take the floor before it.
 scene.fog=new T.Fog(0x0d0d0e,11,26)

 // Workshop floor: dark concrete, one overhead strip light, and the bay's painted guide lines.
 const floor=new T.Mesh(new T.PlaneGeometry(200,200),new T.MeshStandardMaterial({color:0x151617,roughness:.86,envMapIntensity:.05}))
 floor.rotation.x=-Math.PI/2;floor.receiveShadow=true;scene.add(floor)
 const paint=new T.MeshBasicMaterial({color:0xd9c33a})
 for(const x of [-1.55,1.55]){const l=new T.Mesh(new T.PlaneGeometry(.07,7.4),paint);l.rotation.x=-Math.PI/2;l.position.set(x,.003,0);scene.add(l)}
 // One lamp over the bay; the floor falls away into the dark past its cone.
 const lamp=new T.SpotLight(0xfff1e0,260,0,.62,.55,2)
 lamp.position.set(.6,7.5,1);lamp.castShadow=true
 lamp.shadow.mapSize.set(1024,1024);lamp.shadow.bias=-.0004
 scene.add(lamp,lamp.target,new T.HemisphereLight(0xbcc6d6,0x0d0d0e,.12))

 const spec=fleet[id],build=spec.factory
 const m=finishKit(),wheels=wheelsFor(fleet,m)
 m.apply(build);wheels.fit(id,build.wheels)
 const b=shellProfile(id)
 const stage=fill=>{const g=new T.Group();fill(g);return pack(g)}
 const dark=new T.Group(),light=new T.Group()
 const shell=stage(g=>mainShell(g,m,b))
 const skin=stage(g=>panels(g,m,b,dark,light))
 const front=stage(g=>nose(g,m,b))
 const back=stage(g=>tail(g,m,b))
 const top=pack([dark,light][build.roof]),wing=pack(aeroParts(m,b,build.wing))
 const car=new T.Group()
 car.add(shell,skin,front,back,top,wing,wheels.group)
 const contact=occlusion(car,2.64,5.56)
 car.traverse(o=>{if(o.isMesh){o.castShadow=true;o.receiveShadow=true}})
 scene.add(car)

 // Each part: where it waits off the car, and the slice of the scroll it is fitted in.
 const parts=[
  ...wheels.group.children.map((o,i)=>({o,from:new T.Vector3(Math.sign(o.position.x)*1.6,0,0),at:[.02+i*.03,.2+i*.03]})),
  {o:shell,from:new T.Vector3(0,2.6,0),at:[.22,.42]},
  {o:skin,from:new T.Vector3(0,1.5,0),at:[.38,.55]},
  {o:front,from:new T.Vector3(0,0,-2.4),at:[.5,.66]},
  {o:back,from:new T.Vector3(0,0,2.4),at:[.58,.74]},
  {o:top,from:new T.Vector3(0,1.4,0),at:[.7,.82]},
  {o:wing,from:new T.Vector3(0,1.6,.3),at:[.76,.88]},
 ]
 for(const p of parts)p.home=p.o.position.clone()
 const lamps=[m.red,m.led,m.white,m.ice].filter(Boolean).map(x=>[x,x.color.clone()])

 let width=0,height=0,want=0,shown=-1
 function draw(){
  const w=canvas.clientWidth,h=canvas.clientHeight
  if(w!==width||h!==height){width=w;height=h;renderer.setSize(w,h,false);camera.aspect=w/h
   // On wide screens the parts list takes the right side, so shift the car left of centre.
   camera.setViewOffset(w,h,w>h?w*.16:0,w>h?0:h*.2,w,h)
   camera.updateProjectionMatrix()}
  const p=want
  for(const {o,from,home,at:[a,z]} of parts){
   const k=seat((p-a)/(z-a))
   o.position.copy(home).addScaledVector(from,1-k)
   o.visible=p>a-.02
  }
  contact.visible=p>.3
  // Lamps light only once everything is on.
  const on=clamp((p-.9)/.08)
  for(const [mat,c] of lamps)mat.color.copy(c).multiplyScalar(.04+.96*on)
  // The camera walks round the bay as the build goes on, nose-on to rear three-quarter.
  const a=.55+p*2.25,r=camera.aspect<1?9/camera.aspect:10.5
  camera.position.set(Math.sin(a)*r,2+(1-p)*1.6,-Math.cos(a)*r)
  camera.lookAt(0,.62,0)
  renderer.render(scene,camera)
 }
 return {
  set(p){want=p;if(p!==shown){shown=p;draw()}},
  resize(){width=0;draw()},
  name:spec.name
 }
}
