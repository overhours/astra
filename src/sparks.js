import * as T from 'three'

// Crash effects: white-hot spark streaks that fall, bounce and get dragged down the road,
// tumbling shards of glass, trim and paint, and a short orange flash at each impact.
// World space: the player sits at z=0 and the road moves past at +roadSpeed.
export function crashEffects(scene){
 const SPARKS=700,SHARDS=160,SMOKE=220
 const streak=new T.BoxGeometry(1,1,1).translate(0,0,-.5)
 const sparkMesh=new T.InstancedMesh(streak,new T.MeshBasicMaterial({blending:T.AdditiveBlending,transparent:true,depthWrite:false,fog:false}),SPARKS)
 sparkMesh.instanceColor=new T.InstancedBufferAttribute(new Float32Array(SPARKS*3),3)
 const chip=new T.TetrahedronGeometry(1).scale(1,.35,.8)
 const shardMesh=new T.InstancedMesh(chip,new T.MeshStandardMaterial({roughness:.25,metalness:.4}),SHARDS)
 shardMesh.instanceColor=new T.InstancedBufferAttribute(new Float32Array(SHARDS*3),3)
 for(const o of [sparkMesh,shardMesh]){
  o.frustumCulled=false;o.visible=false;o.count=0
  o.instanceMatrix.setUsage(T.DynamicDrawUsage)
  o.instanceColor.setUsage(T.DynamicDrawUsage)
  scene.add(o)
 }
 // Keep empty pools out of the render passes. Only the live prefix changed.
 function upload(attribute,count){
  attribute.clearUpdateRanges()
  attribute.addUpdateRange(0,count*attribute.itemSize)
  attribute.needsUpdate=true
 }
 function flush(mesh,count){
  mesh.visible=count>0;mesh.count=count
  if(count){
   upload(mesh.instanceMatrix,count)
   upload(mesh.instanceColor,count)
  }
 }
 const flash=new T.PointLight(0xff8a3a,0,9,2)
 scene.add(flash)
 // Smoke: soft round points that swell, rise and drift back with the road.
 const smokeGeo=new T.BufferGeometry()
 const smokePos=new Float32Array(SMOKE*3),smokeSize=new Float32Array(SMOKE),smokeAlpha=new Float32Array(SMOKE)
 smokeGeo.setAttribute('position',new T.BufferAttribute(smokePos,3))
 smokeGeo.setAttribute('size',new T.BufferAttribute(smokeSize,1))
 smokeGeo.setAttribute('alpha',new T.BufferAttribute(smokeAlpha,1))
 const smokeMat=new T.ShaderMaterial({transparent:true,depthWrite:false,uniforms:{scale:{value:600},tint:{value:new T.Color(.06,.055,.065)}},
  vertexShader:'attribute float size;attribute float alpha;uniform float scale;varying float vA;void main(){vec4 mv=modelViewMatrix*vec4(position,1.);gl_Position=projectionMatrix*mv;gl_PointSize=min(size*scale/max(-mv.z,.1),220.);vA=alpha;}',
  fragmentShader:`
  uniform vec3 tint;
  varying float vA;
  float grain(vec2 p){
   vec3 h=fract(p.xyx*vec3(.1031,.11369,.13787));
   h+=dot(h,h.yzx+19.19);
   return fract((h.x+h.y)*h.z);
  }
  float noise2(vec2 p){
   vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);
   return mix(mix(grain(i),grain(i+vec2(1,0)),f.x),mix(grain(i+vec2(0,1)),grain(i+1.),f.x),f.y);
  }
  void main(){
   vec2 q=gl_PointCoord-.5;
   float d=length(q);
   if(d>=.5)discard;
   vec2 uv=q*6.+vA*2.;
   float billow=noise2(uv)*.68+noise2(2.3*uv)*.32;
   float a=(1.-smoothstep(.04,.5,d))*vA*smoothstep(.09,.73,billow);
   gl_FragColor=vec4(tint*(1.32-q.y*.84-billow*.62),a);
  }`})
 const smokeCloud=new T.Points(smokeGeo,smokeMat)
 smokeCloud.visible=false;smokeCloud.frustumCulled=false;scene.add(smokeCloud)
 const puffs=Array.from({length:SMOKE},()=>({p:new T.Vector3(),v:new T.Vector3(),life:0,max:1,size:1}))
 let nextPuff=0,smokeDebt=0
 const parts=[]

 const spark=Array.from({length:SPARKS},()=>({p:new T.Vector3(),v:new T.Vector3(),life:0,max:1,size:1}))
 const shard=Array.from({length:SHARDS},()=>({p:new T.Vector3(),v:new T.Vector3(),r:new T.Euler(),w:new T.Vector3(),life:0,size:1,c:new T.Color()}))
 let nextSpark=0,nextShard=0,glow=0
 const obj=new T.Object3D(),fwd=new T.Vector3(0,0,1),dir=new T.Vector3(),c=new T.Color()
 const glass=new T.Color(0x8aa6c4),trim=new T.Color(0x14151c)

 // point: world position; normal: direction the debris leaves in; force: closing speed in m/s.
 function burst(point,normal,force,paint){
  const k=Math.min(1.6,force/20)
  // Metal-on-metal sparks squirt out sideways along the contact and down onto the road,
  // most of them slow and short-lived, a few fast ones. Nothing fountains upward.
  const count=Math.round(18+40*k),tx=-normal.z,tz=normal.x
  for(let i=0;i<count;i++){
   const s=spark[nextSpark++%SPARKS]
   const side=Math.random()<.5?-1:1,fast=Math.random()**2
   s.p.copy(point).add(dir.set(tx*(Math.random()-.5)*.8,-.15+Math.random()*.2,tz*(Math.random()-.5)*.8))
   s.v.set(tx*side*(1.5+fast*7)+normal.x*(.5+Math.random()*2.5),-1+Math.random()*2.2,tz*side*(1.5+fast*7)+normal.z*(.5+Math.random()*2.5))
   s.v.multiplyScalar(.7+k*.4)
   s.max=s.life=.18+Math.random()*.46
   s.size=.5+Math.random()*.7
  }
  // Mostly black bumper plastic and headlamp glass; the odd flake of paint.
  const pieces=Math.round(5+14*k)
  for(let i=0;i<pieces;i++){
   const s=shard[nextShard++%SHARDS]
   s.p.copy(point).y-=.1
   s.v.set(normal.x*1.5+(Math.random()-.5)*2.5,.6+Math.random()*2*(.4+k*.5),normal.z*1.5+(Math.random()-.5)*2.5)
   s.w.set(Math.random()-.5,Math.random()-.5,Math.random()-.5).multiplyScalar(16)
   s.life=2.5+Math.random()*1.5
   s.size=.015+Math.random()**2*(.05+.03*k)
   const r=Math.random()
   s.c.copy(r<.35?glass:r<.85?trim:paint)
  }
  flash.position.copy(point).y+=.3
  glow=Math.max(glow,.5+.9*k)
 }
 // A steady trickle of sparks where metal grinds along a barrier or another car.
 function grind(point,normal,amount){
  for(let i=0;i<amount;i++){
   const s=spark[nextSpark++%SPARKS]
   s.p.copy(point).add(dir.set(0,(Math.random()-.5)*.25,(Math.random()-.5)*1.2))
   s.v.set(normal.x*(.5+Math.random()*1.5),-.5+Math.random()*1.2,3+Math.random()*6)
   s.max=s.life=.1+Math.random()*.3
   s.size=.5+Math.random()*.6
  }
  glow=Math.max(glow,.35)
 }
 function smoke(point,heavy,dt,tyre=false){
  smokeDebt+=dt*(5+heavy*11)
  for(;smokeDebt>=1;smokeDebt--){
   const s=puffs[nextPuff++%SMOKE]
   s.p.copy(point).add(dir.set((Math.random()-.5)*.6,Math.random()*.2,(Math.random()-.5)*.6))
   s.v.set((Math.random()-.5)*.5,1.4+Math.random()*1.2,.6+Math.random()*.8)
   if(tyre){
    s.v.y*=.56
    s.v.z=5+Math.random()*4
    s.max=s.life=.48+Math.random()*.45
   }else s.max=s.life=1.8+Math.random()*1.4
   s.size=.3+Math.random()*.25+heavy*.12
  }
 }
 // A body part torn off the car: tumble it down the road like any other debris.
 function throwPart(obj,normal,force){
  // The detachable mesh uses the car's origin. Spin around its own centre.
  const pivot=new T.Group()
  const bounds=new T.Box3().setFromObject(obj)
  bounds.getCenter(pivot.position)
  scene.add(pivot)
  pivot.attach(obj)
  obj.traverse(o=>o.layers.set(2))
  parts.push({obj:pivot,bounds,v:new T.Vector3(normal.x*3+(Math.random()-.5)*2,3+force*.08,normal.z*4),w:new T.Vector3((Math.random()-.5)*9,(Math.random()-.5)*9,(Math.random()-.5)*9),life:5})
 }
 function update(dt,roadSpeed,camera,night=0){
  smokeMat.uniforms.tint.value.setRGB(.24-.11*night,.23-.10*night,.26-.09*night)
  if(camera)smokeMat.uniforms.scale.value=innerHeight*.5*camera.projectionMatrix.elements[5]
  let m=0
  for(const s of puffs){
   if(s.life<=0 || (s.life-=dt)<=0)continue
   s.v.y*=Math.exp(-dt*.6)
   s.v.z+=(roadSpeed-s.v.z)*(1-Math.exp(-dt*1.5))
   s.p.addScaledVector(s.v,dt)
   const t=1-s.life/s.max
   smokePos[m*3]=s.p.x;smokePos[m*3+1]=s.p.y;smokePos[m*3+2]=s.p.z
   smokeSize[m]=s.size*(1+t*2.4)
   smokeAlpha[m++]=Math.min(1,t*5)*(s.life/s.max)**1.5*.28
  }
  smokeCloud.visible=m>0
  smokeGeo.setDrawRange(0,m)
  if(m)for(const a of ['position','size','alpha'])upload(smokeGeo.attributes[a],m)
  for(let i=parts.length-1;i>=0;i--){
   const q=parts[i],o=q.obj
   q.life-=dt
   q.v.y-=9.8*dt
   o.position.addScaledVector(q.v,dt)
   
   o.rotation.x+=q.w.x*dt;o.rotation.y+=q.w.y*dt;o.rotation.z+=q.w.z*dt
   // Check individual vertices only when the wing's bounds reach the road.
   if(q.bounds.setFromObject(o).min.y<.01){
    const low=q.bounds.setFromObject(o,true).min.y
    if(low<.01){
     o.position.y+=.01-low;q.v.y=Math.abs(q.v.y)*.31;q.w.multiplyScalar(.58)
     q.v.x*=.6;q.v.z+=(roadSpeed-q.v.z)*.4
    }
   }
   if(q.life<=0||o.position.z>60){scene.remove(o);parts.splice(i,1)}
  }
  glow*=Math.exp(-dt*14)
  flash.intensity=glow*18
  let n=0
  for(const s of spark){
   if(s.life<=0 || (s.life-=dt)<=0)continue
   s.v.y-=9.8*dt
   s.v.multiplyScalar(Math.exp(-dt*.9))
   s.p.addScaledVector(s.v,dt)
   if(s.p.y<.02){
    // Skip off the asphalt and get carried away with the road.
    s.p.y=.02;s.v.y*=-.32;s.v.x*=.55;s.v.z+=(roadSpeed-s.v.z)*.55
    s.life-=.06
    if(s.life<=0)continue
   }
   const t=Math.max(0,s.life/s.max),speed=s.v.length()
   obj.position.copy(s.p)
   obj.quaternion.setFromUnitVectors(fwd,dir.copy(s.v).divideScalar(speed||1))
   // Streak length is what a 1/90 s shutter would smear, so slow sparks read as dots.
   const thick=.011*s.size*(.5+.5*t)
   obj.scale.set(thick,thick,Math.max(thick*2,speed/90))
   obj.updateMatrix()
   sparkMesh.setMatrixAt(n,obj.matrix)
   // White-hot to yellow to deep orange as it cools; HDR values feed the bloom.
   const twinkle=.6+Math.random()*.8
   c.setRGB((2.2+2.2*t)*twinkle,(.45+1.9*t*t)*twinkle,.5*t*t*t*twinkle)
   sparkMesh.setColorAt(n++,c)
  }
  flush(sparkMesh,n)
  n=0
  for(const s of shard){
   if(s.life<=0 || (s.life-=dt)<=0)continue
   s.v.y-=9.8*dt
   s.p.addScaledVector(s.v,dt)
   if(s.p.y<s.size*.4){
    s.p.y=s.size*.4;s.v.y*=-.25;s.w.multiplyScalar(.6)
    s.v.x*=.7;s.v.z+=(roadSpeed-s.v.z)*.35
   }
   s.r.x+=s.w.x*dt;s.r.y+=s.w.y*dt;s.r.z+=s.w.z*dt
   obj.position.copy(s.p);obj.rotation.copy(s.r)
   obj.scale.setScalar(s.size*Math.min(1,s.life*2))
   obj.updateMatrix()
   shardMesh.setMatrixAt(n,obj.matrix)
   shardMesh.setColorAt(n++,s.c)
  }
  flush(shardMesh,n)
 }
 function clear(){
  for(const s of spark)s.life=0
  for(const s of shard)s.life=0
  for(const s of puffs)s.life=0
  smokeCloud.visible=false;smokeGeo.setDrawRange(0,0)
  for(const q of parts)scene.remove(q.obj)
  parts.length=0
  smokeDebt=0;glow=0;flash.intensity=0
  flush(sparkMesh,0);flush(shardMesh,0)
 }
 // Some drivers build the pipeline on the first draw even after linking.
 // Submit one clipped instance and a transparent puff during the first menu frame.
 function prime(){
  const offscreen=new T.Matrix4().makeTranslation(0,-1000,0)
  for(const mesh of [sparkMesh,shardMesh]){
   mesh.setMatrixAt(0,offscreen)
   flush(mesh,1)
  }
  smokeCloud.visible=true;smokeGeo.setDrawRange(0,1)
 }
 return {burst,grind,smoke,throwPart,update,clear,prime}
}
