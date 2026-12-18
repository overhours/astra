import * as T from 'three'
import {canvasMap,mesh,paint,randomSeed} from './geometry.js'
import {env,envSource} from './weather.js'
import {bend} from './route.js'
import {reflected} from './reflections.js'

function aggregate(){
 const r=randomSeed(33443)
 const tex=canvasMap(1024,1024,(c,w,h)=>{
  const layer=c.createImageData(w,h)
  for(let k=0;k<w*h*4;k+=4){
   const value=.55*r()+.3*r()+.15*r()
   layer.data[k]=Math.round(value*255)
   layer.data[k+1]=r()*255
   layer.data[k+2]=r()*255
   layer.data[k+3]=255
  }
  c.putImageData(layer,0,0)
  // Repaired cracks in the wearing course. Wrap at the boundaries.
  function fracture(x,y,a,length,thickness,alpha){
   c.beginPath();c.moveTo(x,y)
   const side=[]
   for(let i=0;i<length;i++){
    const dir=a+r()*1.6-.8
    x+=Math.cos(dir)*3;y+=Math.sin(dir)*3
    a+=(r()-.5)*.43
    c.lineTo(x,y)
    if(thickness>1.7&&r()<.016)side.push([x,y,a+(r()-.5)*2.9,28+r()*52,thickness*.44,alpha*.71])
   }
   c.lineCap='round';c.lineJoin='round'
   c.lineWidth=thickness;c.strokeStyle='rgba(33,89,67,'+alpha+')';c.stroke()
   c.lineWidth=thickness*.29;c.strokeStyle='rgba(1,14,134,'+alpha+')';c.stroke()
   for(const p of side)fracture(...p)
  }
  for(let i=0;i<33;i++)fracture(r()*w,r()*h,r()*6,14+r()*100,.75+r()*2.6,.21+r()*.36)
 },true)
 tex.colorSpace=T.NoColorSpace
 tex.anisotropy=8
 return tex
}

