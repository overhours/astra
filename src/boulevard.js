import * as T from 'three'
import {basic,paint,canvasMap,box,rod,pack,mesh,batch,transform,pi} from './geometry.js'
import {env,envSource} from './weather.js'
import {bendObject,local,circuit,gradeAt,centerAt} from './route.js'

const styleGuide=[
 ['SOLSTICE','BEACH CLUB','#ee4d76','#241342',0],
 ['MÉRIDIEN','HOTEL & SPA','#ffc576','#331833',1],
 ['VELOCITY','RACING SERIES','#ff3861','#111029',2],
 ['CORAL','RESIDENCES','#ffba82','#095977',3],
 ['NIGHTWAVE','103.8 FM','#bd66fe','#1d1365',4],
 ['EASTPORT','YACHT CLUB','#62e5eb','#031036',3],
 ['AVIA','SUNSET AIRLINES','#70c1ff','#162d79',2],
 ['OPAL','GRAND CASINO','#ffbf81','#42163c',1]
]
function billboardArt(){
 return canvasMap(896,styleGuide.length*384,(c,w,h)=>{
  styleGuide.forEach(([name,text,accent,background,mark],i)=>{
   c.save();c.translate(0,i*384);c.beginPath();c.rect(0,0,w,384);c.clip()
   const g=c.createRadialGradient(210,145,10,210,145,580)
   g.addColorStop(0,accent);g.addColorStop(.19,background);g.addColorStop(1,'#050514')
   c.fillStyle=g;c.fillRect(0,0,w,384)
   c.strokeStyle=accent;c.lineWidth=5;c.fillStyle=accent
   c.shadowColor=accent;c.shadowBlur=19
   c.save();c.translate(174,195)
   switch(mark){
    case 0:
     for(let j=0;j<12;j++){
      c.beginPath();c.arc(0,-14,94,pi*j/6,pi*(j+.93)/6);c.stroke()
     }
     c.beginPath();c.arc(0,-14,78,0,2*pi);c.fill()
     c.shadowBlur=0;c.fillStyle=background
     for(let j=0;j<6;j++)c.fillRect(-118,j*11,236,2+j*1.36)
     break
    case 1:
     for(let j=0;j<6;j++){
      c.rotate(pi/3);c.strokeRect(-43,-43,112,112)
     }
     break
    case 2:
     c.transform(1,0,-.49,1,0,0)
     for(let j=0;j<3;j++)c.fillRect(-79+56*j,-83,41,166)
     break
    case 3:
     for(let j=0;j<5;j++){
      c.beginPath();c.moveTo(-95,-21+j*17)
      c.bezierCurveTo(-23,-119+j*17,36,47+j*17,92,-61+j*17);c.stroke()
     }
     break
    default:
     for(let j=0;j<21;j++){
      const size=23+Math.abs(Math.cos(j*1.355)*123)
      c.fillRect(j*9-90,-size/2,5,size)
     }
   }
   c.restore()
   c.textBaseline='middle';c.textAlign='left';c.fillStyle='#fff8ef'
   c.font=mark===1?'bold 109px Georgia':mark===2?'italic 900 119px Arial':'bold 115px Arial'
   c.fillText(name,332,165,498)
   c.fillStyle=accent;c.font='bold 32px Arial';c.fillText(text.split('').join(' '),341,261,483)
   c.shadowBlur=0;c.fillRect(295,71,2,231)
   c.fillRect(22,361,852,3);c.fillRect(22,20,852,3)
   c.fillStyle='#00001b3a'
   for(let j=0;j<384;j+=4)c.fillRect(0,j,w,1)
   c.restore()
  })
 })
}
const surface=basic(0xffffff,{map:billboardArt()})
surface.onBeforeCompile=s=>{
 Object.assign(s.uniforms,env)
 s.vertexShader=s.vertexShader.replace('#include <uv_vertex>',`
  #include <uv_vertex>
  vMapUv.y=1.-(instanceColor.r+.994-uv.y*.988)/${styleGuide.length}.;
 `)
 s.fragmentShader=envSource+s.fragmentShader.replace('#include <color_fragment>','').replace('#include <opaque_fragment>',`
  outgoingLight*=1.36+1.28*night;
  outgoingLight+=.121*outgoingLight*pow(max(0.,cos(6.283185*(vMapUv.x-weatherTime*.379))),19.);
  #include <opaque_fragment>
 `)
}
const frame=paint(0x242737,.515,.4)
const white=paint(0xe0d9d9,.221,.34)
const trim=paint(0x6f7180,.55,.26)
const cyan=basic(0x22cbff)
const warm=basic(0xffcc91)
const body=paint(0xb4b9c4,.61,.26)
const glazing=paint(0x12233e,.52,.191)
const beacon=basic(0xff4c45)
warm.color.multiplyScalar(2.5);cyan.color.multiplyScalar(2.7)
beacon.color.multiplyScalar(3.2)
function billboard(){
 const g=new T.Group()
 box(g,frame,12.47,5.64,.72,0,10.62,0)
 box(g,trim,12.68,.21,.91,0,7.74,0)
 box(g,trim,12.68,.21,.91,0,13.49,0)
 mesh(g,new T.PlaneGeometry(12.12,5.21),surface,0,10.62,.382)
 rod(g,frame,[0,-2,0],[0,7.67,0],.765,.475,12)
 for(const d of [-1,1]){
  rod(g,trim,[0,5.09,0],[4.718*d,7.74,0],.183)
  box(g,beacon,.109,.166,.178,5.89*d,13.61,0)
 }
 for(let i=-2;i<=2;i++){
  box(g,trim,.116,5.73,.269,i*2.62,10.62,-.427)
  rod(g,frame,[i*2.51,7.75,.342],[i*2.51,7.91,1.23],.057)
  box(g,warm,.391,.127,.227,i*2.51,7.98,1.18)
 }
 return pack(g)
}
const lantern=basic(0xffda82)
lantern.color.multiplyScalar(2.17)
function metro(){
 const root=new T.Group()
 const pass=paint(0x1c243b,.12,.56)
 const accent=paint(0x254883,.32,.31)
 for(let k=0;k<4;k++){
  const g=new T.Group()
  g.position.x=(k-1.5)*14.16
  box(g,body,13.98,3.09,3.04,0,1.73,0,.386)
  box(g,white,13.63,.284,2.55,0,3.294,0,.107)
  box(g,frame,13.35,.497,2.14,0,.232,0)
  for(const s of [-1,1]){
   box(g,glazing,13.76,1.323,.127,0,2.13,s*1.471)
   box(g,accent,13.81,.594,.068,0,.884,s*1.515)
   box(g,cyan,13.687,.071,.089,0,1.183,s*1.521)
   for(let i=-4;i<=4;i++){
    const x=i*1.45
    const door=i===-3||i===3
    if(door)box(g,trim,1.121,2.46,.062,x,1.61,s*1.534)
    box(g,lantern,door?.661:1.262,.922,.112,x,2.12,s*1.547)
    box(g,frame,.075,1.138,.126,x,2.116,s*1.556)
    if(!door){
     box(g,pass,.477,.513,.119,x+.304,1.941,s*1.563)
     mesh(g,new T.SphereGeometry(.158,8,6),pass,x+.302,2.252,s*1.588)
    }
   }
   box(g,glazing,.17,1.363,2.724,s*6.919,2.154,0)
  }
  root.add(g)
 }
 return pack(root)
}

