import * as T from 'three'
import {mesh,rod,box,tube,paint,basic,canvasMap,pack,transform,pi,batch,sheet,occlusion} from './geometry.js'
import {bendObject} from './route.js'
import {env,envSource} from './weather.js'
import {skyCode} from './sky.js'
import {types} from './race.js'

const body=paint(0xffffff,.47,.265,{side:T.DoubleSide})
const windows=paint(0x131729,.59,.16,{side:T.DoubleSide})
// The traffic glass reflects the same sunset as the skyline. A sky lookup
// works for all instances without a separate cube camera on every vehicle.
windows.onBeforeCompile=s=>{
 Object.assign(s.uniforms,env)
 s.fragmentShader=envSource+skyCode+s.fragmentShader.replace('#include <opaque_fragment>',`
   vec3 eye=normalize(vViewPosition);
   vec3 dir=inverseTransformDirection(reflect(-eye,normal),viewMatrix);
   float angle=pow(1.-max(0.,dot(eye,normal)),3.);
   vec3 sky=skyColour(dir);
   float horizon=smoothstep(.06,.4,dir.y);
   outgoingLight=outgoingLight*.61+sky*(.057+.26*angle)*(.25+.75*horizon);
   #include <opaque_fragment>
 `)
}
const trim=paint(0x171420,.16,.55)
const metal=paint(0x787581,.74,.29)
const lamps=basic(0xff2032),lights=basic(0xffefcb)
const pearl=paint(0xd0cbd0,.32,.42)
const amber=basic(0xff9a21),turnLamp=basic(0xff9205),stopLamp=basic(0xff1714)
lamps.color.multiplyScalar(1.65)
stopLamp.color.multiplyScalar(7.5)
turnLamp.color.multiplyScalar(8)
amber.color.multiplyScalar(4.1)
lights.color.multiplyScalar(2.52)
const plate=basic(0xffd5a0)
const license=basic(0xede7dd,{map:canvasMap(160,52,c=>{
 c.fillStyle='#e5dac5';c.fillRect(0,0,160,52);c.fillStyle='#251931';c.font='bold 28px Arial';c.fillText('SB  4846',20,37)
})})
const logo=basic(0xffffff,{map:canvasMap(768,320,c=>{
 c.fillStyle='#e5dfdf';c.fillRect(0,0,768,320)
 c.fillStyle='#373c57';c.fillRect(0,48,768,214)
 c.fillStyle='#f12d43';c.fillRect(0,241,768,21)
 for(let i=0;i<3;i++){
  c.beginPath()
  c.moveTo(61+i*42,196);c.lineTo(118+i*42,92)
  c.lineTo(148+i*42,92);c.lineTo(91+i*42,196)
  c.fill()
 }
 c.fillStyle='#fff';c.font='900 italic 91px Arial';c.fillText('BAYLINE',252,180)
 c.fillStyle='#d9ac67';c.font='bold italic 21px Arial';c.fillText('E  X  P  R  E  S  S     F  R  E  I  G  H  T',266,216)
})})
const rubber=paint(0x100d15,.02,.79)
function tires(root,w,xs,r){
 for(const z of xs)for(const s of [-1,1]){
  const x=w/2*s
  rod(root,rubber,[x-s*.284,r,z],[x+.009*s,r,z],r,r,18)
  rod(root,metal,[x,r,z],[x+s*.019,r,z],r*.72,r*.72,16)
  rod(root,trim,[x,r,z],[x+s*.022,r,z],r*.59,r*.59,14)
  for(let i=0;i<3;i++)box(root,metal,.024,r*1.26,.046,x+.025*s,r,z).rotation.x=i*pi/3
 }
}
// Mount the high brake light on the same rear glass as its housing.
const profiles=[
 {h:.925,roof:1.493,back:.738},
 {h:1.071,roof:1.76,back:types[1].l/2-.424},
 {h:.804,roof:1.268,back:.513}
]
function trafficCar(type){
 const g=new T.Group(),{l,w}=types[type]
 const suv=type===1,sport=type===2,d=l/2,r=suv?.39:.332,x=w*.5
 const {h,roof,back}=profiles[type]
 const axles=[-d*.617,d*.622]
 const slices=[-d,-d+.053,-d+.132,-d+.262,-d+.409,-.94,0,.98,d-.459,d-.297,d-.156,d-.05,d]
 for(const z of axles){
  slices.push(z-r-.053,z+r+.053)
  for(let i=0;i<19;i++)slices.push(z+Math.sin(pi*i/18-pi*.5)*(r+.032))
 }
 slices.sort((a,b)=>a-b)
 for(let s of [-1,1]){
  const rows=slices.map(z=>{
   const dist=Math.min(...axles.map(p=>Math.abs(p-z)))
   const end=Math.max(0,(Math.abs(z)-d+.45)/.45)
   let y=dist<r+.033?r+Math.sqrt(Math.max(0,(r+.032)**2-dist**2)):.183
   const top=h+.052*Math.exp(-dist*dist*5)-end**3*.069
   const width=s*x*(1-.123*end**3-.025*Math.exp(-z*z))
   return [[width*.963,y,z],[width,y+.017,z],[width,(y+top)*.56,z],[width*.998,top-.056,z],[width*.958,top,z],[width*.84,top+.011,z],[0,top+.015,z]]
  })
  sheet(g,body,rows,s<0)
  box(g,trim,.081,.092,d*.857,x*.932*s,.182,0,.025)
  box(g,metal,.037,.027,d*.759,x*.978*s,.236,0,.008)
  for(const z of axles){
   for(let k=0;k<10;k++){
    const p=t=>[x*s,r+Math.sin(t*pi/10)*(r+.025),z+Math.cos(t*pi/10)*(r+.025)]
    rod(g,suv?trim:body,p(k),p(k+1),suv?.039:.017)
   }
  }
 }
 box(g,trim,w*.817,.403,l-.046,0,.366,0,.071)
 for(let sign of [-1,1]){
  box(g,body,w*.932,h-.214,.476,0,(h+.185)/2,sign*(d-.236),.108)
  box(g,trim,w*.91,.119,.37,0,.218,sign*(d-.175),.047)
  box(g,body,w*.964,.175,.273,0,.363,sign*(d-.127),.062)
 }
 box(g,body,w*.914,.075,.43,0,h-.017,d-.237,.034)
 const front=sport?-.273:-.404
 const panes=[[-1.39,h-.01,.86],[-1.18,h+.123,.875],[front-.13,roof-.091,.779],[front,roof-.025,.76],[back,roof-.04,.763],[back+.12,roof-.098,.77],[suv?d-.046:d-.75,h+.069,.855],[suv?d-.039:d-.622,h-.045,.869]]
 sheet(g,windows,panes.map(([z,y,v])=>[[-.926*x,h-.11,z],[x*-v,y,z],[0,y+.021,z],[x*v,y,z],[x*.926,h-.11,z]]))
 // Crown the roof and blend the side rails into both windscreens.
 const cap=[]
 for(let j=0;j<=14;j++){
  const t=j/14,z=front-.089+(back-front+.178)*t
  const y=roof+.024*Math.sin(t*pi)-.027*Math.pow(2*t-1,6)
  const k=x*(.766+.019*Math.sin(t*pi))
  cap.push([[-k-.031,y-.085,z],[-k-.026,y-.04,z],[-k,y-.013,z],
   [-k*.83,y+.002,z],[0,y+.022,z],[k*.83,y+.002,z],[k,y-.013,z],
   [k+.026,y-.04,z],[k+.031,y-.085,z]])
 }
 sheet(g,sport?trim:body,cap)
 for(const end of [0,14])sheet(g,body,[cap[end],cap[end].map(([a,b,c])=>[a,b-.056,c])])
 for(let s of [-1,1]){
  const X=s*x
  for(let [i,j] of [[0,3],[4,7]])rod(g,body,[panes[i][2]*X,panes[i][1],panes[i][0]],[panes[j][2]*X,panes[j][1],panes[j][0]],.048,.052)
  rod(g,metal,[.914*X,h,-1.35],[.914*X,h,suv?d-.114:d-.742],.017)
  rod(g,trim,[.93*X,h,.147],[.742*X,roof,.183],.054)
  rod(g,trim,[.984*X,h-.065,.158],[.984*X,.26,.154],.006)
  box(g,trim,.19,.111,.156,X*1.043,h+.085,-.892,.05)
  for(let a of [-.37,.71])box(g,metal,.022,.028,.172,X,h-.19,a)
  box(g,lights,.504,.096,.053,X*.596,h-.159,-d,.022)
  const blade=(mat,y,t,radius)=>tube(g,mat,[
   [X*.353,h+y,d+.017],[X*.56,h+y+.005,d+.023],[X*.761,h+y+t,d+.013],
   [X*.889,h+y+t+.007,d-.021],[X*.955,h+y+t+.027,d-.195]
  ],radius,6,13)
  blade(trim,-.192,.015,.066)
  blade(lamps,-.167,.015,.018)
  blade(lamps,-.211,.024,.009)
  if(suv)box(g,lamps,.094,.105,.316,X*.918,h-.174,d-.153,.04)
  if(!suv)rod(g,lamps,[X*.911,h-.17,d],[X*.986,h-.146,d-.364],.031)
  for(let k=0;k<5;k++){
   const bx=(.52+.058*k)*X
   rod(g,lamps,[bx,h-.222,d+.083],[bx+.027*s,h-.18,d+.084],.007,.006,5)
  }
  tube(g,lamps,[[X*.353,h-.169,d+.083],[X*.597,h-.165,d+.091],[X*.814,h-.146,d+.069],[X*.901,h-.142,d+.028]],.0123,6,12)
  tube(g,lamps,[[X*.446,h-.219,d+.084],[X*.688,h-.214,d+.078],[X*.792,h-.207,d+.072]],.0078,5,8)
  box(g,lamps,.166,.036,.02,X*.735,.399,d)
  rod(g,metal,[X*.669,.244,d-.05],[X*.669,.244,d+.041],.073,.073)
  rod(g,trim,[X*.669,.244,d+.041],[X*.669,.244,d+.045],.058,.058)
  if(suv){
   box(g,lamps,.11,.427,.044,X*.826,h+.124,d-.058)
   box(g,metal,.05,.042,back-front,X*.686,roof+.024,(front+back)*.5)
  }
 }
 if(sport){
  for(let x of [-.57,.57])box(g,trim,.051,.183,.167,x,h+.088,d-.21)
  box(g,trim,w*.968,.068,.22,0,h+.168,d-.216,.029)
  box(g,lamps,1.09,.024,.036,0,h-.17,d+.034)
 }
 if(suv)box(g,body,w*.801,.087,.211,0,roof-.056,back+.108,.041)
 box(g,trim,.51,.154,.034,0,h-.362,d+.013)
 mesh(g,new T.PlaneGeometry(.409,.122),license,0,h-.362,d+.04)
 if(!suv)tube(g,trim,[[-x*.908,h+.02,d-.079],[-x*.549,h+.033,d-.01],[0,h+.038,d-.016],[x*.549,h+.033,d-.01],[x*.908,h+.02,d-.079]],.018,6,23)
 box(g,trim,.49,.072,.055,0,roof-.092,back+.115)
 box(g,metal,.112,.062,.04,0,h-.215,d+.022)
 // Rear window heater, deck seam and a recessed registration panel.
 for(let i=1;i<9;i++){
  const t=i/10
  const a=panes[5],b=panes[6],z=a[0]+(b[0]-a[0])*t+.004
  const y=a[1]+(b[1]-a[1])*t+.014
  rod(g,trim,[-x*.69,y,z],[x*.69,y,z],.0026,.0026,4)
 }
 box(g,trim,w*.806,.009,.019,0,.444,d+.004)
 box(g,metal,.385,.012,.034,0,h-.282,d+.024)
 for(const s of [-1,1]){
  tube(g,trim,[[s*.323,h-.134,d+.007],[s*.305,h-.253,d+.009],[s*.363,.467,d+.016]],.0051,4,8)
  box(g,metal,.067,.021,.049,s*.756,h-.251,d+.022)
  rod(g,trim,[s*.79,.198,d-.01],[s*.79,.294,d+.025],.018)
 }
 tires(g,w,[-d*.617,d*.622],r)
 occlusion(g,w*1.689,l*1.34)
 const model=pack(g)
 // Round the bumper ends in plan. Transform the attached lamps, exhausts
 // and hardware together to keep a continuous surface.
 for(const part of model.children){
  if(part.material.transparent)continue
  const pos=part.geometry.attributes.position
  for(let i=0;i<pos.count;i++){
   const z=pos.getZ(i),u=pos.getX(i)/x
   const f=Math.max(0,(Math.abs(z)-d+.45)/.45)
   pos.setZ(i,z-Math.sign(z)*.111*u**4*Math.min(1,f*f))
  }
 }
 return model
}
function truck(){
 let g=new T.Group()
 box(g,trim,2.274,.52,9.36,0,.69,0)
 box(g,body,2.42,2.6,2.6,0,1.737,-3.42,.218)
 box(g,windows,2.448,.769,2.06,0,2.154,-3.627,.16)
 box(g,body,2.36,.819,2.26,0,2.959,-3.29,.228)
 box(g,pearl,2.49,2.96,6.66,0,2.452,1.446,.074)
 box(g,metal,2.419,.127,.304,0,.472,4.663)
 box(g,plate,.518,.133,.07,0,.743,4.711)
 for(let s of [-1,1]){
  mesh(g,new T.PlaneGeometry(6.502,2.78),logo,1.254*s,2.449,1.446).rotation.y=s*pi*.5
  for(let i=0;i<5;i++)box(g,metal,.11,.068,.112,s*.99,1.282+.548*i,4.796)
  box(g,metal,.137,2.91,.103,s*1.15,2.46,4.763)
  box(g,metal,.041,2.911,.07,s*.058,2.46,4.793)
  box(g,metal,.051,2.742,.083,s*.583,2.46,4.793)
  box(g,trim,.25,.062,.087,s*.45,1.679,4.793)
  box(g,lamps,.441,.17,.093,s*.901,.751,4.723)
  box(g,amber,.182,.105,.071,s,3.81,4.846)
  box(g,body,.154,.51,.276,s*1.373,2.173,-4.16)
  box(g,lights,.468,.208,.128,s*.776,.887,-4.686)
  for(let j=0;j<4;j++)box(g,amber,.071,.083,.149,s*1.23,1.121,2*j-1.665)
 }
 tires(g,2.48,[-3.212,2.478,3.541],.489)
 occlusion(g,3.86,12)
 return pack(g)
}
// Beyond 85 metres keep the same body profile and signal positions. A
// single extrusion replaces hundreds of small trim and suspension pieces.
function distantCar(type){
 const g=new T.Group(),{w,l}=types[type],d=l/2,x=w/2
 const {h,roof:top}=profiles[type]
 const end=type===1?d-.28:d-.84
 for(const s of [-1,1]){
  sheet(g,body,[-d,-d+.36,0,d-.31,d].map(z=>{
   const a=s*x*(Math.abs(z)===d?.91:1)
   return [[a*.97,.18,z],[a,h-.094,z],[a*.91,h,z],[0,h,z]]
  }))
  for(const z of [-d*.62,d*.62])rod(g,rubber,[s*(x-.235),.34,z],[s*x,.34,z],.349,.349,9)
  box(g,lamps,.542,.096,.035,s*x*.64,h-.176,d+.027)
  if(type===1)box(g,lamps,.098,.392,.041,s*x*.824,h+.098,d-.03)
 }
 sheet(g,windows,[[-1.37,h],[-.36,top],[end-.344,top],[end+.221,h]].map(([z,y])=>
  [[-x*.92,h-.06,z],[-x*.766,y,z],[x*.766,y,z],[x*.92,h-.06,z]]))
 box(g,body,w*.91,h-.205,.32,0,(h+.165)/2,d-.16)
 box(g,body,w*.775,.064,end-.01,0,top,(end-.704)/2)
 box(g,plate,.424,.115,.04,0,h-.36,d+.012)
 box(g,trim,w*.911,.14,.22,0,.196,d-.109)
 occlusion(g,w*1.69,l*1.34)
 return pack(g)
}
// Share the saloon body, signal lights and collision footprint. Only build
// the police trim and its lighting when a pursuit first comes into view.
function patrolKit(scene){
 const g=new T.Group(),red=basic(0xff1437),blue=basic(0x136aff)
 const badge=basic(0xffffff,{map:canvasMap(512,128,c=>{
  c.fillStyle='#e6e8ef';c.fillRect(0,0,512,128)
  c.fillStyle='#10162a';c.font='italic 900 108px Arial';c.textAlign='center'
  c.fillText('POLICE',256,101)
  c.fillStyle='#154488';c.fillRect(0,117,512,11)
 })})
 box(g,trim,1.35,.055,.265,0,1.568,.11,.026)
 mesh(g,new T.PlaneGeometry(.83,.207),badge,0,.737,2.422)
 for(const s of [-1,1]){
  const lamp=s<0?red:blue
  box(g,lamp,.598,.114,.248,s*.333,1.641,.11,.029)
  box(g,lamp,.345,.08,.066,s*.382,1.037,1.616)
  box(g,lamp,.24,.051,.08,s*.165,.694,-2.39)
  box(g,trim,.053,.49,.077,s*.438,.505,-2.448,.015)
  mesh(g,new T.PlaneGeometry(1.803,.45),badge,s*.96,.565,-.05).rotation.y=s*pi/2
  rod(g,trim,[s*.524,.936,1.912],[s*.53,1.517,2.05],.012,.005)
 }
 box(g,trim,1.074,.064,.055,0,.63,-2.47)
 const glow=canvasMap(128,128,c=>{
  const gradient=c.createRadialGradient(64,64,0,64,64,64)
  gradient.addColorStop(0,'#fff');gradient.addColorStop(.26,'#ffffff58');gradient.addColorStop(1,'#fff0')
  c.fillStyle=gradient;c.fillRect(0,0,128,128)
 })
 const halos=[red,blue].map((lamp,i)=>{
  const mat=basic(0xffffff,{map:glow,blending:T.AdditiveBlending,transparent:true,depthWrite:false})
  const x=i?1:-1
  mesh(g,new T.PlaneGeometry(2.9,1.44),mat,x*.42,1.65,.26)
  mesh(g,new T.PlaneGeometry(3.6,8),mat,x*.98,.027,1.7).rotation.x=-pi/2
  return mat
 })
 const pool=batch(scene,pack(g),32)
 pool.list.forEach(o=>bendObject(o))
 return {pool,flash(time){
  const phase=Math.floor(time*4)%2
  for(const [i,m] of [red,blue].entries()){
   const on=phase===i
   m.color.set(i?0x1264ff:0xff1035).multiplyScalar(on?11:.45)
   halos[i].color.copy(m.color).multiplyScalar(.19)
  }
 }}
}
export function traffic(scene){
 let patrol
 const groups=types.map((_,i)=>batch(scene,i===3?truck():trafficCar(i),32,true))
 const distant=[0,1,2].map(i=>batch(scene,distantCar(i),32))
 const signals=new T.Group()
 box(signals,turnLamp,.261,.107,.055)
 const blink=batch(scene,signals,32)
 const stops=new T.Group()
 box(stops,stopLamp,.32,.086,.05)
 const brake=batch(scene,stops,96)
 const tint=new T.Color()
 for(const b of [...groups,...distant,blink,brake])b.list.forEach(o=>bendObject(o))
 return (cars,time)=>{
  for(let c of cars){
   if(!c.active||c.z>10)continue
   const m=transform(c.x,0,c.z,1,c.turn)
   const pool=c.type<3&&c.z< -85?distant:groups
   pool[c.type].add(m,tint.set(c.color),body)
   if(c.police){
    patrol??=patrolKit(scene)
    patrol.pool.add(m)
   }
   if(!c.indicator&&!c.braking)continue
   const sc=Math.sin(c.turn),cc=Math.cos(c.turn)
   const truck=c.type===3,offset=c.l*.5+(truck?-.045:.083),y=truck?.75:profiles[c.type].h-.18
   // Start each warning on a lit phase, even when other cars are mid-blink.
   if(c.indicator&&(time-c.signalAt)%.64<.36){
    const dx=c.indicator*c.w*(truck?.424:.4),z=offset-(truck?0:.04)
    blink.add(transform(c.x+dx*cc+sc*z,y,c.z+cc*z-sc*dx,truck?1.55:1,c.turn,1))
   }
   if(c.braking){
    for(const d of [-1,1]){
     const dx=d*c.w*(truck?.32:.25)
     brake.add(transform(c.x+dx*cc+sc*offset,y,c.z+cc*offset-sc*dx,truck?1.86:1,c.turn,1))
    }
    if(!truck){
     const {back,roof}=profiles[c.type],z=back+.152
     brake.add(transform(c.x+sc*z,roof-.092,c.z+cc*z,.64,c.turn,1.44,1))
    }
   }
  }
  for(let b of groups)b.flush()
  for(let b of distant)b.flush()
  if(patrol){patrol.flash(time);patrol.pool.flush()}
  blink.flush();brake.flush()
 }
}