export function highway(scene){
 const material=paint(0x787684,.09,.81)
 const grit={value:aggregate()}
 const roll={value:0},spline={value:0}
 const twoWay={value:0}
 const beams={value:new T.Vector3()}
 const cars=Array.from({length:8},()=>new T.Vector4(0,-1e3,0,0))
 material.onBeforeCompile=shader=>{
  Object.assign(shader.uniforms,env,reflected,{grit,roll,spline,twoWay,beams,lightsOnRoad:{value:cars}})
  shader.vertexShader='varying vec3 asphaltPos;\n'+shader.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\nasphaltPos=(modelMatrix*vec4(position,1.)).xyz;')
  shader.fragmentShader=envSource+`
   uniform sampler2D grit,mirrorMap;
   uniform mat4 mirrorVP;
   uniform float mirrorLevel,roll,spline,twoWay;
   uniform vec3 beams;
   uniform vec4 lightsOnRoad[8];
   varying vec3 asphaltPos;
   float band(float x,float center,float r,float aa){
    return 1.-smoothstep(r-aa,r+aa,abs(x-center));
   }
   float cone(vec2 p,float spread){
    return (1.-smoothstep(.0,.7+max(0.,p.y)*spread,abs(p.x)))*smoothstep(-1.,1.7,p.y)*(1.-smoothstep(3.,41.,p.y));
   }
   vec3 roadLight(vec2 road,vec4 p){
    vec2 a=vec2(road.x-p.x,road.y-p.y);
    float lens=abs(abs(a.x)-.73);
    float slick=exp(-lens*lens*8.)*exp(-abs(a.y)*.79);
    float bounce=exp(-dot(a,a)*.63);
    return (p.w>0.?vec3(.79,.91,1.16):vec3(1.24,.012,.004))*(p.z*(.34*bounce+.77*slick*wetness));
   }
  `+shader.fragmentShader.replace('#include <shadowmap_pars_fragment>','#include <shadowmap_pars_fragment>\n#include <shadowmask_pars_fragment>').replace('#include <opaque_fragment>',`
   vec2 q=asphaltPos.xz-vec2(0.,roll);
   float x=q.x;
   float metersAhead=-asphaltPos.z;
   vec3 V=inverseTransformDirection(normalize(vViewPosition),viewMatrix);
   vec3 grain=texture2D(grit,q*.296).rgb-.5;
   vec3 fragment=texture2D(grit,q*vec2(.104,.113)+.49).rgb-.5;
   vec3 patches=texture2D(grit,q*vec2(.0051,.0025)).rgb-.5;
   vec3 broad=texture2D(grit,q*vec2(.0011,.00029)).rgb-.5;
   float aa=.001+fwidth(x)*.54;
   float dz=fwidth(q.y);
   float stone=dot(grain,vec3(.38,.22,.20))+dot(fragment,vec3(.29,.063,.06))+.052*patches.x;
   float lane=abs(mod(x+1.92,3.84)-1.92);
   float tireDist=abs(lane-.826+.106*broad.x);
   float track=1.-smoothstep(.04,.56,tireDist);
   float groove=(1.-smoothstep(.05,.184,tireDist+.031*patches.g))*smoothstep(-.21,.31,broad.z);
   float joint=band(lane,1.73+patches.g*.12,.007,aa);
   float seam=band(mod(q.y+patches.y*.35,25.6),15.7,.023,.005+dz);
   float asphalt=.86+stone*2.34+patches.z*.117+broad.r*.16-.145*track-.087*groove-.34*joint-.29*seam;
   vec3 diffuseRoad=vec3(.073,.079,.097)*asphalt;
   float period=mod(q.y+1.,11.52);
   float dash=band(period,2.07,1.88,.015+dz*.6);
   float divider=twoWay*band(x,-1.92,.384,aa);
   float line=band(lane,1.92,.075,aa)*dash*step(abs(x),8.)*(1.-divider);
   float edge=band(abs(x),9.57,.083,aa);
   float split=divider*band(abs(x+1.92),.119,.051,aa);
   float guide=step(abs(x),8.)*band(lane,1.92,.05,aa)*band(period,7.,.066,.011+dz*.73);
   float paintLine=clamp(line+split+edge,0.,1.);
   vec3 marking=mix(vec3(.764,.745,.732),vec3(1.,.514,.032),max(step(x,-9.),divider));
   float wear=clamp(.913+stone*1.52+fragment.x*.495+.23*patches.g,.013,1.);
   diffuseRoad=mix(diffuseRoad,marking,paintLine*wear);
   float pools=smoothstep(-.18,.25,broad.y+.53*patches.x-.164*track+stone*.5);
   float wet=clamp(wetness*(.35+pools*.827)*(1.-.68*tunnel),0.,1.);
   float graze=pow(1.-max(0.,V.y),5.);
   vec3 N=normalize(vec3((grain.r*.51+fragment.g*.39+patches.r*.037)*(.73-.41*wet),1.,stone*.46));
   vec3 R=reflect(-V,N);
   float shadow=getShadowMask();
   float side=1.-.68*smoothstep(9.86,11.21,abs(x));
   float light=dayLight*(1.-.72*tunnel);
   vec3 diffuseSun=mix(vec3(1.3,1.06,.87),vec3(.45,.566,.86),night);
   vec3 surface=diffuseRoad*light*mix(vec3(.53,.61,.877),diffuseSun,shadow*(1.-.64*rain));
   float sparkle=texture2D(grit,q*vec2(.015,.39)).g-.5;
   float facet=clamp(.82+stone*2.53+sparkle*.43,0.,1.8);
   vec3 sheen=mix(sky_sky,sky_horizon,.51)*(.059+.224*graze)*(1.-tunnel*.9);
   float disk=clamp(dot(R,sun),0.,1.);
   vec3 glint=sky_glow*solar*(.339*pow(disk,23.)+1.03*pow(disk,109.)+.838*pow(disk,328.));
   surface=surface*(1.-.49*wet)+(sheen+glint*shadow*(1.-tunnel))*facet*(.35+shadow*.65)*(.99-.58*wet);
   if(mirrorLevel>.5){
    vec3 world=cameraPosition-inverseTransformDirection(normalize(vViewPosition),viewMatrix)*length(vViewPosition);
    vec4 mirrorClip=mirrorVP*vec4(world,1.);
    vec2 uv=.5+.5*mirrorClip.xy/mirrorClip.w;
    vec2 ripple=vec2(grain.r*.35+patches.g*.21+fragment.r*.17,stone+sparkle*.35+patches.b*.41);
    uv+=ripple*vec2(.018,.057)*(1.-wet*.57);
    vec3 reflectedLight=texture2D(mirrorMap,clamp(uv,.002,.998)).rgb;
    float blend=wet*(.24+.571*graze)*(.84+.16*facet);
    surface=mix(surface,reflectedLight*.87+surface*.346,blend);
   }
   // Lamp pools and a double cut-off headlight beam projected along the player's yaw.
   float lightBand=mod(asphaltPos.z-(spline-13.)+16.,32.)-16.;
   float collar=abs(abs(x)-8.71);
   float intensity=night+.32*rain+tunnel*.74;
   vec3 sodium=mix(vec3(1.,.571,.279),vec3(.35,.61,1.),tunnel);
   surface+=sodium*(.38*exp(-.039*(collar*collar+lightBand*lightBand)))*intensity*(.179+diffuseRoad)*facet;
   surface+=sodium*intensity*wetness*exp(-abs(collar+stone)*1.74-abs(lightBand)*.184)*.19;
   float tunnelLights=pow(.5+.5*cos((asphaltPos.z-spline)*.785398),3.);
   surface+=vec3(.56,.722,1.)*tunnel*(.09+tunnelLights*.11)*(.175+diffuseRoad)*facet;
   float start=metersAhead-2.27;
   float cut=clamp(start,0.,36.);
   float off=x-beams.x-beams.y*cut;
   float head=cone(vec2(abs(off)-.768,start),.198);
   surface+=beams.z*head*(vec3(.61,.765,1.)*(.17*asphalt+diffuseRoad*.93));
   if(metersAhead<64.){
    for(int i=0;i<8;i++){
     surface+=roadLight(asphaltPos.xz+vec2(stone*.15,0.),lightsOnRoad[i])*(.106+.623*intensity);
    }
   }
   // Diffuse glow of the player's LEDs. The wet mirror supplies sharp detail.
   float rear=asphaltPos.z-2.33;
   float trail=abs(abs(x-beams.x+rear*beams.y)-.68);
   float lampSpill=exp(-trail*trail*9.-abs(rear-.09)*1.51);
   surface+=vec3(.563,.006,.009)*lampSpill*(.081+.332*wet+.143*night)*facet;
   surface+=guide*(.65+head)*marking;
   outgoingLight=surface*side;
   #include <opaque_fragment>
  `)
 }
 const geometry=new T.PlaneGeometry(23,730,1,365).rotateX(-Math.PI/2)
 const road=mesh(scene,geometry,material,0,0,-225)
 road.receiveShadow=true
 bend(material)
 return {road,update(meters,car,headlamps=1,opposing=false){
  roll.value=meters%23040
  spline.value=meters%32
  twoWay.value=opposing?1:0
  beams.value.set(car.x,car.vx/(car.v+24),headlamps)
  let i=0
  for(const c of car.traffic){
   if(!c.active||c.z>5||c.z< -71)continue
   const light=c.oncoming?1.3:c.braking?1.45:.56
   cars[i++].set(c.x,c.z+c.l*.49,light,c.oncoming?1:-1)
   if(i===cars.length)break
  }
  for(;i<cars.length;i++)cars[i].set(0,-1e3,0,0)
 }}
}
