import * as T from 'three'
import {canvasMap,randomSeed,paint,basic,box,pack,rod,mesh,sheet,batch,pi,transform,clamp,glowTexture} from './geometry.js'
import {bendObject,bridges,circuit,onBridge,inTunnel,local,districts,coastline} from './route.js'
import {boulevard} from './boulevard.js'
import {landmarks} from './landmarks.js'
import {garden,canopy} from './promenade.js'
import {bay} from './bay.js'
import {tunnelSystem} from './tunnels.js'
import {galleries} from './arcade.js'
import {architecture} from './architecture.js'
import {env,envSource} from './weather.js'
const concrete=paint(0x90899b,.24,.52)
const outline=basic(0xffcf96)
const slate=paint(0x343148,.34,.44)
const leafMap=canvasMap(256,512,(c,w,h)=>{
 const r=randomSeed(867)
 for(let k=0;k<2;k++)for(let i=0;i<96;i++){
  let y=i*5,x=128,s=k?1:-1,a=(.13+r()*.21+.66*Math.sin(Math.PI*i/96)**.6)
  c.fillStyle=['#405143','#243841','#353847','#66673e','#252b33','#39423a'][Math.floor(r()*6)]
  c.beginPath();c.moveTo(x,y)
  c.quadraticCurveTo(x+s*a*73,y+9,x+s*a*123,y+32+r()*67)
  c.quadraticCurveTo(x+s*a*69,y+28,x,y+10)
  c.fill()
 }
 c.fillStyle='#403435';c.fillRect(125,0,6,501)
})
const green=basic(0xccc39e,{side:T.DoubleSide,map:leafMap,alphaTest:.38})
green.onBeforeCompile=s=>{
 Object.assign(s.uniforms,env)
 s.vertexShader=envSource+'varying float leafLight;\n'+s.vertexShader.replace('#include <begin_vertex>',`
   #include <begin_vertex>
   float seed=instanceMatrix[3].z-metres;
   vec3 n=normalize(mat3(instanceMatrix)*normal);
   float breeze=sin(weatherTime*1.138+seed*.279)+.544*sin(2.14*weatherTime+.711*position.x+.45*position.z);
   transformed.xz+=vec2(.167,-.12)*breeze*pow(1.-uv.y,1.31)*(1.+rain*2.127);
   transformed.y+=.079*breeze*(1.-uv.y);
   leafLight=.48+.42*n.y*n.y+.687*abs(dot(n,sun));
 `)
 s.fragmentShader=envSource+'varying float leafLight;\n'+s.fragmentShader.replace('#include <opaque_fragment>',`
   outgoingLight*=vec3(.943,1.22,.86)*leafLight*(.36+dayLight*.86);
   outgoingLight+=vec3(.012,.036,.028)*sky_glow*solar;
   outgoingLight+=night*vec3(.021,.009,.055);
   #include <opaque_fragment>
 `)
}
const bark=paint(0x513841,.04,.84,{map:canvasMap(128,512,(c,w,h)=>{
 const r=randomSeed(222)
 for(let i=0;i<h;i+=8){
  c.fillStyle=r()>.4?'#dfcebf':'#fff4d2';c.fillRect(0,i,128,8)
  c.fillStyle='#977669';c.fillRect(0,i,128,2)
 }
},true)})
bark.onBeforeCompile=s=>{
 Object.assign(s.uniforms,env)
 s.vertexShader='varying float palmHeight;\n'+s.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\npalmHeight=position.y;')
 s.fragmentShader=envSource+'varying float palmHeight;\n'+s.fragmentShader.replace('#include <opaque_fragment>',`
   float trunk=1.-smoothstep(0.,8.,palmHeight);
   outgoingLight+=night*vec3(.384,.132,.053)*trunk*trunk;
   #include <opaque_fragment>
 `)
}
function palm(far=false){
 const r=randomSeed(232),root=new T.Group()
 const x=t=>.75*t*t-.24*t
 for(let i=0;i<5;i++){
  let a=i/5,b=(i+1)/5
  rod(root,bark,[x(a),a*10,0],[x(b),b*10,0],.231-a*.094,.231-b*.094,9)
 }
 for(let i=0;i<26;i++){
  const a=i*2.4,L=(3.85+r()*.94)*(i>19?.65:1),lift=1.19-i*.062+r()*.294
  const rows=[]
  const steps=far?5:10
  for(let j=0;j<=steps;j++){
   const t=j/steps,y=10+L*(lift*t-.86*t*t),d=L*t*(1.2-.44*lift*lift)
   const vx=x(1)+Math.cos(a)*d,vz=Math.sin(a)*d
   const f=M=>[vx+Math.sin(a)*M,y-M*M*.79,vz-Math.cos(a)*M]
   rows.push(far?[f(-.694),f(0),f(.694)]:[f(-.694),f(-.29),f(0),f(.29),f(.694)])
  }
  sheet(root,green,rows)
 }
 return pack(root)
}
const pole=paint(0x393544,.67,.37)
const enamel=basic(0xffecc3)
const haze=basic(0xffac63,{map:glowTexture,depthWrite:false,blending:T.AdditiveBlending,transparent:true,opacity:.66,side:T.DoubleSide})
enamel.color.multiplyScalar(5.2)
outline.color.multiplyScalar(1.64)
function streetlight(){
 const root=new T.Group()
 rod(root,pole,[0,0,0],[0,7.5,0],.112,.061)
 rod(root,pole,[0,7.46,0],[-.45,8.02,0],.067)
 rod(root,pole,[-.45,8.02,0],[-2.28,8.49,0],.067,.053)
 box(root,pole,1.44,.128,.314,-2.47,8.49,0)
 box(root,enamel,1.28,.058,.285,-2.47,8.423,0)
 mesh(root,new T.PlaneGeometry(3.9,1.96),haze,-2.47,8.412,.16)
 return pack(root)
}
const castConcrete=paint(0xb6b2bc,.17,.81,{map:canvasMap(768,128,(c,w,h)=>{
 const rand=randomSeed(68)
 for(let x=0;x<w;x++){
  const grad=c.createLinearGradient(0,0,0,h)
  const base=164+38*rand()
  const shade=b=>'rgb('+b+','+b+','+b+')'
  grad.addColorStop(0,shade(base));grad.addColorStop(.19,shade(base*1.155))
  grad.addColorStop(.53,shade(base));grad.addColorStop(.89,shade(base*.82))
  grad.addColorStop(1,shade(base*.44))
  c.fillStyle=grad;c.fillRect(x,0,1,h)
 }
 for(let i=0;i<5916;i++){
  c.fillStyle=rand()>.5?'#0000192c':'#edceb230'
  c.fillRect(rand()*w,rand()*h,rand()*3,1+rand()*1.7)
 }
 for(let i=0;i<8;i++){
  c.fillStyle='#26233070'
  c.beginPath();c.arc(90+194*(i%4),20+71*Math.floor(i/4),1.74,0,pi*2);c.fill()
 }
},true),side:T.DoubleSide})
function barrier(){
 const g=new T.Group()
 // Cast concrete safety curb, cap, joints, return plates and retroreflectors.
 const section=[[-.39,-.03],[-.39,.132],[-.236,.387],[-.196,.661],[-.157,.713],[.22,.713],[.26,.62],[.32,-.01]]
 sheet(g,castConcrete,section.map(([x,y])=>[[x,y,-3],[x,y,3]]))
 for(const z of [-2.4,0,2.4]){
  box(g,pole,.123,.375,.161,0,.871,z)
  box(g,silverRail,.245,.042,.286,0,.722,z)
 }
 box(g,silverRail,.192,.092,6,0,1.073,0)
 box(g,pole,.112,.058,6,0,.995,0)
 box(g,outline,.034,.093,.218,-.253,.566,0)
 box(g,slate,.031,.13,.264,-.227,.566,0)
 box(g,slate,.525,.672,.02,.015,.313,2.976)
 box(g,slate,.731,.092,.12,-.036,.022,2.976)
 return pack(g)
}
const silverRail=paint(0x858694,.64,.319)
const exits=[
 [167,2,5],[461,1,2],[1182,2,3],[1422,3,4],[2127,4,5],[2467,5,6],[2893,5,6],[3362,6,7],
 [4306,7,8],[4542,8,9],[5215,9,10],[5540,10,0],[5769,10,0],[6214,0,2]
]
const crosses=[225,1310,2691,3057,3507,4421,5631,6318]
function signMap(){
 return canvasMap(1536,240*exits.length,(c,w,h)=>{
  c.scale(.75,.75)
  for(const [j,[at,a,b]] of exits.entries())for(const s of [0,1]){
   c.save();c.translate(s*1024,j*320)
   const d=districts[s?b:a]
   c.fillStyle=s?'#13574f':'#0f5554';c.fillRect(0,0,1024,320)
   c.strokeStyle='#fbf5e8';c.lineWidth=7;c.beginPath();c.roundRect(12,12,1000,296,17);c.stroke()
   c.fillStyle='#fff8e7';c.textAlign='center'
   c.font='bold 39px Arial';c.fillText(s?'E A S T':'N O R T H',561,69)
   c.font='bold 91px Arial';c.fillText(d.sign,569,176,692)
   c.fillStyle='#2a5682';c.strokeStyle='#fff';c.lineWidth=6;c.beginPath();c.roundRect(68,54,125,126,30);c.fill();c.stroke()
   c.fillStyle='#dd4049';c.fillRect(77,67,107,25)
   c.fillStyle='white';c.font='bold 66px Arial';c.fillText(d.route,131,159)
   for(let x of [288,738]){
    c.save();c.translate(x,251);if(s)c.rotate(-.63)
    c.lineWidth=17;c.beginPath();c.moveTo(0,-42);c.lineTo(0,28);c.moveTo(-35,-3);c.lineTo(0,32);c.lineTo(35,-3);c.stroke();c.restore()
   }
   c.restore()
  }
 })
}
const roadSign=basic(0xffffff,{map:signMap()})
roadSign.onBeforeCompile=s=>{
 s.vertexShader=s.vertexShader.replace('#include <uv_vertex>',`
   #include <uv_vertex>
   float rightPanel=step(0.,position.x);
   vMapUv=vec2((rightPanel+.004+uv.x*.992)*.5,1.-(instanceColor.r+.988-uv.y*.976)/${exits.length}.);
 `)
 s.fragmentShader=s.fragmentShader.replace('#include <color_fragment>','')
}
function gantry(bridge){
 const g=new T.Group()
 for(let s of [-1,1]){
  box(g,concrete,.69,8,.76,s*11.53,3.9,0)
  if(!bridge){
   box(g,slate,10,3.16,.19,s*5.04,7.41,.46)
   mesh(g,new T.PlaneGeometry(9.94,3.1),roadSign,s*5.04,7.41,.57)
   for(let i=0;i<3;i++){
    let x=s*(1+i*3.75)
    box(g,pole,.055,.37,.85,x,5.69,.748)
    box(g,enamel,.8,.12,.24,x,5.86,1.1)
   }
  }
 }
 if(bridge){
  box(g,slate,74,1.46,9,0,7,0)
  for(const s of [-1,1]){
   box(g,slate,6.1,20,11.5,33.5*s,-1.7,0)
   box(g,concrete,4.8,18,12.2,33.5*s,-1,0)
   box(g,outline,1.27,10,12.4,33.5*s,2.1,0)
   box(g,slate,2.44,1.36,9.11,s*11.72,5.97,0)
   box(g,concrete,1.058,6.68,9.19,11.766*s,3.15,0)
   for(let z of [-3.36,0,3.36])box(g,pole,.977,.27,.72,s*10.82,6.065,z)
  }
  for(let i=-3;i<=3;i++)box(g,pole,24,.663,.303,0,6.243,i*1.11)
  box(g,concrete,74,.53,9.3,0,7.5,0)
  box(g,outline,74,.06,9.4,0,7.28,0)
  for(let i=-12;i<=12;i++)box(g,pole,.087,1,.086,i*3,8.18,4.5)
  box(g,pole,74,.109,.112,0,8.69,4.5)
  for(let s of [-1,1])for(let i=0;i<3;i++)
   box(g,enamel,.42,.056,.82,s*(1.92+i*3.69),6.25,2.5)
 }else{
  for(let y of [6,7.88])box(g,pole,23.5,.24,.44,0,y,0)
  for(let j=-11;j<=11;j++)box(g,pole,.11,2.25,.12,j,6.92,0).rotation.z=j%2?.48:-.48
 }
 return pack(g)
}

