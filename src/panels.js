import * as T from 'three'
import {pi,sheet,box,rod,tube,mesh,polygon,clamp,mix} from './geometry.js'
import {range,blend,smoothPath} from './sculpt.js'

// A recessed opening with successive bevels and a dark inner return.
// The perimeter is defined in panel coordinates, then projected onto the
// actual compound surface instead of attaching a flat decal.
export function recess(g,outline,point,layers,fill,subdiv=3){
 const center=outline.reduce(([a,b],[x,y])=>[a+x/outline.length,b+y/outline.length],[0,0])
 const loop=[]
 for(let i=0;i<outline.length;i++){
  const a=outline[i],b=outline[(i+1)%outline.length]
  for(let j=0;j<subdiv;j++)loop.push([mix(a[0],b[0],j/subdiv),mix(a[1],b[1],j/subdiv)])
 }
 loop.push(loop[0])
 let prev
 for(const [f,z,mat] of layers){
  const row=loop.map(([x,y])=>point(mix(center[0],x,f),mix(center[1],y,f),z))
  if(prev&&mat)sheet(g,mat,[prev,row])
  prev=row
 }
 if(fill){
  const [f,z]=layers.at(-1)
  const ring=range(0,1,Math.max(7,subdiv*2),t=>loop.map(([x,y])=>point(mix(center[0],x,f*t),mix(center[1],y,f*t),z)))
  sheet(g,fill,ring)
 }
}

function mirror(g,m,s,z0,y0){
 const point=(x,y,z)=>[x*s,y0+y,z0+z]
 const a=point(.828,-.032,.025),b=point(1.069,.073,.055)
 tube(g,m.carbon,[a,point(.958,.011,.043),b],.022,8,11)
 rod(g,m.trim,point(.864,-.009,.017),point(.998,.064,.079),.018,.011)
 const stations=[
  [.994,.023,.052,.035],[1.023,.022,.081,.076],[1.092,.014,.085,.098],
  [1.167,.016,.074,.086],[1.211,.037,.054,.058],[1.218,.065,.017,.018]
 ]
 const cover=stations.map(([x,z,h,d])=>{
  const y=.088
  return [point(x,y-h*.471,z+d),point(x,y-h*.606,z+d*.36),
   point(x,y-h*.545,z-d*.55),point(x,y-h*.299,z-d*.911),
   point(x,y+h*.135,z-d),point(x,y+h*.439,z-d*.55),
   point(x,y+h*.605,z+d*.27),point(x,y+h*.493,z+d*.93),point(x,y+h*.18,z+d)]
 })
 sheet(g,m.carbon,cover.map(r=>r.slice(0,4)))
 sheet(g,m.body,cover.map(r=>r.slice(3)))
 sheet(g,m.trim,cover.map(r=>[r.at(-1),r[0]]))
 sheet(g,m.chrome,stations.map(([x,z,h,d])=>[
  point(x,.088-h*.411,z+d+.002),point(x,.088+h*.027,z+d+.004),point(x,.088+h*.352,z+d+.002)
 ]))
 for(const i of [0,5])polygon(g,m.trim,cover[i])
 tube(g,m.white,stations.slice(2,5).map(([x,z,h,d])=>point(x,.077,z-d)),.0036)
}

