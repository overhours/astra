import * as T from 'three'
import {sheet,mesh,pi,mix,clamp,rod,tube,box,polygon} from './geometry.js'
import {fleet} from './catalogue.js'

// Stations are measured from the centreline, using a common coordinate
// system for the shell, the panel lines, glass and attachments. Each row
// stores length, shoulder width, fender height, deck height and sill height.
const silhouettes=[
 [
  [-2.316,.943,.489,.518,.144],[-2.205,.994,.594,.564,.137],[-2.057,1.009,.701,.598,.126],
  [-1.812,1.015,.781,.633,.126],[-1.399,1.026,.833,.679,.124],[-1.085,1.006,.798,.701,.121],
  [-.836,.986,.747,.711,.119],[-.449,.969,.706,.728,.12],[.09,.969,.711,.739,.118],
  [.429,.994,.738,.767,.12],[.819,1.033,.807,.781,.122],[1.158,1.055,.886,.798,.127],
  [1.468,1.064,.914,.821,.133],[1.718,1.056,.893,.846,.139],[2.016,1.035,.869,.861,.151],
  [2.155,1.02,.855,.87,.158],[2.29,.979,.827,.843,.169]
 ],
 [
  [-2.385,.928,.638,.632,.161],[-2.321,.967,.692,.706,.15],[-2.12,.994,.762,.766,.138],
  [-1.87,1.001,.831,.792,.127],[-1.49,1.022,.871,.804,.123],[-1.141,1.008,.833,.812,.12],
  [-.86,.976,.792,.82,.119],[-.51,.969,.781,.817,.12],[-.1,.954,.768,.824,.12],
  [.44,.974,.798,.832,.126],[.84,1.012,.872,.845,.129],[1.148,1.041,.942,.876,.139],
  [1.46,1.047,.986,.917,.139],[1.83,1.028,.969,.943,.157],[2.11,1.007,.949,.946,.17],
  [2.265,.99,.942,.959,.174],[2.383,.957,.887,.92,.189]
 ],
 [
  [-2.364,.963,.432,.41,.113],[-2.228,1.008,.576,.449,.109],[-2.036,1.034,.689,.512,.108],
  [-1.749,1.045,.792,.571,.105],[-1.41,1.05,.814,.627,.104],[-1.063,1.019,.759,.65,.103],
  [-.795,.986,.687,.661,.102],[-.538,.964,.662,.677,.104],[.011,.953,.669,.687,.106],
  [.415,.986,.689,.716,.107],[.816,1.048,.793,.752,.112],[1.093,1.07,.864,.784,.114],
  [1.467,1.08,.911,.831,.116],[1.742,1.065,.908,.848,.119],[2.088,1.034,.88,.861,.126],
  [2.223,1.018,.836,.848,.13],[2.34,.986,.789,.787,.142]
 ]
]
// Glazing stations give bottom width, roof rail width, rail and crown height.
const windows=[
 [
  [-1.197,.668,.613,.687,.698],[-1.102,.804,.634,.73,.769],[-.79,.862,.649,.883,.917],
  [-.428,.849,.658,1.053,1.095],[-.216,.834,.653,1.127,1.177],[.063,.813,.643,1.161,1.214],
  [.323,.814,.631,1.165,1.217],[.623,.816,.615,1.137,1.181],[.857,.842,.609,1.053,1.101],
  [1.183,.858,.626,.95,.987],[1.497,.826,.623,.865,.899],[1.669,.787,.611,.837,.845]
 ],
 [
  [-.89,.701,.632,.791,.803],[-.771,.782,.646,.835,.881],[-.559,.838,.651,.944,.986],
  [-.117,.837,.658,1.194,1.245],[.076,.829,.655,1.254,1.301],[.349,.827,.649,1.276,1.32],
  [.669,.829,.637,1.261,1.307],[.963,.846,.625,1.195,1.234],[1.249,.855,.62,1.096,1.129],
  [1.686,.824,.614,.955,.989],[1.914,.777,.603,.929,.936]
 ],
 [
  [-1.434,.645,.528,.618,.632],[-1.238,.767,.571,.695,.712],[-.847,.817,.592,.842,.89],
  [-.517,.819,.594,1.013,1.063],[-.286,.801,.581,1.096,1.138],[.074,.798,.561,1.131,1.169],
  [.308,.792,.552,1.122,1.16],[.567,.804,.554,1.087,1.128],[.816,.813,.541,1.016,1.064],
  [1.098,.829,.526,.916,.949],[1.411,.801,.536,.847,.868],[1.816,.71,.564,.841,.841]
 ]
]
export const range=(a,b,n,fn=v=>v)=>Array.from({length:n+1},(_,i)=>fn(mix(a,b,i/n),i))
export function sample(list,z){
 let k=0
 while(k<list.length-2&&list[k+1][0]<z)k++
 const a=list[k],b=list[k+1],p=list[k-1]||a,q=list[k+2]||b
 const len=b[0]-a[0],t=clamp((z-a[0])/len)
 return a.map((v,i)=>mix(v,b[i],t*t*(3-2*t))+len*t*(1-t)*((1-t)*(b[i]-p[i])/(b[0]-p[0])-t*(q[i]-v)/(q[0]-a[0])))
}
export const blend=(p,q,t)=>[mix(p[0],q[0],t),mix(p[1],q[1],t),mix(p[2],q[2],t)]
export function smoothPath(coords,n){
 const curve=new T.CatmullRomCurve3(coords.map(([a,b])=>new T.Vector3(a,b,0)))
 return curve.getPoints(n).map(p=>[p.x,p.y])
}
export function shellProfile(id){
 const spec=fleet[id],gt=id===1,racer=id===2
 const body=silhouettes[id],glass=windows[id]
 const front=body[0][0],rear=body.at(-1)[0]
 const axles=[spec.front,spec.rear]
 const arch=spec.radius+.035
 const waist=5
 // Curvature around the nose and tail is separate from the longitudinal loft.
 const zShape=(z,x)=>{
  const f=clamp((front+.435-z)/.435),r=clamp((z-rear+.394)/.394)
  const u=Math.abs(x)
  const curve=u*u*(.39+.64*u*u*u)
  return z+f*f*curve*(racer?.29:gt?.173:.21)-r*r*curve*(racer?.157:gt?.132:.183)
 }
 const hullCache=new Map()
 function cross(z){
  if(hullCache.has(z))return hullCache.get(z)
  let [,w,h,c,b]=sample(body,z)
  const d=Math.min(Math.abs(z-spec.front),Math.abs(z-spec.rear))
  const rim=clamp((arch+.073-d)*13.5)
  if(d<=arch+.000001)b=spec.radius+Math.sqrt(Math.max(0,arch*arch-d*d))
  const q=clamp(Math.min(z-front,rear-z)/.31)
  const bow=1-q
  const hip=Math.exp(-((z-.542)**2)/.245)
  const fold=racer?.085:gt?.021:.054
  const pt=(x,y)=>[w*x,y,zShape(z,x)]
  const edge=(u,v)=>pt(mix(u,1.-.009*Math.sin(v*pi),bow),mix(b,h,v))
  const p=[
   edge(mix(.91,.974,rim),0),edge(mix(.964,.996,rim),.057),
   edge(mix(.962-hip*fold,.999,rim),.15),edge(mix(.956-hip*fold,1,rim),.301),
   edge(mix(.986-.53*hip*fold,1,rim),.568),edge(mix(1,.999,rim),.737),
   edge(.999,.823),edge(.991,.902),edge(.976,.952),edge(.95,.99),
   pt(.913,h+.0031),pt(.875,h+.007),pt(.835,h+.004),
   pt(.799,mix(h,c,.109)),pt(.724,mix(h,c,.583)),pt(.671,mix(h,c,.904)),
   pt(.632,c+.009),pt(.598,c+.009),pt(.556,c-.0027),
   pt(.491,c-.004),pt(.363,c+.0003),pt(.223,c+.004),pt(.068,c+.006),pt(0,c+.006)
  ]
  hullCache.set(z,p)
  return p
 }
 function top(s,z,x,lift=.003){
  const p=cross(z)
  let k=p.length-1
  while(k>6&&p[k-1][0]<x)k--
  const a=p[k],b=p[k-1],v=blend(a,b,clamp((x-a[0])/(b[0]-a[0])))
  return [v[0]*s,v[1]+lift,v[2]]
 }
 function side(s,z,y,offset=.003){
  const p=cross(z)
  let k=0
  while(k<9&&p[k+1][1]<y)k++
  const a=p[k],b=p[k+1]
  const v=blend(a,b,clamp((y-a[1])/(b[1]-a[1])))
  return [(v[0]+offset)*s,y,v[2]]
 }
 const cabinCache=new Map()
 function windowFrame(z){
  if(cabinCache.has(z))return cabinCache.get(z)
  const [,foot,w,h,c]=sample(glass,z)
  const b=Math.min(h-.016,top(1,z,foot,-.019)[1])
  const p=[
   [foot+.016,b,z],[foot+.008,mix(b,h,.116),z],[mix(foot,w,.203),mix(b,h,.344),z],
   [mix(foot,w,.714),mix(b,h,.878),z],[w+.028,h-.007,z],[w,h+.007,z],
   [w-.036,mix(h,c,.423),z],[w-.116,mix(h,c,.695),z],
   [w-.223,mix(h,c,.893),z],[.24,mix(h,c,.971),z],[0,c,z]
  ]
  cabinCache.set(z,p)
  return p
 }
 function pane(s,z,index,offset=.002){
  const v=windowFrame(z),k=Math.min(9,Math.floor(index))
  const a=blend(v[k],v[k+1],index-k)
  return [(a[0]+offset*clamp((5.51-index)/2.8))*s,a[1]+offset*clamp(index/3),z]
 }
 function face(d,x,y,lift=0){
  const z=d<0?front:rear
  const w=cross(z)[0][0]
  return [x,y,zShape(z,x/w)+d*lift]
 }
 return {spec,id,gt,racer,body,glass,front,rear,axles,arch,zShape,cross,top,side,windowFrame,pane,face,waist}
}

