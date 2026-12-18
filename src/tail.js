import * as T from 'three'
import {mix,clamp,pi,tube,mesh,box,rod,polygon,sheet} from './geometry.js'
import {range,smoothPath} from './sculpt.js'
import {recess} from './panels.js'
import {crest} from './nose.js'

function rearPanel(g,m,b){
 const {gt,racer,face,side,rear}=b
 const p=(x,y,d)=>face(1,x,y,d)
 const outline=gt?[
  [0,.614],[.848,.607],[.923,.668],[.939,.803],[.883,.852],[0,.85],[-.883,.852],[-.939,.803],[-.923,.668],[-.848,.607]
 ]:racer?[
  [0,.412],[.721,.407],[.909,.512],[.943,.676],[.88,.73],[0,.714],[-.88,.73],[-.943,.676],[-.909,.512],[-.721,.407]
 ]:[
  [0,.567],[.491,.576],[.787,.525],[.923,.571],[.949,.721],[.882,.785],[.372,.786],
  [0,.773],[-.372,.786],[-.882,.785],[-.949,.721],[-.923,.571],[-.787,.525],[-.491,.576]
 ]
 recess(g,outline,p,[[1,.002],[.979,.023,m.body],[.94,.032,m.trim],[.879,.017,m.black]],gt?m.glass:m.mesh,9)
 if(!racer)crest(g,m,(x,y)=>p(x,y+(gt?.727:.677),.046),gt?1.344:1.193)
 const stroke=(s,mat,xy,lift,r)=>{
  const line=smoothPath(xy,42).map(([x,y])=>p(x*s,y,lift))
  tube(g,mat,line,r,7,47)
 }
 for(const s of [-1,1]){
  const q=(x,y,d)=>p(x*s,y,d)
  if(gt){
   // Nested, swept-back rings behind the smoked rear light cluster.
   for(let j=0;j<2;j++){
    const x=.568+j*.218
    const y=.724+j*.005
    const circle=(mat,r,offset,width,k=1)=>{
     const path=range(0,2*pi,38,t=>q(x+Math.cos(t)*r,y+Math.sin(t)*r*k,offset))
     tube(g,mat,path,width,7,42)
    }
    circle(m.chrome,.091,.046,.0066,.9)
    circle(m.lens,.077,.047,.014,.9)
    circle(m.red,.072,.059,.0092,.91)
    circle(m.led,.064,.061,.0063,.89)
    circle(m.red,.051,.055,.0039,.94)
    circle(m.titanium,.029,.052,.0043)
    const l=mesh(g,new T.SphereGeometry(.027,12,7),m.lens,...q(x,y,.043))
    l.scale.z=.51
   }
   stroke(s,m.led,[[.132,.722],[.28,.722],[.463,.728]],.035,.0056)
   stroke(s,m.chrome,[[0,.603],[.484,.596],[.847,.589],[.939,.644]],.019,.0063)
  }else if(racer){
   const strip=[[0,.681],[.298,.675],[.601,.681],[.867,.692],[.912,.66],[.82,.575],[.662,.538]]
   stroke(s,m.lens,strip,.041,.018)
   stroke(s,m.red,strip,.054,.0124)
   stroke(s,m.led,strip,.063,.0064)
   for(let i=0;i<15;i++){
    const x=.374+i*.029
    const y=.607+.025*Math.cos((i/14)*pi*2)
    const low=q(x,y-.033,.059),hi=q(x+.043,.646,.059)
    rod(g,m.red,low,hi,.005,.0064,5)
   }
   stroke(s,m.red,[[.908,.66],[.832,.533],[.68,.482]],.032,.0085)
  }else{
   const main=[[.113,.719],[.328,.718],[.552,.723],[.794,.733],[.884,.727],[.91,.702]]
   const lower=[[.893,.712],[.839,.675],[.693,.657],[.47,.664],[.287,.669]]
   stroke(s,m.trim,main,.034,.032)
   stroke(s,m.lens,main,.056,.023)
   stroke(s,m.red,main,.072,.0167)
   stroke(s,m.led,main,.086,.0069)
   stroke(s,m.lens,lower,.037,.0171)
   stroke(s,m.red,lower,.052,.0091)
   // Individual chevrons sit in the dark pocket under the light guide.
   for(let j=0;j<12;j++){
    const x=.42+j*.0327,y=.636+Math.cos((x-.42)*9)*.014
    rod(g,m.red,q(x,y-.032,.042),q(x+.031,.654,.043),.0057,.0061,6)
   }
  }
  // Side of the lens wraps over the rear shoulder.
  const y=gt?.761:racer?.668:.718
  const end=gt?.876:.888
  const curve=[q(end,y,.042),q(.932,y,.04),side(s,rear-.026,y+.003,.004),side(s,rear-.143,y+.013,.007),side(s,rear-.244,y+.042,.01)]
  tube(g,m.trim,curve,.021,7,20)
  tube(g,m.red,curve.map(([x,v,z],i)=>[x+s*.011,v+.006,z+(i<3?.01:.004)]),.0098,7,21)
 }
}