function cabin(g,m,b,roof,roofMat){
 const {gt,racer,glass,pane}=b
 const start=glass[0][0],end=glass.at(-1)[0]
 const a=gt?.077:racer?-.304:-.217,f=gt?.799:racer?.462:.634
 for(const s of [-1,1]){
  const windowRows=range(start,end,104,z=>range(0,10,10,k=>pane(s,z,k,0)))
  sheet(g,m.glass,windowRows,s>0)
  // Flowing A-pillar seating into the fender.
  const aPillar=range(start+.082,a,39,z=>{
   const t=clamp((z-start-.082)/(a-start-.082)),k=3.71+1.56*t
   return [pane(s,z,k-.45,.002),pane(s,z,k-.37,.012),pane(s,z,k,.021),pane(s,z,k+.49,.011),pane(s,z,k+.57,.003)]
  })
  sheet(g,m.body,aPillar)
  tube(g,m.trim,aPillar.map(p=>p[0]),.0082)
  const rail=range(a,f,24,z=>[pane(s,z,4.28,.006),pane(s,z,4.67,.0145),pane(s,z,5.19,.013),pane(s,z,5.61,.007)])
  sheet(g,m.trim,rail)
  tube(g,m.trim,rail.map(r=>r[0]),.0077)
  // The visible roof is a separate part to switch between paint and carbon.
  sheet(roof,roofMat,range(a,f,34,z=>range(5.1,10,9,k=>pane(s,z,k,.011))))
  for(const z of [a,f])tube(roof,m.trim,range(4.9,10,12,k=>pane(s,z,k,.009)),.0063)
  const rearQuarter=range(f-.061,end-.031,40,z=>{
   const t=clamp((z-f+.061)/(end-f+.03))
   const low=pane(s,z,0,.004),high=pane(s,z,5.38+t*1.298,.0085)
   const line=[low]
   for(const k of [.2,.45,.734,.912]){
    const point=pane(s,z,k*(5.38+t*1.298),.008)
    point[0]+=s*Math.sin(k*pi)*Math.sin(t*pi)*(racer?.132:.052)
    point[1]+=.021*Math.sin(t*pi)
    line.push(point)
   }
   return [...line,high]
  })
  // Curve the trailing edge of the side window around the C pillar.
  const edge=gt?.969:racer?.629:.782
  const cPillar=rearQuarter.map((row,i)=>{
   const t=i/(rearQuarter.length-1)
   return row.map(([x,y,z],k)=>{
    const a0=z+(edge-(f-.061))*(1-k/6)*(1-t)
    const a1=pane(s,a0,k*(5.38+t*1.298)/6,.009)
    const q=Math.min(1,t*4)
    return [mix(a1[0],x,q),mix(a1[1],y,q),a0]
   })
  })
  sheet(g,m.body,cPillar)
  tube(g,m.trim,cPillar[0],.008)
  const low=range(start+.12,edge,68,z=>pane(s,z,.803,.007))
  tube(g,gt?m.chrome:m.trim,low,.0074)
  if(gt)tube(g,m.trim,range(.35,4.61,14,i=>pane(s,.638,i,.0041)),.016)
  // Wiper arms sit below the driver's line of sight.
  const base=start+(gt?.171:.174)
  tube(g,m.black,range(5.4,9.88,20,k=>pane(s,base+.092*(10-k)/5,k,.008)),.0073)
  rod(g,m.dark,pane(s,base-.013,6,.006),pane(s,base+.051,7.48,.013),.005)
 }
 if(!gt){
  // Transverse aero slots over the glass engine cover.
  const count=racer?6:8
  for(let i=0;i<count;i++){
   const z=f+.202+i*(racer?.163:.106),width=(racer?.419:.501)+.012*Math.sin(i*.82)
   const blade=[]
   for(const dx of [-.041,-.027,.022,.044]){
    blade.push(range(-1,1,14,u=>{
     const dz=z+dx+.043*u*u
     const p=b.windowFrame(dz)
     const y=sampleCrown(p,Math.abs(u*width))
     return [u*width,y+(dx>0?.036:.016),dz]
    }))
   }
   sheet(g,m.carbon,blade)
   tube(g,m.titanium,blade.at(-1),.0057,5,14)
  }
 }
}
function sampleCrown(p,x){
 for(let j=10;j>4;j--){
  if(p[j-1][0]>=x)return mix(p[j][1],p[j-1][1],(x-p[j][0])/(p[j-1][0]-p[j][0]))
 }
 return p[5][1]
}

