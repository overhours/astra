import * as T from 'three'
import {basic,paint,canvasMap,randomSeed,box,pack,mesh,pi} from './geometry.js'
import {env,envSource} from './weather.js'

// Bake the light pools and silhouettes behind the curtain wall once. One strip
// per property, selected by the instance, so the whole street shares a draw.
function shopfronts(){
 const random=randomSeed(739)
 const map=canvasMap(1024,2048,c=>{
  const rect=(x,y,w,h,col)=>{c.fillStyle=col;c.fillRect(x,y,w,h)}
  const names=['M I R A G E','N O V A','C O R A L','A U R U M','S O L','É L A N','P A L M','L U M E']
  names.forEach((name,i)=>{
   c.save()
   c.translate(0,256*(7-i))
   const hue=[34,202,18,42,29,264,36,188][i]
   const light='hsl('+hue+',95%,82%)'
   rect(0,0,1024,256,'#151728')
   for(let y of [0,114]){
    for(let k=0;k<8;k++){
     const x=k*128
     c.save()
     c.beginPath();c.rect(x,y,128,120);c.clip()
     const g=c.createRadialGradient(x+64,y+20,0,x+64,y+24,108)
     g.addColorStop(0,light);g.addColorStop(.34,'hsl('+hue+',53%,50%)');g.addColorStop(1,'#171626')
     rect(x,y,128,120,g)
     for(let j=0;j<16;j++)rect(x+8*j,y,2,120,'#17132730')
     rect(x,y,128,13,'#0e0b1dab')
     rect(x,y+13,128,2,light)
     for(let j=0;j<3;j++){
      const px=x+34+j*29,d=22+random()*19
      rect(px,y,2,d,'#422831')
      c.shadowColor=light;c.shadowBlur=12
      rect(px-3,y+d,8,12,'#fff9e3')
      c.shadowBlur=0
     }
     // Lounges and indoor planting
     rect(x+31,y+73,70,19,'#342638')
     rect(x+25,y+81,82,17,'#171828')
     rect(x+13,y+76,16,21,'#2d2638')
     for(let j=0;j<11;j++){
      c.fillStyle='#12202a';c.beginPath()
      c.ellipse(x+21,y+65,3,11+random()*15,random()*2-1,0,2*pi);c.fill()
     }
     rect(x,y+99,128,21,'#16193299')
     rect(x,y,7,120,'#121221')
     rect(x+7,y,2,120,'#ffffff55')
     if(random()<.3){
      rect(x,y,128,120,'#0c182991')
      for(let j=0;j<8;j++)rect(x+16*j,y,5,120,'#090c1899')
     }
     rect(x+64,y,3,120,'#1b192a')
     c.restore()
    }
   }
   rect(0,94,1024,27,'#171621')
   rect(0,118,1024,2,light)
   rect(0,221,1024,35,'#131322')
   rect(337,0,350,100,'#101120')
   for(let j=0;j<57;j++)rect(342+6*j,0,2,98,'#393342')
   c.font='bold 43px Segoe UI';c.textAlign='center';c.fillStyle='#fff8ed'
   c.shadowColor=light;c.shadowBlur=9
   c.fillText(name,512,65)
   c.restore()
  })
 })
 const mat=basic(0xffffff,{map})
 mat.onBeforeCompile=s=>{
  Object.assign(s.uniforms,env)
  s.vertexShader=s.vertexShader.replace('#include <uv_vertex>','#include <uv_vertex>\n#ifdef USE_INSTANCING_COLOR\n vMapUv.y=(vMapUv.y+instanceColor.r)/8.;\n#endif')
  s.fragmentShader=envSource+s.fragmentShader.replace('#include <color_fragment>','').replace('#include <opaque_fragment>',`
   float pane=fract(vMapUv.x*16.);
   outgoingLight*=.53+night*.99;
   outgoingLight+=vec3(.025,.047,.073)*(.45+dayLight)*pane;
   outgoingLight+=sky_mist*.085*dayLight;
   #include <opaque_fragment>
  `)
 }
 return mat
}

export function galleries(){
 const root=new T.Group(),glass=shopfronts()
 const bronze=paint(0x645563,.67,.32),light=basic(0xffdfac)
 light.color.multiplyScalar(2)
 box(root,bronze,7,10,30,3.5,2.6,0)
 mesh(root,new T.PlaneGeometry(30,8),glass,-.04,3.6).rotation.y=-pi/2
 for(const y of [3.9,7.6]){
  box(root,bronze,8.6,.29,30.3,2.7,y,0)
  box(root,light,.06,.064,30.34,-1.61,y+.05,0)
 }
 for(let i=-4;i<=4;i++){
  const h=Math.abs(i)<2?3.9:7.6
  box(root,bronze,.54,h,.32,-.64,h/2,i*3.72)
  if(Math.abs(i)>=3)box(root,light,.04,7.2,.064,-.93,3.8,i*3.72)
 }
 return {model:pack(root),glass}
}
