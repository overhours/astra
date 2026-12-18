import * as T from 'three'

export const lyricFonts={
 barlow:['ASTRA','italic 800 {}px Barlow, Arial, sans-serif'],
 segoe:['Clean','700 {}px "Segoe UI", Arial, sans-serif'],
 impact:['Poster','400 {}px Impact, "Arial Black", sans-serif'],
 georgia:['Serif','italic 700 {}px Georgia, serif'],
 script:['Script','700 {}px "Segoe Script", "Brush Script MT", cursive'],
 mono:['Mono','700 {}px Consolas, monospace']
}
export const lyricStyles={aurora:'Aurora',spotlight:'Spotlight',neon:'Neon',skywriting:'Skywriting',laser:'Laser'}

// 3:1, so long lines break into two rows and stay narrow enough for the gap between towers.
const W=1536,H=512
const vertexShader=`varying vec2 vUv;void main(){vUv=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`
const fragmentShader=`
uniform sampler2D map,soft,order;uniform vec3 color;uniform float opacity,progress,style,spread,time,near,far;
varying vec2 vUv;
float hash(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
float noise(vec2 p){vec2 i=floor(p),f=fract(p);f*=f*(3.-2.*f);
 return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+1.),f.x),f.y);}
void main(){
 vec4 a=texture2D(map,vUv),b=texture2D(soft,vUv);
 // Each pixel's place in the line, so the sweep follows reading order across both rows.
 vec4 timing=texture2D(order,vUv);
 float p=progress*1.03,sung=1.-smoothstep(p-.021,p+.021,timing.r);
 float glint=(1.-smoothstep(.0,.065,abs(timing.r-p)))*smoothstep(.0,.05,p)*(1.-smoothstep(.94,1.,p));
 float shade=texture2D(soft,vUv+vec2(0.,.018)).a;
 float shadow=min(1.,shade*1.65);
 vec4 c;
 if(style<.5){
  // Premultiplied: the tube covers the sky like a real sign, the halo only adds light.
  float on=mix(.54,1.,sung);
  // Lit glass burns almost white at the core; the colour lives in the tube edge and halo.
  vec3 tube=mix(color,vec3(1.),.5*sung*a.a*a.a)*1.2;
  c=vec4(((tube*a.a+color*b.a*.72)*on+glint*a.a*.85)*opacity,max(shadow*.6,a.a*.94)*opacity);
 }else if(style<1.5){
  // Smoke laid down as the words are sung, then torn up by the wind as it ages.
  float n=noise(vUv*vec2(70.,17.)+vec2(time*.06,time*.015))*.6+noise(vUv*vec2(190.,48.)-time*.04)*.4;
  float sa=texture2D(soft,vUv).a,body=mix(a.a,sa*1.2,spread);
  float alpha=clamp(body*(.55+.75*n)-spread*.45*(1.-n),0.,1.);
  float laid=max(sung,step(.999,progress));
  c=vec4(color*(.75+.35*n),alpha*laid*opacity);
 }else if(style<2.5){
  float on=mix(.44,1.,sung),scan=.82+.18*sin(vUv.y*520.+time*14.);
  c=vec4(color*(a.a*1.6+b.a*.6)*on*scan*opacity,max(shadow*.52,a.a*on)*opacity);
 }else if(style<3.5){
  // Pearl finish with a travelling highlight and a cool reflected lower edge.
  float wave=.5+.5*sin(6.28*(vUv.x*.95+vUv.y*.57)-time*1.17);
  vec3 iridescent=mix(color,color.brg,.72*wave);
  vec3 core=mix(iridescent,vec3(1.),.06+.58*smoothstep(.36,.75,vUv.y));
  vec3 ink=mix(core*.49,core*1.48,sung)+glint*.93;
  vec3 glow=iridescent*b.a*(.27+.42*sung+glint);
  c=vec4((ink*a.a+glow)*opacity,max(a.a,shadow*.97)*opacity);
 }else{
  // Hold one colour per word, including punctuation. Keep the rest
  // legible in daylight and let the current word pick up the accent.
  float litWord=smoothstep(timing.g-.013,timing.g+.008,progress)*
               (1.-smoothstep(timing.b-.008,timing.b+.013,progress));
  vec3 accent=mix(color,vec3(1.),.04);
  vec3 ink=mix(vec3(.32,.33,.42),vec3(1.),sung);
  ink=mix(ink,accent*1.55,litWord);
  c=vec4((ink*a.a+accent*b.a*litWord*.63)*opacity,max(a.a,shadow*.9)*opacity);
 }
 gl_FragColor=c;
 // Depth-test as if 70 m away: signs, palms and cables still pass in front, the far skyline never covers a line.
 gl_FragDepth=.5+.5*((far+near)/(far-near)-2.*far*near/((far-near)*70.));
 #include <colorspace_fragment>
}`