export function panels(g,m,b,carbonRoof,paintRoof){
 const {gt,racer,side,top,spec,arch}=b
 const mainRoof=new T.Group()
 cabin(g,m,b,mainRoof,m.carbon)
 carbonRoof.add(mainRoof)
 for(const item of mainRoof.children){
  const copy=item.clone()
  if(copy.material===m.carbon)copy.material=m.body
  paintRoof.add(copy)
 }
 for(const s of [-1,1]){
  const points=(xy,d=.003)=>smoothPath(xy,80).map(([z,y])=>side(s,z,y,d))
  const door=gt?[[-.637,.749],[-.69,.695],[-.711,.474],[-.609,.26],[-.526,.223],[.59,.221],[.812,.32],[.871,.676],[.849,.81]]:
   [[-.818,.706],[-.878,.631],[-.897,.442],[-.761,.246],[-.597,.213],[.113,.201],[.317,.271],[.453,.436],[.515,.652],[.529,.721]]
  tube(g,m.seam,points(door,.0019),.00376,5,98)
  const handleZ=gt?.724:.324,handleY=gt?.709:racer?.581:.606
  const xyz=side(s,handleZ,handleY,.0039)
  const handle=box(g,m.black,.019,.032,.177,...xyz,.008)
  const dz=side(s,handleZ+.083,handleY,0)[0]-side(s,handleZ-.083,handleY,0)[0]
  handle.rotation.y=Math.atan(dz/.166)
  box(g,gt?m.chrome:m.titanium,.012,.016,.149,xyz[0]+.0071*s,xyz[1]+.0021,xyz[2],.006).rotation.y=handle.rotation.y
  // Side sill curved in plan and section, narrowing below the doors.
  const z1=spec.front+arch+.004,z2=spec.rear-arch-.004
  const sill=range(z1,z2,41,z=>{
   const t=(z-z1)/(z2-z1)
   const x=Math.abs(side(s,z,.182)[0])+.045
   const add=Math.pow(Math.abs(t-.37),3)*.172
   return [[s*(x-.146),.099,z],[s*x,.104,z],[s*(x+.009),.142+add,z],[s*(x-.016),.152+add,z],[s*(x-.127),.148,z]]
  })
  sheet(g,m.carbon,sill)
  tube(g,gt?m.chrome:m.body,sill.map(r=>r[3]),.011)
  for(const idx of [0,sill.length-1])polygon(g,m.trim,sill[idx])
  mirror(g,m,s,gt?-.437:racer?-.72:-.636,gt?.827:racer?.716:.77)
  if(gt){
   const outline=[[-1.03,.489],[-.993,.627],[-.755,.623],[-.833,.399],[-.986,.456]]
   const loc=(z,y,d)=>side(s,z,y,d)
   recess(g,outline,loc,[[1,.002],[.938,.022,m.chrome],[.88,.008,m.trim]],m.mesh,5)
   for(let i=0;i<3;i++)tube(g,m.chrome,[loc(-.974,.592-i*.054,.026),loc(-.811-i*.024,.592-i*.047,.023)],.007)
   const crease=range(-.884,1.154,55,z=>side(s,z,b.cross(z)[9][1]-.018,.001))
   tube(g,m.body,crease,.0068)
  }else{
   const loc=(z,y,d)=>side(s,z,y,d)
   const outline=racer?[[.108,.237],[.421,.414],[.593,.607],[.912,.71],[1.022,.703],[1.041,.207],[.91,.177],[.339,.172]]:
    [[.266,.238],[.447,.305],[.707,.529],[.869,.622],[.963,.606],[.983,.211],[.855,.191],[.524,.185]]
   recess(g,outline,loc,[[1.012,.005],[.944,.032,m.body],[.865,.029,m.carbon],[.764,.014,m.trim]],m.mesh,6)
   const ribbon=racer?[[.05,.161],[.292,.231],[.547,.423],[.762,.657],[1.01,.777]]:
    [[.102,.155],[.444,.207],[.638,.387],[.761,.529],[.967,.693]]
   const p=points(ribbon,.028)
   tube(g,racer?m.carbon:m.body,p,racer?.0277:.0168,7,70)
   if(racer)tube(g,m.body,points(ribbon,.051),.0099)
   for(let i=0;i<3;i++){
    tube(g,m.titanium,range(.727+i*.046,.918+i*.014,10,z=>loc(z,.309+i*.046,.025)),.0049)
   }
  }
  // Fuel flap, wing-tip marker and a body-colour wheel-arch lip.
  if(s<0){
   const z=b.rear-.367,y=gt?.714:.666
   tube(g,m.seam,range(0,pi*2,29,t=>side(s,z+Math.sin(t)*.079,y+.075*Math.cos(t),.002)),.0022,5,34)
  }
  const reflect=range(spec.front-.78,spec.front-.626,10,z=>side(s,z,gt?.622:racer?.486:.515,.005))
  tube(g,m.copper,reflect,.00664,5,14)
 }
}
