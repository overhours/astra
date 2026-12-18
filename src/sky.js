import * as T from 'three'
import {mesh,canvasMap,randomSeed} from './geometry.js'
import {env,envSource} from './weather.js'

// The optical depth and lighting of the main cloud layer are baked once in
// equirectangular coordinates. They can be relit without marching each frame.
function clouds(renderer){
 const dimensions=64
 const random=randomSeed(273)
 const volume=new Uint8Array(dimensions**3)
 for(let i=0;i<volume.length;i++)volume[i]=random()*256
 const noise=new T.Data3DTexture(volume,dimensions,dimensions,dimensions)
 noise.format=T.RedFormat
 noise.minFilter=noise.magFilter=T.LinearFilter
 noise.wrapS=noise.wrapT=noise.wrapR=T.RepeatWrapping
 noise.needsUpdate=true
 const map=new T.WebGLRenderTarget(3072,768,{
  depthBuffer:false,generateMipmaps:true,minFilter:T.LinearMipmapLinearFilter,wrapS:T.RepeatWrapping
 })
 const pass=new T.ShaderMaterial({
  uniforms:{volume:{value:noise}},
  vertexShader:'varying vec2 coord;void main(){coord=uv;gl_Position=vec4(position.xy,0.,1.);}',
  fragmentShader:`
   precision highp sampler3D;
   uniform sampler3D volume;
   varying vec2 coord;
   float sampleNoise(vec3 p){return textureLod(volume,(p+.5)/64.,0.).r;}
   float field(vec3 p){
    float a=sampleNoise(p);
    float b=sampleNoise(p*2.137+3.);
    float c=sampleNoise(p*4.33-7.);
    return a*.514+b*.274+c*.132+sampleNoise(p*9.2)*.06+sampleNoise(p*19.)*.02;
   }
   float density(vec3 p){
    float edge=abs(p.y-1.16)*4.64;
    p*=vec3(1.898,3.59,1.603);
    float f=field(p+vec3(12.,16.75,13.92));
    return clamp((f-.554-.104*edge*edge)*6.,0.,1.);
   }
   void main(){
    float a=(coord.x-.5)*6.2831853;
    float el=coord.y*1.570796;
    vec3 dir=vec3(sin(a)*cos(el),sin(el),-cos(a)*cos(el));
    float dist=1./(dir.y+.058);
    vec3 point=dir*dist;
    float alpha=0.,lit=0.,silver=0.;
    vec3 sunRay=vec3(.009,.051,-.145);
    float jitter=fract(52.982*fract(dot(gl_FragCoord.xy,vec2(.06711,.00584))));
    for(int i=0;i<20;i++){
     float h=.91+(float(i)+jitter)*.025;
     vec3 pos=vec3(point.x*h,h,point.z*h);
     float d=density(pos);
     if(d>.007){
      float forward=density(pos+sunRay);
      float light=exp(-forward*2.1-density(pos+3.1*sunRay)*1.58);
      float sampleAlpha=(1.-exp(-d*(.21+.078*dist)))*(1.-alpha);
      lit+=sampleAlpha*light;
      silver+=sampleAlpha*clamp(1.-forward,0.,1.);
      alpha+=sampleAlpha;
     }
     if(alpha>.998)break;
    }
    vec3 cirrus=vec3(point.x*.85,1.,point.z*4.6);
    cirrus.y+=.9*field(cirrus*.67);
    float high=smoothstep(.421,.752,field(cirrus));
    gl_FragColor=vec4(alpha,lit,silver,high);
   }`
 })
 const quad=new T.Mesh(new T.PlaneGeometry(2,2),pass)
 const camera=new T.OrthographicCamera(-1,1,1,-1,0,1)
 const prev=renderer.getRenderTarget()
 renderer.setRenderTarget(map)
 renderer.render(quad,camera)
 renderer.setRenderTarget(prev)
 noise.dispose();pass.dispose();quad.geometry.dispose()
 return map
}

