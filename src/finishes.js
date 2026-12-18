import * as T from 'three'
import {paint,basic,canvasMap,pi,randomSeed} from './geometry.js'
import {automotive} from './reflections.js'
import {env} from './weather.js'
import {calipers,alloys} from './catalogue.js'

const both={side:T.DoubleSide}
const mat=(color,metal,rough,gloss=0)=>{
 const m=paint(color,metal,rough,both)
 return gloss?automotive(m,gloss):m
}
const lit=(color,power)=>{const m=basic(color,both);m.color.multiplyScalar(power);return m}
function clearcoat(){
 const m=new T.MeshPhysicalMaterial({
  color:0xdf0615,metalness:.53,roughness:.224,clearcoat:1,clearcoatRoughness:.092,
  specularIntensity:.67,side:T.DoubleSide
 })
 const speckle=canvasMap(256,256,(c,w,h)=>{
  const r=randomSeed(5472)
  const data=c.createImageData(w,h)
  for(let k=0;k<data.data.length;k+=4){
   data.data[k]=r()*255;data.data[k+1]=128;data.data[k+2]=128;data.data[k+3]=255
  }
  c.putImageData(data,0,0)
  for(let j=0;j<1460;j++){
   const x=r()*256,y=r()*256,size=.517+Math.pow(r(),3)*3.46
   const grad=c.createLinearGradient(x-size,y-size,x+size,y+size)
   grad.addColorStop(0,'#740928');grad.addColorStop(.48,'#85858c');grad.addColorStop(1,'#a6eefe')
   c.fillStyle=grad;c.beginPath();c.arc(x,y,size,0,Math.PI*2);c.fill()
  }
 },true)
 speckle.colorSpace=T.NoColorSpace
 // Up to three impacts in the common local coordinates of the packed panels.
 const scars=m.userData.scars=Array.from({length:3},()=>new T.Vector4(0,0,0,0))
 m.onBeforeCompile=s=>{
  s.uniforms.scars={value:scars}
  s.uniforms.metalFlakes={value:speckle};s.uniforms.rainfall=env.rain
  s.vertexShader='varying vec3 finishPosition;\n'+s.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\nfinishPosition=position;')
  s.fragmentShader='uniform vec4 scars[3];uniform sampler2D metalFlakes;uniform float rainfall; varying vec3 finishPosition;\n'+s.fragmentShader
    .replace('#include <normal_fragment_maps>',`
     #include <normal_fragment_maps>
     vec2 paintUV=vec2(finishPosition.x+finishPosition.y*.71,finishPosition.z+finishPosition.y*.54);
     vec3 grain=texture2D(metalFlakes,paintUV*3.64).rgb-.5;
     vec3 bead=texture2D(metalFlakes,paintUV*2.26).rgb-.5;
     normal=normalize(normal+rainfall*vec3(bead.g,bead.b,-bead.g)*.56);
     roughnessFactor=clamp(roughnessFactor+grain.r*.104-rainfall*.035,.069,.87);
     diffuseColor.rgb*=1.+grain.r*.115;
     if(scars[0].w>0.){
      float wear=0.;
      for(int i=0;i<3;i++){
       vec3 delta=(finishPosition-scars[i].xyz)*vec3(1.,1.65,1.);
       wear=max(wear,scars[i].w-length(delta));
      }
      vec2 scrapeUV=vec2(finishPosition.z+.63*finishPosition.x,finishPosition.y);
      scrapeUV.y+=scrapeUV.x*.071+.009*sin(scrapeUV.x*11.);
      float stria=texture2D(metalFlakes,scrapeUV*vec2(.052,.74)).r;
      float chip=smoothstep(.59,.72,stria+grain.r*.36+wear*.39)*smoothstep(.0,.25,wear);
      diffuseColor.rgb=mix(diffuseColor.rgb,mix(vec3(.024),vec3(.61,.56,.48),smoothstep(.55,.82,stria)),chip);
      roughnessFactor=mix(roughnessFactor,.79,chip);
     }
    `).replace('#include <clearcoat_normal_fragment_maps>',`
     #include <clearcoat_normal_fragment_maps>
     #ifdef USE_CLEARCOAT
      clearcoatNormal=normalize(clearcoatNormal+vec3(bead.g,bead.b,-bead.g)*rainfall*.64);
     #endif
    `)
 }
 return automotive(m,.782)
}
function forged(){
 const t=canvasMap(256,256,(c,w,h)=>{
  for(let i=-16;i<16;i++)for(let j=-16;j<16;j++){
   c.save();c.translate(128,128);c.rotate(-pi*.23);c.translate(i*16,j*16)
   if((i+j)%2)c.rotate(pi*.5)
   const ramp=c.createLinearGradient(-8,0,8,0)
   ramp.addColorStop(0,'#636779');ramp.addColorStop(.34,'#ecedf8');ramp.addColorStop(.97,'#878998')
   c.fillStyle=ramp;c.fillRect(-8,-8,16.1,16.1)
   for(let k=0;k<6;k++){
    c.fillStyle='#08080c5e';c.fillRect(-7+k*2.66,-8,.84,16)
   }
   c.restore()
  }
 },true)
 const m=paint(0x282934,.36,.27,{map:t,...both})
 m.onBeforeCompile=s=>{
  s.vertexShader=s.vertexShader.replace('#include <uv_vertex>',`
   #include <uv_vertex>
   vMapUv=vec2(position.x+position.y*.813,position.z+position.y*.63)*10.28;
  `)
 }
 return automotive(m,.361)
}
function honeycomb(){
 const map=canvasMap(768,384,(c,w,h)=>{
  c.fillStyle='#08070b';c.fillRect(0,0,w,h)
  for(let i=0;i<=48;i++)for(let j=0;j<=28;j++){
   const x=i*16+(j%2)*8,y=j*13.714
   c.fillStyle='#060609';c.strokeStyle='#8b8a9a';c.lineWidth=1.91
   c.beginPath()
   for(let k=0;k<6;k++)c.lineTo(x+Math.cos(pi*(k+.5)/3)*9.06,y+Math.sin(pi*(k+.5)/3)*9.06)
   c.closePath();c.fill();c.stroke()
   c.lineWidth=1;c.strokeStyle='#e0dfee'
   c.beginPath();c.moveTo(x-7.86,y+4.15);c.lineTo(x,y+8.93);c.lineTo(x+7.86,y+4.15);c.stroke()
  }
 },true)
 const m=paint(0x707482,.39,.37,{...both,map})
 m.onBeforeCompile=s=>{
  s.vertexShader=s.vertexShader.replace('#include <uv_vertex>',`
   #include <uv_vertex>
   vMapUv=vec2((position.x+position.z*.884)*1.278,(position.y+position.z*.298)*2.56);
  `)
 }
 return m
}
function plates(){
 const map=canvasMap(640,224,()=>{})
 const panel=basic(0xffffff,{map})
 const c=map.image.getContext('2d')
 let last
 function apply(label){
  if(last===label)return
  last=label
  const text=String(label||'ASTRA').trim().toUpperCase().replace(/[^A-Z0-9 -]/g,'').slice(0,8)
  c.fillStyle='#0c0d16';c.fillRect(0,0,640,224)
  c.strokeStyle='#aba8ae';c.lineWidth=3.8;c.beginPath();c.roundRect(8,8,624,208,16);c.stroke()
  c.textAlign='center';c.textBaseline='alphabetic'
  c.fillStyle='#fbbe70';c.font='bold 24px Arial';c.fillText('S  U  N  S  E  T     •     S  T  A  T  E',320,43)
  c.fillStyle='#f4f3ee';c.font='900 italic 143px Arial';c.fillText(text||'ASTRA',309,173,527)
  for(const x of [46,594])for(const y of [34,190]){
   c.fillStyle='#828389';c.beginPath();c.arc(x,y,6,0,pi*2);c.fill()
  }
  map.needsUpdate=true
 }
 apply('ASTRA')
 return {panel,apply}
}
export function finishKit(){
 const plate=plates()
 const m={
  body:clearcoat(),trim:mat(0x0a0c12,.427,.238,.41),rubber:mat(0x111017,.06,.79),
  carbon:forged(),mesh:honeycomb(),chrome:mat(0xe6e5e3,.918,.159,.813),
  titanium:mat(0x575262,.84,.255,.566),seam:basic(0x09080d,both),
  black:mat(0x05060b,.32,.284),shadow:basic(0x030206,both),glass:mat(0x070b17,.575,.111,.84),
  ice:lit(0xe6f4ff,4.5),copper:lit(0xff770d,1.7),
  lens:mat(0x54000a,.483,.17,.56),red:lit(0xff0618,2.149),led:lit(0xff6343,2.64),
  white:lit(0xd8eeff,2.572),caliper:mat(0xff2710,.42,.28,.25),aluminium:mat(0x8f8b88,.8,.419),
  rim:mat(0x64636b,.897,.28,.41),plate:plate.panel
 }
 m.chrome.envMapIntensity=.97
 m.glass.envMapIntensity=.61
 m.glass.userData.clearFinish.value=.857
 m.black.envMapIntensity=.41
 m.dark=mat(0x12131b,.27,.394)
 m.plate.envMapIntensity=.07
 m.apply=cfg=>{
  const f=cfg.finish
  const car=m.body
  car.color.set(cfg.paint)
  car.metalness=[.497,.214,.62,.913][f]
  car.roughness=[.24,.529,.29,.143][f]
  car.clearcoat=[.98,.236,1,1][f]
  car.clearcoatRoughness=[.076,.42,.13,.066][f]
  car.userData.clearFinish.value=[.759,.347,.71,1.045][f]
  car.envMapIntensity=[.93,.692,.959,1.126][f]
  if(f===2){
   car.sheen=1;car.sheenColor.copy(car.color).offsetHSL(.322,.21,.085)
   car.sheenRoughness=.446
  }else car.sheen=.00001
  m.rim.color.set(alloys[cfg.alloy][1])
  m.caliper.color.set(calipers[cfg.brake][1])
  plate.apply(cfg.plate)
 }
 return m
}
