import * as T from 'three'
import {centerAt,gradeAt} from './route.js'

// Store wheel contacts in route coordinates so rubber stays fixed to the asphalt.
export function skidMarks(scene){
 const capacity=256,history=new Float64Array(capacity*8)
 const g=new T.BufferGeometry(),pos=new T.BufferAttribute(new Float32Array(capacity*24),3)
 const uv=[],indices=[]
 for(let i=0;i<capacity;i++)for(let w=0;w<4;w++){
  const j=i*8+w*2
  uv.push(0,i,1,i)
  if(i)indices.push(j-8,j-7,j,j,j-7,j+1)
 }
 g.setIndex(indices);g.setAttribute('position',pos);g.setAttribute('uv',new T.Float32BufferAttribute(uv,2))
 const mat=new T.ShaderMaterial({transparent:true,depthWrite:false,side:T.DoubleSide,uniforms:{strength:{value:0}},
  vertexShader:`varying vec2 v;void main(){v=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
  fragmentShader:`varying vec2 v; uniform float strength;
   void main(){
    float tyre=smoothstep(0.,.15,min(v.x,1.-v.x));
    float groove=.68+.32*smoothstep(.04,.14,abs(fract(v.x*4.)-.5));
    gl_FragColor=vec4(.008,.006,.012,strength*tyre*groove*smoothstep(0.,4.,v.y));
   }`})
 mat.forceSinglePass=true
 const marks=new T.Mesh(g,mat)
 marks.layers.set(2);marks.frustumCulled=false;scene.add(marks)
 const ink=new Uint8Array(capacity),faces=g.index.array.slice()
 let n,last,yaw,lastInk
 function clear(){n=0;marks.visible=false;g.setDrawRange(0,0)}
 clear()
 function update(r,a,wet,sliding=true){
  if(!sliding&&(!n||r.distance-lastInk>17)){if(n)clear();return}
  if(sliding)lastInk=r.distance
  if(n&&r.distance-last+Math.abs(a-yaw)*1.5<.22)return
  last=r.distance;yaw=a
  const spec=r.car.spec,s=Math.sin(a),c=Math.cos(a)
  ink[n%capacity]=sliding?(r.crashed||!r.driftMode?2:1):0
  let k=(n++%capacity)*8
  for(let i=0;i<4;i++){
   const z=i<2?spec.front:spec.rear,x=spec.track[i>>1]*(i%2?1:-1)
   history[k++]=r.x+c*x+s*z
   history[k++]=r.distance+s*x-c*z
  }
  const stored=Math.min(n,capacity)
  let count=stored
  if(!r.crashed){
   // Only rebuild contacts near the chase camera, plus four rows for the
   // fade. Keep the full ring for the orbiting camera after an impact.
   count=1
   while(count<stored&&r.distance-history[(n-count)%capacity*8+1]<17)count++
   count=Math.min(count+4,stored)
  }
  if(count<2)return
  let used=0
  for(let i=1;i<count;i++){
   const wheels=Math.min(ink[(n-count+i-1)%capacity],ink[(n-count+i)%capacity])
   if(!wheels)continue
   const end=i*24
   for(let j=end-wheels*12;j<end;j++)g.index.array[used++]=faces[j]
  }
  g.setDrawRange(0,used)
  marks.visible=used>0
  if(!used)return
  for(let i=0;i<count;i++){
   const row=(n-count+i)%capacity
   const before=(n-count+Math.max(0,i-1))%capacity,after=(n-count+Math.min(count-1,i+1))%capacity
   // A drift paints only the rear axle. A wreck can leave all four tracks.
   for(let w=4-ink[row]*2;w<4;w++){
    const prev=before*8+w*2,next=after*8+w*2,p=row*8+w*2
    const dx=history[next]-history[prev],dz=history[prev+1]-history[next+1]
    const width=.148/Math.max(.01,Math.hypot(dx,dz))
    const z=r.distance-history[p+1],x=history[p]+centerAt(z),y=gradeAt(z)+.006,j=i*8+w*2
    pos.setXYZ(j,x-width*dz,y,z+width*dx)
    pos.setXYZ(j+1,x+width*dz,y,z-width*dx)
   }
  }
  g.index.clearUpdateRanges();g.index.addUpdateRange(0,used);g.index.needsUpdate=true
  pos.clearUpdateRanges();pos.addUpdateRange(0,count*24);pos.needsUpdate=true
  mat.uniforms.strength.value=.65-.37*wet
 }
 // All three vertices coincide until the first tyre contacts are written.
 function prime(){marks.visible=true;g.setDrawRange(0,3)}
 return {update,clear,prime}
}
