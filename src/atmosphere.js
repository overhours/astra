import * as T from 'three'
import {canvasMap,randomSeed,pi} from './geometry.js'
import {skyDome} from './sky.js'
import {weather} from './weather.js'
export {bend} from './route.js'
export function atmosphere(scene,renderer){
 skyDome(scene,renderer)
 // A panoramic light probe keeps reflections stable while the scenery streams past.
 const reflection=canvasMap(2048,1024,(c,w,h)=>{
  const r=randomSeed(695)
  let g=c.createLinearGradient(0,0,0,h)
  for(let [y,v] of [[0,'#6856c2'],[.28,'#8485ec'],[.39,'#eb8db7'],[.455,'#ffb091'],[.478,'#ffe9c3'],[.51,'#ffecda'],[.521,'#282134'],[.59,'#4c435a'],[1,'#1b1b33']])g.addColorStop(y,v)
  c.fillStyle=g;c.fillRect(0,0,w,h)
  for(let i=0;i<76;i++){
   let x=r()*w,b=13+r()*84,y=518-r()**2*280
   if(Math.sin(x*pi/512)**2>.964)continue
   c.fillStyle=['#484062','#302946','#675475','#262033'][i%4]
   c.fillRect(x,y,b,529-y)
   c.fillStyle=i%2?'#fcad9f':'#615982'
   c.fillRect(x,y,b*.22,520-y)
   c.fillStyle='#ffdfc6'
   for(let k=y+5;k<510;k+=6)if(r()<.65)c.fillRect(x,k,b,.84)
  }
  for(let i=0;i<29;i++){
   c.fillStyle=i%2?'#fff7eb':'#fec28b'
   c.fillRect(r()*w,r()*146+344,44+r()*150,1+r()*3)
  }
  c.fillStyle='#fff3e9';c.fillRect(0,517,w,5)
 })
 reflection.mapping=T.EquirectangularReflectionMapping
 scene.environment=reflection;scene.environmentIntensity=1.18
 return weather(scene)
}