// Split the cables into short sections so they bend with the road mesh.
function pier(){
 const root=new T.Group()
 const cladding=paint(0xb8a8bb,.49,.31)
 const wire=paint(0x716376,.63,.29)
 const beacon=basic(0xff465a)
 for(const side of [-1,1]){
  const foot=[side*12.5,-2,0],head=[side*1.62,37,0]
  rod(root,cladding,foot,head,1.68,1.05,8)
  rod(root,slate,[foot[0],-2,1.14],[head[0],37,.69],.55,.41,8)
  rod(root,outline,[foot[0],-2,1.682],[head[0],37,1.116],.075,.059,6)
  rod(root,beacon,head,[side*1.62,37.48,0],.26,.26)
  for(let j=0;j<12;j++){
   for(const dir of [-1,1]){
    let top=[side*(5.63-j*.324),22.76+j*1.14,0]
    const end=[side*12,.26,dir*(14+j*4.42)]
    for(let k=1;k<=6;k++){
     const v=top.map((n,i)=>n+(end[i]-n)/(7-k))
     rod(root,j%4===3?outline:wire,top,v,.064,.064,5)
     top=v
    }
   }
  }
 }
 box(root,cladding,8.9,2.21,1.69,0,28.89,0)
 box(root,outline,8.9,.146,1.71,0,28.17,0)
 return pack(root)
}

