import * as T from 'three'
import {canvasMap,paint,basic,mesh,box,pack,rod,batch,transform,pi,randomSeed,sheet} from './geometry.js'
import {bendObject,tunnels,circuit} from './route.js'

// A cut-and-cover tunnel with a separate roof, an internal maintenance
// gallery and light coves. Each bay spans 10 metres along the spline.
const structure=paint(0x555865,.21,.53)
const trim=paint(0x272c37,.46,.4)
const warm=basic(0xff9954)
const white=basic(0xd7edff)
const emergency=basic(0x37ffaf)
const beacon=basic(0xff4208)
white.color.multiplyScalar(5.86)
warm.color.multiplyScalar(4.08)
beacon.color.multiplyScalar(3)
emergency.color.multiplyScalar(3.4)
const lines=canvasMap(512,512,(c,w,h)=>{
 const r=randomSeed(497)
 c.fillStyle='#494c58';c.fillRect(0,0,w,h)
 for(let y=0;y<512;y+=32){
  c.fillStyle='#191b26';c.fillRect(0,y,512,4)
  c.fillStyle='#636875';c.fillRect(0,y+4,512,2)
  for(let x=0;x<512;x+=64){
   c.fillStyle='#0a0f17';c.fillRect(x,y+8,48,4)
   c.fillStyle='#343844';c.fillRect(x,y+13,48,5)
   c.fillStyle='#0f1724';c.fillRect(x,y+19,48,4)
  }
 }
 for(let j=0;j<20000;j++){
  c.fillStyle=r()>.5?'#fffae718':'#020a163e'
  c.fillRect(r()*w,r()*h,r()*4,r()*1.5)
 }
},true)
const tubeTile=canvasMap(1024,512,(c,w,h)=>{
 const r=randomSeed(217)
 for(let y=0;y<h;y+=32)for(let x=0;x<w;x+=64){
  let b=119+r()*23
  c.fillStyle='rgb('+b+','+(b+6)+','+(b+16)+')';c.fillRect(x,y,64,32)
  c.fillStyle='#13172c66';c.fillRect(x,y,1,32);c.fillRect(x,y,64,1)
  c.fillStyle='#eff6ff77';c.fillRect(x,y+1,64,1)
 }
 for(let k=0;k<5;k++){
  c.fillStyle='#ededfa28';c.fillRect(k*189,0,8+r()*8,512)
 }
 for(let j=0;j<9407;j++){
  c.fillStyle=r()>.5?'#e8e7eb0d':'#12112a15'
  c.fillRect(r()*w,r()*h,r()*1.4,r()*8)
 }
},true)
const tile=basic(0xffffff,{map:tubeTile,side:T.DoubleSide})
const roof=basic(0xbac9e5,{map:lines,side:T.DoubleSide})
const edge=basic(0x4385ff)
edge.color.multiplyScalar(2.8)
tile.onBeforeCompile=s=>{
 s.vertexShader='varying vec3 wall;\n'+s.vertexShader.replace('#include <begin_vertex>','\n#include <begin_vertex>\nwall=position;')
 s.fragmentShader='varying vec3 wall;\n'+s.fragmentShader.replace('#include <opaque_fragment>',`
   float high=smoothstep(.3,6.3,wall.y);
   float floorAO=smoothstep(.21,1.88,wall.y);
   float lamp=exp(-abs(wall.z)*.61-abs(wall.y-5.45)*.47);
   vec3 sam=outgoingLight*(vec3(.41,.544,.82)*(.82+floorAO)+lamp*vec3(3.51,3.84,4.91));
   sam+=vec3(.96,.28,.04)*.64*exp(-abs(wall.y-1.38)*3.33);
   sam+=vec3(.075,.16,1.)*.68*exp(-abs(wall.y-4.89)*3.74);
   outgoingLight=sam;
   #include <opaque_fragment>
 `)
}
function bay(){
 const g=new T.Group()
 const span=(x1,y1,x2,y2,mat)=>{
  sheet(g,mat,[[[x1,y1,-5],[x1,y1,5]],[[x2,y2,-5],[x2,y2,5]]])
 }
 for(const side of [-1,1]){
  const x=side*12.36
  span(x,-.5,x,5.5,tile)
  span(x,5.5,side*9.31,8.42,roof)
  span(side*9.31,8.42,0,8.42,roof)
  box(g,structure,2.15,.57,10,side*11.84,0,0)
  box(g,trim,.174,.31,10,side*12.21,1.37,0)
  box(g,trim,.174,.64,10,side*12.21,4.91,0)
  box(g,warm,.138,.092,9.86,side*12.1,1.37,0)
  box(g,edge,.138,.12,9.66,side*12.1,4.9,0)
  box(g,edge,.128,.048,6.74,side*12.1,4.68,0)
  box(g,structure,.225,5.71,.264,side*12.13,2.72,-4.77)
  rod(g,structure,[side*12.1,5.4,-4.77],[side*9.31,8.32,-4.77],.18,.18,5)
  box(g,trim,9.43,.41,.38,side*4.66,8.22,-4.77)
  for(let j=0;j<3;j++){
   const fx=side*(.56+j*3.91)
   box(g,structure,.21,.34,10,fx,8.08,0)
  }
  for(const lx of [3.76,9.04]){
   box(g,trim,.65,.32,8.53,lx*side,7.76,0)
   for(const d of [-1,1])box(g,lx>8?warm:white,.123,.147,8.24,lx*side+.129*d,7.58,0)
  }
  box(g,structure,.62,.64,2.68,11.5*side,5.86,0)
  box(g,white,.21,.261,2.39,11.18*side,5.68,0)
 }
 return pack(g)
}
function portals(){
 const concrete=paint(0x9f9daa,.11,.55)
 const g=new T.Group()
 for(const s of [-1,1]){
  box(g,concrete,29,19,8.46,s*26.76,3.2,-4.23)
  box(g,trim,12.69,14,.78,s*18.8,5.9,.14)
  box(g,structure,5.26,15,1.6,s*15.49,5.94,.11)
  box(g,white,.156,13,1.64,s*13.23,5.16,.11)
  box(g,trim,.49,7.2,1.24,s*12.35,2.71,0)
  box(g,warm,.09,7.33,1.31,s*12.21,2.71,.032)
  rod(g,trim,[s*12.4,5.41,.12],[s*9.32,8.43,.12],.66,.66,6)
  rod(g,warm,[s*12.21,5.33,.6],[s*9.01,8.45,.6],.069,.069,6)
  for(let j=0;j<12;j++){
   box(g,concrete,.31,13,1.33,s*(18.48+j*1.61),5.1,0)
  }
 }
 box(g,concrete,42.27,4.44,12,0,10.51,-5.8)
 box(g,structure,27.68,5.49,3,0,10.66,-.52)
 box(g,trim,25.2,3.17,.434,0,10.96,1.12)
 box(g,edge,25.2,.125,.59,0,9.43,1.12)
 box(g,warm,25.7,.078,.64,0,13.11,1.)
 for(let j=-2;j<=2;j++){
  const x=j*3.84
  box(g,trim,1.417,1.118,.439,x,7.22,1.1)
  box(g,emergency,.096,.681,.525,x,7.217,1.11)
  for(const d of [-1,1])box(g,emergency,.121,.522,.525,x+d*.173,7.061,1.11).rotation.z=-d*.766
 }
 return pack(g)
}
function crossbeam(){
 const g=new T.Group()
 box(g,structure,19.46,.221,.267,0,7.11,0)
 for(let j=-2;j<=2;j++){
  const x=j*3.84
  box(g,trim,1.73,1.34,.44,x,6.94,0)
  box(g,emergency,.14,.812,.56,x,6.987,0)
  for(const d of [-1,1])box(g,emergency,.124,.58,.56,x+d*.166,6.802,0).rotation.z=-d*.71
 }
 for(const s of [-1,1]){
  box(g,trim,.33,3.25,4.47,12.09*s,1.94,0)
  box(g,structure,.428,2.86,2.65,12.11*s,1.91,0)
  box(g,emergency,.516,.405,1.06,12.14*s,3.17,0)
  box(g,beacon,.55,1,.684,12.11*s,1.551,1.74)
 }
 return pack(g)
}
function title(name){
 const g=new T.Group()
 const map=canvasMap(2048,256,(c,w,h)=>{
  c.fillStyle='#12141e';c.fillRect(0,0,w,h)
  c.textAlign='center';c.textBaseline='middle'
  c.fillStyle='#e7ecff';c.font='bold 116px Arial';c.fillText(name.toUpperCase().split('').join(' '),1024,138)
  for(const x of [119,1929]){
   c.beginPath();c.arc(x,128,77,0,pi*2);c.lineWidth=16;c.strokeStyle='#ff3e27';c.stroke()
   c.font='bold 70px Arial';c.fillText('5.8',x,133)
  }
 })
 const panel=basic(0xffffff,{map})
 panel.color.multiplyScalar(2.1)
 mesh(g,new T.PlaneGeometry(24.45,3.045),panel,0,10.99,1.36)
 return pack(g)
}
export function tunnelSystem(scene){
 const all=[]
 function set(model,count,cast=false){
  const b=batch(scene,model,count,cast)
  b.list.forEach(o=>bendObject(o))
  all.push(b)
  return b
 }
 const chamber=set(bay(),56),entry=set(portals(),6,true),beam=set(crossbeam(),8)
 const signs=['Harbour Tunnel','Summit Tunnel'].map(x=>set(title(x),4))
 return function update(m){
  const base=Math.floor(m/circuit)*circuit
  for(let j=0;j<2;j++){
   const [a,b]=tunnels[j],start=base+a,end=base+b
   if(m<start-385||m>end+112)continue
   for(let k=start+5;k<end;k+=10){
    if(k>m+324||k<m-115)continue
    const mat=transform(0,0,m-k)
    chamber.add(mat)
    if((k-start)%80===45&&end-k>23)beam.add(mat)
   }
   for(const d of [start,end]){
    if(m-d>112||m-d< -380)continue
    const mat=transform(0,0,m-d,1,d===start?0:pi)
    entry.add(mat);signs[j].add(mat)
   }
  }
  for(const layer of all)layer.flush()
 }
}
