import * as T from 'three'
import {randomSeed,canvasMap,clamp} from './geometry.js'
import {env,envSource} from './weather.js'
import {pathUniforms,pathSource,tunnelLight,inTunnel} from './route.js'

export function surfaceWater(condition,distance){
 const wet=condition==='rain'?1:condition==='wet'?.36:0
 return wet*(1-.91*tunnelLight(distance))
}

// A fixed-volume particle field is sampled in travelling road coordinates.
// The camera can be rotated or paused without destroying continuity.
function rainfield(scene,velocity){
 const count=9800
 const quad=new T.PlaneGeometry(1,1)
 const g=new T.InstancedBufferGeometry()
 g.index=quad.index;g.attributes=quad.attributes;g.instanceCount=count
 const seeder=randomSeed(673),data=new Float32Array(count*4)
 for(let i=0;i<data.length;i++)data[i]=seeder()
 g.setAttribute('seed',new T.InstancedBufferAttribute(data,4))
 const material=new T.ShaderMaterial({
  depthWrite:false,transparent:true,blending:T.AdditiveBlending,side:T.DoubleSide,
  uniforms:{...env,velocity},
  vertexShader:envSource+`
   attribute vec4 seed;
   varying float opacity;
   varying vec2 point;
   uniform float velocity;
   void main(){
    vec3 p=seed.xyz;
    float fall=12.3+3.64*seed.w;
    float y=mod(14.*p.y-weatherTime*fall,14.);
    float x=mod(31.*p.x-.195*y+.113*sin(weatherTime+seed.w*6.),31.)-15.5;
    float z=mod(48.*p.z+metres-y*.073,48.)-33.;
    if(z>cameraPosition.z+2.1&&viewMatrix[2].z>.94){
     gl_Position=vec4(2.,2.,2.,1.);point=vec2(0.);opacity=0.;return;
    }
    float d=mod(metres-z,6400.);
    float indoors=step(1580.,d)*step(d,1920.)+step(4700.,d)*step(d,5060.);
    vec3 pos=vec3(x,y,z);
    vec3 dir=vec3(3.,-fall,velocity+1.5);
    pos+=position.y*dir*(.018+.016*seed.w);
    vec3 right=cross(dir,pos-cameraPosition);
    float dist=distance(pos,cameraPosition);
    float width=.006+.00087*dist;
    pos+=normalize(right)*position.x*width;
    opacity=(.052+.174*pow(seed.w,3.))*(1.-indoors)*smoothstep(.45,4.,dist)*(1.-smoothstep(16.,37.,dist));
    opacity*=1.-smoothstep(11.,14.,y);
    point=uv;
    gl_Position=projectionMatrix*viewMatrix*vec4(pos,1.);
   }`,
  fragmentShader:envSource+`
   varying vec2 point;
   varying float opacity;
   void main(){
    float a=opacity*(1.-smoothstep(.21,.5,abs(point.x-.5)))*(1.-pow(abs(point.y-.5)*2.,2.));
    gl_FragColor=vec4(mix(vec3(.69,.811,1.),vec3(.35,.48,.75),night),a);
    #include <colorspace_fragment>
   }`
 })
 const drops=new T.Mesh(g,material)
 drops.layers.set(2)
 drops.frustumCulled=false
 drops.renderOrder=45
 scene.add(drops)
 return drops
}

