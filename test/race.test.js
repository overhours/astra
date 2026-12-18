import { test } from 'node:test'
import assert from 'node:assert/strict'
import {Race,MAX_SPEED} from '../src/race.js'
const keys={gas:true,brake:false,nitro:false,left:false,right:false}
function init(seed=421){
 const race=new Race(()=>{seed=(Math.imul(1664525,seed)+1013904223)>>>0;return seed/4294967296})
 race.traffic.forEach(o=>o.active=false)
 race.spawnAt=Infinity
 return race
}
function run(race,seconds,input={},fn=()=>{}){
 const k={...keys,...input}
 for(let i=0;i<seconds*120;i++)race.step(1/120,k,fn)
}
test('throttle, gear shifts, drag, braking and steering',()=>{
 let race=init(),shifts=0
 run(race,7,{},type=>{if(type==='shift')shifts++})
 assert.ok(shifts>=3&&race.v>50)
 let v=race.v
 run(race,.56,{left:true,gas:false})
 assert.ok(race.x<-2&&race.v<v&&race.roll>0)
 run(race,.78,{right:true})
 assert.ok(race.vx>0&&race.roll<0)
 run(race,3,{brake:true})
 assert.equal(race.v,0)
 assert.equal(race.gear,1)
})
test('boost reaches its cap and drains, locks out, then refills',()=>{
 const race=init()
 run(race,7)
 run(race,4,{nitro:true})
 assert.equal(race.v,MAX_SPEED)
 assert.ok(race.nitro<.08)
 run(race,.5,{nitro:true})
 assert.ok(!race.boost&&race.nitroLock)
 run(race,3)
 assert.ok(race.nitro>.094&&!race.nitroLock)
})
test('a fast close pass scores once and consecutive passes multiply and expire',()=>{
 const race=init()
 race.v=50;race.x=1.46;race.nitro=.1
 race.addCar(1,-8,0)
 race.addCar(1,-46,0)
 const events=[]
 run(race,3.3,{},(type,n,m)=>{if(type==='near')events.push([n,m])})
 assert.deepEqual(events,[[350,1],[700,2]])
 assert.equal(race.passes,2)
 assert.equal(race.bonus,1050)
 assert.ok(race.nitro>.48)
 run(race,5)
 assert.equal(race.combo,0)
 assert.equal(race.bestCombo,2)
})
test('ordinary overtakes, slow close passes and collision are distinct',()=>{
 const r=init()
 r.v=51
 r.addCar(-1,-10,2)
 run(r,1.5)
 assert.equal(r.bonus,100)
 r.v=25;r.x=1.54
 const c=r.addCar(1,-6,0)
 c.speed=c.cruise=c.desired=12
 run(r,1.3,{gas:false})
 assert.equal(r.bonus,200)
 r.x=0;r.v=MAX_SPEED
 r.addCar(0,-8,3)
 let crashes=0
 run(r,2,{},type=>{if(type==='crash')crashes++})
 assert.ok(r.crashed)
 assert.equal(crashes,1)
 assert.equal(r.passes,2)
})
test('barrier impact and restart reset physics, score, AI and the existing pool',()=>{
 const r=init()
 const pool=r.traffic.slice()
 r.v=65
 run(r,2,{right:true})
 assert.ok(r.crashed)
 // The wreck stays against the barrier instead of jumping back from it.
 const face=9.93+r.car.spec.width/2
 let gap=9
 for(let i=0;i<120;i++){r.wreck(1/120);gap=Math.min(gap,face-(r.x+r.footprint()[0]))}
 assert.ok(gap>=-1e-9&&gap<.05,'wreck kept '+gap.toFixed(2)+' m from the barrier')
 r.reset()
 assert.ok(!r.crashed&&r.v===0&&r.x===0&&r.points===0&&r.nitro===1)
 assert.ok(r.traffic.every((o,i)=>pool[i]===o))
 assert.equal(r.traffic.filter(o=>o.active).length,9)
})
test('AI reserves lanes, indicates and smoothly merges',()=>{
 const r=init()
 const c=r.addCar(0,-140,0)
 r.v=49
 c.cooldown=0
 r.random=()=>.01
 r.driveAI(c)
 assert.equal(c.target,-1)
 assert.ok(c.intent>0&&c.indicator===-1)
 const b=r.addCar(-2,-140,0)
 assert.equal(r.safe(b,-1),false)
 run(r,1)
 assert.ok(c.x<0&&c.x>-3.84)
 run(r,2)
 assert.equal(c.x,-3.84)
 assert.equal(c.indicator,0)
})
test('continued high-speed traffic reuses slots for more than 50 km',()=>{
 const r=init()
 r.spawnAt=0
 // Keep traffic and AI running without a collidable player in their lanes.
 r.x=100
 let changes=0,maxCars=0,first=0,last=0
 for(let i=0;i<42000;i++){
  r.v=i<3600?55:80
  r.distance+=r.v/60
  if(r.distance>=r.spawnAt)r.spawn()
  let count=0
  for(let c of r.traffic){
   if(!c.active)continue
   const was=c.target
   r.advanceCar(c,1/60,i%9===0,()=>{})
   count++
   if(was!==c.target)changes++
   assert.ok(Number.isFinite(c.z)&&Math.abs(c.x)<=7.68)
  }
  if(i<3600)first+=count
  if(i>=38400)last+=count
  maxCars=Math.max(maxCars,count)
 }
 assert.ok(r.distance>50000&&r.passes>800&&maxCars<32)
 assert.ok(changes>40)
 assert.ok(last>first)
})
test('each car uses its own power, top speed, gearing and grip',()=>{
 const out=[0,1,2].map(id=>{
  const r=init();r.setCar(id)
  run(r,4);const sprint=r.v
  run(r,12,{nitro:true});const top=r.v
  r.reset();run(r,4);run(r,.4,{left:true});const turn=-r.x
  return {sprint,top,gear:r.gear,turn,gears:r.car.limits.length-1}
 })
 const [vesper,caldera,zenith]=out
 assert.ok(zenith.sprint>vesper.sprint&&vesper.sprint>caldera.sprint)
 assert.ok(zenith.top>vesper.top&&vesper.top>caldera.top)
 assert.ok(zenith.turn>vesper.turn&&vesper.turn>caldera.turn)
 assert.deepEqual(out.map(o=>o.gears),[7,6,8])
 const r=init();r.setCar(2);r.reset()
 assert.equal(r.car.top,120)
})
test('after a crash every car stays solid: no overlaps and secondary bumps register',()=>{
 const r=init()
 r.v=60;r.gear=5
 const ahead=r.addCar(0,-7,0);ahead.speed=ahead.cruise=ahead.desired=20
 const beside=r.addCar(-1,2,2);beside.speed=beside.cruise=beside.desired=58
 const front=r.addCar(0,-20,1);front.speed=front.cruise=front.desired=19
 const events=[]
 const log=(type,a,b)=>events.push(type)
 for(let i=0;i<240&&!r.crashed;i++)r.step(1/120,{...keys,gas:true},log)
 assert.ok(r.crashed&&r.hit===ahead)
 let worst=0
 for(let i=0;i<300;i++){
  r.wreck(1/120,log)
  const [pw,pl]=r.footprint()
  const bodies=[{x:r.x,z:0,w:pw*2,l:pl*2},...r.traffic.filter(c=>c.active)]
  for(let a=0;a<bodies.length;a++)for(let b=a+1;b<bodies.length;b++){
   const A=bodies[a],B=bodies[b]
   const px=(A.w+B.w)/2-Math.abs(A.x-B.x),pz=(A.l+B.l)/2-Math.abs(A.z-B.z)
   if(px>0&&pz>0)worst=Math.max(worst,Math.min(px,pz))
  }
 }
 assert.ok(worst<.05,'cars overlapped by '+worst.toFixed(3)+' m')
 assert.ok(events.includes('bump'),'expected a secondary impact')
 assert.ok(Math.abs(r.spin)<.1&&r.v<60,'centred hits should brake without an artificial spin')
 assert.ok(Math.abs(r.x)<9.93)
})
test('saved garage builds keep valid choices and drop ones that no longer exist',async()=>{
 const {restoreBuilds,fleet,calipers}=await import('../src/catalogue.js')
 const b=restoreBuilds([{paint:'#123abc',brake:calipers.length,alloy:2,wing:'x',plate:'GT 02 LONGER',glow:9},null,'junk'])
 assert.equal(b.length,fleet.length)
 assert.equal(b[0].paint,'#123abc')
 assert.equal(b[0].alloy,2)
 assert.equal(b[0].brake,fleet[0].factory.brake)
 assert.equal(b[0].wing,fleet[0].factory.wing)
 assert.equal(b[0].plate,'GT 02 LO')
 assert.deepEqual(b[1],fleet[1].factory)
 assert.deepEqual(restoreBuilds('not a list'),fleet.map(v=>v.factory))
})

