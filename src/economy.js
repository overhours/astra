import {fleet} from './catalogue.js'

// One wallet across both modes. Parts belong to the chassis they were fitted to.
export const MAX_LEVEL=5
export const upgrades=[
 {key:'speed',name:'Transmission',description:'Extend top speed with longer upper gears.',step:12,unit:'km/h',cost:20},
 {key:'acceleration',name:'Engine',description:'Add power for quicker launches and overtakes.',step:4,unit:'%',cost:18},
 {key:'brakes',name:'Brakes',description:'Increase braking force for shorter stops.',step:5,unit:'%',cost:15},
 {key:'handling',name:'Tyres',description:'Increase grip for faster lane changes.',step:3,unit:'%',cost:16},
 {key:'nitro',name:'Nitro tank',description:'Hold boost longer on a full tank.',step:6,unit:'%',cost:17}
]
const parts=new Map(upgrades.map(part=>[part.key,part]))
const tiers=[1,2,3,5,8]
const validCar=id=>Number.isInteger(id)&&id>=0&&id<fleet.length
const validCoins=n=>Number.isSafeInteger(n)&&n>=0

export function createEconomy(read,save){
 const data=read('economy',{})
 let balance=validCoins(data?.balance)?data.balance:0
 const levels=fleet.map((_,id)=>Object.fromEntries(upgrades.map(({key})=>{
  const n=data?.levels?.[id]?.[key]
  return [key,Number.isInteger(n)&&n>=0&&n<=MAX_LEVEL?n:0]
 })))
 // Save the debit and the purchased part in a single local storage operation.
 const commit=()=>save('economy',{balance,levels})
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
