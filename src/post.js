import * as T from 'three'
import {clamp} from './geometry.js'
import {env} from './weather.js'

const vertex=`
 varying vec2 v;
 void main(){v=uv;gl_Position=vec4(position.xy,0.,1.);}`

const extract=`
 varying vec2 v;
 uniform sampler2D source;
 uniform vec2 texelSize;
 uniform float threshold;
 vec3 tap(vec2 offset){
  return min(texture2D(source,v+offset*texelSize).rgb,vec3(16.));
 }
 void main(){
  vec3 c=tap(vec2(0.))*.25;
  c+=(tap(vec2(-1.,-1.))+tap(vec2(1.,-1.))+tap(vec2(-1.,1.))+tap(vec2(1.,1.)))*.125;
  c+=(tap(vec2(0.,-2.))+tap(vec2(0.,2.))+tap(vec2(-2.,0.))+tap(vec2(2.,0.)))*.0625;
  float brightness=max(c.r,max(c.g,c.b));
  vec3 pass=c*smoothstep(.36*threshold,1.53*threshold+.001,brightness);
  gl_FragColor=vec4(pass,1.);
 }`
// Integrate only sky samples along the sight line to the sun. Occluders
// (buildings, leaves and overhead signs) interrupt the light at depth.
const rays=`
 varying vec2 v;
 uniform sampler2D zMap;
 uniform vec3 sunUV;
 uniform float aspect;
 void main(){
  vec2 offset=sunUV.xy-v;
  float radius=length(offset*vec2(aspect,1.));
  float weight=1.-smoothstep(.06,.59,radius);
  if(weight<.001){gl_FragColor=vec4(0.);return;}
  float jitter=fract(52.982*fract(dot(gl_FragCoord.xy,vec2(.06711,.00584))));
  float sum=0.;
  for(int i=0;i<26;i++){
   float t=(float(i)+jitter)/26.;
   vec2 uv=v+offset*t*.938;
   float d=textureLod(zMap,uv,0.).r;
   sum+=smoothstep(.99996,1.,d)*(.35+.65*t);
  }
  gl_FragColor=vec4(vec3(sum*weight/17.55),1.);
 }`
