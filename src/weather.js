import * as T from 'three'
import {mix,clamp} from './geometry.js'
import {travelPath,tunnelLight} from './route.js'

// Light values here are intentionally in linear working space after conversion.
// The sun, sky, road, glazed buildings and sea share one set of parameters.
export const moods={
 sunset:{
  name:'Golden hour',sunY:.119,sunX:-.031,
  zenith:0x35366b,sky:0xa060ae,horizon:0xffaf75,skyBase:0xf89379,
  cloud:0xffa080,shade:0x85578e,glow:0xff8433,mist:0xffb28f,
  direct:0xffb372,ground:0x766985,ambient:0xf5d9ee,rim:0xbaceff,
  power:3.3,ambientPower:1.32,fill:1.18,sunPower:1,brightness:1,night:0,density:.00448
 },
 day:{
  name:'High noon',sunY:.74,sunX:-.83,
  zenith:0x1a4f9a,sky:0x4ba7ed,horizon:0xb6e2ff,skyBase:0xfff2da,
  cloud:0xfff9eb,shade:0x91acc6,glow:0xffebc8,mist:0xc2e0ee,
  direct:0xfff3d8,ground:0x8992a6,ambient:0xd1eaff,rim:0xc4eaff,
  power:3.98,ambientPower:1.53,fill:1.37,sunPower:.88,brightness:1.2,night:0,density:.00387
 },
 blue:{
  name:'Blue hour',sunY:-.051,sunX:.12,
  zenith:0x101238,sky:0x484590,horizon:0xef6789,skyBase:0xff8368,
  cloud:0xd8628c,shade:0x422f68,glow:0xff6232,mist:0x976595,
  direct:0xff836d,ground:0x5c5373,ambient:0xa2aaff,rim:0xaebeff,
  power:1.34,ambientPower:1.21,fill:.9,sunPower:.45,brightness:.7,night:.57,density:.00459
 },
 night:{
  name:'Midnight',sunY:.278,sunX:.122,
  zenith:0x030714,sky:0x112859,horizon:0x56407a,skyBase:0x902e61,
  cloud:0x416a9e,shade:0x141d40,glow:0x81adfc,mist:0x343267,
  direct:0x94c6ff,ground:0x524278,ambient:0x9eacfc,rim:0x9785ff,
  power:1.07,ambientPower:.85,fill:.59,sunPower:.06,brightness:.37,night:1,density:.00437
 }
}
const skyKeys=['zenith','sky','horizon','skyBase','cloud','shade','glow','mist']
const param=n=>({value:n})
export const env={
 sun:param(new T.Vector3()),solar:param(1),night:param(0),cloudMap:param(null),
 rain:param(0),wetness:param(0),tunnel:param(0),dayLight:param(1),timeOfDay:param(0),
 weatherTime:param(0),metres:param(0),heading:param(0)
}
for(const key of skyKeys)env['sky_'+key]=param(new T.Color())
export const sunlight=env.sun
export const envSource=`
 uniform vec3 sun, sky_zenith, sky_sky, sky_horizon, sky_skyBase, sky_cloud, sky_shade, sky_glow, sky_mist;
 uniform float solar,night,rain,wetness,tunnel,dayLight,weatherTime,metres,heading;
`
const overcast=[0x333753,0x676e8d,0xab9a9e,0xcaa18b,0xaea5ae,0x484861,0xf4b993,0xa68f9c]
const stormNight=[0x080a19,0x161e40,0x383454,0x652f54,0x454c6a,0x181c33,0x7984c8,0x3c355e]
const scratch=new T.Color()
export function weather(scene){
 const hemi=new T.HemisphereLight(0xffffff,0xaabace,1.1)
 const key=new T.DirectionalLight(0xffffff,3)
 const rim=new T.DirectionalLight(0xb0baff,1.14)
 scene.fog=new T.FogExp2(0xffc097,.005)
 scene.background=scene.fog.color
 scene.add(hemi,key,key.target,rim)
 key.castShadow=true
 key.target.position.set(0,0,-13)
 Object.assign(key.shadow.camera,{left:-30,right:30,bottom:-23,top:23,near:.1,far:142})
 key.shadow.mapSize.set(2048,2048)
 key.shadow.bias=-.00027;key.shadow.normalBias=.024;key.shadow.radius=2.35
 rim.position.set(4,4,5)
 let id,w
 function set(preset,condition){
  id=preset in moods?preset:'sunset'
  w=condition
  const m=moods[id]
  const r=condition==='rain'?1:0
  env.night.value=m.night
  env.rain.value=r
  env.wetness.value=r?1:condition==='wet'?.79:.12
  env.solar.value=m.sunPower*mix(1,.11,r)
  env.dayLight.value=m.brightness*mix(1,.78,r)
  skyKeys.forEach((k,i)=>{
   const col=env['sky_'+k].value
   col.setHex(m[k])
   if(r){
    scratch.setHex(overcast[i]).lerp(new T.Color(stormNight[i]),m.night)
    col.lerp(scratch,.864)
   }
  })
  hemi.color.setHex(m.ambient)
  hemi.groundColor.setHex(m.ground)
  key.color.setHex(m.direct).lerp(scratch.setHex(0xabbcf1),.47*r)
  rim.color.setHex(m.rim)
 }
 function update(meters,seconds,preset='sunset',condition='dry',showcase=false){
  if(preset!==id||condition!==w)set(preset,condition)
  const m=moods[id]
  const rotation=travelPath(meters)
  const underground=tunnelLight(meters)
  const r=env.rain.value
  env.tunnel.value=underground
  env.weatherTime.value=seconds%50000
  env.heading.value=rotation
  env.metres.value=meters%96000
  const x=m.sunX+(showcase?.181:.081-rotation)
  sunlight.value.set(x,m.sunY-(showcase?0:gradeAhead(meters)),-1).normalize()
  const keyX=m.sunX-.52-rotation
  key.position.set(keyX*42,Math.max(.272,m.sunY+.19)*43,-49)
  key.intensity=m.power*(1-r*.74)*(1-underground*.993)
  hemi.intensity=m.ambientPower*(1-r*.082)*(1-underground*.44)
  rim.intensity=m.fill*(1-r*.21)*(1-underground*.34)
  scene.environmentIntensity=(m.brightness+.057)*(1-underground*.55)
  scene.fog.color.copy(env.sky_mist.value).multiplyScalar(m.night===1?.75:1.02)
  scene.fog.color.lerp(scratch.setHex(0x524a59),underground*.92)
  scene.fog.density=m.density+r*.00132+underground*.00113
 }
 function shadows(size){
  if(key.shadow.mapSize.width===size)return
  key.shadow.map?.dispose();key.shadow.map=null
  key.shadow.mapSize.setScalar(size)
 }
 update(0,0)
 return {key,hemi,rim,update,shadows}
}
function gradeAhead(m){
 return clamp(4.7/141*Math.cos(m/141)+1.07/81*Math.cos(m/81),-.04,.04)
}
