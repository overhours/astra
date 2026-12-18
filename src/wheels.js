import * as T from 'three'
import {paint,basic,mesh,sheet,box,rod,pack,pi,canvasMap,randomSeed,mix} from './geometry.js'

const treadMap=canvasMap(1024,512,(c,w,h)=>{
 const r=randomSeed(717)
 c.fillStyle='#b1afb3';c.fillRect(0,0,w,h)
 for(let i=0;i<25000;i++){
  c.fillStyle=r()<.5?'#ffffff20':'#0a0a0e44'
  c.fillRect(r()*w,r()*h,1.65+r()*2,r()*3)
 }
 for(const y of [88,174,268,349,435]){
  c.fillStyle='#d2d2d2';c.fillRect(0,y,w,17)
  c.fillStyle='#28282c';c.fillRect(0,y,w,12)
 }
 for(let i=0;i<16;i++){
  c.lineJoin='round';c.lineWidth=8;c.strokeStyle='#4b4a50'
  c.beginPath();c.moveTo(i*64+12,0);c.lineTo(i*64+23,67);c.lineTo(i*64+37,92);c.stroke()
  c.beginPath();c.moveTo(i*64+16,520);c.lineTo(i*64+33,429);c.lineTo(i*64+43,414);c.stroke()
  c.lineWidth=3
  for(let y=92;y<390;y+=87){
   c.beginPath();c.moveTo(i*64+13,y+84);c.lineTo(i*64+41,y+21);c.lineTo(i*64+54,y);c.stroke()
  }
 }
},true)
treadMap.repeat.x=4
const tread=paint(0x2a2933,.076,.689,{map:treadMap,side:T.DoubleSide})
function radialLabel(){
 const m=canvasMap(2048,192,(c,w,h)=>{
  c.fillStyle='#9d9ba0';c.fillRect(0,0,w,h)
  for(let k=0;k<2;k++){
   const x=1024*k
   c.fillStyle='#62616a';c.fillRect(x,17,1024,3);c.fillRect(x,159,1024,7)
   c.fillStyle='#e6e5ec';c.fillRect(x,20,1024,2);c.fillRect(x,167,1024,2)
   c.fillStyle='#6e6a72'
   for(let j=0;j<14;j++)c.fillRect(x+j*11,37,7,106)
   c.fillStyle='#d1cfda';c.font='italic 900 88px Arial';c.fillText('ASTRA',x+181,121,350)
   c.font='bold italic 39px Arial';c.fillText('S P O R T',x+564,95,192)
   c.font='bold 27px Arial';c.fillText('305/30 ZR20',x+566,127,194)
   c.fillStyle='#65656d';c.fillRect(x+891,84,93,3);c.fillRect(x+862,104,111,4)
   c.fillRect(x+822,124,141,4)
  }
 })
 return paint(0x323139,.042,.758,{map:m,side:T.DoubleSide})
}
const wall=radialLabel()
const crossSection=[
 [-.15,.711],[-.163,.783],[-.164,.863],[-.155,.923],[-.137,.977],[-.124,.997],
 [-.098,1],[-.046,1],[0,1],[.048,1],[.096,1],[.123,.997],[.141,.976],[.15,.944]
]
function lathe(root,mat,profile,n=64){
 // The spindle is the X axis. The outside face is positive.
 const rows=profile.map(([x,r])=>Array.from({length:n+1},(_,i)=>[x,Math.sin(-i*2*pi/n)*r,Math.cos(-i*2*pi/n)*r]))
 return sheet(root,mat,rows)
}
function ceramic(){
 const map=canvasMap(512,128,(c,w,h)=>{
  const rng=randomSeed(5196)
  c.fillStyle='#dddce2';c.fillRect(0,0,w,h)
  for(let k=0;k<200;k++){
   c.fillStyle=rng()<.5?'#33313f23':'#fcfffe2d'
   c.fillRect(0,rng()*h,w,1)
  }
  for(let i=0;i<12;i++)for(let j=0;j<3;j++){
   c.fillStyle='#181520';c.beginPath();c.ellipse(6+i*w/12+j*11,26+33*j,4.17,6,0,0,2*pi);c.fill()
  }
  for(let i=0;i<10;i++){
   c.strokeStyle='#383642';c.lineWidth=2.5
   c.beginPath();c.moveTo(i*51+27,119);c.lineTo(i*51+3,4);c.stroke()
  }
 })
 return paint(0x908b8a,.761,.348,{map,side:T.DoubleSide})
}
const discMat=ceramic()
function rimSpoke(g,mat,a,data){
 // Four-sided forged extrusion with rounded ridges on the bright edge.
 const rows=data.map(([r,da,x,width,depth])=>{
  const p=(w,t)=>[x+t,Math.sin(a+da)*r+Math.cos(a+da)*w,Math.cos(a+da)*r-Math.sin(a+da)*w]
  return [p(-width,-depth),p(-width,-.004),p(-width*.74,0),p(.61*width,.002),p(width,-.004),p(width,-depth),p(-width,-depth)]
 })
 sheet(g,mat,rows)
}
function wheelModel(m,style){
 const g=new T.Group()
 const circle=(mat,x,r,d,n=56)=>mesh(g,new T.TorusGeometry(r,d,5,n),mat,x).rotation.y=pi/2
 const cyl=(mat,x,h,r,n=48)=>rod(g,mat,[x-h/2,0,0],[x+h/2,0,0],r,r,n)
 const R=.35
 lathe(g,tread,crossSection.map(([x,r])=>[x,r*R]))
 lathe(g,wall,[[.15,.944*R],[.155,.922*R],[.157,.863*R],[.157,.823*R],[.154,.782*R],[.151,.752*R]])
 circle(m.rubber,.155,.322,.00176)
 circle(m.rubber,.157,.281,.00168)
 circle(m.rubber,.151,.266,.00681)
 lathe(g,m.dark,[[-.145,.26],[.141,.26],[.149,.244],[.125,.244],[.076,.25],[-.146,.25]])
 lathe(g,m.rim,[[.146,.27],[.155,.269],[.16,.263],[.159,.255],[.151,.25],[.121,.246]])
 circle(m.chrome,.156,.268,.00178)
 circle(m.rim,.151,.251,.0037)
 cyl(m.black,-.079,.021,.253)
 cyl(m.titanium,.089,.03,.209)
 lathe(g,discMat,[[.106,.208],[.107,.189],[.107,.164],[.107,.136],[.107,.095],[.107,.078]])
 circle(m.aluminium,.108,.202,.00124)
 circle(m.aluminium,.108,.107,.00131)
 cyl(m.dark,.111,.04,.083)
 if(style===0){
  for(let i=0;i<5;i++){
   const a=i*2*pi/5
   rimSpoke(g,m.rim,a,[[.041,0,.15,.034,.015],[.09,.04,.151,.026,.024],[.141,.051,.174,.022,.022]])
   for(const s of [-1,1]){
    rimSpoke(g,m.rim,a,[[.072,.057*s,.144,.017,.016],[.127,.104*s+.049,.173,.014,.019],[.196,.207*s+.041,.177,.011,.023],[.256,.299*s+.025,.155,.012,.024]])
   }
  }
 }else if(style===1){
  for(let i=0;i<6;i++){
   const a=i*pi/3
   rimSpoke(g,m.rim,a,[[.034,0,.157,.031,.025],[.076,-.037,.158,.039,.027],[.169,-.094,.181,.024,.035],[.23,-.126,.163,.031,.027],[.253,-.128,.151,.036,.031]])
   rimSpoke(g,m.titanium,a,[[.091,-.053,.164,.009,.003],[.171,-.102,.185,.009,.006],[.228,-.125,.166,.005,.003]])
  }
 }else{
  for(let i=0;i<11;i++){
   const a=i*2*pi/11
   rimSpoke(g,m.rim,a,[[.032,0,.154,.017,.022],[.091,.085,.158,.017,.018],[.204,.187,.173,.014,.033],[.26,.243,.154,.016,.033]])
   rimSpoke(g,m.carbon,a,[[.147,.163,.168,.015,.012],[.226,.308,.18,.036,.022],[.259,.383,.156,.046,.018]])
  }
 }
 cyl(m.rim,.143,.044,.064)
 cyl(m.titanium,.164,.009,.041)
 cyl(m.trim,.169,.004,.034)
 circle(m.chrome,.171,.032,.0016,32)
 for(let k=0;k<5;k++){
  const a=k*2*pi/5,y=.049*Math.sin(a),z=.049*Math.cos(a)
  rod(g,m.black,[.164,y,z],[.166,y,z],.0091,.0091,10)
  rod(g,m.chrome,[.166,y,z],[.173,y,z],.00673,.00673,6)
 }
 for(const s of [-1,1])rod(g,m.chrome,[.172,.021,0],[.172,-.014,s*.019],.0025)
 rod(g,m.chrome,[.172,-.012,.018],[.172,-.011,.002],.0024)
 return pack(g)
}
function caliper(m){
 const g=new T.Group()
 const rows=[]
 for(let i=-8;i<=8;i++){
  const t=i/8,a=t*.453-.025
  const p=(x,r)=>[x,Math.sin(a)*r,Math.cos(a)*r]
  const outer=.228-.017*t**4,inner=.144+.021*t**4
  rows.push([p(.059,outer),p(.118,outer),p(.128,outer-.007),p(.131,outer-.012),
   p(.132,inner+.009),p(.129,inner),p(.115,inner),p(.114,.212),p(.059,.212),p(.059,outer)])
 }
 sheet(g,m.caliper,rows)
 for(const s of [-1,1]){
  box(g,m.caliper,.026,.049,.043,.114,s*.060,.18,.008)
  rod(g,m.black,[.13,s*.049,.176],[.134,s*.049,.176],.005)
 }
 for(let i=0;i<3;i++)box(g,m.ice,.002,.007,.023,.133,.01*(i-1),.181).rotation.x=-.38
 return pack(g)
}
export function wheelsFor(models,coats){
 const wheelLibrary=[],brakes=caliper(coats)
 const g=new T.Group()
 let rotors=[]
 let last
 function fit(id,style){
  const stamp=id*3+style
  if(last===stamp)return
  last=stamp
  g.clear();rotors=[]
  const spec=models[id],s=spec.radius/.35
  const wheel=wheelLibrary[style]??=wheelModel(coats,style)
  for(const side of [-1,1])for(const axle of [0,1]){
   const upright=new T.Group()
   upright.position.set(side*spec.track[axle],spec.radius,axle===0?spec.front:spec.rear)
   upright.rotation.y=side<0?pi:0
   upright.scale.set(axle?1:.937,s,s)
   const rim=wheel.clone(),cal=brakes.clone()
   cal.rotation.x=(side<0?pi:0)+(axle===0?0:pi)
   upright.add(rim,cal)
   g.add(upright)
   rotors.push({upright,rim,axle,side,radius:spec.radius})
  }
 }
 return {group:g,fit,update(rotation,steering){
  for(const {upright,rim,axle,side,radius} of rotors){
   rim.rotation.x=-side*(rotation/radius%(2*pi))
   upright.rotation.y=(side<0?pi:0)-(axle===0?steering:0)
  }
 }}
}