export function mainShell(g,m,b){
 const {front,rear,axles,spec,arch,cross}=b
 const sweep=range(front,rear,235)
 for(const z of axles){
  sweep.push(...range(-pi/2,pi/2,48,t=>z+Math.sin(t)*arch))
  for(const dir of [-1,1])sweep.push(z+dir*(arch+.0013),z+dir*(arch+.0081))
 }
 const lengthSamples=sweep.sort((a,b)=>a-b).filter((x,i,a)=>i===0||x-a[i-1]>.000032)
 for(const s of [-1,1]){
  sheet(g,m.body,lengthSamples.map(z=>cross(z).map(([x,y,d])=>[s*x,y,d])),s>0)
  for(const axle of axles){
   const fender=range(-pi/2,pi/2,68,t=>{
    const z=axle+Math.sin(t)*arch
    const [x,y,d]=cross(z)[0]
    return [s*(x+.001),y,d]
   })
   for(const d of [-1,1]){
    const z=axle+d*(arch+.0013)
    const [x,y]=cross(z)[0]
    fender.splice(d===1?fender.length:0,0,[s*x,y,z])
   }
   // Inner returns occlude light around the tyre.
   sheet(g,m.black,[fender,fender.map(([x,y,z])=>[x*.704,y,z])])
   sheet(g,m.rubber,[fender.map(([x,y,z])=>[x*.714,y,z]),fender.map(([x,,z])=>[x*.714,.117,z])])
   tube(g,m.body,fender,.0078,6,84)
  }
 }
 // Close each end with longitudinal curvature continuous at the seam.
 for(const d of [-1,1]){
  const points=cross(d===1?rear:front)
  for(const s of [-1,1]){
   const rows=[]
   for(let i=0;i<=9;i++){
    const y=points[i][1],w=points[i][0]
    rows.push(range(0,1,42,u=>b.face(d,s*w*u,y,0)))
   }
   const [x,y]=points[9]
   for(let j=1;j<=6;j++)rows.push(range(0,1,42,u=>{
    const height=b.top(1,d===1?rear:front,u*x,0)[1]
    return b.face(d,s*u*x,mix(y,height,j/6),0)
   }))
   sheet(g,m.body,rows,s*d>0)
  }
 }
 box(g,m.black,1.528,.153,4.348,0,.209,0,.047)
 // Full-width undertray.
 box(g,m.carbon,1.63,.056,4.321,0,.14,0,.024)
}
