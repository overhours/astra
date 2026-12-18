import * as T from 'three'
import {canvasMap,paint,basic,mesh,box,pack,rod,polygon,pi,sheet} from './geometry.js'
import {local,gradeAt,centerAt} from './route.js'
import {env,envSource} from './weather.js'

const enamel=paint(0xf0ede9,.25,.274,{side:T.DoubleSide})
const aluminium=paint(0x938996,.58,.433)
const rubber=paint(0x110d1b,.11,.81)
const shadow=paint(0x252a45,.52,.32)
const glass=paint(0x19304c,.42,.135,{side:T.DoubleSide})
const royal=paint(0x345ad7,.47,.24,{side:T.DoubleSide})
const neon=(c,i)=>{const m=basic(c);m.color.multiplyScalar(i);return m}
const warm=neon(0xffc781,3.53),cool=neon(0x84eaff,3.8),red=neon(0xff294e,3.2)
const white=neon(0xe7fbff,4.39)
const fine=basic(0x767289)
// A cable wheel with free-hanging cabins. The ring LEDs chase around its rim.
function observation(){
 const root=new T.Group()
 const lights=basic(0xffffff)
 lights.onBeforeCompile=s=>{
  s.vertexShader='varying vec2 ring;\n'+s.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\n ring=position.xy;')
  s.fragmentShader=envSource+'varying vec2 ring;\n'+s.fragmentShader.replace('#include <opaque_fragment>',`
    float h=sin(2.*atan(ring.y,ring.x)+weatherTime*1.131);
    outgoingLight=mix(vec3(.046,.427,1.),vec3(1.,.034,.136),smoothstep(-.78,.42,h))*(2.6+night*4.2);
    #include <opaque_fragment>
   `)
 }
 const frame=new T.Group()
 for(const s of [-1,1]){
  for(const d of [-1,1]){
   rod(frame,enamel,[s*14,-47,d*11],[0,0,d*4],1.73,.914,9)
   rod(frame,cool,[s*14.92,-47,d*11.92],[.68,0,d*4.65],.176)
  }
  rod(frame,shadow,[0,0,0],[0,0,s*6.77],3.131,2.498,18)
  rod(frame,white,[0,0,s*6.61],[0,0,s*6.86],2.1,2.1,18)
  box(frame,shadow,44,4.91,8.7,0,-43,s*9.1)
  box(frame,warm,44.3,.24,8.9,0,-41.28,s*9.1)
 }
 box(frame,aluminium,63,20,32,0,-56,0)
 box(frame,enamel,56,1.9,30,0,-46,0)
 for(const x of [-1,1]){
  box(frame,glass,12,5,28,23*x,-42,0)
  box(frame,red,12.3,.22,28.2,23*x,-40,0)
 }
 const wheel=new T.Group()
 const pods=[]
 const count=32
 const glider=new T.Group()
 mesh(glider,new T.SphereGeometry(1,12,8),glass).scale.set(1.31,1.71,2.327)
 rod(glider,aluminium,[0,-1.48,0],[0,-.997,0],1.03,1.312,12).scale.z=1.38
 rod(glider,warm,[0,-1.06,0],[0,-.94,0],1.336,1.36,12).scale.z=1.46
 rod(glider,enamel,[0,1.158,0],[0,1.547,0],1.241,.69,12).scale.z=1.543
 rod(glider,white,[0,1.017,0],[0,1.193,0],1.342,1.275,12).scale.z=1.466
 const pod=pack(glider)
 const units=pod.children.map(part=>{
  const m=new T.InstancedMesh(part.geometry,part.material,count);root.add(m);m.frustumCulled=false
  return m
 })
 for(let i=0;i<count;i++){
  const a=i*pi*2/count
  const p=(r,z=0,k=0)=>[Math.sin(a+k)*r,Math.cos(a+k)*r,z]
  for(const s of [-1,1]){
   rod(wheel,enamel,p(37,s*1.79),p(37,s*1.79,2*pi/count),.29,.29,6)
   rod(wheel,lights,p(37.47,s*2.08),p(37.47,s*2.08,2*pi/count),.186,.186,5)
   rod(wheel,lights,p(35.77,s*1.79),p(35.77,s*1.79,2*pi/count),.079,.079,5)
   rod(wheel,aluminium,p(37,s*1.79),p(35.89,s*1.79,2*pi/count),.092,.092,5)
   rod(wheel,fine,p(37,s*1.79),p(2.1,3.4*s,.7*s),.056,.056,4)
   if(i%2===0)rod(wheel,lights,p(35,s*1.79),p(9,3.4*s,.7*s),.061,.061,4)
   rod(wheel,enamel,p(37,s*1.79),p(39.1,s*1.47),.19,.19,5)
  }
  pods.push(a)
 }
 const rotor=pack(wheel)
 root.add(pack(frame),rotor)
 const m=new T.Matrix4()
 return {object:root,update(t){
  rotor.rotation.z=-t*.028
  for(let i=0;i<pods.length;i++){
   const a=pods[i]-rotor.rotation.z
   m.makeTranslation(39.13*Math.sin(a),39.13*Math.cos(a),0)
   for(const part of units)part.setMatrixAt(i,m)
  }
  for(const part of units)part.instanceMatrix.needsUpdate=true
 }}
}