function pipe(g,m,b,pipes,x,y,rad,rx=1){
 const z=b.face(1,x,y,.138)[2]
 const point=(a,r,d)=>[x+Math.cos(a)*r*rx,y+Math.sin(a)*r,z+d+.012*Math.sin(a)]
 const skin=(material,levels)=>{
  sheet(g,material,levels.map(([d,r])=>range(0,2*pi,40,t=>point(t,rad*r,d))))
 }
 skin(m.titanium,[[-.143,1.12],[-.068,1.04],[-.015,1.03],[0,.988]])
 skin(m.chrome,[[-.013,1.035],[-.002,1.013],[.002,.98],[.002,.908],[-.009,.899]])
 skin(m.black,[[0,.911],[-.048,.856],[-.079,.854]])
 skin(m.titanium,[[-.036,.865],[-.043,.845],[-.046,.797]])
 skin(m.shadow,[[-.043,.811],[-.065,.759],[-.089,.016]])
 pipes.push({x,y,z:z+.009,r:rad*.9,width:rx})
}

function valance(g,m,b){
 const {gt,racer,face,side,rear}=b
 const p=(x,y,d)=>face(1,x,y,d)
 const pipes=[]
 const belt=gt?.452:racer?.268:.423
 const cavity=racer?[[0,.128],[.87,.149],[.933,.226],[.924,.39],[.661,.397],[0,.397],[-.661,.397],[-.924,.39],[-.933,.226],[-.87,.149]]:
  [[0,.163],[.62,.157],[.936,.211],[.95,.427],[.844,.461],[.614,.479],[.53,belt+.118],[0,belt+.123],[-.53,belt+.118],[-.614,.479],[-.844,.461],[-.95,.427],[-.936,.211],[-.62,.157]]
 recess(g,cavity,p,[[1.002,.003],[.964,.024,m.body],[.921,.033,m.carbon],[.83,.008,m.trim]],m.mesh,8)
 const plateOffset=racer?.061:.057
 box(g,m.trim,.537,.219,.067,...p(0,belt,plateOffset),.018)
 mesh(g,new T.PlaneGeometry(.496,.175),m.plate,...p(0,belt,plateOffset+.0345))
 for(const s of [-1,1]){
  box(g,m.white,.046,.008,.019,...p(.159*s,belt+.091,.095))
  const q=(x,y,d)=>p(x*s,y,d)
  if(!racer){
   const sockets=gt?[[.509,.253],[.595,.208],[.836,.216],[.897,.287],[.858,.394],[.566,.422],[.514,.361]]:
    [[.491,.24],[.553,.188],[.872,.189],[.937,.265],[.912,.413],[.558,.441]]
   recess(g,sockets,q,[[1,.021],[.973,.057,m.carbon],[.903,.047,m.trim]],m.shadow,6)
   if(gt)pipe(g,m,b,pipes,s*.71,.311,.083,1.669)
   else for(const x of [.61,.809])pipe(g,m,b,pipes,x*s,.308,.087)
   // Sculpted buttress above each exhaust.
   const shoulder=smoothPath([[.373,belt+.126],[.501,belt+.122],[.658,.476],[.866,.473],[.953,.448]],23)
   sheet(g,m.body,shoulder.map(([x,y])=>[q(x,y-.012,.013),q(x,y,.034),q(x,y+.017,.029),q(x,y+.031,.002)]))
   const r=range(.708,.902,17,x=>q(x,.491+.016*(x-.708),.028))
   tube(g,m.lens,r,.0134,7,19)
   tube(g,m.red,r.map(([x,y,z])=>[x,y,z+.0081]),.0065,6,19)
  }else{
   const shape=[[.613,.225],[.674,.161],[.839,.181],[.927,.356],[.777,.343]]
   recess(g,shape,q,[[1,.019],[.916,.069,m.carbon],[.83,.047,m.black]],m.mesh)
   tube(g,m.red,range(.68,.891,17,x=>q(x,.427-(x-.68)*.097,.021)),.0088,6,17)
  }
  const frame=range(0,1,54,t=>{
   const x=t*(gt?.966:racer?1.016:.991)
   const y=(gt?.142:racer?.099:.113)+.018*t+.196*clamp((t-.897)*9.72)**2
   return [q(x,y+.027,-.339),q(x,y-.018,-.209),q(x,y-.019,.089),q(x,y+.005,.112),q(x,y+.023,.101),q(x,y+.037,-.107)]
  })
  sheet(g,m.carbon,frame)
  polygon(g,m.trim,frame.at(-1))
  tube(g,racer?m.body:m.titanium,frame.map(r=>r[3]),.0059,5,53)
  // Bumper seam and side diffuser feathers.
  tube(g,m.seam,range(.23,.755,29,y=>side(s,rear-.256,y,.002)),.00216,5,31)
  for(let i=0;i<(racer?3:1);i++){
   const z=rear-.268
   tube(g,m.carbon,range(0,1,22,t=>side(s,z+.214*t,.388+.055*i-.092*t,.014)),.014,6,22)
  }
 }
 if(racer){
  recess(g,[[-.332,.464],[-.211,.643],[.211,.643],[.332,.464]],p,
    [[1,.029],[.93,.073,m.carbon],[.873,.043,m.trim]],m.shadow)
  for(const x of [-.173,0,.173])pipe(g,m,b,pipes,x,.544,.0714)
 }
 for(let j=-3;j<=3;j++){
  const x=j*(racer?.175:.145)
  const dz=b.rear-x*x*.08
  const y=racer?.043:.072
  const blade=dx=>[[x+dx,y+.038,dz-.36],[x+dx,y,dz+.027],[x+dx,y+.047,dz+.144],[x+dx,y+.147,dz+.083],[x+dx,y+.224,dz-.284]]
  for(const d of [-1,1])polygon(g,m.trim,blade(.009*d))
  const l=blade(-.009),r=blade(.009)
  sheet(g,m.carbon,[[...l,l[0]],[...r,r[0]]])
 }
 return pipes
}
function deck(g,m,b){
 for(const s of [-1,1]){
  const {racer,gt,top,rear}=b
  const seam=range(b.glass.at(-1)[0]-.062,rear-.079,39,z=>top(s,z,.617+.057*Math.sin(z*5),.0022))
  tube(g,m.seam,seam,.0024,5,39)
  for(let j=0;j<(gt?0:racer?6:4);j++){
   const z=rear-.67+j*(racer?.081:.092)
   const vent=range(.661,.866,13,x=>top(s,z+.178*(x-.66),x,.003))
   tube(g,m.black,vent,.0126,6,14)
   tube(g,m.carbon,vent.map(([x,y,z])=>[x,y+.011,z-.009]),.007,5,15)
  }
  const lip=range(0,.943,48,x=>{
   const end=rear-.019-.016*x*x
   const a=top(s,end-.107,x,.002),b0=top(s,end,x,.007)
   const y=top(s,rear-.017,.02,0)[1]+.049+.006*Math.sin(x*6)-.011*x**4
   return [a,[b0[0],y-.009,b0[2]],[b0[0],y,b0[2]+.022],[b0[0],y-.006,b0[2]+.05],[b0[0],y-.047,b0[2]+.047],b0]
  })
  sheet(g,m.body,lip)
  polygon(g,m.body,lip.at(-1))
  tube(g,m.carbon,lip.map(r=>r[2]),.0102,5,46)
 }
}
export function tail(g,m,b){
 deck(g,m,b)
 rearPanel(g,m,b)
 return valance(g,m,b)
}