export const skyCode=`
 uniform sampler2D cloudMap;
 vec2 skyCoord(vec3 d){
  return vec2(.5+(atan(d.x,-d.z)+heading*.83+weatherTime*.0009)/6.283185,
   max(.001,asin(clamp(d.y,-1.,1.))*.63662));
 }
 vec3 skyColour(vec3 dir,float diskVisibility){
  float h=max(0.,dir.y);
  float distanceToSun=length(dir-sun);
  float bright=exp(-distanceToSun*3.7);
  vec3 c=mix(sky_horizon,sky_sky,smoothstep(.019,.433,pow(h,.84)));
  c=mix(c,sky_zenith,smoothstep(.239,.932,h));
  c=mix(c,sky_skyBase,(1.-smoothstep(.015,.125,h))*.85);
  float nightSky=smoothstep(.61,1.,night);
  c+=sky_glow*bright*solar*.86;
  vec4 volume=texture2D(cloudMap,skyCoord(dir));
  float low=smoothstep(0.,.11,h);
  vec3 cloudLight=mix(sky_cloud*1.18,vec3(1.,.54,.23),min(solar*bright,.81));
  c=mix(c,cloudLight,(.24+.14*bright)*volume.w*low);
  float depth=volume.x;
  vec3 light=sky_shade*(depth-volume.y)+cloudLight*(volume.y*.82+volume.z*.22);
  light+=sky_glow*bright*(volume.z*.84+volume.y*1.32)*solar;
  c=mix(c,c*(1.-depth)+light,low);
  c+=sky_glow*solar*(1.25*exp(-distanceToSun*9.3)+3.78*exp(-distanceToSun*19.))*(1.-depth*.72);
  c+=sky_glow*solar*exp(-abs(dir.y-sun.y)*63.)*.118*exp(-distanceToSun*2.6);
  float disk=1.-smoothstep(.033,.034,distanceToSun+nightSky*.012);
  float visibility=(1.-smoothstep(.15,.964,depth)*.803)*(1.-rain*.994);
  c+=mix(vec3(16.,12.,6.33),vec3(1.73,2.1,2.7),nightSky)*disk*visibility*diskVisibility;
  if(nightSky>.07){
   vec2 p=skyCoord(dir)*vec2(1080.,320.);
   float star=fract(sin(dot(floor(p),vec2(12.98,78.23)))*4375.55);
   c+=smoothstep(.982,1.,star)*(1.-smoothstep(.04,.182,length(fract(p)-.5)))*nightSky*(1.-depth)*low*(1.-rain);
   c+=vec3(.27,.44,1.)*exp(-distanceToSun*29.)*.32*nightSky;
  }
  c=mix(c,sky_mist,1.-smoothstep(-.104,-.006,dir.y));
  return c;
 }
 vec3 skyColour(vec3 dir){return skyColour(dir,1.);}
`
// The far shore is placed at optical infinity. The detailed waterfront
// comes from the towers, yachts and piers in the foreground.
function distantCoast(){
 const rand=randomSeed(14807)
 const tex=canvasMap(4096,384,(c,w,h)=>{
  c.fillStyle='black';c.fillRect(0,0,w,h)
  for(let i=0;i<3;i++){
   c.beginPath();c.moveTo(0,h)
   for(let x=0;x<=w;x+=6){
    const q=x/w*2*Math.PI
    c.lineTo(x,h-(109-i*18)*(1+.36*Math.sin(q*19+i)+.277*Math.sin(q*13-i*.26)+.11*Math.cos(q*61+i))-(x===0||x===w?3:rand()*9))
   }
   c.lineTo(w,h);c.closePath()
   c.fillStyle=['#310000','#480000','#610000'][i];c.fill()
  }
  // Group high-rises around a few centres. The foreground is a continuous
  // lower quay, so there are dark gaps between clusters above the water.
  for(let band=0;band<3;band++)for(let x=0;x<w;){
   const angle=x/w*Math.PI*2
   const centre=(.5+.5*Math.cos(angle*11+.8*Math.sin(angle*7)))**3
   const width=Math.floor(9+rand()*18+band*4)
   const height=Math.floor(band===2?23+rand()*43:48+rand()**1.6*(56+centre*163))
   const r=Math.floor(104+49*band+rand()*38)
   const rect=(x,y,w,h,red=r,green=0,blue=0)=>{
    c.fillStyle='rgb('+red+','+green+','+blue+')';c.fillRect(x,y,w,h)
   }
   const y=h-height,corner=Math.floor(width*(.18+rand()*.27))
   rect(x,y,width,height)
   rect(x,y,corner,height,r*.72)
   const step=rand()>.45?4:6
   for(let floor=y+3;floor<h;floor+=step){
    const lit=rand()
    if(lit<.27)continue
    for(let k=1;k<width-2;k+=3){
     if(rand()>lit)continue
     rect(x+k,floor,2,1.4,k<corner?r*.72:r,72+rand()*182)
    }
   }
   if(height>100){
    const crown=5+Math.floor(rand()*14)
    rect(x+2,y-crown,width-4,crown,r*.87)
    rect(x+2,y-crown,width-4,1,r,164)
    if(rand()>.49){
     const mast=x+Math.floor(width*.55)
     rect(mast,y-crown-14,1,14)
     rect(mast,y-crown-15,1,2,r,0,220)
    }else rect(x+width-2,y,1,height*.63,r,108)
   }else rect(x+corner,y,width-corner,1,r,82)
   x+=width+(band===2?-2:Math.floor(rand()*14))
  }
 })
 tex.colorSpace=T.NoColorSpace;tex.wrapS=T.RepeatWrapping
 return tex
}
export const skyline=distantCoast()
export const coastSource=`
 uniform sampler2D coastTex;
 vec3 coastAt(vec3 dir){
  float elevation=dir.y-seaSlope*dir.z;
  vec2 uv=vec2(.5+(atan(dir.x,-dir.z)+heading)/6.283185,clamp((elevation+.024)*3.84,0.,1.));
  return texture2D(coastTex,uv).rgb;
 }
 vec3 horizon(vec3 dir,float diskVisibility){
  vec3 coast=coastAt(dir);
  vec3 sky=skyColour(dir,diskVisibility);
  float upper=1.-smoothstep(.164,.293,dir.y);
  vec3 color=mix(vec3(.134,.156,.246),vec3(.009,.012,.033),night);
  float alpha=coast.r*(.67+.27*night)*upper*(1.-rain*.52);
  vec3 layer=mix(sky,color,alpha);
  return layer+night*(vec3(.76,.44,.25)*coast.g+vec3(1.,.012,.015)*coast.b*1.72);
 }
`
export function skyDome(scene,renderer){
 const skyMap=clouds(renderer)
 env.cloudMap.value=skyMap.texture
 const mat=new T.ShaderMaterial({
  side:T.BackSide,depthWrite:false,fog:false,uniforms:{...env,coastTex:{value:skyline}},
  vertexShader:`
  varying vec3 ray;
  void main(){
   ray=position;
   gl_Position=projectionMatrix*vec4(mat3(viewMatrix)*position,1.);
   gl_Position.z=gl_Position.w;
  }`,
  fragmentShader:envSource+skyCode+coastSource+`
  varying vec3 ray;
  void main(){
   gl_FragColor=vec4(horizon(normalize(ray),1.),1.);
   #include <colorspace_fragment>
  }`
 })
 const dome=mesh(scene,new T.SphereGeometry(500,48,24),mat)
 dome.frustumCulled=false
 dome.renderOrder=100
 return dome
}
