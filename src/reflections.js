import * as T from 'three'
import {env} from './weather.js'

// Chrome, paint and the dark glass use a sharp local reflection on top of the
// diffuse lighting probe. Exclude the owner while capturing the cubemap.
export const reflected={
 cube:{value:null},mirrorMap:{value:null},mirrorVP:{value:new T.Matrix4()},mirrorLevel:{value:0}
}

export function automotive(mat,glaze=.35){
 const before=mat.onBeforeCompile
 const signature=mat.customProgramCacheKey()
 const strength={value:glaze}
 mat.userData.clearFinish=strength
 mat.customProgramCacheKey=()=>signature+'-clear-'+glaze
 mat.onBeforeCompile=function(s,r){
  before.call(this,s,r)
  s.uniforms.detailCube=reflected.cube
  s.uniforms.clearFinish=strength
  s.uniforms.wetFinish=env.wetness
  s.fragmentShader='uniform samplerCube detailCube; uniform float wetFinish,clearFinish;\n'+s.fragmentShader
   .replace('#include <opaque_fragment>',`
    vec3 cameraRay=normalize(vViewPosition);
    vec3 rWorld=inverseTransformDirection(reflect(-cameraRay,normal),viewMatrix);
    float glancing=1.-max(0.,dot(cameraRay,normal));
    float fresnel=glancing*glancing*(.23+.77*glancing*glancing);
    float mip=clamp(roughnessFactor*8.-.71,.125,5.);
    vec3 localCubeColor=textureLod(detailCube,rWorld,mip).rgb;
    float amount=min(1.,clearFinish*(1.+.18*wetFinish));
    vec3 edgeColor=mix(vec3(.164),vec3(1.),fresnel);
    outgoingLight=mix(outgoingLight, localCubeColor*edgeColor+outgoingLight*.591,amount*.91);
    outgoingLight+=amount*localCubeColor*diffuseColor.rgb*metalnessFactor*.427;
    #include <opaque_fragment>
   `)
 }
 return mat
}

export function reflectionPass(renderer,scene,owner,road){
 const hdr=renderer.extensions.has('EXT_color_buffer_float')
 const target=new T.WebGLCubeRenderTarget(192,{
  type:hdr?T.HalfFloatType:T.UnsignedByteType,generateMipmaps:true,minFilter:T.LinearMipmapLinearFilter
 })
 const eye=new T.CubeCamera(.17,590,target)
 eye.coordinateSystem=renderer.coordinateSystem;eye.updateCoordinateSystem()
 const flip=new T.PerspectiveCamera()
 const mirror=new T.WebGLRenderTarget(1,1,{
  type:hdr?T.HalfFloatType:T.UnsignedByteType, minFilter:T.LinearFilter
 })
 const weights=[0,.27,.4,.54]
 let lastDist=-1e5,lastSky=-1,frame=0,lastWeather=-1
 reflected.cube.value=target.texture
 reflected.mirrorMap.value=mirror.texture
 function update(cam,meters,quality=2,refresh=false){
  const hard=refresh||quality>0&&Math.abs(lastDist-meters)>55||lastSky!==env.night.value||lastWeather!==env.wetness.value
  const moving=Math.abs(lastDist-meters)>[Infinity,5.5,2.8,.24][quality]
  const old=renderer.getRenderTarget()
  const auto=renderer.shadowMap.autoUpdate
  renderer.shadowMap.autoUpdate=false
  if(hard||moving&&quality>0){
   lastDist=meters;lastSky=env.night.value;lastWeather=env.wetness.value
   const visible=owner.visible
   owner.visible=false
   eye.position.set(owner.position.x,1.23,0)
   eye.updateMatrixWorld()
   // Only update one or two faces per frame. The bottom face mostly sees asphalt.
   const faces=hard?[0,1,2,3,4,5]:quality===3?[[0,1],[4,5],[0,1],[2,5]][frame%4]:
    scene.userData.view.active?[[5],[0],[5],[1],[5],[2]][frame%6]:[[0],[1],[4],[5],[0],[1],[2],[5]][frame%8]
   for(let i=0;i<faces.length;i++){
    target.texture.generateMipmaps=i===faces.length-1
    renderer.setRenderTarget(target,faces[i])
    renderer.render(scene,eye.children[faces[i]])
   }
   frame++
   owner.visible=visible
  }
  reflected.mirrorLevel.value=0
  if(quality>0&&env.wetness.value>.25&&cam.position.y>0){
   const side=Math.round(Math.min(1120,renderer.domElement.width*weights[quality]))
   mirror.setSize(Math.max(1,side),Math.max(1,Math.round(side/cam.aspect)))
   road.visible=false
   flip.copy(cam)
   flip.layers.disable(2)
   flip.position.y=-cam.position.y
   flip.rotation.set(-cam.rotation.x,cam.rotation.y,-cam.rotation.z,cam.rotation.order)
   flip.updateMatrixWorld()
   reflected.mirrorVP.value.multiplyMatrices(flip.projectionMatrix,flip.matrixWorldInverse)
   renderer.setRenderTarget(mirror)
   renderer.render(scene,flip)
   road.visible=true
   reflected.mirrorLevel.value=1
  }
  renderer.setRenderTarget(old)
  renderer.shadowMap.autoUpdate=auto
 }
 return {update,refresh(){lastSky=-100}}
}