export function boulevard(scene,crosses){
 const boards=batch(scene,billboard(),15,true)
 boards.list.forEach(o=>bendObject(o,true))
 const train=metro()
 scene.add(train)
 const tint=new T.Color()
 const routes=crosses.filter((_,i)=>[0,1,3,5,7].includes(i))
 const signs=[
  [-1,127,0],[1,287,2],[-1,424,5],[1,512,3],[1,1153,4],[-1,1249,1],
  [1,1368,7],[-1,1512,3],[1,2041,3],[1,2257,4],[1,2412,0],[1,2611,2],
  [1,2846,1],[-1,3128,7],[-1,3341,5],[1,3512,1],[-1,3568,4],[1,4308,4],
  [-1,4383,2],[1,4507,7],[-1,4576,3],[1,4656,1],[-1,5164,0],[-1,5494,6],
  [1,5754,6],[-1,6233,4],[1,6353,0]
 ]
 return m=>{
  train.visible=false
  for(let i=0;i<routes.length;i++){
   const z=local(m-routes[i]+circuit*.5)-circuit*.5
   if(z< -246||z>80||!scene.userData.view.visible(0,9,z,37,3,2))continue
   train.visible=true
   const x=83*Math.tanh((z+72)*.0058)*(i%2===0?1:-1)
   train.position.set(x+centerAt(z),7.749+gradeAt(z),z)
   break
  }
  for(const [side,at,id] of signs){
   const z=local(m-at+circuit*.5)-circuit*.5
   if(z< -234||z>96)continue
   boards.add(transform(side*19.77,0,z,1,-side*.668),tint.setRGB(id,1,1),surface)
  }
  boards.flush()
 }
}