const combine=`
 varying vec2 v;
 uniform sampler2D frame,zMap,blur0,blur1,blur2,blur3,shafts;
 uniform float scatter;
 uniform float speed,boost,impact,t,motion,grain,vignette,glow,exposure,contrast,saturation,sharpness;
 uniform float ao,flare,aspect,rain,night,focusDist,aperture,filterId,photoTime,solar;
 uniform vec2 pixel,vanish,projection;
 uniform vec3 sunUV;
 uniform vec3 curve;

 vec4 atPixel(sampler2D src,vec2 sampleUV){return textureLod(src,sampleUV,0.);}
 float depth(vec2 p){return .07/(1.-atPixel(zMap,p).r*.999890625);}
 float hash(vec2 p){
  vec3 p3=fract(vec3(p.xyx)*.1031);
  p3+=dot(p3,p3.yzx+33.33);
  return fract((p3.x+p3.y)*p3.z);
 }
 float max3c(vec3 c){return max(max(c.x,c.y),c.z);}
 float luma(vec3 c){return dot(c,vec3(.228,.707,.065));}

 vec3 downGlow(sampler2D src,vec2 size,vec2 uv){
  vec2 p=size*.68;
  vec3 b=atPixel(src,uv+p).rgb+atPixel(src,uv-p).rgb;
  b+=atPixel(src,uv+vec2(-p.x,p.y)).rgb+atPixel(src,uv+vec2(p.x,-p.y)).rgb;
  return b*.25;
 }

 // Estimate view-space normal and near occluders for the contact pass.
 vec3 reconstruct(float z,vec2 p){
  return vec3((2.*p-1.)*projection,-1.)*z;
 }
 float ambientOcclusion(float z){
  vec3 P=reconstruct(z,v);
  vec3 n=normalize(cross(dFdx(P),dFdy(P)));
  float occ=0.;
  vec2 radius=vec2(1./aspect,1.)*clamp(.177/z,3.*pixel.y,.035);
  for(int i=0;i<9;i++){
   float angle=float(i)*2.39996;
   vec2 o=vec2(cos(angle),sin(angle))*radius*(.11+float(i)*.11);
   vec3 delta=reconstruct(depth(v+o),v+o)-P;
   float len=length(delta);
   float blocking=max(dot(n,delta)/max(len,.002)-.095,0.);
   occ+=blocking*(1.-smoothstep(.1,.72,len))*smoothstep(.002,.033,len);
  }
  return clamp(1.-occ*.176*ao,.37,1.);
 }

 // Aperture blur is applied only in the showcase, garage and photo modes.
 vec3 lens(vec3 src,float z,float seed){
  float coc=clamp(1.-focusDist/max(z,.01),-1.2,1.2);
  float rad=abs(coc)*aperture;
  if(rad<.56)return src;
  vec3 total=src;
  float weight=1.;
  for(int i=0;i<24;i++){
   float s=float(i)+.5;
   float a=s*2.39996+seed;
   vec2 uv=v+vec2(cos(a),sin(a))*sqrt(s/24.)*pixel*rad;
   vec3 sampleColor=atPixel(frame,uv).rgb;
   float dz=depth(uv)-z;
   float scale=coc>0.?smoothstep(-z*.64,-z*.16,dz):1.;
   float w=scale*(1.+min(2.,max3c(sampleColor))*.65);
   total+=sampleColor*w;
   weight+=w;
  }
  return total/weight;
 }

 vec2 glassDrop(vec2 uv,float size,float seed){
  vec2 p=uv*size;
  p.y-=photoTime*.37;
  vec2 cell=floor(p);
  float key=hash(cell+seed);
  if(key>.24)return vec2(0.);
  float age=fract(key*888.+photoTime*(.106+key*.63));
  float value=smoothstep(.01,.14,age)*(1.-smoothstep(.75,1.,age));
  vec2 off=fract(p)-.27-.46*vec2(fract(key*83.),fract(key*33.6));
  off.y=off.y*.78-.042*off.x+sin(age*17.+key*9.)*.032;
  float d=length(off);
  return off*(1.-smoothstep(.022,.112+key*.15,d))*value;
 }

 vec3 lensGlare(vec2 uv){
  vec2 axis=vec2(aspect,1.);
  vec2 delta=(uv-sunUV.xy)*axis;
  vec2 center=(uv-.5)*axis;
  vec2 ray=(sunUV.xy-.5)*axis;
  float scale=flare*sunUV.z*solar;
  if(scale<.001)return vec3(0.);
  float strength=0.;
  for(int i=0;i<7;i++){
   float a=float(i)*.897598;
   float z=atPixel(zMap,sunUV.xy+vec2(cos(a),sin(a))*.018/axis).r;
   strength+=smoothstep(.999962,1.,z)/7.;
  }
  float f=length(delta);
  float beam=exp(-abs(delta.y)*286.-abs(delta.x)*6.)*.21;
  vec3 glare=vec3(1.,.49,.17)*(beam+exp(-f*6.5)*.23);
  float l=length(center+ray*.624);
  glare+=vec3(.24,.42,.66)*(.047*(1.-smoothstep(.019,.025,l)));
  l=length(center+1.33*ray);
  glare+=vec3(.28,.385,.33)*(1.-smoothstep(.064,.071,l))*.054;
  glare+=vec3(.92,.41,.113)*pow(1.-min(1.,length(center+ray*1.87)*4.6),4.)*.068;
  l=abs(length(center-ray*.32)-.013);
  glare+=vec3(.9,.28,.16)*.023*exp(-l*134.);
  return glare*strength*scale;
 }

 vec3 grade(vec3 c){
  c=max(c,vec3(0.))*exp2(exposure);
  // A film shoulder that rolls the brightest colours toward white without
  // clipping a single channel or flattening saturated metallic paint.
  float hi=max3c(c);
  float over=max(hi-.687,0.);
  float shoulder=min(hi,.687)+.313*over/(over+.313);
  c*=shoulder/max(hi,.000001);
  c=mix(c,vec3(shoulder),1.-1./(1.+over*.19));
  vec3 toe=mix(vec3(.0028,.0017,.005),vec3(.001,.0014,.0035),night);
  c=pow(max(vec3(0.),c*.998),vec3(1.021,1.042,1.012))+toe;
  float sat=saturation*1.075;
  if(filterId==1.){
   c*=vec3(1.095,.967,.871);c+=vec3(.008,.008,.018);
   sat*=.897;
  }else if(filterId==2.){
   c=c*vec3(.915,1.011,1.16)+vec3(.001,.012,.023)*max(0.,.78-luma(c));
  }else if(filterId==3.){
   c=pow(c,vec3(1.12));sat=0.;
  }else if(filterId==4.){
   c=mix(c,c*vec3(1.14,.668,1.19)+vec3(.016,0.,.037),.66);sat*=1.24;
  }
  c=mix(vec3(luma(c)),c,sat);
  return clamp(.18*pow(max(vec3(0.),c/.18),vec3(contrast)),.0,1.);
 }

 void main(){
  vec2 uv=v;
  float z=depth(v);
  vec2 dp=uv-vanish;
  float rad=length(dp);
  float noise=hash(gl_FragCoord.xy+t)-.5;
  vec2 drop=vec2(0.);
  if(rain>.01){
   vec2 p=uv*vec2(aspect,1.);
   drop=glassDrop(p,13.,33.)*.37+glassDrop(p,23.,17.)*.216;
   drop*=rain*(.718+.62*rad);
   uv+=drop;
  }
  vec3 color=atPixel(frame,uv).rgb;
  if(ao>0.&&z<61.)color*=ambientOcclusion(z);
  if(sharpness>0.){
   vec3 localAvg=.25*(atPixel(frame,uv+vec2(pixel.x,0.)).rgb+
      atPixel(frame,uv-vec2(pixel.x,0.)).rgb+atPixel(frame,uv+vec2(0.,pixel.y)).rgb+atPixel(frame,uv-vec2(0.,pixel.y)).rgb);
   color+=clamp(color-localAvg,vec3(-.095),vec3(.18))*sharpness;
  }
  float mask=smoothstep(.123,.56,rad)*smoothstep(.05,.275,abs(dp.x)+.46*max(0.,v.y-.38));
  float streak=mask*motion*(speed*.139+boost*.064+impact*.112);
  if(streak>.001){
   vec3 sum=color;
   float w=1.;
   for(int i=1;i<11;i++){
    float k=(float(i)+noise)*.09;
    sum+=atPixel(frame,uv-dp*k*streak).rgb*(1.-.39*k);
    w+=1.-.39*k;
   }
   color=sum/w;
  }
  if(aperture>0.)color=lens(color,z,noise);
  if(glow>.01){
   vec3 soft=downGlow(blur0,pixel*2.,uv)*.18+downGlow(blur1,pixel*4.,uv)*.27+
    downGlow(blur2,pixel*8.,uv)*.32+downGlow(blur3,pixel*16.,uv)*.27;
   color+=soft*vec3(.251,.221,.251)*glow;
  }
  color+=lensGlare(uv);
  if(scatter>.001){
   float beam=downGlow(shafts,pixel*5.,uv).r;
   color+=vec3(1.,.494,.211)*beam*scatter*(.057+.082*smoothstep(4.,55.,z));
  }
  color+=length(drop)*mix(vec3(1.,1.,1.),vec3(.187,.252,.49),night);
  color*=1.-vignette*smoothstep(.04,.74,length(v-.5))*.377;
  color=grade(color);
  gl_FragColor=vec4(color,1.);
  #include <colorspace_fragment>
  gl_FragColor.rgb+=noise*grain*.024;
 }`

