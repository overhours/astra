// Local render lab. The app never ships the inspection hook.
import {chromium} from 'playwright-core'
import {build} from 'esbuild'
import {readFileSync,writeFileSync,mkdirSync} from 'node:fs'
import {pathToFileURL} from 'node:url'
const read=p=>readFileSync(p,'utf8')
const args=process.argv.slice(2)
const width=+(process.env.W||1440),height=+(process.env.H||810)
const harness=`
window.lab={renderer,scene,camera,config,race,player,reflection,showTraffic,cityStep,climate,surface,post,frame,begin,home,
 prepare(options){
  Object.assign(config,options)
  if(options.id!==undefined)player.configure(options.id,options.build)
  resize()
  reflection.refresh()
 },
 draw(m,settings){
  this.prepare(settings)
  if(m==='menu'){home();showcase();return}
  if(mode!=='drive')begin()
  if(player.sites.length)throw Error('Damage survived restart')
  intro=9
  race.distance=Number(m)
  race.v=settings.velocity??45
  race.elapsed=10
  race.gear=4;race.rpm=.64
  race.x=0;race.steer=0;race.pitch=0;race.roll=0
  race.boost=!!settings.nos
  race.traffic.forEach(c=>c.active=false)
  if(!settings.empty){
   for(const [i,z,k,c] of [[-1,-10,0,'#8d94aa'],[1,-26,2,'#cd7621'],[2,-37,3,'#436386'],[-2,-48,1,'#245698'],[0,-79,0,'#e2e2ff'],[1,-124,3,'#343242'],[-1,-162,1,'#724123']]){
    race.addCar(i,z,k).color=c
   }
  }
  surface.update(race.distance,race,settings.light==='night'?1:.27)
  cityStep(race.distance);showTraffic(race.traffic,race.elapsed)
  trails.reset(level,17)
  trails.next=race.distance+(settings.coinOffset??36)
  trails.update(race)
  driveUI()
  document.getElementById('points').hidden=true
  positionView(.05)
  if(settings.orbit){
   viewFilter.update(camera,false);cityStep(race.distance);showTraffic(race.traffic,race.elapsed)
   surface.road.geometry.setDrawRange(0,Infinity)
   const [x,y,z,y0]=settings.orbit
   camera.position.set(x,y,z);camera.lookAt(0,y0||.56,0)
   fov(settings.fov||32)
   reflection.update(camera,race.distance,config.reflections)
  }
  if(settings.wreck){
   if(settings.rear)player.configure(0,{...fleet[0].factory,wing:2})
   race.x=settings.wall||0
   if(!race.x){
    race.hit=race.addCar(0,-4.68,0)
    race.hit.x=.88;race.hit.speed=settings.rear?76:21
    if(settings.rear)race.hit.z=4.68
   }
   positionView(.01)
   race.crash(race.x||.88,event)
   for(let i=0;i<settings.wreck;i++)frame(previous+50)
   if(!player.sites.length)throw Error('No damage after crash')
   if(!Number.isFinite(camera.position.x)||Math.abs(camera.position.x)>10)throw Error('Wreck camera left road')
   return
  }
  if(!settings.orbit)reflection.update(camera,race.distance,config.reflections)
  this.render()
 },
 render(){post.draw(scene,camera,0,0,0,1,true)},
}
`
mkdirSync('.test',{recursive:true})
const bundle=await build({entryPoints:['src/main.js'],bundle:true,write:false,format:'iife',plugins:[{
 name:'lab',setup(b){b.onLoad({filter:/[\\/]game.js$/},args=>({contents:read(args.path)+'\n'+harness,loader:'js'}))}
}]})
const css=(read('src/styles.css')+'\n'+read('src/shop.css')).replace(/fontfile\(([-\w]+)\)/g,(_,id)=>'url(data:font/woff2;base64,'+readFileSync('node_modules/@fontsource/barlow/files/'+id+'.woff2').toString('base64')+')')
const html=read('src/page.html').replace('/*css*/',()=>css).replace('/*js*/',()=>bundle.outputFiles[0].text)
writeFileSync('.test/lab.html',html)
const browser=await chromium.launch({channel:'chrome',headless:true,args:['--enable-unsafe-swiftshader','--disable-background-timer-throttling']})
let errors=[]
try{
 const page=await browser.newPage({viewport:{width,height}})
 page.on('pageerror',e=>{console.error('Page',e);errors.push(String(e))})
 page.on('console',m=>{if(m.type()==='error'){console.error(m.text().slice(0,2600));errors.push(m.text())}else if(m.type()!=='warning'||!m.text().includes('GPU stall'))console.log(m.text().slice(0,560))})
 await page.addInitScript(()=>{window.animations=[];window.requestAnimationFrame=f=>animations.push(f)})
 const started=Date.now()
 await page.goto(pathToFileURL('.test/lab.html').href,{timeout:60000})
 await page.evaluate(()=>document.fonts.ready)
 if(errors.length)throw Error('Shader or runtime error')
 console.log('start',Date.now()-started)
 const plan=JSON.parse(process.env.SHOTS||'null')||[
  ['sun','menu',{}],['city',112,{}],['dark',112,{light:'night',weather:'wet'}],['day',712,{light:'day',weather:'dry'}],
  ['violet',0,{light:'blue',weather:'wet'}],['rain',1987,{light:'sunset',weather:'rain'}],
  ['rear',0,{orbit:[-2,1.45,6],empty:true}],['front',0,{orbit:[3,1.4,-6],empty:true}],['side',0,{orbit:[6,1.1,0],empty:true}]
 ]
 for(const [name,m,options] of plan){
  if(args.length&&!args.includes(name))continue
  const commands={light:'sunset',weather:'dry',view:0,quality:2,...options}
  const stat=await page.evaluate(async([m,settings])=>{
   lab.renderer.info.autoReset=false;lab.renderer.info.reset()
   lab.draw(m,settings)
   document.querySelector('main').classList.toggle('clean',m!=='menu'&&!settings.hud)
   const info=lab.renderer.info
   return [info.render.calls,info.render.triangles,info.memory.geometries,info.memory.textures,lab.scene.userData.view.kept,lab.scene.userData.view.culled]
  },[m,commands])
  await page.addStyleTag({content:'main.clean>*:not(canvas){display:none!important}'})
  if(errors.length)throw Error('Shader or runtime error in '+name)
  if(options.wreck)await page.waitForTimeout(1700)
  if(m==='menu')await page.waitForTimeout(1150)
  await page.screenshot({path:'.test/'+name+'.jpg',quality:96,timeout:35000})
  console.log(name,stat.join(' '))
 }
}finally{await browser.close()}
