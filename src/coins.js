import * as T from 'three'
import {basic,paint,mesh,pack,batch,transform,canvasMap,pi,glowTexture} from './geometry.js'
import {bend} from './route.js'

// Both faces sample the same die, with the fluted edge outside the stamp.
function mint(){
 return canvasMap(256,256,c=>{
  c.translate(128,128)
  c.fillStyle='#ffcb44';c.fillRect(-128,-128,256,256)
  function disk(r,fill){
   c.fillStyle=fill;c.beginPath();c.arc(0,0,r,0,2*pi);c.fill()
  }
  const gold=c.createLinearGradient(-75,-100,75,100)
  ;['#fffbc5','#ffc539','#fff58c','#db7812','#ffe472'].forEach((v,i)=>gold.addColorStop(i/4,v))
  disk(123,gold);disk(109,'#8e4008');disk(103,gold);disk(98,'#b5550c')
  const field=c.createRadialGradient(12,56,0,0,0,107)
  field.addColorStop(0,'#ffb425');field.addColorStop(1,'#ab4805')
  disk(94,field)
  for(let i=0;i<48;i++){
   c.fillStyle=i%4?'#a7510e':'#fffcd6'
   c.fillRect(-1.4,111,2.8,8);c.rotate(pi/24)
  }
  c.transform(1,0,-.16,1,-1,-4)
  const emblem=new Path2D('M-76 52 L-14 -54 H20 L76 52 H38 L1 -21 L-23 22 H13 L28 52 Z')
  c.translate(0,7);c.fillStyle='#642301';c.fill(emblem)
  c.translate(0,-7);c.strokeStyle='#fff8c2';c.lineWidth=3;c.stroke(emblem)
  c.fillStyle=gold;c.fill(emblem)
 })
}

function medallion(){
 const profile=[[0,-.056],[.48,-.056],[.515,-.078],[.556,-.078],[.59,-.045],[.59,-.045],
  [.59,.045],[.556,.078],[.515,.078],[.48,.056],[0,.056]]
 const g=new T.LatheGeometry(profile.map(([x,y])=>new T.Vector2(x,y)),80)
 g.rotateX(pi/2)
 const {position:p,uv}=g.attributes
 for(let i=0;i<p.count;i++){
  const j=i%profile.length
  if(j>=4&&j<=6){
   if(Math.floor(i/profile.length)%2)p.setXYZ(i,p.getX(i)*.979,p.getY(i)*.979,p.getZ(i))
   uv.setXY(i,.5+p.getX(i)*.843*(j===4?-1:1),.5+p.getY(i)*.843)
  }else uv.setXY(i,.5+p.getX(i)*Math.sign(p.getZ(i))*.865,.5+p.getY(i)*.865)
 }
 g.computeVertexNormals()
 const map=mint()
 const material=paint(0xffdb84,.79,.22,{map,emissive:0xffd474,emissiveMap:map,emissiveIntensity:1.34})
 return [g,material]
}

export function coinField(scene){
 function pool(geometry,material,max){
  const root=new T.Group()
  mesh(root,geometry,material)
  bend(material,true)
  const group=batch(scene,root,max)
  group.flush()
  return group
 }
 const coins=pool(...medallion(),96)
 const halo=basic(0xffac23,{map:glowTexture,blending:T.AdditiveBlending,
  transparent:true,depthWrite:false,side:T.DoubleSide,opacity:.53})
 halo.forceSinglePass=true
 const poolLight=new T.Group()
 mesh(poolLight,new T.PlaneGeometry(2.84,2.84),halo,0,1,0)
 mesh(poolLight,new T.PlaneGeometry(1.94,3.3),halo,0,.046,0).rotation.x=-pi/2
 const lights=batch(scene,pack(poolLight),96)
 bend(halo,true);lights.flush()
 const spark=basic(0xffcd4c,{blending:T.AdditiveBlending,transparent:true,depthWrite:false})
 spark.color.multiplyScalar(3)
 const particles=pool(new T.OctahedronGeometry(.046),spark,128)
 const bursts=Array(8).fill(null)
 let cursor=0,last=0
 return function update(items,race,quality,pickups=[],eye=6){
  const time=race.elapsed
  if(time<last||(!items.length&&!pickups.length))bursts.fill(null)
  last=time
  let count=0
  for(const {x,z} of items){
   if(z<= -200||z>12)continue
   if(count++===96)break
   // Swing instead of spinning edge-on so the emblem stays legible at speed.
   const phase=time*2.9+x*.33+z*.016
   const y=.88+.094*Math.sin(phase)
   const scale=Math.min(1,(200+z)*.06)
   coins.add(transform(x,y,z,scale,.81*Math.sin(phase*.74)))
   if(quality||z> -96)lights.add(transform(x,0,z,scale))
  }
  for(const p of pickups)bursts[cursor++%bursts.length]=p
  const n=quality?16:8
  for(const b of bursts){
   if(!b)continue
   const t=time-b.time
   if(t>=.4)continue
   // Fragments inherit part of the car's velocity, then fall behind as the
   // slipstream slows them. Fade before they can cross the camera lens.
   const travel=(1-Math.exp(-3*t))/3
   const z=race.distance-b.at-b.speed*.7*travel
   const fade=(1-t/.4)*Math.min(1,(eye-z-1.4)*.5)
   if(fade<=0)continue
   for(let i=0;i<n;i++){
    const a=i*2.4+b.at,v=6+i%5
    particles.add(transform(b.x+Math.cos(a)*v*travel,.88+(3+.66*v*Math.sin(a))*t-4.9*t*t,
     z+travel*3*Math.sin(3.7*i),fade*.63,a+13*t,fade,fade*1.6))
   }
  }
  coins.flush();lights.flush();particles.flush()
 }
}
