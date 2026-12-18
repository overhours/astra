import * as T from 'three'
import {pi,sheet,box,rod,tube,mesh,polygon,clamp,mix} from './geometry.js'
import {range,blend,smoothPath} from './sculpt.js'
import {recess} from './panels.js'

export function crest(g,m,at,size=1,metal=m.chrome){
 for(const s of [-1,1]){
  const path=[[0,.04],[.045,-.031],[.023,-.031],[.009,-.02]].map(([x,y])=>at(x*s*size,y*size))
  for(let j=0;j<3;j++)rod(g,metal,path[j],path[j+1],.006*size,.006*size,8)
 }
 rod(g,metal,at(-.018*size,-.016*size),at(.004*size,-.016*size),.004*size,.004*size,8)
}

function headlamp(g,m,b,s){
 const {gt,racer,front,top}=b
 const p=(z,x,h)=>top(s,z,x,h)
 const outline=gt?[
  [front+.013,.525],[front+.022,.792],[front+.048,.914],[front+.097,.95],
  [front+.146,.933],[front+.151,.652],[front+.083,.527]
 ]:racer?[
  [front+.036,.494],[front+.019,.827],[front+.071,.937],[front+.552,.931],
  [front+.639,.873],[front+.158,.757],[front+.093,.541]
 ]:[
  [front+.039,.548],[front+.01,.753],[front+.045,.905],[front+.162,.942],
  [front+.327,.946],[front+.417,.892],[front+.286,.759],[front+.125,.583]
 ]
 recess(g,outline,p,[[1.017,.003],[.979,.012,m.titanium],[.92,.017,m.trim],[.854,.012,m.black]],m.glass,11)
 const rail=(mat,path,r=.011)=>tube(g,mat,smoothPath(path,28).map(([z,x])=>p(z+front,x,.023)),r,7,32)
 if(gt){
  rail(m.ice,[[.038,.57],[.032,.735],[.048,.872],[.113,.923]],.0125)
  rail(m.white,[[.071,.56],[.067,.716],[.098,.862],[.122,.909]],.0054)
  for(let j=0;j<3;j++){
   const x=.649+j*.091
   rail(j===1?m.ice:m.chrome,[[.096,x],[.125,x+.027]],.009)
  }
 }else if(racer){
  for(let j=0;j<3;j++){
   const end=.528-.084*j
   rail(j===0?m.ice:m.white,[[.082+.052*j,.867-j*.043],[.28,.893-j*.032],[end,.891-j*.022]],.0089)
  }
  rail(m.ice,[[.061,.541],[.052,.691],[.058,.84],[.123,.883]],.0085)
 }else{
  rail(m.ice,[[.065,.583],[.042,.689],[.039,.788],[.069,.878],[.239,.923],[.332,.909]],.009)
  rail(m.ice,[[.106,.615],[.091,.689],[.091,.78],[.115,.851],[.173,.877]],.0057)
  // Projector modules and separate fibre-optic signature.
  for(let j=0;j<3;j++){
   const x=.738+j*.061,z=front+.18+j*.03
   const pt=p(z,x,.021)
   const lens=mesh(g,new T.SphereGeometry(.033,14,9),m.chrome,...pt)
   lens.scale.set(.91,.53,1.24)
   const core=mesh(g,new T.SphereGeometry(.023,12,7),m.white,pt[0],pt[1]+.006,pt[2]-.008)
   core.scale.set(.91,.71,.983)
  }
 }
}
function bonnet(g,m,b,s){
 const {gt,racer,front,top,glass}=b
 const P=(z,x,h)=>top(s,z,x,h)
 const corners=gt?[[front+.09,.395],[front+.405,.566],[-1.56,.563],[-.987,.628],[-.824,.681]]:
  [[front+.147,.435],[front+.43,.536],[-1.61,.584],[glass[0][0]-.057,.664]]
 const edge=smoothPath(corners,49).map(([z,x])=>P(z,x,.0016))
 tube(g,m.seam,edge,.00274,5,54)
 const line=range(front+.145,glass[0][0]+.04,37,z=>{
  const f=(z-front-.145)/(glass[0][0]-front-.105)
  const pos=gt?.461+.126*Math.sin(f*2.47):.379+f*.207
  const w=(racer?.074:.029)*Math.sin(f*pi)
  const lift=Math.sin(f*pi)*.0091
  return [P(z,pos-w,.0011),P(z,pos-.006,.003+lift),P(z,pos+.006,.003+lift),P(z,pos+w,.0009)]
 })
 sheet(g,m.body,line)
 if(gt){
  for(let j=0;j<4;j++){
   const z=-1.37+j*.089
   const pts=range(.256,.516,22,x=>P(z-.112*x,x,.0054))
   tube(g,m.trim,pts,.011,6,22)
   tube(g,m.titanium,range(.256,.516,22,x=>P(z-.112*x+.007,x,.013)),.0041,5,22)
  }
 }else if(!racer){
  const shape=[[-1.804,.279],[-1.826,.494],[-1.633,.528],[-1.437,.468],[-1.433,.372]]
  recess(g,shape,P,[[1,.002],[.916,.015,m.body],[.854,.01,m.trim]],m.mesh)
  for(let j=0;j<3;j++){
   const z=-1.742+j*.081
   tube(g,m.carbon,range(.363,.488,14,x=>P(z-.043*x,x,.0134)),.0118,6,18)
  }
 }else{
  recess(g,[[-2.067,.194],[-2.132,.575],[-1.694,.704],[-1.59,.662],[-1.602,.538]],P,
   [[1,.0012],[.951,.021,m.carbon],[.852,.017,m.trim]],m.mesh,12)
  for(let j=0;j<5;j++){
   const z=-1.698+j*.091
   tube(g,m.carbon,range(.744,.899,14,x=>P(z+.076*x,x,.0093)),.011,6,14)
  }
 }
}
function chin(g,m,b){
 const {racer,gt,face}=b
 const P=(x,y,d)=>face(-1,x,y,d)
 const shape=gt?[[0,.218],[.376,.215],[.506,.344],[.497,.56],[.421,.601],[-.421,.601],[-.497,.56],[-.506,.344],[-.376,.215]]:
  racer?[[0,.128],[.529,.159],[.466,.32],[.159,.359],[0,.298],[-.159,.359],[-.466,.32],[-.529,.159]]:
  [[0,.148],[.583,.178],[.442,.357],[.359,.397],[0,.377],[-.359,.397],[-.442,.357],[-.583,.178]]
 recess(g,shape,P,[[1,.004],[.967,.034,m.body],[.931,.047,gt?m.chrome:m.carbon],[.871,.027,m.trim],[.799,.011,m.black]],m.mesh,7)
 if(gt){
  for(let j=0;j<21;j++){
   const x=(j-10)*.039
   tube(g,m.titanium,range(.273+.084*(x/.413)**4,.553,7,y=>P(x,y,.025)),.0049,6,7)
  }
  crest(g,m,(x,y)=>P(x,y+.406,.057),1.48)
 }else{
  for(let j=-2;j<=2;j++){
   const x=j*.141
   const row=range(.2,.307,7,y=>P(x+Math.sign(j)*(.27-y)*.24,y,.021))
   tube(g,m.titanium,row,.0056,5,7)
  }
 }
 for(const s of [-1,1]){
  const q=(x,y,d)=>P(x*s,y,d)
  const side=gt?[[.52,.205],[.865,.209],[.906,.273],[.879,.475],[.759,.477],[.591,.39]]:
    racer?[[.482,.333],[.761,.372],[.902,.387],[.899,.165],[.589,.144]]:
    [[.517,.402],[.75,.464],[.878,.473],[.91,.359],[.862,.177],[.659,.188]]
  recess(g,side,q,[[1.01,.003],[.957,.041,m.body],[.854,.052,m.carbon],[.713,.01,m.black]],m.mesh,6)
  const y0=gt?.29:racer?.204:.248
  for(let j=0;j<3;j++){
   const y=y0+j*(racer?.047:.0603)
   tube(g,j===2&&gt?m.white:m.titanium,range(.67-j*.03,.844,14,x=>q(x,y+(x-.74)*.108,.034)),j===2&&gt?.008:.0055,5,16)
  }
  const lip=range(0,1,50,t=>{
   const y=(gt?.143:racer?.093:.116)+.036*t**3+.018*Math.sin(2*pi*t)
   const x=t*(racer?1.011:.984)
   return [q(x,y+.037,-.181),q(x,y-.004,-.157),q(x,y-.004,.068),q(x,y+.008,.091),q(x,y+.028,.083),q(x,y+.045,.013),q(x,y+.052,-.101)]
  })
  sheet(g,m.carbon,lip)
  polygon(g,m.carbon,lip.at(-1))
  tube(g,m.titanium,lip.map(p=>p[3]),.0034,5,47)
  if(racer){
   sheet(g,m.body,range(.12,.347,18,y=>{
    const x=.51+.097*(.35-y)/.23
    return [q(x-.039,y,.035),q(x,y,.103),q(x+.022,y,.099),q(x+.039,y,.008)]
   }))
   const canard=range(.68,.993,16,x=>[q(x,.147+x*x*.102,.012),q(x,.234+.29*(x-.834),.093)])
   sheet(g,m.carbon,canard)
  }
 }
}
export function nose(g,m,b){
 for(const s of [-1,1]){
  headlamp(g,m,b,s)
  bonnet(g,m,b,s)
 }
 if(!b.gt)crest(g,m,(x,z)=>b.top(Math.sign(x)||1,b.front+.124+z,Math.abs(x),.008),1)
 chin(g,m,b)
}
