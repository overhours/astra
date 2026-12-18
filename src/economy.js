import {fleet} from './catalogue.js'
import {Race} from './race.js'

// One wallet across both modes. Parts belong to the chassis they were fitted to.
export const MAX_LEVEL=5
export const upgrades=[
 {key:'speed',name:'Transmission',metric:'Top speed with nitro',step:12,unit:'km/h',cost:20},
 {key:'acceleration',name:'Engine',metric:'0–100 km/h',step:4,unit:'s',cost:18},
 {key:'brakes',name:'Brakes',metric:'100–0 km/h',step:5,unit:'m',cost:15},
 {key:'handling',name:'Tyres',metric:'Handling',step:3,unit:'',cost:16},
 {key:'nitro',name:'Nitro tank',metric:'Full tank boost',step:6,unit:'s',cost:17}
]
const parts=new Map(upgrades.map(part=>[part.key,part]))
const tiers=[1,2,3,5,8]
const validCar=id=>Number.isInteger(id)&&id>=0&&id<fleet.length
const validCoins=n=>Number.isSafeInteger(n)&&n>=0

// Run the garage and shop measurements on an empty road, without drawing
// random numbers from the player's next traffic grid.
export function roadTest(spec,key){
 if(key==='speed')return Math.round(spec.boostMax*3.6)
 if(key==='handling')return Math.round(spec.handling*100)
 const r=new Race(()=>.5),brake=key==='brakes',nitro=key==='nitro'
 r.setCar(0,spec)
 r.traffic.length=0
 r.spawnAt=Infinity
 if(brake)r.v=100/3.6
 const keys={gas:!brake,brake,nitro}
 const done=brake?()=>r.v===0:nitro?()=>r.nitro===0:()=>r.v>=100/3.6
 while(!done()&&r.elapsed<20)r.step(1/120,keys)
 return brake?r.distance:r.elapsed
}

export function createEconomy(read,save){
 const data=read('economy',{})
 let balance=validCoins(data?.balance)?data.balance:0
 const levels=fleet.map((_,id)=>Object.fromEntries(upgrades.map(({key})=>{
  const n=data?.levels?.[id]?.[key]
  return [key,Number.isInteger(n)&&n>=0&&n<=MAX_LEVEL?n:0]
 })))
 // Save the debit and the purchased part in a single local storage operation.
 const commit=()=>save('economy',{balance,levels})
 // The retired fourth vehicle used these same tier prices. Commit the
 // refund and the shorter garage together so a reload cannot pay twice.
 if(fleet.length===3&&Array.isArray(data?.levels)&&data.levels.length===4){
  const retired=data.levels[3]
  for(const {key,cost} of upgrades){
   const count=retired?.[key]
   if(Number.isInteger(count)&&count>0&&count<=MAX_LEVEL){
    for(let i=0;i<count;i++)balance=Math.min(Number.MAX_SAFE_INTEGER,balance+cost*tiers[i])
   }
  }
  commit()
 }
 const level=(id,key)=>validCar(id)&&parts.has(key)?levels[id][key]:0
 function price(id,key){
  if(!validCar(id)||!parts.has(key))return null
  const n=level(id,key)
  return n===MAX_LEVEL?null:parts.get(key).cost*tiers[n]
 }
 function earn(n=1){
  if(!validCoins(n)||!n)return 0
  const amount=Math.min(n,Number.MAX_SAFE_INTEGER-balance)
  balance+=amount
  commit()
  return amount
 }
 function buy(id,key){
  const cost=price(id,key)
  if(cost===null||balance<cost)return false
  balance-=cost
  levels[id][key]++
  commit()
  return true
 }
 // Use the same spec for shop previews, garage measurements and driving.
 function spec(id,nextKey){
  const stock=fleet[id]
  const extra=key=>Math.min(MAX_LEVEL,level(id,key)+(nextKey===key?1:0))*parts.get(key).step
  const speed=extra('speed'),power=1+extra('acceleration')/100
  // Preserve launch gearing. Stretch only the final three gear limits so
  // the tachometer reaches redline at the new nitro speed on every car.
  const gears=stock.gears.map((v,i)=>v+speed*Math.max(0,i-stock.gears.length+4)/3)
  return {...stock,gears,max:stock.max+speed/3.6,boostMax:stock.boostMax+speed/3.6,
   hp:Math.round(stock.hp*power),launch:stock.launch*power,
   brakes:stock.brakes*(1+extra('brakes')/100),
   handling:stock.handling*(1+extra('handling')/100),
   nitroCapacity:1+extra('nitro')/100}
 }
 return {get balance(){return balance},level,price,earn,buy,spec}
}
