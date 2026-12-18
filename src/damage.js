import * as T from 'three'

// Each hit is a centre/radius and an inward direction/depth in packed shell space.
// Repeated scrapes deepen a dent without growing the vertex loop indefinitely.
const limit=6
const declarations=`
 uniform int dentCount;
 uniform vec4 dentCentre[${limit}],dentPush[${limit}];
`
const fold=`
 vec3 bent=position;
 #ifdef STANDARD
  vec3 bentNormal=normal;
 #endif
 for(int i=0;i<dentCount;i++){
  vec4 hit=dentCentre[i],push=dentPush[i];
  vec3 q=bent-hit.xyz;
  vec3 scaled=q*vec3(1.,1.3,1.);
  float d2=dot(scaled,scaled);
  if(d2>=hit.w*hit.w)continue;
  float d=sqrt(d2),phase=3.14159265*d/hit.w;
  float falloff=.5+.5*cos(phase);
  float along=(dot(q,push.xyz)-.4)/.18;
  float crease=exp(-along*along);
  // The upper skin folds up on an end hit. Blend through the bumper seam.
  float t=abs(push.z)>.6?clamp((q.y+.16)/.22,0.,1.):0.;
  vec3 lift=vec3(0.,.9,0.)-.35*push.xyz;
  vec3 ridge=.35*push.xyz+lift*t*t*(3.-2.*t);
  vec3 axis=push.xyz+crease*ridge;
  bent+=push.w*falloff*axis;
  #ifdef STANDARD
   // Transform the smooth panel normal by the cofactor of this deformation.
   // This stays finite even when a hard crease flattens a triangle.
   vec3 slope=-1.57079633*sin(phase)*q*vec3(1.,1.69,1.)/(hit.w*max(d,.00001));
   vec3 kink=(-2./.18)*along*crease*push.xyz;
   mat3 J=mat3(1.)+push.w*(outerProduct(axis,slope)+outerProduct(falloff*ridge,kink));
   J[1]+=push.w*falloff*crease*lift*(6./.22)*t*(1.-t);
   vec3 n=mat3(cross(J[1],J[2]),cross(J[2],J[0]),cross(J[0],J[1]))*bentNormal;
   if(dot(n,n)>.0000001)bentNormal=normalize(n);
  #endif
 }
`

export function bodyDamage(){
 const centres=Array.from({length:limit},()=>new T.Vector4())
 const pushes=Array.from({length:limit},()=>new T.Vector4())
 const count={value:0}
 const materials=new Set()
 function bind(material){
  if(materials.has(material))return
  materials.add(material)
  const before=material.onBeforeCompile,key=material.customProgramCacheKey()
  material.customProgramCacheKey=()=>key+'-dent'
  material.onBeforeCompile=function(s,renderer){
   before.call(this,s,renderer)
   Object.assign(s.uniforms,{dentCount:count,dentCentre:{value:centres},dentPush:{value:pushes}})
   s.vertexShader=declarations+s.vertexShader
    .replace('void main() {','void main() {\n'+fold)
    .replace('#include <begin_vertex>','#include <begin_vertex>\ntransformed=bent;')
    .replace('#include <beginnormal_vertex>','#include <beginnormal_vertex>\n#ifdef STANDARD\nobjectNormal=bentNormal;\n#endif')
  }
 }
 const depth=new T.MeshDepthMaterial({depthPacking:T.RGBADepthPacking})
 bind(depth)
 return {
  attach(mesh){
   bind(mesh.material)
   mesh.customDepthMaterial=depth
  },
  hit(p,dir,amount){
   const r=.7+.45*amount,depth=.08+.2*amount
   let weakest=0
   for(let i=0;i<count.value;i++){
    const c=centres[i],v=pushes[i]
    if(p.distanceToSquared(c)<.16&&dir.dot(v)>.85){
     c.w=Math.max(c.w,r)
     v.w=Math.min(.62,v.w+depth)
     return
    }
    if(v.w<pushes[weakest].w)weakest=i
   }
   if(count.value===limit&&pushes[weakest].w>=depth)return
   const slot=count.value<limit?count.value++:weakest
   centres[slot].set(p.x,p.y,p.z,r)
   pushes[slot].set(dir.x,dir.y,dir.z,depth)
  },
  clear(){count.value=0}
 }
}
