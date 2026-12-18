import * as T from 'three'
import {centerAt,gradeAt,local,tunnels} from './route.js'

// Bounds are tested once per complete model, before its material instances
// are written. Keep a small guard band for camera shake and swaying palms.
export function visibility(){
 const view=new T.Frustum(),vp=new T.Matrix4()
 let portal=null
 const state={active:false,kept:0,culled:0,shadowOnly:0,back:110,
  update(camera,forward,meters=0){
   state.active=forward
   state.back=forward?Math.max(0,camera.position.z)+2:110
   state.kept=state.culled=state.shadowOnly=0
   if(!forward)return
   // Beyond a tunnel mouth the visible portion of the skyline is much
   // narrower than the lens. Bound it by the rays through the opening.
   portal=null
   const s=local(meters),eye=camera.position
   for(const [entry,exit] of tunnels){
    const depth=exit-s+eye.z
    if(s-eye.z<entry+3||depth<12)continue
    const x=centerAt(s-exit)-eye.x
    portal={z:s-exit,eyeZ:eye.z,eyeX:eye.x,left:(x-14)/depth,right:(x+14)/depth}
   }
   camera.updateMatrixWorld()
   view.setFromProjectionMatrix(vp.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse))
  },
  visible(x,y,z,w,h,d){
   if(!state.active)return true
   if(z-d>state.back)return false
   x+=centerAt(z);y+=gradeAt(z)
   // Adjacent points on the road may be displaced differently by the vertex shader.
   w+=1.2+Math.min(.49,.00175*(Math.abs(z)+d))*d
   h+=.65+.095*d
   if(portal&&z+d<portal.z){
    const range=portal.eyeZ-z
    const left=portal.eyeX+portal.left*range-Math.abs(portal.left)*d
    const right=portal.eyeX+portal.right*range+Math.abs(portal.right)*d
    if(x+w<left||x-w>right)return false
   }
   for(const p of view.planes){
    const n=p.normal
    if(n.x*x+n.y*y+n.z*z+p.constant+Math.abs(n.x)*w+Math.abs(n.y)*h+Math.abs(n.z)*d<0)return false
   }
   return true
  },
  accepts(mat,c,r,casts){
   if(!state.active)return true
   const a=mat.elements
   const z=a[14]+a[2]*c.x+a[10]*c.z
   const d=Math.abs(a[2])*r.x+Math.abs(a[10])*r.z
   const x=a[12]+a[0]*c.x+a[8]*c.z
   const w=Math.abs(a[0])*r.x+Math.abs(a[8])*r.z
   if(state.visible(x,a[13]+a[5]*c.y,z,w,a[5]*r.y,d)){state.kept++;return true}
   // Light from the left can cast an off-camera palm onto visible asphalt.
   if(casts&&z+d>=-51&&z-d<=state.back&&Math.abs(x)-w<23){state.shadowOnly++;return true}
   state.culled++;return false
  }
 }
 return state
}
