import * as T from 'three'

// Longitudinal position is always metres from the starting grid. The renderer
// uses the tangent at the player as its origin to preserve precision indefinitely.
export const circuit = 6400
export const districts = [
  {at:0, name:'Sunset Bay', road:'Bayfront Expressway', sign:'Bayfront', route:95},
  {at:560, name:'Horizon Bridge', road:'East Channel', sign:'East Channel', route:41},
  {at:1090, name:'Meridian', road:'Financial District', sign:'Downtown',route:95},
  {at:1580, name:'Harbour Tunnel',road:'South Bore',sign:'Harbour',route:12},
  {at:1920,name:'Ocean Drive',road:'Coral Coast',sign:'Coral Coast',route:1},
  {at:2770,name:'Grand Marina',road:'Hotel District',sign:'Marina',route:41},
  {at:3600,name:'Sapphire Strait',road:'West Channel',sign:'West Channel',route:22},
  {at:4260,name:'Crown Heights',road:'North Exchange',sign:'Uptown',route:9},
  {at:4700,name:'Summit Tunnel',road:'North Bore',sign:'Summit',route:9},
  {at:5060,name:'Palm Key',road:'Island Parkway',sign:'Palm Key',route:17},
  {at:5730,name:'Aeroport',road:'Terminal Approach',sign:'Airport',route:75}
]
export const mod=(n,d)=>((n%d)+d)%d
export const local=m=>mod(m,circuit)
export function districtIndex(m){
 const km=local(m)
 let i=0
 while(i<districts.length-1 && km>=districts[i+1].at)i++
 return i
}
export const district=m=>districts[districtIndex(m)]
export const bridges=[825,3930], tunnels=[[1580,1920],[4700,5060]]
export function onBridge(m,pad=0){
 const s=local(m)
 return Math.abs(s-bridges[0])<246+pad||Math.abs(s-bridges[1])<276+pad
}
export function inTunnel(m,pad=0){
 const s=local(m)
 return (s>=1580-pad&&s<1920+pad)||(s>=4700-pad&&s<5060+pad)
}
export function tunnelLight(m){
 const s=local(m)
 const d=Math.max(Math.min(s-1580,1920-s),Math.min(s-4700,5060-s))
 const t=Math.max(0,Math.min(1,(d+4)/22))
 return t*t*(3-2*t)
}
export function coastline(m,side){
 const s=local(m)
 return onBridge(m,26)|| (side<0 ? s>=1920&&s<3090||s>5500&&s<6110 : s>=5040&&s<5710||s>=3120&&s<3440)
}

// Two harmonics each for direction and grade. Steering remains relative to
// the lane. The GPU and the CPU evaluate identical curves for road and props.
export const pathUniforms={curveA:{value:[0,1,0,1]},curveB:{value:[0,1,0,1]}}
function phases(out,a,b){
 out[0]=Math.sin(a);out[1]=Math.cos(a)
 out[2]=Math.sin(b);out[3]=Math.cos(b)
}
export function travelPath(m){
 const a=pathUniforms.curveA.value,b=pathUniforms.curveB.value
 phases(a,m/169,m/96)
 phases(b,m/141,m/81)
 return 27/169*a[1]-7.4/96*a[3]
}
function offset(s,phase,i){
 return phase[i]*(Math.cos(s)-1)+phase[i+1]*(Math.sin(s)-s)
}
export function centerAt(z){
 const a=pathUniforms.curveA.value
 return 27*offset(-z/169,a,0)-7.4*offset(-z/96,a,2)
}
export function gradeAt(z){
 const b=pathUniforms.curveB.value
 return 4.7*offset(-z/141,b,0)+1.07*offset(-z/81,b,2)
}
// Elevation of mean sea level relative to the highway at this kilometre.
export const seaLevelAt=m=>-7.34-4.7*Math.sin(m/141)-1.07*Math.sin(m/81)
export const roadSlopeAt=m=>4.7/141*Math.cos(m/141)+1.07/81*Math.cos(m/81)
export const pathSource=`
 uniform vec4 curveA,curveB;
 float shiftAt(float s,vec2 p){
  return dot(p,vec2(cos(s)-1.,sin(s)-s));
 }
 vec2 roadAt(float z){
  return vec2(27.*shiftAt(-z/169.,curveA.xy)-7.4*shiftAt(-z/96.,curveA.zw),
              4.7*shiftAt(-z/141.,curveB.xy)+1.07*shiftAt(-z/81.,curveB.zw));
 }
`
export function bend(material,rigid=false){
 if(material.userData.bent)return
 material.userData.bent=true
 const prior=material.onBeforeCompile
 const key=material.customProgramCacheKey()
 material.customProgramCacheKey=()=>key+'-road-'+rigid
 material.onBeforeCompile=function(shader,r){
  prior.call(this,shader,r)
  Object.assign(shader.uniforms,pathUniforms)
  shader.vertexShader=pathSource+shader.vertexShader.replace('#include <project_vertex>',`
   vec4 pathPoint=vec4(transformed,1.);
   #ifdef USE_INSTANCING
    pathPoint=instanceMatrix*pathPoint;
   #endif
   pathPoint=modelMatrix*pathPoint;
   #if defined(USE_INSTANCING) && ${rigid?1:0}
    pathPoint.xy+=roadAt(instanceMatrix[3].z);
   #else
    pathPoint.xy+=roadAt(pathPoint.z);
   #endif
   vec4 mvPosition=viewMatrix*pathPoint;
   gl_Position=projectionMatrix*mvPosition;
  `).replace('#include <worldpos_vertex>',`
    #if defined( USE_ENVMAP ) || defined( DISTANCE ) || defined ( USE_SHADOWMAP ) || defined ( USE_TRANSMISSION ) || NUM_SPOT_LIGHT_COORDS > 0
     vec4 worldPosition=pathPoint;
    #endif
  `)
 }
}

export function bendObject(mesh,rigid=false){
 const {material}=mesh
 bend(material,rigid)
 if(mesh.castShadow){
  const depth=new T.MeshDepthMaterial({
   depthPacking:T.RGBADepthPacking,alphaTest:material.alphaTest,
   map:material.alphaTest>0?material.map:null,side:material.side
  })
  bend(depth,rigid)
  mesh.customDepthMaterial=depth
 }
}