test('difficulty scales traffic gaps, signals, combo time and nitro recovery independently of handling',()=>{
 const samples=['easy','normal','hard'].map(id=>{
  const r=init()
  r.reset(id)
  const opening=-r.traffic.find(c=>c.active&&c.lane===0).z
  r.traffic.forEach(c=>c.active=false)
  r.nitro=0;r.spawnAt=Infinity
  run(r,2)
  const {nitro,v}=r
  r.distance=2800
  r.random=()=>.5
  r.spawn()
  const gap=r.spawnAt-r.distance
  r.traffic.forEach(c=>c.active=false)
  const car=r.addCar(0,-100,0)
  car.cooldown=0
  r.random=()=>.01
  r.driveAI(car)
  assert.ok(car.indicator)
  return {opening,gap,nitro,v,warning:car.intent,combo:r.difficulty.combo}
 })
 const [e,n,h]=samples
 for(const k of ['opening','gap','nitro','warning','combo'])assert.ok(e[k]>n[k]&&n[k]>h[k],k)
 assert.equal(e.v,n.v);assert.equal(n.v,h.v)
 assert.equal(n.opening,126)
})
test('unknown difficulty falls back to normal and resets keep a valid selection',()=>{
 const r=init()
 r.reset('hard');r.reset()
 assert.equal(r.difficulty.name,'Hard')
 r.reset('unknown')
 assert.equal(r.difficulty.name,'Normal')
})

