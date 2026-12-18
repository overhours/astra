import {fleet} from './catalogue.js'
import {upgrades,MAX_LEVEL,roadTest} from './economy.js'
import {COIN} from './trails.js'

const icons={
 speed:'M4 21a10 10 0 1 1 16 0H4Zm8-5 6-8M5 14h2m3-7 .5 2M17 14h2',
 acceleration:'M3 10h3l3-4h8l2 4h3v8h-3l-2 2H8l-3-4H3Zm7-7h6m-3 0v3m1 3-4 4h4l-3 4',
 brakes:'M19 6a9 9 0 1 0 0 12m-5-6a3 3 0 1 1-6 0 3 3 0 0 1 6 0Zm4-5h3q2 5 0 10h-3Zm-7-1v1m0 10v1m-6-6h1',
 handling:'M22 12a10 10 0 1 1-20 0 10 10 0 0 1 20 0Zm-19-2h18M3 13q7 0 7 8m11-8q-7 0-7 8m-3-8h2',
 nitro:'M9 2h6m-3 0v4m-2 0h4q3 0 3 3v12H7V9q0-3 3-3Zm3 3-3 5h4l-3 5'
}
const svg=d=>'<svg aria-hidden="true" viewBox="0 0 24 24"><path d="'+d+'"/></svg>'
const coin='<svg aria-hidden="true" viewBox="0 0 24 24" class="shopCoin"><circle cx="12" cy="12" r="10"/><path d="m5 17 8-11h2l4 11h-4l-2-6-2 3h2l1 3Z"/></svg>'
const money=n=>coin+n.toLocaleString('en-US')
function stat(part,spec,level){
 if(part.key==='speed')return Math.round(spec.max*3.6)+' km/h'
 if(part.key==='acceleration')return spec.hp+' hp'
 if(part.key==='nitro')return Math.round(spec.nitroCapacity*100)+'%'
 return '+'+part.step*level+'%'
}

export function createShop({wallet,onClose,onPurchase,onPreview}){
 const root=document.createElement('section')
 root.id='shop'
 root.hidden=true
 root.setAttribute('role','dialog')
 root.setAttribute('aria-modal','true')
 root.setAttribute('aria-labelledby','shopTitle')
 root.innerHTML=`
  <div class="shopPanel">
   <div class="shopHead">
    <h1 id="shopTitle">Upgrades</h1>
    <div><small>Coins</small><strong id="shopBalance"></strong></div>
   </div>
   <div class="shopCar">
    <button id="shopPrev" aria-label="Previous car">${svg('M16 4 8 12l8 8')}</button>
    <div><strong id="shopName"></strong><small id="shopSpec"></small></div>
    <button id="shopNext" aria-label="Next car">${svg('M8 4l8 8-8 8')}</button>
   </div>
   <div id="shopParts" role="group" aria-label="Upgrade category">
    ${upgrades.map(part=>`<button data-upgrade="${part.key}">
      ${svg(icons[part.key])}
      <span class="shopPart">${part.name}<span class="shopBars">${'<i></i>'.repeat(MAX_LEVEL)}</span></span>
      <span class="shopStat"></span><span class="shopCost"></span>
     </button>`).join('')}
   </div>
   <div class="shopDetail">
    <div><small id="shopLevel"></small><p id="shopDesc"></p></div>
    <strong id="shopTest"></strong>
   </div>
   <div class="shopActions">
    <button id="shopBack">Back <kbd>Esc</kbd></button>
    <button id="shopBuy"></button>
   </div>
   <div id="shopStatus" role="status"></div>
  </div>
  <div class="shopTip">${coin}<span><b>+${COIN}</b> per pickup</span><span><b>+${2*COIN}</b> while drifting</span></div>`
 document.querySelector('main').append(root)
 const el=id=>root.querySelector('#shop'+id)
 const choices=[...el('Parts').children],buy=el('Buy')
 let id=0,selected=0
 function render(message=''){
  const spec=wallet.spec(id)
  el('Balance').innerHTML=money(wallet.balance)
  el('Name').textContent=spec.name
  el('Spec').textContent=spec.engine+'  ·  '+spec.drive+'  ·  '+spec.class
  choices.forEach((button,index)=>{
   const part=upgrades[index],active=index===selected
   const level=wallet.level(id,part.key),price=wallet.price(id,part.key)
   const full=price===null
   button.tabIndex=active?0:-1
   button.setAttribute('aria-pressed',String(active))
   const current=stat(part,spec,level)
   const preview=full?null:wallet.spec(id,part.key)
   const next=full?'':stat(part,preview,level+1)
   button.classList.toggle('short',!full&&price>wallet.balance)
   button.querySelector('.shopStat').innerHTML=current+(full?'':'<em> → '+next+'</em>')
   button.querySelector('.shopCost').innerHTML=full?'Max':money(price)
   button.querySelectorAll('.shopBars i').forEach((bar,i)=>{
    bar.className=i<level?'installed':active&&i===level?'next':''
   })
   if(!active)return
   el('Level').textContent=part.name+'   /   Level '+level+' of '+MAX_LEVEL
   el('Desc').textContent=part.metric
   const digits=part.unit==='s'?2:part.unit==='m'?1:0
   const measure=car=>roadTest(car,part.key).toFixed(digits)
   el('Test').innerHTML=measure(spec)+(full?'':' <em>→ '+measure(preview)+'</em>')+' '+part.unit
   buy.disabled=full||price>wallet.balance
   buy.innerHTML=full?'Fully upgraded':buy.disabled?'Need '+money(price-wallet.balance)+' more':'Install for '+money(price)
  })
  el('Status').textContent=message||'Upgrades apply to this car in both modes.'
  el('Status').classList.toggle('confirmed',!!message)
 }
 function preview(car){
  id=(car+fleet.length)%fleet.length
  onPreview?.(id)
  render()
 }
 function select(index){
  selected=(index+choices.length)%choices.length
  render()
  choices[selected].focus()
 }
 el('Prev').onclick=()=>preview(id-1)
 el('Next').onclick=()=>preview(id+1)
 el('Back').onclick=onClose
 choices.forEach((button,index)=>button.onclick=()=>select(index))
 buy.onclick=()=>{
  const part=upgrades[selected]
  if(buy.disabled||!wallet.buy(id,part.key))return
  render(part.name+' level '+wallet.level(id,part.key)+' installed on '+fleet[id].name+'.')
  if(buy.disabled)choices[selected].focus()
  onPurchase?.(id,part.key)
 }
 function keydown(event){
  const key=event.key
  if(key==='Tab'){
   const buttons=[...root.querySelectorAll('button:not(:disabled)')].filter(b=>b.tabIndex===0)
   if(event.shiftKey&&document.activeElement===buttons[0])buttons.at(-1).focus()
   else if(!event.shiftKey&&document.activeElement===buttons.at(-1))buttons[0].focus()
   else return
  }else if(key==='ArrowLeft'||key==='ArrowRight'){
   if(!event.repeat)preview(id+(key==='ArrowLeft'?-1:1))
  }else if(key==='ArrowUp'||key==='ArrowDown')select(selected+(key==='ArrowUp'?-1:1))
  else if(key==='Enter'&&event.repeat)event.preventDefault()
  else return
  event.preventDefault()
 }
 return {
  open(carId){
   root.hidden=false
   selected=0
   preview(carId)
   root.querySelector('.shopPanel').scrollTop=0
   choices[0].focus({preventScroll:true})
   document.addEventListener('keydown',keydown)
  },
  close(){
   document.removeEventListener('keydown',keydown)
   root.hidden=true
  }
 }
}