// The sung line hangs in the sky ahead and swaps with a short fly-in.
export function lyricSky(scene){
 const root=new T.Group(),slots=[0,1].map(make)
 root.renderOrder=101
 scene.add(root)
 let look={style:'neon',font:'barlow',color:'#87f5ff',size:1,height:.7},current=0,key=null,fade=0,clock=0,previewing=false
 function make(){
  const sharp=document.createElement('canvas'),soft=document.createElement('canvas'),order=document.createElement('canvas')
  sharp.width=soft.width=W;sharp.height=soft.height=H
  // Opaque and coarse: reading order only changes per letter, and faint edges must not lose it.
  order.width=W/4;order.height=H/4
  const tex=c=>{const t=new T.CanvasTexture(c);t.premultiplyAlpha=false;t.generateMipmaps=true;t.minFilter=T.LinearMipmapLinearFilter;t.anisotropy=4;return t}
  const uniforms={map:{value:tex(sharp)},soft:{value:tex(soft)},order:{value:new T.CanvasTexture(order)},color:{value:new T.Color()},opacity:{value:0},progress:{value:0},style:{value:0},spread:{value:0},time:{value:0},near:{value:.1},far:{value:1000}}
  const mat=new T.ShaderMaterial({uniforms,vertexShader,fragmentShader,transparent:true,depthWrite:false,fog:false,side:T.DoubleSide})
  const mesh=new T.Mesh(new T.PlaneGeometry(1,H/W),mat)
  mesh.frustumCulled=false;mesh.renderOrder=101;mesh.visible=false
  root.add(mesh)
  return {sharp,soft,order,mesh,uniforms,text:'',age:0,leaving:false,life:0}
 }
 function draw(s){
  const c=s.sharp.getContext('2d'),g=s.soft.getContext('2d'),o=s.order.getContext('2d')
  c.clearRect(0,0,W,H);g.clearRect(0,0,W,H)
  o.fillStyle='#000';o.fillRect(0,0,W/4,H/4)
  if(!s.text)return
  const template=(lyricFonts[look.font]||lyricFonts.barlow)[1],font=n=>template.replace('{}',Math.round(n))
  if(document.fonts&&!document.fonts.check(font(100)))document.fonts.load(font(100)).then(()=>{draw(s)},()=>{})
  // One row if it fits, else two balanced rows; shrink until both fit.
  const words=s.text.split(/\s+/)
  let size=190,rows=[s.text]
  c.font=font(size)
  if(c.measureText(s.text).width>W*.9&&words.length>1){
   let best=1,gap=Infinity
   for(let i=1;i<words.length;i++){
    const d=Math.abs(c.measureText(words.slice(0,i).join(' ')).width-c.measureText(words.slice(i).join(' ')).width)
    if(d<gap){gap=d;best=i}
   }
   rows=[words.slice(0,best).join(' '),words.slice(best).join(' ')]
   size=150
  }
  c.font=font(size)
  const widest=Math.max(...rows.map(r=>c.measureText(r).width))
  if(widest>W*.92)size*=W*.92/widest
  c.font=font(size)
  const total=rows.reduce((n,r)=>n+r.length,0)||1
  c.textAlign='left';c.textBaseline='middle';c.lineJoin='round'
  let before=0
  rows.forEach((row,i)=>{
   const w=c.measureText(row).width,x=(W-w)/2,y=H/2+(rows.length>1?(i-.5)*size*1.08:0)
   const grad=c.createLinearGradient(x,0,x+w,0)
   grad.addColorStop(0,'rgb('+Math.round(before/total*255)+',0,0)')
   grad.addColorStop(1,'rgb('+Math.round((before+row.length)/total*255)+',0,0)')
   const start=before
   before+=row.length
   c.fillStyle=c.strokeStyle='#fff'
   // Same text, quarter size, stroked fat so every glowing pixel has a value.
   o.setTransform(.25,0,0,.25,0,0);o.font=c.font;o.textBaseline='middle';o.lineJoin='round'
   o.fillStyle=o.strokeStyle=grad;o.lineWidth=size*.4;o.strokeText(row,x,y);o.fillText(row,x,y);o.setTransform(1,0,0,1,0,0)
   if(look.style==='spotlight'){
    // Encode the word interval in G/B once per line. A fragment shader
    // then tracks playback without redrawing or uploading text each frame.
    let left=0
    const tokens=[...row.matchAll(/\S+/gu)]
    for(const [j,token] of tokens.entries()){
     const index=token.index,end=tokens[j+1]?.index??row.length
     const right=j===tokens.length-1?W:Math.round((x+c.measureText(row.slice(0,end)).width-size*.105)/4)*4
     const t0=Math.round((start+index)/total*255),t1=Math.round((start+end)/total*255)
     o.fillStyle='rgb('+Math.round((t0+t1)/2)+','+t0+','+t1+')'
     o.fillRect(left/4,rows.length===1?0:i*H/8,(right-left)/4,H/(4*rows.length))
     left=right
    }
   }
   if(look.style==='laser'){c.lineWidth=Math.max(4,size*.042);c.strokeText(row,x,y)}
   else if(look.style==='skywriting'){c.lineWidth=size*.12;c.strokeText(row,x,y);c.fillText(row,x,y)}
   else c.fillText(row,x,y)
  })
  g.filter='blur('+Math.round(size*(look.style==='skywriting'?.16:.1))+'px)'
  g.drawImage(s.sharp,0,0)
  s.uniforms.map.value.needsUpdate=s.uniforms.soft.value.needsUpdate=s.uniforms.order.value.needsUpdate=true
 }
 function setLook(next){
  const redraw=look.style!==next.style||look.font!==next.font
  look={...look,...next}
  const style=['neon','skywriting','laser','aurora','spotlight'].indexOf(look.style)
  for(const s of slots){
   s.uniforms.style.value=Math.max(0,style)
   s.uniforms.color.value.setStyle(look.color)
   const m=s.mesh.material
   m.blending=look.style==='skywriting'?T.NormalBlending:T.CustomBlending
   m.blendSrc=T.OneFactor;m.blendDst=T.OneMinusSrcAlphaFactor
   if(redraw&&s.text)draw(s)
  }
 }
 // line: {key,text,progress} or null. visible: 0..1 for the menu, tunnels and weather.
 function update(dt,line,visible,camera,preview=false){
  clock+=dt
  if(preview!==previewing){
   previewing=preview
   key=null;fade=preview?1:0
   for(const s of slots){
    s.text='';s.leaving=false;s.mesh.visible=false
    s.mesh.material.depthTest=!preview
    s.mesh.layers.set(preview?2:0)
   }
  }
  fade+=(visible-fade)*(1-Math.exp(-dt*4))
  const nextKey=line?line.key:null
  if(nextKey!==key){
   key=nextKey
   const old=slots[current]
   if(old.text){old.leaving=true;old.life=0}
   if(line){
    current=1-current
    const s=slots[current]
    s.text=line.text;s.age=0;s.leaving=false;s.life=0
    draw(s)
   }
  }
  // About 380 m out, at the chosen height above the horizon.
  const d=380,lift=(4+look.height*12)*Math.PI/180
  let width=Math.min(175,342*camera.aspect*Math.tan(camera.fov*Math.PI/360))*look.size
  if(preview){
   // Frame the actual material beside the controls, even when parked in a tunnel
   // or facing away from the road in the garage. Keep it out of the mirrors.
   const aspect=camera.aspect,tall=aspect<=1.2,h=2*d*Math.tan(camera.fov*Math.PI/360)
   const y=tall?.27+.10*look.height:.16+.20*look.height
   root.quaternion.copy(camera.quaternion)
   root.position.set(tall?0:-.20*h*aspect,y*h,-d).applyQuaternion(root.quaternion).add(camera.position)
   width=h*look.size*(tall?Math.min(.34,aspect*.67):Math.min(.61,aspect*.4))
  }else{
   root.position.set(camera.position.x*.5,camera.position.y+d*Math.tan(lift),camera.position.z-d)
   root.rotation.set(-.2+lift*.6,Math.sin(clock*.11)*.025,Math.sin(clock*.07)*.008)
  }
  const sky=look.style==='skywriting'
  for(const s of slots){
   s.age+=dt;s.life+=dt
   const u=s.uniforms
   u.time.value=clock;u.near.value=camera.near;u.far.value=camera.far
   if(s.leaving){
    const k=Math.min(1,s.life/(sky?1.85:.28)),ease=k*k
    s.mesh.position.set(sky?k*14:0,sky?k*4:ease*34,sky?0:-ease*60)
    u.opacity.value=(1-k)*(sky?1-k*.4:1-k)*fade
    u.spread.value=Math.min(1,.35+k)
    u.progress.value=1
    if(k>=1){s.leaving=false;s.text='';s.mesh.visible=false;continue}
   }
   else if(s.text){
    const k=Math.min(1,s.age/.4),ease=1-(1-k)**3
    s.mesh.position.set(0,sky?0:(1-ease)*-16,sky?0:(1-ease)*-45)
    u.opacity.value=(sky?1:ease)*fade
    u.spread.value=sky?Math.min(.5,s.age/14):0
    u.progress.value=s===slots[current]&&line?line.progress:1
   }
   s.mesh.visible=!!s.text&&u.opacity.value>.003
   const scale=width*(s.leaving||sky?1:.9+.1*Math.min(1,s.age/.4))
   s.mesh.scale.set(scale,scale,1)
  }
 }
 setLook(look)
 return {update,setLook}
}