// A twin-jet transport with swept wings, engine fans and landing gear.
function airliner(){
 const g=new T.Group()
 const rings=[[-21.45,.131,-.62],[-21.05,.61,-.49],[-19.92,1.3,-.3],[-18.5,1.88,-.04],[-16,2.057,0],[-11,2.11,0],[7,2.113,0],[11.5,2.08,0],[14.6,1.696,.34],[17.3,1.107,.879],[20.64,.672,1.52],[22.5,.24,1.76]]
 const rows=rings.map(([z,r,y])=>Array.from({length:29},(_,i)=>{
  const f=i/28*2*pi
  return [Math.cos(f)*r,Math.sin(f)*r+y,z]
 }))
 sheet(g,enamel,rows,true)
 function foil(mat,base,tip,y,width){
  const [a,b,c,d]=[base[0],base[1],tip[0],tip[1]]
  const wing=[a,b].map((x,i)=>[x,y[i],i?d:c])
  const back=wing.map(([x,v,z],i)=>[x,v,z+width[i]])
  const ht=(p,l)=>[p[0],p[1]+l,p[2]]
  sheet(g,mat,[[wing[0],ht(wing[0],.61),ht(back[0],.16),back[0],wing[0]],
   [wing[1],ht(wing[1],.17),ht(back[1],.066),back[1],wing[1]]])
 }
 const insignia=canvasMap(768,192,(c,w,h)=>{
  c.fillStyle='#1c419e';c.font='bold italic 137px Arial';c.fillText('A V I A',89,145)
  c.fillStyle='#ff5043';c.fillRect(85,159,422,14)
 })
 const wordmark=basic(0xffffff,{map:insignia,alphaTest:.46})
 for(const s of [-1,1]){
  foil(enamel,[1.31*s,18.7*s],[-5.39,4.68],[-1.57,.79],[8.78,1.68])
  foil(enamel,[.67*s,7.54*s],[14.2,19.63],[.8,1.55],[4.34,1.71])
  polygon(g,royal,[[18.62*s,.819,4.67],[18.61*s,.819,6.36],[19.38*s,2.59,6.59],[19.36*s,2.59,5.83]])
  rod(g,s<0?red:cool,[18.797*s,1.044,5.12],[18.799*s,1.27,5.12],.137)
  for(let i=0;i<36;i++){
   const z=-15.86+i*.757
   if(i===3||i===30||i===22)continue
   const p=mesh(g,new T.SphereGeometry(.164,7,6),i%4===1?warm:glass,s*2.013,.643,z)
   p.scale.set(.619,1.54,1.013)
  }
  for(let i=0;i<4;i++){
   const z=[-13.6,-5.341,.72,9.17][i]
   box(g,aluminium,.062,1.52,.751,s*2.089,.161,z,.025)
   box(g,enamel,.069,1.42,.655,s*2.096,.163,z,.023)
  }
  mesh(g,new T.PlaneGeometry(5.71,1.326),wordmark,s*2.135,-.168,-9.4).rotation.y=s*pi*.5
  sheet(g,glass,[[[.11*s,.28,-20.378],[1.241*s,.14,-20.08],[1.712*s,.27,-18.827]],
                [[.16*s,.981,-19.197],[1.04*s,.826,-19.34],[1.689*s,.92,-18.39]]])
  const x=s*6.731
  rod(g,enamel,[x,-1.95,-5.2],[x,-.537,-1.863],.38,.59)
  rod(g,royal,[x,-2.14,-6.67],[x,-2.14,-2.83],1.36,1.11,18)
  rod(g,aluminium,[x,-2.14,-6.948],[x,-2.14,-6.54],1.373,1.367,18)
  rod(g,rubber,[x,-2.14,-6.985],[x,-2.14,-6.93],1.21,1.21,20)
  for(let j=0;j<9;j++){
   box(g,shadow,.052,2.116,.091,x,-2.14,-7).rotation.z=pi*j/9
  }
  rod(g,shadow,[x,-2.14,-2.911],[x,-2.14,-1.7],1.048,.673,14)
  rod(g,aluminium,[x,-2.14,-7.266],[x,-2.14,-6.854],.126,.392,10)
  for(const k of [-1,1]){
   rod(g,aluminium,[2.49*s,-1.29,1.55+k*.73],[2.735*s,-4.4,2.48],.105)
   const a=2.73*s+k*.267
   rod(g,rubber,[a-.186,-4.24,2.47],[a+.186,-4.24,2.47],.586,.586,12)
   rod(g,aluminium,[a-.213,-4.24,2.47],[a+.213,-4.24,2.47],.352,.352,12)
  }
  rod(g,rubber,[0,-4.413,-15.32],[s*.434,-4.413,-15.32],.373,.373,12)
  rod(g,white,[1.63*s,-1.07,-5.4],[1.63*s,-1.07,-5.63],.181)
 }
 rod(g,aluminium,[0,-1.46,-15.49],[0,-4.45,-15.29],.154)
 box(g,red,.273,.292,.338,0,-2.071,-2.08)
 const fin=[[-.284,1.29,12.3],[-.11,8.174,19.61],[-.101,8.19,21.85],[-.293,1.611,20.784]]
 const alt=fin.map(([x,y,z])=>[-x,y,z])
 polygon(g,royal,fin);polygon(g,royal,alt)
 sheet(g,royal,[fin,alt])
 rod(g,red,[0,8.1,21.85],[0,8.352,21.85],.144)
 const jet=pack(g)
 for(const o of jet.children)o.castShadow=true
 return jet
}

