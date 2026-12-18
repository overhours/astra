// Vehicle specifications feed both the garage and the fixed-step drivetrain.
// Dimensions are metres, speeds are m/s, rev limits are rpm.
export const fleet=[
 {
  name:'Vesper R',series:'01',class:'Supercar',engine:'5.2 L V10',drive:'AWD',hp:782,
  cylinders:10,redline:8740,idle:990,gears:[0,71,117,161,211,264,318,396],
  launch:13.5,powerLoss:.092,aero:.00063,max:100,boostMax:110,brakes:23.8,handling:1,stability:1,
  front:-1.389,rear:1.391,radius:.346,track:[.872,.903],length:4.72,width:2.09,
  factory:{paint:'#e40d20',finish:0,wheels:0,alloy:0,brake:0,roof:0,wing:0,plate:'ASTRA'}
 },
 {
  name:'Caldera GT',series:'02',class:'Grand tourer',engine:'6.3 L V8',drive:'RWD',hp:694,
  cylinders:8,redline:7540,idle:810,gears:[0,76,123,169,229,292,378],
  launch:12.94,powerLoss:.098,aero:.000636,max:95,boostMax:105,brakes:24.9,handling:.919,stability:1.196,
  front:-1.48,rear:1.403,radius:.36,track:[.856,.899],length:4.865,width:2.071,
  factory:{paint:'#265596',finish:0,wheels:1,alloy:1,brake:3,roof:1,wing:0,plate:'ASTRA'}
 },
 {
  name:'Zenith X',series:'03',class:'Hypercar',engine:'3.8 L V6 hybrid',drive:'AWD',hp:1016,
  cylinders:6,redline:9900,idle:1220,gears:[0,68,112,152,197,246,296,348,432],
  launch:15.67,powerLoss:.097,aero:.00062,max:390/3.6,boostMax:120,brakes:24.2,handling:1.108,stability:.89,
  front:-1.404,rear:1.469,radius:.35,track:[.884,.92],length:4.824,width:2.139,
  factory:{paint:'#f68318',finish:0,wheels:2,alloy:2,brake:2,roof:0,wing:2,plate:'ASTRA'}
 }
]
export const swatches=[
 ['Corsa red','#e40d20'],['Garnet','#80152b'],['Solar flare','#f68318'],['Canary','#ffd329'],
 ['Lime frost','#a2f820'],['Racing green','#0b5842'],['Lagoon','#0dcdb9'],['Polar blue','#43c2fb'],
 ['Atlantic','#265596'],['Indigo','#3036aa'],['Ultraviolet','#8446e4'],['Wild orchid','#f13d97'],
 ['Porcelain','#faf6ed'],['Sterling','#8d969e'],['Graphite','#32323a'],['Obsidian','#101015']
]
export const alloys=[['Gunmetal','#5c5c64'],['Polished','#c5c2b8'],['Onyx','#191921'],['Bronze','#9d6d47'],['Champagne','#d5ae72'],['Frost','#eae8e1']]
export const calipers=[['Scarlet','#ff2517'],['Arctic','#1e84ff'],['Amber','#ff8300'],['Yellow','#ffe700'],['Emerald','#13c877'],['Stealth','#292b32']]
export const finishes=['Metallic','Satin','Pearlescent','Chrome']
export const rims=['Split forged','Monoblock','Turbine']
export const roofs=['Exposed carbon','Body colour']
export const spoilers=['Factory','Ducktail','Circuit']
export const defaultBuilds=()=>fleet.map(v=>({...v.factory}))
export const plateText=value=>value.toUpperCase().replace(/[^A-Z0-9 -]/g,'').slice(0,8)

// Merge saved garage builds over the factory ones, keeping a saved choice only if it still exists,
// so a shorter option list in an update (or a hand-edited save) can't break startup.
export function restoreBuilds(saved){
 const options={finish:finishes,wheels:rims,alloy:alloys,brake:calipers,roof:roofs,wing:spoilers}
 return defaultBuilds().map((b,i)=>{
  const out={...b},old=Array.isArray(saved)?saved[i]:null
  for(const key in old??{}){
   const v=old[key],list=options[key]
   if(list?Number.isInteger(v)&&v>=0&&v<list.length:key==='paint'?/^#[0-9a-f]{6}$/i.test(v):key==='plate'&&typeof v==='string')
    out[key]=key==='plate'?(plateText(v).trim()||b.plate):v
  }
  return out
 })
}
