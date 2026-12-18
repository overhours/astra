import * as T from 'three'
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js'
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js'
export const pi=Math.PI, clamp=(n,min=0,max=1)=>Math.max(min,Math.min(max,n)), mix=(a,b,t)=>a+(b-a)*t
export function randomSeed(n){
 return ()=>{n=(Math.imul(1664525,n)+1013904223)>>>0;return n/4294967296}
}
export function canvasMap(w,h,draw,wrap=false){
 const canvas=document.createElement('canvas')
 canvas.width=w;canvas.height=h
 draw(canvas.getContext('2d'),w,h)
 const t=new T.CanvasTexture(canvas)
 t.colorSpace=T.SRGBColorSpace
 if(wrap)t.wrapS=t.wrapT=T.RepeatWrapping
 t.anisotropy=4
 return t
}
export const paint=(color,metalness=.2,roughness=.48,opts={})=>new T.MeshStandardMaterial({color,metalness,roughness,...opts})
export const basic=(color,opts={})=>new T.MeshBasicMaterial({color,...opts})
export function mesh(parent,geo,mat,x=0,y=0,z=0){
 const obj=new T.Mesh(geo,mat)
 obj.position.set(x,y,z)
 parent.add(obj)
 return obj
}
export function box(parent,mat,w,h,d,x=0,y=0,z=0,r=0){
 return mesh(parent,r?new RoundedBoxGeometry(w,h,d,2,r):new T.BoxGeometry(w,h,d),mat,x,y,z)
}
export function rod(parent,mat,a,b,r,endRadius=r,n=8){
 const p=new T.Vector3(...a),q=new T.Vector3(...b)
 const m=mesh(parent,new T.CylinderGeometry(endRadius,r,p.distanceTo(q),n),mat,...p.clone().lerp(q,.5).toArray())
 m.quaternion.setFromUnitVectors(new T.Vector3(0,1,0),q.sub(p).normalize())
 return m
}
export function tube(parent,mat,points,r,n=5,steps=0){
 const path=new T.CatmullRomCurve3(points.map(a=>new T.Vector3(...a)))
 return mesh(parent,new T.TubeGeometry(path,steps||points.length*3,r,n,false),mat)
}
// Each row is a cross-section. Matching samples across rows form a smooth panel.
export function sheet(parent,mat,rows,flip=false){
 const pos=[],uv=[],idx=[],w=rows[0].length
 rows.forEach((row,i)=>row.forEach((p,j)=>{
  pos.push(...p);uv.push(j/(w-1),1-i/(rows.length-1))
  if(i&&j){let k=i*w+j;idx.push(k-w-1,k-1,k,k-w-1,k,k-w)}
 }))
 if(flip)idx.reverse()
 let g=new T.BufferGeometry()
 g.setAttribute('position',new T.Float32BufferAttribute(pos,3))
 g.setAttribute('uv',new T.Float32BufferAttribute(uv,2))
 g.setIndex(idx)
 g.computeVertexNormals()
 return mesh(parent,g,mat)
}
export function polygon(parent,mat,points){
 let geom=new T.BufferGeometry().setFromPoints(points.map(v=>new T.Vector3(...v)))
 let index=[]
 for(let i=1;i<points.length-1;i++)index.push(0,i,i+1)
 geom.setIndex(index)
 geom.setAttribute('uv',new T.Float32BufferAttribute(new Array(points.length*2).fill(0),2))
 geom.computeVertexNormals()
 return mesh(parent,geom,mat)
}
// Pack the fixed parts of a model by material before instancing it.
export function pack(root){
 root.updateMatrixWorld()
 let groups=new Map(),out=new T.Group()
 root.traverse(o=>{
  if(!o.isMesh)return

  let g=o.geometry.index?o.geometry.toNonIndexed():o.geometry.clone()
  g.applyMatrix4(o.matrixWorld)
  if(!groups.has(o.material))groups.set(o.material,[])
  groups.get(o.material).push(g)
 })
 for(const [mat,arr] of groups)mesh(out,mergeGeometries(arr),mat)
 return out
}
const dummy=new T.Object3D()
export function transform(x,y,z,sy=1,angle=0,sx=sy,sz=sx){
 dummy.position.set(x,y,z)
 dummy.rotation.set(0,angle,0)
 dummy.scale.set(sx,sy,sz)
 dummy.updateMatrix()
 return dummy.matrix
}
export function batch(scene,model,max,cast=false){
 const bounds=new T.Box3().setFromObject(model)
 const center=bounds.getCenter(new T.Vector3()),extent=bounds.getSize(new T.Vector3()).multiplyScalar(.5)
 let shadowEnd=0
 const list=model.children.map(part=>{
  let o=new T.InstancedMesh(part.geometry,part.material,max)
  o.castShadow=cast&&!part.material.transparent;o.frustumCulled=false
  // Streamed scenery is near-first. Only submit the prefix that can reach
  // the local directional shadow map, even if another pass sees farther.
  if(o.castShadow){
   o.onBeforeShadow=()=>{o.userData.full=o.count;o.count=o.userData.shadowCount}
   o.onAfterShadow=()=>{o.count=o.userData.full}
  }
  o.instanceMatrix.setUsage(T.DynamicDrawUsage)
  scene.add(o)
  return o
 })
 let count=0
 return {
  add(matrix,tint,selector,accent,alternate){
   if(scene.userData.view&&!scene.userData.view.accepts(matrix,center,extent,cast))return
   if(cast&&(!scene.userData.view?.active||matrix.elements[14]+extent.z+extent.x> -68))shadowEnd=count+1
   for(const o of list){
    o.setMatrixAt(count,matrix)
    if(tint&&(!selector||selector===o.material))o.setColorAt(count,tint)
    if(accent&&alternate===o.material)o.setColorAt(count,accent)
   }
   count++
  },
  flush(){
   for(const o of list){
    o.visible=count!==0;o.count=count;o.userData.shadowCount=shadowEnd
    if(!count)continue
    o.instanceMatrix.clearUpdateRanges();o.instanceMatrix.addUpdateRange(0,count*16)
    o.instanceMatrix.needsUpdate=true
    if(o.instanceColor)o.instanceColor.needsUpdate=true
   }
   count=shadowEnd=0
  },list
 }
}
export const shadowTex=canvasMap(128,128,(c,w,h)=>{
 for(let i=0;i<32;i++){
  c.fillStyle='rgba(4,1,13,.088)'
  c.beginPath()
  const r=(i+1)*.64
  c.roundRect(r,r,w-2*r,h-2*r,19)
  c.fill()
 }
})
export const contact=basic(0xffffff,{map:shadowTex,transparent:true,depthWrite:false,polygonOffset:true,polygonOffsetFactor:-1})
export function occlusion(parent,w,len,z=0){
 const m=mesh(parent,new T.PlaneGeometry(w,len),contact,0,.012,z)
 m.rotation.x=-pi/2
 return m
}
export const glowTexture=canvasMap(128,128,(c)=>{
 let g=c.createRadialGradient(64,64,0,64,64,64)
 ;[[0,1],[.07,.74],[.18,.41],[.45,.12],[1,0]].forEach(([n,v])=>g.addColorStop(n,'rgba(255,255,255,'+v+')'))
 c.fillStyle=g;c.fillRect(0,0,128,128)
})
export function glow(parent,x,y,z,w,h,color,opacity){
 let m=new T.SpriteMaterial({map:glowTexture,color,opacity,transparent:true,blending:T.AdditiveBlending,depthWrite:false})
 const p=new T.Sprite(m)
 p.position.set(x,y,z);p.scale.set(w,h,1)
 parent.add(p)
 return p
}