function controlTower(){
 const g=new T.Group()
 const column=(mat,y,h,r,r2=r,n=12)=>mesh(g,new T.CylinderGeometry(r2,r,h,n),mat,0,y+h/2,0)
 column(shadow,-16,19,10,10)
 column(enamel,0,27,4.33,3.79)
 for(let i=0;i<7;i++){
  column(shadow,4+i*3,.61,4.416-i*.061)
 }
 column(shadow,27,4,3.8,10)
 column(warm,30,.31,9.16)
 column(enamel,31,1,10.42)
 column(glass,32,4,8.1,10)
 column(cool,35.77,.19,10.13)
 column(enamel,36,1,10.77)
 column(warm,36.9,.29,10.89)
 column(aluminium,37,1.12,8.32,3.88)
 mesh(g,new T.SphereGeometry(3.61,16,9),enamel,0,40.47,0)
 for(let j=0;j<12;j++){
  const a=j*2*pi/12,x=Math.cos(a),z=Math.sin(a)
  rod(g,shadow,[x*8.12,31.71,z*8.12],[x*10,36,z*10],.138)
  if(j%3===0){
   rod(g,aluminium,[x*7.45,36,z*7.45],[x*7.45,45,z*7.45],.106)
   box(g,red,.344,.54,.344,x*7.45,44.94,z*7.45)
  }
 }
 return pack(g)
}
function terminal(){
 const g=new T.Group()
 box(g,shadow,38,18,136,0,-4.31,0)
 box(g,glass,38.5,9.5,136.5,0,7,0)
 for(let i=-14;i<=14;i++){
  const z=i*4.72
  rod(g,enamel,[-21,1,z],[-21,13.24,z+1.84],.374)
  rod(g,enamel,[-21,1,z],[-21,13.24,z-1.84],.374)
  rod(g,warm,[-21,11.76,z],[-17,11.76,z],.075)
 }
 for(let i=0;i<15;i++){
  const z=i*9.36-65.45
  const roof=[]
  for(let k=0;k<=8;k++){
   const u=k/8-.5,h=13.2+1.76*Math.cos(pi*u)
   roof.push([[-23.4,h,z+9.36*u],[-16,h-.94,z+9.36*u],[0,h+.53,z+9.36*u],[20,h+2,z+9.36*u]])
   if(k>0)rod(g,cool,roof[k-1][0],roof[k][0],.109)
  }
  sheet(g,enamel,roof)
 }
 box(g,warm,.5,.31,136,-19.27,5.15,0)
 const title=canvasMap(1536,224,c=>{
  c.fillStyle='#172443';c.fillRect(0,0,1536,224)
  c.fillStyle='#ffce41';c.fillRect(10,10,220,204)
  c.fillStyle='#252334';c.font='bold 116px Arial';c.fillText('T1',45,158)
  c.fillStyle='#f1f4ff';c.font='bold 71px Arial';c.fillText('S U N S E T   I N T E R N A T I O N A L',287,143)
 })
 const sign=basic(0xffffff,{map:title});sign.color.multiplyScalar(2)
 for(const z of [-36,36])mesh(g,new T.PlaneGeometry(26,3.9),sign,-22.04,9,z).rotation.y=-pi/2
 return pack(g)
}

export function landmarks(scene){
 const wheel=observation()
 const plane=airliner()
 const terminalHall=terminal()
 const tower=controlTower()
 const sit=(model,x,y,z,yaw=0,far=412,back=105)=>{
  const radius=model===wheel.object?45:model===plane?32:model===tower?14:73
  model.visible=z>=-far&&z<=back&&scene.userData.view.visible(x,y,z,radius,56,radius)
  if(!model.visible)return false
  model.position.set(x+centerAt(z),y+gradeAt(z),z)
  model.rotation.y=yaw
  return true
 }
 scene.add(wheel.object,plane,terminalHall,tower)
 return m=>{
  const s=local(m),t=env.weatherTime.value
  // Synchronise the final approach to the drive so each pass gets a flyover.
  const pass=s-6060
  const airX=-(pass+84)*1.13+Math.sin(t*.39)*2
  const airZ=pass-13+airX*.235
  if(sit(plane,airX,22+.073*airX,airZ,Math.PI*.431,250,114)){
   plane.rotation.z=.037+.023*Math.sin(t*.41)
   plane.rotation.x=-.014
  }
  const crossing=s-1072
  if(sit(wheel.object,-65,42.7,crossing,.733,417,123))wheel.update(t)
  sit(terminalHall,49,-.3,s-5908)
  sit(tower,55,-1.69,s-6016)
 }
}
