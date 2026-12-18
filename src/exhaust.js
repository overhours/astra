import * as T from 'three'

// One small volume per outlet. Integrating through it keeps the edges soft from
// the chase camera and the side, even on the Caldera's oval tips.
const volume=new T.BoxGeometry(2,2,1).translate(0,0,.5)
export function exhaust(frame,pipes){
 const uniforms={time:{value:0},reach:{value:0},power:{value:0},pop:{value:0}}
 const material=new T.ShaderMaterial({
  transparent:true,depthWrite:false,blending:T.AdditiveBlending,uniforms,
  vertexShader:`
   uniform float time,reach;
   varying vec3 entry,ray,scale;
   varying float phase;
   void main(){
    vec3 nozzle=instanceMatrix[3].xyz;
    phase=nozzle.x*33.-time*29.;
    scale=vec3(instanceMatrix[0].x,instanceMatrix[1].y,reach*(.91+.09*sin(phase)));
    vec3 eye=-modelViewMatrix[3].xyz*mat3(modelViewMatrix);
    entry=position;
    ray=position-(eye-nozzle)/scale;
    gl_Position=projectionMatrix*modelViewMatrix*vec4(nozzle+scale*position,1.);
   }`,
  fragmentShader:`
   uniform float power,pop;
   varying vec3 entry,ray,scale;
   varying float phase;
   void main(){
    // Start on the nearest face and stop at the first exit plane.
    vec3 wall=step(vec3(0.),ray)*vec3(2.,2.,1.)-vec3(1.,1.,0.);
    vec3 span=abs(wall-entry)/max(abs(ray),vec3(.00001));
    vec3 delta=ray*(min(min(span.x,span.y),span.z)/10.);
    vec3 p=entry+.5*delta,light=vec3(0.);
    for(int i=0;i<10;i++,p+=delta){
     float z=p.z,wave=phase+z*11.;
     vec2 q=p.xy-z*vec2(.17*sin(wave),.14*cos(wave*1.4)+.11*z);
     float radius=.63-.32*z+.08*sin(wave*1.8);
     float density=1.-smoothstep(.02,radius*radius,dot(q,q));
     float hot=1.-smoothstep(.04,.62,z);
     vec3 gas=mix(vec3(1.8,.36,.052),vec3(.26,.68,2.1),hot*(1.-pop*.75));
     light+=gas*density*(1.-smoothstep(.22,.97,z));
    }
    gl_FragColor=vec4(light*length(delta*scale)*power*13.,1.);
   }`
 })
 const jets=new T.InstancedMesh(volume,material,pipes.length)
 const matrix=new T.Matrix4()
 pipes.forEach(({x,y,z,r,width},i)=>jets.setMatrixAt(i,matrix.makeScale(r*width,r,1).setPosition(x,y,z)))
 jets.visible=false
 frame.add(jets)
 return (heat,pop,v,t)=>{
  const fire=Math.max(heat,pop)
  jets.visible=fire>.025
  uniforms.time.value=t
  uniforms.power.value=fire
  uniforms.reach.value=heat*(.31+v*.0034)+pop*.28
  uniforms.pop.value=pop
 }
}
