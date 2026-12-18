import test from 'node:test'
import assert from 'node:assert/strict'
import {createEconomy,MAX_LEVEL,upgrades,roadTest} from '../src/economy.js'
import {fleet} from '../src/catalogue.js'
import {Race} from '../src/race.js'

function profile(data){
 const read=key=>key==='economy'?data:undefined
 const save=(key,value)=>{
  assert.equal(key,'economy')
  data=structuredClone(value)
 }
 return ()=>createEconomy(read,save)
}

test('wallet restores a purchased upgrade and the exact remaining funds together',()=>{
 const reload=profile()
 const wallet=reload()
 const price=wallet.price(1,'acceleration')
 wallet.earn(price-1)
 assert.equal(wallet.buy(1,'acceleration'),false)
 assert.equal(wallet.earn(),1)
 const preview=wallet.spec(1,'acceleration')
 assert.equal(wallet.buy(1,'acceleration'),true)
 const saved=reload()
 assert.equal(saved.balance,0)
 assert.equal(saved.level(1,'acceleration'),1)
 assert.ok(saved.price(1,'acceleration')>price)
 assert.equal(saved.level(0,'acceleration'),0)
 assert.deepEqual(saved.spec(1),preview)
})

test('invalid saves, malformed credits and invalid purchases cannot cause debt',()=>{
 const wallet=profile({balance:-20,levels:[{speed:99,nitro:-1,handling:'1'}]})()
 assert.equal(wallet.balance,0)
 for(const {key} of upgrades)assert.equal(wallet.level(0,key),0)
 for(const n of [0,-1,.1,null,'2',NaN,Infinity])assert.equal(wallet.earn(n),0)
 wallet.earn(250)
 for(const key of ['toString','__proto__','other'])assert.equal(wallet.buy(1,key),false)
 for(const id of [fleet.length,'0',-1,NaN])assert.equal(wallet.buy(id,'speed'),false)
 assert.equal(wallet.balance,250)
})

test('retired vehicle upgrades are refunded once without changing car parts',()=>{
 const reload=profile({balance:11,levels:[{speed:2},{},{},{speed:2,brakes:1,nitro:99}]})
 for(let i=0;i<2;i++){
  const wallet=reload()
  assert.equal(wallet.balance,11+20+40+15)
  assert.equal(wallet.level(0,'speed'),2)
 }
})

function drive(id,spec,seconds,keys,v=0,drift=false){
 const race=new Race()
 race.setCar(id,spec)
 race.reset('normal',drift)
 race.spawnAt=Infinity
 race.traffic.forEach(c=>c.active=false)
 race.v=v
 for(let i=0;i<120*seconds;i++)race.step(1/120,keys)
 return race
}

test('shop measurements improve at every level and match the installed part',()=>{
 const wallet=profile()()
 wallet.earn(10000)
 for(const id of fleet.keys())for(const {key} of upgrades){
  for(let level=0;level<MAX_LEVEL;level++){
   const before=roadTest(wallet.spec(id),key)
   const after=roadTest(wallet.spec(id,key),key)
   assert.ok(key==='acceleration'||key==='brakes'?after<before:after>before,key)
   wallet.buy(id,key)
   assert.equal(roadTest(wallet.spec(id),key),after)
  }
 }
})

test('every car can reach the purchased speed, retain redline and cap all five tiers',()=>{
 const wallet=profile()()
 wallet.earn(10000)
 for(const [id,stock] of fleet.entries()){
  const before=structuredClone(stock)
  for(const {key} of upgrades){
   for(let i=0;i<MAX_LEVEL;i++)assert.ok(wallet.buy(id,key))
   const balance=wallet.balance
   assert.equal(wallet.price(id,key),null)
   assert.equal(wallet.buy(id,key),false)
   assert.equal(wallet.balance,balance)
   assert.deepEqual(wallet.spec(id,key),wallet.spec(id))
  }
  const spec=wallet.spec(id)
  assert.equal(Math.round((spec.max-stock.max)*3.6),60)
  assert.equal(drive(id,spec,30,{gas:true}).v,spec.max)
  const run=drive(id,spec,3,{gas:true,nitro:true},spec.max)
  assert.equal(run.v,spec.boostMax)
  assert.ok(run.rpm>.999)
  assert.deepEqual(stock,before)
 }
})

test('each part changes actual fixed-step driving in highway and drift',()=>{
 const wallet=profile()()
 for(const drift of [true,false]){
  const compare=(key,seconds,keys,v=0)=>{
   const run=spec=>drive(0,spec,seconds,keys,v,drift)
   return [run(wallet.spec(0,key)),run(wallet.spec(0))]
  }
  const [engine,launch]=compare('acceleration',1,{gas:true})
  assert.ok(engine.v>launch.v)
  const [brakes,stop]=compare('brakes',1,{brake:true},40)
  assert.ok(brakes.distance<stop.distance)
  const [tyres,turn]=compare('handling',.6,{gas:true,right:true},40)
  assert.ok(tyres.x>turn.x&&!tyres.crashed)
  assert.equal(tyres.drifting,drift)
  const [tank,boost]=compare('nitro',4.4,{gas:true,nitro:true})
  assert.ok(tank.boost&&!boost.boost)
  const [gears,limit]=compare('speed',30,{gas:true})
  assert.ok(gears.v>limit.v)
 }
})