export function aeroParts(m,b,style){
 const g=new T.Group()
 const wing=style===2
 const {rear,top}=b
 if(style===0)return g
 const z=rear-(wing?.228:.092)
 const y=top(1,rear-.042,0)[1]+(wing?.322:.093)
 const half=wing?1.059:.954
 for(const s of [-1,1]){
  const foil=range(0,1,49,t=>{
   const x=t*s*half,at=z-(wing?.095:.147)*t*t
   const h=y+.021*t*t-(wing?0:.032*t*t*t)
   return [[x,h-.014,at-.127],[x,h-.026,at-.05],[x,h-.022,at+.052],[x,h+.007,at+.169],
    [x,h+.018,at+.17],[x,h+.019,at+.125],[x,h+.002,at-.091],[x,h-.014,at-.127]]
  })
  sheet(g,m.carbon,foil)
  polygon(g,m.trim,foil.at(-1))
  tube(g,m.titanium,foil.map(a=>a[3]),.0038,5,41)
  if(wing){
   const x=.512*s
   const foot=top(s,z-.111,.512,0)
   const stand=[foot,[x,y-.213,z-.139],[x,y-.081,z-.083],[x,y-.029,z-.085],[x,y-.02,z+.104],[x,y-.076,z+.01],[x,y-.169,z-.011],[x,foot[1]-.001,z+.105]]
   for(const dx of [-.012,.012])polygon(g,m.carbon,stand.map(([a,v,d])=>[a+dx,v,d]))
   sheet(g,m.titanium,[-.012,.012].map(dx=>[...stand,foot].map(([a,v,d])=>[a+dx,v,d])))
   const at=half*s
   const cap=[[at,y+.046,z-.252],[at,y+.081,z-.051],[at,y+.078,z+.132],[at,y-.029,z+.113],[at,y-.064,z-.169]]
   polygon(g,m.carbon,cap)
   tube(g,m.body,cap.slice(0,3),.0074,6,8)
   box(g,m.titanium,.113,.041,.263,foot[0],foot[1]+.011,z-.022,.018)
  }else{
   const riser=range(.04,.9,26,x=>[
    top(s,z,.953*x,.004),[x*.953*s,y-.018,z-x*x*.141],[x*.953*s,y-.018,z+.092-x*x*.141],
    top(s,rear-.009,.953*x,.021)
   ])
   sheet(g,m.trim,riser)
  }
 }
 return g
}