export function postprocess(renderer){
 const hdr=renderer.extensions.has('EXT_color_buffer_float')
 const type=hdr?T.HalfFloatType:T.UnsignedByteType
 const main=new T.WebGLRenderTarget(1,1,{samples:0,depthTexture:new T.DepthTexture(1,1),type,
  colorSpace:hdr?T.LinearSRGBColorSpace:T.SRGBColorSpace})
 const air=new T.WebGLRenderTarget(1,1,{depthBuffer:false})
 const levels=Array.from({length:4},()=>new T.WebGLRenderTarget(1,1,{type,depthBuffer:false}))
 const camera=new T.OrthographicCamera(-1,1,1,-1,0,1)
 const quad=new T.Mesh(new T.PlaneGeometry(2,2))
 const uniforms={}
 function values(object){
  for(const k in object){
   if(uniforms[k])uniforms[k].value=object[k]
   else uniforms[k]={value:object[k]}
  }
 }
 values({
  shafts:air.texture,scatter:0,frame:main.texture,zMap:main.depthTexture,blur0:levels[0].texture,blur1:levels[1].texture,
  blur2:levels[2].texture,blur3:levels[3].texture,source:null,
  texelSize:new T.Vector2(),pixel:new T.Vector2(),vanish:new T.Vector2(.5,.55),
  projection:new T.Vector2(),sunUV:new T.Vector3(),aspect:1,threshold:1,
  t:0,speed:0,impact:0,boost:0,motion:1,grain:.48,vignette:1,glow:1,exposure:0,
  contrast:1,saturation:1,sharpness:.18,ao:1,flare:1,rain:0,night:0,solar:1,focusDist:6,aperture:0,photoTime:0,filterId:0
 })
 const shader=fragmentShader=>new T.ShaderMaterial({uniforms,depthTest:false,depthWrite:false,vertexShader:vertex,fragmentShader})
 const reduce=shader(extract),finish=shader(combine),sunPass=shader(rays)
 function run(mat,target){
  quad.material=mat;renderer.setRenderTarget(target);renderer.render(quad,camera)
 }
 const tmp=new T.Vector3()
 let settings={}
 function resize(w,h,quality,options={}){
  settings=options
  const scale=Math.min(devicePixelRatio* (options.scale??1),Math.sqrt([1050000,2200000,4200000,8800000][quality]/(w*h)))
  const W=Math.max(1,Math.round(w*scale)),H=Math.max(1,Math.round(h*scale))
  renderer.setSize(W,H,false)
  const samples=Math.min(options.samples??[0,2,4,4][quality],renderer.capabilities.maxSamples)
  if(main.samples!==samples){main.dispose();main.samples=samples}
  main.setSize(W,H)
  air.setSize(Math.ceil(W/5),Math.ceil(H/5))
  levels.forEach((rt,i)=>rt.setSize(Math.ceil(W/(2<<i)),Math.ceil(H/(2<<i))))
  uniforms.pixel.value.set(1/W,1/H)
  values({aspect:W/H,ao:quality===0?0:1})
 }
 function draw(scene,cam,speed=0,boost=0,impact=0,time=0,motion=true,shot={}){
  const u=uniforms,c=settings
  values({
   t:time,speed,boost,impact,motion:motion?(c.blurStrength??.78):0,
   rain:env.rain.value*(1.-env.tunnel.value)*(c.drops===false?0:1),
   night:env.night.value,solar:env.solar.value,photoTime:env.weatherTime.value,
   exposure:(c.exposure??0)+(shot.exposure??0),contrast:c.contrast??1.055,saturation:c.saturation??1.043,
   glow:c.bloom??1.065,flare:c.flares===false?0:1,grain:c.grain??.237,vignette:c.vignette??.844,sharpness:c.sharpness??.16,
   focusDist:shot.focus??6.6,aperture:(shot.aperture??0)*main.height/900,filterId:shot.filter??0
  })
  if(c.ao!==undefined)values({ao:c.ao?1:0})
  renderer.setRenderTarget(main);renderer.render(scene,cam)
  const tan=Math.tan(.5*cam.fov*Math.PI/180)
  u.projection.value.set(tan*cam.aspect,tan)
  tmp.copy(env.sun.value).transformDirection(cam.matrixWorldInverse)
  const sx=.5-tmp.x/(tmp.z*tan*cam.aspect*2)
  const sy=.5-tmp.y/(tmp.z*tan*2)
  const factor=tmp.z<-.1?clamp(8*Math.min(sx,1-sx,sy,1-sy)):0
  u.sunUV.value.set(factor?sx:0,factor?sy:0,factor)
  u.scatter.value=c.quality===0?0:factor*env.solar.value*(1-env.tunnel.value)*(1-env.night.value)*u.flare.value
  if(u.scatter.value>.001)run(sunPass,air)
  u.vanish.value.set(.5+cam.rotation.y/(2*tan*cam.aspect),.5-cam.rotation.x/(2*tan))
  if(u.glow.value>.01){
   let prev=main
   for(let i=0;i<4;i++){
    u.source.value=prev.texture
    u.threshold.value=i===0?(.993-.38*env.night.value):0
    u.texelSize.value.set(1/prev.width,1/prev.height)
    reduce.uniformsNeedUpdate=true
    run(reduce,levels[i]);prev=levels[i]
   }
  }
  run(finish,null)
 }
 // Queue the hidden driving and collision materials while the menu is up.
 // Compiling against the canvas would produce a different colour-space variant.
 function warm(scene,cam){
  renderer.setRenderTarget(main)
  renderer.compile(scene,cam)
  renderer.setRenderTarget(null)
 }
 return {resize,draw,warm,dimensions:()=>[main.width,main.height]}
}
