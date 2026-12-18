import * as T from 'three'
import {canvasMap,paint,basic,mesh,box,pack,rod,polygon,batch,transform,pi,randomSeed,sheet} from './geometry.js'
import {bend,coastline,gradeAt,onBridge} from './route.js'
import {env,envSource} from './weather.js'
import {skyCode} from './sky.js'

function sea(scene){
 const normal=canvasMap(256,256,(c,w,h)=>{
  const r=randomSeed(8147)
  const d=c.createImageData(w,h)
  for(let i=0;i<d.data.length;i+=4){
   d.data[i]=r()*255;d.data[i+1]=r()*255;d.data[i+2]=r()*255;d.data[i+3]=255
  }
  c.putImageData(d,0,0)
 },true)
 normal.colorSpace=T.NoColorSpace
 const level={value:new T.Vector2(-8,0)}
 const water=new T.ShaderMaterial({
  uniforms:{...env,waves:{value:normal},level},
  vertexShader:`
  varying vec3 p;
  uniform vec2 level;
  void main(){
   p=position;p.y=level.x+level.y*p.z;
   gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);
  }`,
  fragmentShader:envSource+skyCode+`
  uniform sampler2D waves;
  varying vec3 p;
  void main(){
   vec2 at=vec2(p.x,p.z-mod(metres,1280.));
   vec2 n=texture2D(waves,at*vec2(.015625,.0078125)+weatherTime*.026).rg-.5;
   n+=.84*(texture2D(waves,at*vec2(.003125,.0125)-weatherTime*.011).rb-.5);
   n+=.51*(texture2D(waves,at*vec2(.00078125,.0015625)+weatherTime*.002).gb-.5);
   vec3 look=normalize(p-cameraPosition);
   vec3 ref=reflect(look,normalize(vec3(n.x*.131,1.,n.y*.213)));
   vec3 sky=skyColour(ref);
   float spec=pow(max(0.,dot(ref,sun)),589.);
   float rim=pow(1.-abs(look.y),4.);
   vec3 color=mix(vec3(.008,.162,.217)*dayLight,sky,.405*rim);
   float height=texture2D(waves,vec2(atan(look.x,-look.z)*.194,0.)+n*.00042).x;
   float build=1.-smoothstep(.009,height*.143+.025,ref.y);
   color=mix(color,vec3(.019,.061,.112)*dayLight,build*.66);
   color+=mix(vec3(.124,.45,1.),vec3(1.,.436,.117),height)*pow(abs(n.y),3.)*night*.8*build;
   color+=spec*sky_glow*solar*3.;
   float d=distance(cameraPosition,p);
   gl_FragColor=vec4(mix(color,sky_mist*(.89-.23*night),smoothstep(68.,535.,d)),1.);
   #include <colorspace_fragment>
  }`
 })
 const ocean=mesh(scene,new T.PlaneGeometry(1280,1280).rotateX(-pi/2),water)
 ocean.frustumCulled=false;ocean.renderOrder=15
 return m=>{
  level.value.set(-7.34-4.7*Math.sin(m/141)-1.07*Math.sin(m/81),4.7/141*Math.cos(m/141)+1.07/81*Math.cos(m/81))
  return level.value
 }
}
const ivory=paint(0xeae4de,.16,.27)
const shadow=paint(0x182536,.48,.24)
const silver=paint(0x96919b,.72,.32)
const teak=paint(0xb47859,.23,.6)
const cabin=basic(0xffce86)
const hullLED=basic(0x66d8ff)
cabin.color.multiplyScalar(2.1)
hullLED.color.multiplyScalar(3.1)
ivory.side=T.DoubleSide
function yacht(){
 const g=new T.Group()
 // Long V-shaped bow with chine, stepped decks and a flybridge.
 const profile=[[-17,0,2.674],[-15,1.746,2.557],[-11,2.78,2.23],[-5,3.29,2.13],[3,3.45,2.11],[9,3.178,1.96],[12,2.96,1.59]]
 for(const s of [-1,1]){
  sheet(g,ivory,profile.map(([z,w,h])=>[[w*s*.34,-.7,z+1.8],[w*s*.816,.48,z+1.13],[w*s,h,z]]))
  sheet(g,teak,profile.map(([z,w,h])=>[[0,h,z],[w*s,h,z]]),s===1)
  let p
  for(const [z,w,h] of profile){
   const tip=[w*s,h+.68,z]
   rod(g,silver,[w*s,h,z],tip,.06)
   if(p)rod(g,silver,p,tip,.048)
   p=tip
  }
  for(let i=-4;i<=3;i++){
   mesh(g,new T.SphereGeometry(.275,8,6),shadow,s*(3.12+.13*Math.cos(i))*.989,1.37,i*1.78).scale.set(.37,.72,1.68)
  }
  box(g,hullLED,.092,.083,17,s*3.344,2.293,.41)
  box(g,cabin,.16,.24,6,s*2.91,2.903,1.54)
 }
 box(g,ivory,5.37,1.354,2.11,0,.88,10.99,.18)
 box(g,shadow,5.81,1.761,12.19,0,2.7,.784,.67)
 box(g,ivory,6.03,.422,12.78,0,3.65,1.54,.177)
 box(g,shadow,4.51,1.69,8.56,0,4.17,1.2,.7)
 box(g,ivory,4.926,.367,8.59,0,5.02,1.82,.126)
 for(const s of [-1,1]){
  rod(g,ivory,[s*3.28,1.921,-8.27],[s*2.62,3.57,-3.33],.189)
  rod(g,ivory,[s*2.84,3.642,-5.29],[s*2.27,5.,-1.8],.184)
  rod(g,ivory,[s*3,2.05,5.05],[s*2.49,4.994,4.22],.39)
  rod(g,ivory,[s*1.452,5.,.52],[s*1.4,6.77,2.32],.176)
  rod(g,silver,[s*1.452,5.,2.521],[s*.78,8.356,3.72],.052)
  mesh(g,new T.SphereGeometry(.459,10,9),ivory,s*1.6,5.63,4.)
 }
 box(g,ivory,4.125,.342,5.11,0,6.8,2,.112)
 box(g,hullLED,4.163,.068,5.08,0,6.72,2)
 rod(g,silver,[0,5,2],[0,10.92,2.73],.097,.064)
 box(g,cabin,1.364,.25,.219,0,9.42,2.546,.05)
 return pack(g)
}
function sailboat(){
 const g=new T.Group()
 const sail=paint(0xfff9da,.06,.637,{side:T.DoubleSide})
 const stripe=paint(0x245d97,.14,.47,{side:T.DoubleSide})
 mesh(g,new T.SphereGeometry(1,14,8),ivory,0,.28,0).scale.set(1.72,1.092,6.37)
 box(g,shadow,2.45,1,4.75,0,1.34,-.314,.466)
 box(g,ivory,2.57,.31,4.43,0,1.86,0,.133)
 rod(g,silver,[0,1.83,0],[0,17,0],.115,.093)
 rod(g,cabin,[0,16.76,0],[0,17.27,0],.105)
 for(let i=0;i<10;i++){
  const pos=(t,f)=>[Math.sin(f*pi)*(1-t)*1.6,t*13.7+2.58,.16+f*6.2*(1-t)]
  const rows=[i*.1,(i+1)*.1].map(t=>[0,.25,.5,.75,1].map(f=>pos(t,f)))
  sheet(g,i===2||i===7?stripe:sail,rows)
 }
 polygon(g,sail,[[0,2.207,-6.674],[0,15.39,-.23],[1.52,2.66,-.213]])
 rod(g,silver,[0,2.44,.096],[0,2.44,6.62],.08)
 return pack(g)
}
const islandColor=paint(0x555660,.2,.678)
const quayStone=paint(0x8d9094,.235,.45)
function quayside(){
 const g=new T.Group()
 box(g,islandColor,133,16,20,78,-8.4,0)
 box(g,quayStone,7,.55,20,15,-.48,0)
 for(const x of [12.73,18.11]){
  box(g,shadow,.42,.34,20,x,-.08,0)
  box(g,cabin,.042,.072,17.54,x-.218,-.061,0)
 }
 for(const z of [-7.5,-2.5,2.5,7.5]){
  box(g,quayStone,.63,10,.67,11.57,-5.2,z)
 }
 return pack(g)
}
function promenade(){
 const g=new T.Group()
 box(g,islandColor,6.72,15,20,14.71,-7.74,0)
 box(g,quayStone,6.73,.42,20,14.73,-.284,0)
 box(g,shadow,.49,.615,20,17.831,.227,0)
 box(g,cabin,.066,.092,18,17.572,.386,0)
 for(let i=-2;i<=2;i++){
  box(g,silver,.091,.611,.086,17.85,.826,4*i)
  box(g,quayStone,6.55,.112,.186,14.71,-.072,4*i)
 }
 box(g,silver,.125,.06,20,17.85,1.16,0)
 return pack(g)
}
function causeway(){
 const g=new T.Group()
 box(g,islandColor,23,1.13,20,0,-.702,0)
 for(const s of [-1,1]){
  box(g,shadow,2.42,1.37,20,s*9.692,-1.47,0)
  box(g,quayStone,2.87,15,2.64,s*8.77,-8.497,0)
  box(g,hullLED,.185,.245,18,s*11.5,-.726,0)
 }
 return pack(g)
}
export function bay(scene){
 const seaLevel=sea(scene)
 const yachts=batch(scene,yacht(),20),sails=batch(scene,sailboat(),24)
 const blocks=batch(scene,quayside(),68)
 const deck=batch(scene,causeway(),34),edge=batch(scene,promenade(),62)
 // The planar camera sits beneath the wearing course.
 for(const part of deck.list)part.layers.set(2)
 for(const o of [...deck.list,...blocks.list,...edge.list])bend(o.material)
 // Marine assets share materials with the road deck. Apply the same spline
 // to all boat pieces and compensate for the grade at each keel.
 for(const o of [...yachts.list,...sails.list])bend(o.material)
 return m=>{
  const h=seaLevel(m)
  const first=Math.floor(m/20)-6
  for(let i=first+(scene.userData.view.active?5:0);i<first+27;i++){
   const at=i*20+10,z=m-at
   for(const side of [-1,1]){
    if(!coastline(at,side))blocks.add(transform(0,0,z,1,side===1?0:pi))
    else if(!onBridge(at,-18))edge.add(transform(0,0,z,1,side===1?0:pi))
   }
   deck.add(transform(0,0,z))
  }
  const t=env.weatherTime.value
  const k=Math.floor(m/63)-2
  for(let i=k;i<k+9;i++){
   const at=i*63
   const r=randomSeed(i*88238)
   for(const side of [-1,1]){
    if(!coastline(at-27,side)||!coastline(at+27,side))continue
    const large=r()>.59
    const x=side*(43+r()*91)
    const z=m-at+17*r()+Math.sin(t*.048+i)*13
    const y=h.x+h.y*z-gradeAt(z)+Math.sin(i+t*.89)*.127
    const yaw=r()*6.2+Math.sin(t*.18)*.082
    const model=large?yachts:sails
    model.add(transform(x,y,z,.69+r()*.84,yaw))
   }
  }
  blocks.flush();deck.flush();edge.flush();sails.flush();yachts.flush()
 }
}
