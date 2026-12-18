import * as T from 'three'
import {basic,paint,canvasMap,randomSeed,box,rod,pack,mesh,batch,transform,pi} from './geometry.js'
import {env,envSource} from './weather.js'
import {skyCode,skyline} from './sky.js'
import {onBridge,coastline,bend,local} from './route.js'

// A window atlas stores lamp strength in red, glass tint in green and the
// structural frame in blue. Parallax between glass and the room is evaluated
// in the facade shader so the interior moves as you pass it.
function officeAtlas(){
 const r=randomSeed(1986)
 const map=canvasMap(1024,1024,(c,w,h)=>{
  const rect=(x,y,w,h,r,g,b)=>{
   c.fillStyle='rgb('+Math.round(r)+','+Math.round(g)+','+Math.round(b)+')'
   c.fillRect(x,y,w,h)
  }
  for(let row=0;row<32;row++){
   const y=row*32
   const floor=Math.pow(r(),3)
   let light=0,tint=100
   for(let k=0;k<32;k++){
    const x=k*32
    if(k===0||r()<.42){
     light=r()<.16+floor*.6?68+r()*165:r()*29
     tint=36+r()*180
    }
    const glass=tint*(.8+.2*r())
    rect(x,y,32,32,light,glass,0)
    rect(x,y+2,32,1,light*1.36,glass,0)
    // Ceiling strips, lowered blinds, screens and dark furnishings.
    if(r()>.43)rect(x+2,y+4,27,1.5,light*1.55,glass,0)
    let blind=r()>.69?Math.floor(r()*20):1
    rect(x,y,32,blind,light*.54,glass*.98,0)
    if(blind>3)for(let i=3;i<blind;i+=2)rect(x,y+i,32,.75,light*.29,glass*.95,0)
    if(r()>.33)rect(x+Math.floor(r()*10),y+20+r()*3,12+r()*17,5,light*.09,glass,0)
    if(r()>.31)rect(x+5+r()*14,y+17+r()*3,5,6,light*.16,glass,0)
    if(r()>.7)rect(x+25,y+7,4,18,light*.29,glass,0)
    rect(x,y+26,32,6,0,62,38)
    rect(x,y+27,32,1,0,185,127)
    rect(x,y+31,32,1,0,12,186)
    rect(x,y,1.25,32,0,22,242)
    rect(x+16,y,.8,26,0,52,114)
   }
  }
 },true)
 map.colorSpace=T.NoColorSpace
 return map
}
const atlas=officeAtlas()
const wall=basic(0xffffff)
wall.onBeforeCompile=s=>{
 Object.assign(s.uniforms,env,{offices:{value:atlas},facades:{value:skyline}})
 s.vertexShader='varying vec3 towerNormal,towerPoint;varying vec2 panel;\n'+s.vertexShader.replace('#include <begin_vertex>',`
   #include <begin_vertex>
   towerPoint=(modelMatrix*instanceMatrix*vec4(position,1.)).xyz;
   towerPoint.xy+=roadAt(instanceMatrix[3].z);
   mat3 basis=mat3(instanceMatrix);
   towerNormal=normalize(basis*(normal/vec3(dot(basis[0],basis[0]),dot(basis[1],basis[1]),dot(basis[2],basis[2]))));
   float scale=length(instanceMatrix[1].xyz);
   panel=vec2(uv.x*8.*length(instanceMatrix[0].xyz),position.y*.308*scale);
   panel+=vec2(5.,2.)*floor(abs(instanceMatrix[3].x)*.755);
 `)
 s.fragmentShader=envSource+skyCode+`
  varying vec3 towerNormal,towerPoint;varying vec2 panel;
  uniform sampler2D offices,facades;
 `+s.fragmentShader.replace('#include <opaque_fragment>',`
   vec3 eye=normalize(towerPoint-cameraPosition);
   vec3 plane=normalize(towerNormal);
   vec3 dir=reflect(eye,plane);
   float facing=max(.05,-dot(eye,plane));
   float rim=pow(1.-facing,3.);
   vec3 glass=texture2D(offices,panel/32.).rgb;
   vec2 interiorOffset=vec2(dot(eye,cross(plane,vec3(0.,1.,0.))),eye.y);
   vec3 room=texture2D(offices,(panel+.113*interiorOffset/facing)/32.).rgb;
   dir.y+=.011*(glass.g-.5);
   float tint=glass.g*.49+.64;
   float sill=smoothstep(.025,.155,dir.y);
   // Reuse the horizon panorama as a local reflection probe. Slight changes
   // of alignment between panes break up the reflected roofline.
   float azimuth=atan(dir.x,-dir.z)+heading;
   vec2 probe=vec2(.5+azimuth*.159155+glass.g*.002,clamp(.094+dir.y*1.58,0.,1.));
   vec3 blocks=texture2D(facades,probe).rgb;
   vec3 sky=skyColour(dir);
   vec3 shade=vec3(.018,.023,.041)*dayLight+sky_mist*.044;
   float cover=max(1.-smoothstep(-.05,.03,dir.y),blocks.r);
   vec3 reflection=mix(sky,shade,cover*.94);
   reflection+=night*blocks.g*vec3(.86,.55,.34)*smoothstep(-.06,.04,dir.y);
   vec3 layer=mix(vec3(.083,.144,.22),vec3(.031,.024,.078),night)*(.78+.22*sill);
   float towerAO=smoothstep(-5.,42.,towerPoint.y);
   float grazing=pow(max(0.,dot(dir,sun)),32.);
   vec3 mirror=(reflection*(.34+rim*.475)+layer*.39)*outgoingLight*tint;
   mirror+=sky_glow*grazing*solar*(.176+glass.g*.6);
   mirror*=.61+.39*towerAO;
   mirror+=sky_glow*solar*pow(max(0.,dot(dir,sun)),420.)*(.48+glass.g);
   mirror*=1.-.27*glass.b;
   float on=room.r*smoothstep(.04,.23,room.r);
   float lit=mix(.045,1.,max(night,(1.-smoothstep(.13,.63,sun.y))*.53));
   vec3 led=mix(vec3(1.,.553,.301),vec3(.576,.794,1.),smoothstep(.54,.821,room.g));
   mirror+=on*led*lit*(1.97-.64*rim)*(1.-.82*glass.b);
   vec3 frame=vec3(.011,.016,.024)+pow(glass.g,2.)*(.27+.42*dayLight)*sky_mist;
   outgoingLight=mix(mirror,frame,glass.b);
   #include <opaque_fragment>
 `)
}
const cladding=paint(0x756f81,.46,.45)
const stone=paint(0xb2acac,.27,.55)
const iron=paint(0x25283b,.4,.48)
const antenna=basic(0xff2652)
const edgeGlow=basic(0xffffff)
edgeGlow.onBeforeCompile=s=>{
 Object.assign(s.uniforms,env)
 s.fragmentShader=envSource+s.fragmentShader.replace('#include <opaque_fragment>',`
  outgoingLight*=.65+night*3.82+rain*.6;
  #include <opaque_fragment>
 `)
}
antenna.color.multiplyScalar(4.5)
const accents=[0xffbe78,0xffd89c,0x62ccff,0x9971ff,0xff4961,0xd5dcff].map(v=>new T.Color(v))
function tower(style){
 const root=new T.Group()
 const circular=style===2||style===5||style===8
 const spire=style===1||style===4
 function level(w,d,y,h,material,x=0,z=0){
  if(circular){
   const part=mesh(root,new T.CylinderGeometry(w/2,w/2,h,24,1,material!==wall&&h<.6),material,x,y+h/2,z)
   part.scale.z=d/w
   if(material===wall){
    const uv=part.geometry.attributes.uv
    for(let i=0;i<uv.count;i++)uv.setX(i,uv.getX(i)*3)
   }
   return part
  }
  return box(root,material,w,h,d,x,y+h/2,z)
 }
 const sections=spire?[.59,.23,.135,.045]:style===3?[.62,.38]:style===5?[.79,.21]:[1]
 let total=0
 for(let i=0;i<sections.length;i++){
  const h=sections[i]*100,w=24-i*4.4,d=21-i*4.42
  level(w,d,total,h,wall)
  level(w+.52,d+.5,total+h-.82,.805,iron)
  level(w+.57,d+.57,total+h-.24,.132,edgeGlow)
  if(!circular)for(let x of [-1,1])for(let z of [-1,1]){
   box(root,style%2?iron:cladding,.63,h,.64,x*w/2,total+h/2,z*d/2)
   if(style===1||style===6)box(root,edgeGlow,.098,h,.116,x*(w/2+.332),total+h/2,z*(d/2+.29))
  }
  total+=h
 }
 if(style===0||style===2||style===8){
  for(let i=1;i<19;i++){
   level(style===8?26:24.98,22.25,i*5.255,.292,style===2?iron:stone)
   if(i%6===0)level(25.18,22.33,i*5.255+.291,.137,edgeGlow)
  }
 }
 if(style===3||style===6){
  for(let i=0;i<6;i++)for(const d of [-1,1]){
   box(root,iron,.573,62,.67,-10+i*4,31,10.91*d)
   if(style===6)box(root,stone,.79,100,.63,12.05*d,50,-9+i*3.6)
  }
 }
 if(style===7){
  for(const s of [-1,1])for(let i=0;i<4;i++){
   const y=i*25
   for(const d of [-1,1])rod(root,stone,[s*12.36,y,d*10.44],[s*12.36,y+25,-d*10.44],.358,.358,6)
  }
  for(let i=0;i<5;i++)level(25,22,i*25,.31,iron)
  for(let i=0;i<2;i++){
   box(root,cladding,1.3,12,22,-11.48+i*22.96,105,0)
   box(root,edgeGlow,.13,9.76,22.31,-11.5+i*23,105,0)
  }
 }
 level(15,13,100,1.98,iron)
 level(12,10,101.9,2.58,cladding)
 level(12.2,10.28,104.48,.191,edgeGlow)
 if(spire||style===5){
  rod(root,cladding,[0,102,0],[0,124,0],1.478,.159,10)
  rod(root,edgeGlow,[0,110,0],[0,124,0],.251,.145)
  box(root,antenna,.436,.624,.436,0,124.2,0)
 }else{
  for(const s of [-1,1])box(root,antenna,.265,.354,.265,4.97*s,104.79,0)
 }
 // Articulated retail podiums under each tower, facing the road on both sides.
 box(root,iron,27.6,6.9,24.3,0,3.44,0)
 box(root,wall,27.98,6.34,24.84,0,8.26,0)
 box(root,cladding,28.6,.72,25.22,0,11.44,0)
 box(root,edgeGlow,28.68,.084,25.3,0,11.49,0)
 if(style===4){
  // Rotate the floor plates around a narrowing central core. Subdivide the
  // vertical edges first so the glass, crown and fins follow the same curve.
  for(const sign of [-1,1])for(const x of [-8,-4,0,4,8]){
   box(root,cladding,.34,59,.64,x,29.5,10.56*sign)
   box(root,edgeGlow,.11,59,.09,x,29.5,10.91*sign)
   box(root,cladding,.56,59,.45,12.08*sign,29.5,x)
  }
  root.updateMatrixWorld()
  for(const piece of root.children){
   const {width,height,depth}=piece.geometry.parameters
   if(!width)continue
   if(height>5)piece.geometry=new T.BoxGeometry(width,height,depth,1,Math.ceil(height/5),1)
   const g=piece.geometry
   g.applyMatrix4(piece.matrixWorld)
   piece.position.set(0,0,0)
   const p=g.attributes.position
   for(let i=0;i<p.count;i++){
    const a=p.getY(i)*.012,c=Math.cos(a),s=Math.sin(a),x=p.getX(i),z=p.getZ(i)
    p.setXYZ(i,x*c-z*s,p.getY(i),x*s+z*c)
   }
   g.computeVertexNormals()
  }
 }
 return pack(root)
}