function vapour(){
 const rand=randomSeed(913)
 return canvasMap(128,128,(c,w,h)=>{
  for(let k=0;k<245;k++){
   const t=rand()*Math.PI*2,l=rand()**.65*42
   const x=w/2+Math.cos(t)*l,y=h/2+Math.sin(t)*l,r=rand()*16+3.72
   const grad=c.createRadialGradient(x,y,0,x,y,r)
   grad.addColorStop(0,'rgba(255,255,255,'+(.396*(1-l/68))+')')
   grad.addColorStop(1,'rgba(255,255,255,0)')
   c.fillStyle=grad;c.fillRect(x-r,y-r,r*2,r*2)
  }
 })
}
function plume(scene){
 const one=36,max=18
 const vapourMap=vapour()
 const g=new T.InstancedBufferGeometry(),quad=new T.PlaneGeometry(1,1)
 g.index=quad.index;g.attributes=quad.attributes
 const r=randomSeed(1613),seeds=new Float32Array(max*one*4)
 for(let i=0;i<seeds.length;i++)seeds[i]=r()
 g.setAttribute('seed',new T.InstancedBufferAttribute(seeds,4))
 const wheel=new T.InstancedBufferAttribute(new Float32Array(max*4),4,false,one)
 const spray=new T.InstancedBufferAttribute(new Float32Array(max*4),4,false,one)
 wheel.setUsage(T.DynamicDrawUsage);spray.setUsage(T.DynamicDrawUsage)
 g.setAttribute('wheel',wheel);g.setAttribute('spray',spray)
 g.instanceCount=max*one
 const mat=new T.ShaderMaterial({
  transparent:true,depthWrite:false,
  uniforms:{...env,...pathUniforms,vapourMap:{value:vapourMap}},
  vertexShader:envSource+pathSource+`
   attribute vec4 seed,wheel,spray;
   varying vec3 mist;
   varying vec2 p;
   varying float opacity;
   void main(){
    float age=fract(weatherTime*(2.16+seed.z*1.424)+seed.w);
    float dist=age*wheel.w*(.068+seed.y*.161);
    float y=.11+age*(.146+seed.x*.548)+.296*sin(age*3.14);
    vec3 pos=vec3(wheel.x+age*(seed.z-.5)*spray.w+dist*spray.y,y,wheel.y+dist);
    pos.xy+=roadAt(pos.z);
    vec4 view=viewMatrix*vec4(pos,1.);
    float w=(.144+1.67*age)*(.8+seed.x*.85);
    view.xy+=position.xy*w*vec2(1.181,.83);
    gl_Position=projectionMatrix*view;
    float a=seed.z*6.28+age*1.63;
    p=mat2(cos(a),sin(a),-sin(a),cos(a))*position.xy+.5;
    opacity=.124*wheel.z*(1.-age)*smoothstep(0.,.12,age);
    opacity*=smoothstep(1.13,3.,-view.z)*(1.-smoothstep(36.,62.,-view.z));
    mist=mix(vec3(.414,.476,.561),vec3(.087,.097,.226),night);
    mist+=spray.x*vec3(.577,.012,.018)*pow(1.-age,3.);
    mist+=spray.z*vec3(.115,.122,.128);
   }`,
  fragmentShader:`
   uniform sampler2D vapourMap;
   varying vec3 mist;
   varying vec2 p;
   varying float opacity;
   void main(){
    gl_FragColor=vec4(mist,opacity*texture2D(vapourMap,p).a);
    #include <colorspace_fragment>
   }`
 })
 const cloud=new T.Mesh(g,mat)
 cloud.layers.set(2);cloud.frustumCulled=false;cloud.renderOrder=40
 scene.add(cloud)
 return (race,condition,yaw)=>{
  if(!race){cloud.visible=false;return}
  let n=0
  function wheels(x,z,track,rear,angle,wake,speed,braking,slip=0){
   // The outlets rotate with the axle. The wake trails the direction of travel,
   // which can differ substantially from the nose during a drift.
   const sn=Math.sin(angle),cs=Math.cos(angle)
   x+=rear*sn;z+=rear*cs
   const vap=surfaceWater(condition,race.distance-z)
   const slide=braking&&!slip&&speed>31?.61*(1-vap):0
   const density=clamp(vap*clamp((speed-5)/38)+slide,0,1.36)
   if(density<.012||n>max-2)return
   for(const s of [-1,1]){
    wheel.setXYZW(n,x+s*track*cs,z-s*track*sn,density,speed)
    spray.setXYZW(n,braking?.824:.32,wake+s*.042,slide,1.99+2.7*slip)
    n++
   }
  }
  const spec=race.car.spec
  const wake=-(race.crashed?race.wx:race.vx)/(race.v+8)
  wheels(race.x,0,spec.track[1],spec.rear,yaw,wake,race.v,race.braking,race.drifting?Math.abs(race.slipAngle):0)
  if(condition!=='dry')for(const car of race.traffic){
   if(!car.active||car.z>6||car.z< -58)continue
   const rear=car.type===3?3.541:car.l*.311
   wheels(car.x,car.z,car.w*.5-.14,rear,car.turn,car.turn,car.speed,car.braking)
  }
  cloud.visible=n>0
  g.instanceCount=n*one
  if(n){wheel.needsUpdate=true;spray.needsUpdate=true}
 }
}

export function precipitation(scene){
 const velocity={value:0}
 const drops=rainfield(scene,velocity),mist=plume(scene)
 return (race,settings,still=false,yaw=0)=>{
  const enabled=settings.particles!==false
  velocity.value=race.v
  // Keep the rain beyond the portal visible from inside. The shader clips
  // individual drops to the tunnel mouth throughout the crossing.
  drops.visible=enabled&&env.rain.value>.5&&!inTunnel(race.distance,-35)
  drops.geometry.instanceCount=settings.quality===0?3300:settings.quality===1?6170:9800
  mist(enabled&&!still?race:null,settings.weather,yaw)
 }
}