test('drift transfers score two moving passes with a precision bonus, then expire and reset',()=>{
 const r=new Race(()=>.5)
 r.reset('normal',true)
 const log=[]
 for(let i=0;i<480;i++){
  const f=i/4-74
  r.step(1/120,{gas:true,nitro:true,right:f>=0&&f<13,left:f>=13&&f<31,handbrake:f>=0&&f<31},
   (e,a,b)=>{if(e==='driftPass')log.push([a,b])})
 }
 assert.deepEqual(log,[[300,1],[1100,2]])
 assert.equal(r.driftPasses,2)
 assert.equal(r.precision,500)
 assert.equal(r.points,Math.floor(r.stylePoints)+1400)
 assert.ok(r.slideMetres>20&&!r.crashed)
 r.traffic.forEach(c=>c.active=false);r.spawnAt=Infinity
 run(r,5)
 assert.equal(r.combo,0)
 assert.equal(r.bestCombo,2)
 r.reset()
 assert.ok(r.driftMode)
 assert.equal(r.stylePoints+r.driftPasses+r.slideMetres+r.points+r.precision,0)
})

test('drift mode requires a real slide and handbrake increases slip without changing Highway',()=>{
 const setup=drift=>{
  const r=init()
  r.reset('easy',drift);r.traffic.forEach(c=>c.active=false)
  r.spawnAt=Infinity;r.v=40
  return r
 }
 const straight=setup(true)
 straight.addCar(1,-8,0)
 run(straight,1)
 assert.ok(straight.passes>0)
 assert.equal(straight.points,0)
 const slide=setup(true),normal=setup(true),highway=setup(false)
 run(slide,.48,{right:true,handbrake:true})
 run(normal,.48,{right:true})
 run(highway,.48,{right:true,handbrake:true})
 assert.ok(slide.slipAngle>normal.slipAngle&&normal.drifting&&slide.drifting)
 assert.equal(highway.slipAngle,0)
 run(slide,1)
 assert.ok(!slide.drifting&&Math.abs(slide.slipAngle)<.03)
})
test('drifting chassis can catch a car with its swung-out rear corner',()=>{
 const r=init()
 r.reset('normal',true);r.traffic.forEach(c=>c.active=false)
 r.v=40;r.bodyYaw=-.5
 const c=r.addCar(-1,2,0)
 c.x=-2.46
 r.advanceCar(c,1/120,false,()=>{})
 assert.ok(r.crashed)
 assert.equal(r.spin,-.5)
})

test('full throttle reaches each garage speed and retains momentum after nitro',()=>{
 for(const [id,regular,boosted] of [[0,360,396],[1,342,378],[2,390,432]]){
  const r=init();r.setCar(id)
  run(r,10)
  assert.ok(r.v*3.6>250)
  run(r,8)
  assert.equal(Math.round(r.v*3.6),regular)
  assert.equal(r.v,r.car.spec.max)
  assert.equal(r.gear,r.car.limits.length-1)
  run(r,1,{nitro:true})
  assert.equal(Math.round(r.v*3.6),boosted)
  run(r,.5)
  assert.ok(r.v>r.car.cruise&&r.v<r.car.top)
  run(r,4)
  assert.equal(r.v,r.car.cruise)
 }
})