// The outer blocks keep the same glass shader, but use a stepped silhouette
// instead of hundreds of balcony edges hidden behind the nearer street.
function backdrop(){
 const root=new T.Group()
 box(root,wall,24,76,21,0,38,0)
 box(root,wall,18,24,17,1.8,88,0)
 box(root,edgeGlow,24.2,.44,21.2,0,76,0)
 box(root,edgeGlow,18.2,.52,17.2,1.8,100,0)
 box(root,iron,11,4,12,2,102,0)
 for(const s of [-1,1]){
  box(root,iron,.75,76,.69,11.8*s,38,10.5)
  box(root,edgeGlow,.29,24,.21,1.8+8.9*s,88,8.55)
 }
 return pack(root)
}
const tint=new T.Color()
export function architecture(scene){
 const list=Array.from({length:9},(_,i)=>{
  const b=batch(scene,tower(i),68)
  b.list.forEach(o=>bend(o.material,true))
  return b
 })
 const outer=batch(scene,backdrop(),80)
 outer.list.forEach(o=>bend(o.material,true))
 const plinth=new T.Group()
 box(plinth,iron,29.1,15,26.8,0,-7.38,0)
 box(plinth,stone,29.6,.83,27.4,0,.43,0)
 box(plinth,edgeGlow,29.9,.143,27.75,0,.66,0)
 const bases=batch(scene,pack(plinth),150)
 bases.list.forEach(o=>bend(o.material,true))
 let rows=3
 return {
  detail(n){rows=n===0?2:3},
  update(m){
   for(let band=0;band<rows;band++){
    const step=[34,39,44][band]
    const first=Math.floor(m/step)-3
    for(let i=first;i<=first+Math.ceil((band===0?470:555)/step);i++)for(const side of [-1,1]){
     const where=i*step+band*18
     if(scene.userData.view.active&&m-where>scene.userData.view.back+34)continue
     const r=randomSeed((i*71971+32027*band+side*981389)^0x23aef36a)
     let style=Math.floor(r()*list.length)
     const bridge=onBridge(where,17),ocean=coastline(where,side)
     const section=local(where)
     if((section>5790&&section<6117&&side>0&&band<2)||(side<0&&Math.abs(section-1072)<66&&band<2))continue
     if(ocean&&(!band||band===1||bridge&&i%3))continue
     let x=(band*36+36+r()*13)*side,z=m-where-r()*6-5
     let h=band===0?.142+r()**2*.847:.33+r()**2*1.58
     if(band===0&&i%5===0)h=.183
     if(ocean){h=.21+r()*.72;x+=side*(65+r()*65)}
     if(local(where)>5730&&side>0&&band<2)h*=.29
     // Leave the setting sun visible down the first sightline.
     if(side>0&&i>1&&where<450&&x/where<.323)h=Math.min(h,(where*.072+3)*.01)
     if(side>0&&i===1&&band===0){h=.227;style=8}
     if(side>0&&i===2&&band===0){h=.376;style=3}
     if(side>0&&i===3&&band===0){h=.299;style=1;x=48}
     if(side<0&&i===3&&band===0){h=.53;style=5}
     const width=.71+r()*.36
     const accent=accents[Math.floor(r()*accents.length)]
     tint.setHSL(.53+r()*.275,.11+r()*.36,.665+r()*.313)
     const simple=band===2||(band===1&&(rows===2||style===0||style===2||style===8))
     const b=simple?outer:list[style]
     const yaw=(r()-.5)*.62
     b.add(transform(x,-5,z,h,yaw,width,simple?width*(.72+.54*r()):width),tint,wall,accent,edgeGlow)
     if(!band)bases.add(transform(x,-5,z,1,yaw,width,width),accent,edgeGlow)
    }
   }
   list.forEach(b=>b.flush());outer.flush();bases.flush()
  }
 }
}
