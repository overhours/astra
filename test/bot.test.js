import test from 'node:test'
import assert from 'node:assert/strict'
import {Bot,botLevels} from '../src/bot.js'
import {fleet} from '../src/catalogue.js'

// Race each level over 3 km on the same traffic and compare finishing times.
function run(level,seed){
 const bot=new Bot(level,{seed,length:3000,x:3.84},fleet[0])
 let t=0,crashes=0,was=false
 while(!bot.race.finished&&t<240){
  t+=1/30;bot.advance(t)
  if(bot.race.crashed&&!was)crashes++
  was=bot.race.crashed
 }
 return {time:bot.race.finished,crashes}
}

test('every bot finishes, harder bots are faster, and Hard is near the limit',()=>{
 const times={}
 for(const level of Object.keys(botLevels)){
  const runs=[11,22,33].map(seed=>run(level,seed))
  for(const r of runs)assert.ok(r.time>0,level+' should finish 3 km')
  times[level]=runs.reduce((a,r)=>a+r.time,0)/runs.length
  console.log(level,times[level].toFixed(1)+' s',runs.map(r=>r.crashes))
 }
 assert.ok(times.easy>times.normal&&times.normal>times.hard,JSON.stringify(times))
 // The empty-road limit with nitro is about 32 s. Hard should be close to it.
 assert.ok(times.hard<40,'Hard should average under 40 s, got '+times.hard.toFixed(1))
})
