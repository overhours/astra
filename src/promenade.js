import * as T from 'three'
import {canvasMap,randomSeed,pi,paint,basic,mesh,box,pack,tube,rod} from './geometry.js'

// Backlit bougainvillea, with sword leaves breaking up the silhouette of each bed.
// Bake the leaf detail once, then layer it at different depths along the road.
export function garden(){
 const root=new T.Group(),r=randomSeed(1054)
 const map=canvasMap(1536,256,(c,w,h)=>{
  for(let i=0;i<66;i++){
   const x=r()*w,y=113+r()*107,span=48+r()*53
   for(let j=0;j<220;j++){
    const a=r()*pi*2,d=Math.sqrt(r()),u=x+span*d*Math.cos(a),v=y+span*.72*d*Math.sin(a)
    const l=Math.round(13+r()*14+(y-v)*.19)
    c.fillStyle='hsl('+(116+r()*57)+',38%,'+l+'%)'
    c.beginPath();c.ellipse(u,v,4+r()*8,2+r()*3,a,0,pi*2);c.fill()
   }
   if(i%4===0){
    for(let j=0;j<80;j++){
     c.fillStyle=['#fb637d','#bd2455','#eb3b5d','#ff9987','#921947'][Math.floor(r()*5)]
     const a=r()*pi*2,d=r()*42
     c.beginPath();c.ellipse(x+Math.cos(a)*d,y-40+Math.sin(a)*d*.74,5,3,a,0,pi*2);c.fill()
    }
   }
  }
  for(let i=0;i<18;i++){
   const x=r()*w,y=183+r()*56
   for(let j=0;j<32;j++){
    const u=(r()-.5)*210,v=y-(1-Math.abs(u)*.006)*(90+100*r())
    c.fillStyle=['#3e724d','#6d995e','#124136','#26594a','#226455'][Math.floor(r()*5)]
    c.beginPath();c.moveTo(x-6,y);c.quadraticCurveTo(x+u*.25,v+22,x+u,v)
    c.quadraticCurveTo(x+u*.4,v+21,x+6,y);c.fill()
   }
  }
 })
 const foliage=paint(0xffffff,0,.91,{map,alphaTest:.48,side:T.DoubleSide,emissiveMap:map,emissive:0x888899})
 for(let i=0;i<2;i++){
  const o=mesh(root,new T.PlaneGeometry(11.93,2,8),foliage,i*.95,1.05+i*.33,0)
  o.rotation.y=i?pi/2:-pi/2
 }
 const stone=paint(0x63586a,.3,.58),light=basic(0xffb265)
 light.color.multiplyScalar(2.3)
 box(root,stone,1.65,1.36,11.94,.45,.21,0)
 box(root,light,.07,.062,11.35,-.392,.79,0)
 return pack(root)
}

// Split steel ribs sweep backwards over the road. The inner edge carries a
// continuous opal diffuser. Two smaller tubes trace the seams of the outer skin.
export function canopy(){
 const root=new T.Group()
 const pearl=paint(0xeee6dc,.44,.28),bronze=paint(0x5e4c56,.69,.28),strip=basic(0xffffff)
 for(const s of [-1,1]){
  const path=[[s*13.6,0,0],[s*13.39,5,-.26],[s*12.9,8,-.84],[s*11,10.4,-1.6],
   [s*7.5,12,-2.48],[s*3.2,12.78,-3.1],[0,13,-3.36]]
  tube(root,pearl,path,.38,10,26)
  tube(root,bronze,path.map(([x,y,z])=>[x,y,z-.42]),.19,7,23)
  for(const offset of [-.21,.21]){
   tube(root,strip,path.map(([x,y,z],i)=>[x-s*.315*Math.cos(i*pi/12),y-.315*Math.sin(i*pi/12),z+offset]),.073,6,28)
  }
  rod(root,bronze,[s*13.6,-1,0],[s*13.51,2,0],.84,.55,12)
  for(const h of [1.64,1.85])rod(root,strip,[s*13.52,h,0],[s*13.52,h+.054,0],.612,.612,12)
 }
 return {model:pack(root),strip}
}