export function city(scene){
 const layers=[tunnelSystem(scene),bay(scene),landmarks(scene),boulevard(scene,crosses)]
 function stream(model,spacing,far,place,cast=false,offset=0,curve=true){
  let n=Math.ceil((far+96)/spacing)
  let group=batch(scene,model,n*4+2,cast)
  if(curve)group.list.forEach(o=>bendObject(o))
  layers.push(m=>{
   const start=Math.floor((m-offset-(scene.userData.view.active?scene.userData.view.back+Math.min(68,spacing*.5):80))/spacing)
   for(let i=start;i<=start+n;i++){
    const z=m-i*spacing-offset
    if(z>74||z< -far)continue
    place(group,i,z)
   }
   group.flush()
  })
 }
 stream(barrier(),6,296,(o,i,z)=>{
  for(let s of [-1,1])o.add(transform(11.16*s,0,z,1,s>0?0:pi))
 })
 stream(streetlight(),32,285,(o,i,z)=>{
  if(inTunnel(i*32+13,4))return
  for(let s of [-1,1])o.add(transform(11.35*s,0,z,1,s>0?0:pi))
 },true,13)
 const ribbon=canopy(),tintArch=new T.Color()
 // A warm entry on Sunset Bay, a blue-to-violet wave at Grand Marina.
 function arcade(at){
  const s=local(at)
  return s>=345&&s<=437||s>=3130&&s<=3308
 }
 stream(ribbon.model,12,268,(o,i,z)=>{
  const at=i*12+4
  if(!arcade(at))return
  const t=.5+.5*Math.sin(i*.47)
  if(local(at)<500)tintArch.setRGB(4.3,1.25+t,.64)
  else tintArch.setRGB(.48+2.1*t,.56+1.94*(1-t),4.35)
  o.add(transform(0,0,z,.96+t*.14,0,1,1),tintArch,ribbon.strip)
 },true,4)
 const gallery=galleries(),property=new T.Color()
 stream(gallery.model,34,307,(o,i,z)=>{
  const at=i*34+9
  if(onBridge(at,16)||inTunnel(at,16))return
  for(const side of [-1,1]){
   if(coastline(at,side)||local(at)>5730||Math.abs(local(at)-1072)<66)continue
   const hash=Math.abs(Math.imul(i+271*side,1597334677))>>>12
   if(hash%5===0||(i+side)%4===0)continue
   property.setRGB((hash+(side>0?3:0))%8,1,1)
   o.add(transform((20.4+hash%3*.5)*side,0,z,.78+.12*((hash>>4)%4),side>0?0:pi,1,1),property,gallery.glass)
  }
 },false,9)
 stream(garden(),12,132,(o,i,z)=>{
  const at=i*12+4
  if(onBridge(at,10)||inTunnel(at,9)||i%7===0)return
  for(const s of [-1,1]){
   if(coastline(at,s))continue
   o.add(transform(s*12.35,0,z,.91+.16*Math.sin(i*7+s),s>0?0:pi,1,1))
  }
 },false,4)
 let palmRange=76
 const distantPalms=batch(scene,palm(true),136)
 distantPalms.list.forEach(o=>bendObject(o))
 stream(palm(),12,268,(o,i,z)=>{
  if(z< -palmRange||z>55)o=distantPalms
  if(onBridge(i*12+10)||inTunnel(i*12+10,12))return
  const at=i*12+10,r=randomSeed(i*71931+74)
  for(let s of [-1,1]){
   if(coastline(at,s)&&i%3===2)continue
   if(arcade(at-6))continue
   let y=r()*.52+.75
   o.add(transform((12.6+r()*2.8)*s,-1,z+r()*5,y,r()*pi*2))
   if(i%2&&!coastline(at,s))o.add(transform(s*18.32,-2,z-4,y*.825,r()*pi))
  }
 },true,10)
 layers.push(()=>distantPalms.flush())
 const gantries=batch(scene,gantry(false),6,true),viaducts=batch(scene,gantry(true),4,true)
 for(const part of [...gantries.list,...viaducts.list])bendObject(part)
 const tint=new T.Color()
 const near=(m,location)=>local(m-location+circuit*.5)-circuit*.5
 layers.push(m=>{
  for(let i=0;i<exits.length;i++){
   const z=near(m,exits[i][0])
   if(z> -313&&z<99)gantries.add(transform(0,0,z),tint.setRGB(i,1,1),roadSign)
  }
  for(const at of crosses){
   const z=near(m,at)
   if(z> -315&&z<104)viaducts.add(transform(0,0,z))
  }
  gantries.flush();viaducts.flush()
 })
 const towerPier=pier()
 for(const at of bridges)for(const n of [-1,1])stream(towerPier,circuit,365,(o,i,z)=>o.add(transform(0,0,z)),true,at+88*n)
 const skyline=architecture(scene)
 layers.push(skyline.update)
 const tick=meters=>{for(let i=0;i<layers.length;i++)layers[i](meters)}
 tick.detail=n=>{palmRange=n===0?42:76;skyline.detail(n)}
 return tick
}
