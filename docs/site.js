const $=s=>document.querySelector(s)
const all=s=>[...document.querySelectorAll(s)]
const calm=matchMedia('(prefers-reduced-motion: reduce)').matches||navigator.connection?.saveData

// Clips load and play only while they are on screen.
const seen=new IntersectionObserver(entries=>{
 for(const {target:v,isIntersecting:on} of entries){
  if(on&&!calm){if(!v.src)v.src=v.dataset.src;v.play().catch(()=>{})}
  else v.pause()
 }
},{threshold:.15})
all('video[data-src]').forEach(v=>seen.observe(v))

// The page is the route: each stop sits at its real distance from route.js.
const stops=all('[data-at]')
const odo=$('#odo'),kmh=$('#kmh'),needle=$('#needle'),place=$('.place')
let last=scrollY,lastTime=performance.now(),speed=0,shown=-1,peak=0,furthest=0,here=''
const started=performance.now()
function distance(){
 // A stop is reached when its section meets the top of the screen.
 const y=scrollY+2
 let i=0
 while(i<stops.length-1&&stops[i+1].offsetTop<=y)i++
 const a=stops[i],b=stops[i+1]
 if(!b)return +a.dataset.at
 const k=Math.min(1,Math.max(0,(y-a.offsetTop)/(b.offsetTop-a.offsetTop)))
 return +a.dataset.at+k*(b.dataset.at-a.dataset.at)
}
function stopAt(){
 const y=scrollY+innerHeight*.5
 return stops.filter(s=>s.offsetTop<=y).at(-1)||stops[0]
}

// Hold W to drive down the page, S to brake; let go and it coasts to a stop.
const held=new Set()
addEventListener('keydown',e=>{
 if(e.target.closest?.('input,textarea,select')||e.altKey||e.ctrlKey||e.metaKey)return
 if(e.code==='KeyW'||e.code==='KeyS'){held.add(e.code);e.preventDefault()}
})
addEventListener('keyup',e=>held.delete(e.code))
addEventListener('blur',()=>held.clear())
let drive=0,carry=0

function frame(now){
 const dt=Math.min(.05,(now-lastTime)/1000)||.016
 lastTime=now
 if(held.has('KeyW'))drive=Math.min(2600,drive+(drive<600?1400:700)*dt)
 else drive=Math.max(0,drive-(held.has('KeyS')?4200:1800)*dt)
 // Browsers drop sub-pixel scrolls, so carry the remainder to the next frame.
 carry+=drive*dt
 const step=Math.trunc(carry)
 if(step){carry-=step;scrollBy(0,step)}
 // Scroll speed shown in game units: a screen a second is about 120 km/h.
 const v=Math.abs(scrollY-last)/dt
 last=scrollY
 speed+=(Math.min(399,v*.12)-speed)*(1-Math.exp(-dt*6))
 const n=Math.round(speed)
 if(n!==shown){shown=n;kmh.textContent=String(n).padStart(3,'0');needle.style.strokeDasharray=(n/400*100).toFixed(1)+' 100'}
 peak=Math.max(peak,n)
 const m=distance()
 furthest=Math.max(furthest,m)
 odo.textContent=(m/1000).toFixed(2)
 const s=stopAt()
 if(s.dataset.place!==here){
  here=s.dataset.place
  $('#place').textContent=here;$('#road').textContent=s.dataset.road
  place.classList.remove('change');void place.offsetWidth;place.classList.add('change')
 }
 requestAnimationFrame(frame)
}
requestAnimationFrame(frame)

// Horizon Bridge: wipe between golden hour and noon.
const hours=$('.hours'),hour=$('#hour')
const wipe=()=>hours.style.setProperty('--cut',hour.value+'%')
hour.addEventListener('input',wipe);wipe()

// Garage
const cars=[
 ['vesper','Red','Vesper R','5.2 L V10 · All-wheel drive',782,360,396],
 ['caldera','Blue','Caldera GT','6.3 L V8 · Rear-wheel drive',694,342,378],
 ['zenith','Orange','Zenith X','3.8 L V6 hybrid · All-wheel drive',1016,390,432]
]
function pick(i){
 const [file,paint,name,engine,hp,topSpeed,nitro]=cars[i]
 all('.pick button').forEach(b=>b.setAttribute('aria-pressed',String(+b.dataset.car===i)))
 const img=$('#car')
 img.classList.add('out')
 setTimeout(()=>{img.src='assets/'+file+'.webp';img.alt=paint+' '+name;img.classList.remove('out')},calm?0:180)
 $('#carName').textContent=name
 $('#engine').textContent=engine
 $('#hp').textContent=hp+' hp';$('#top').textContent=topSpeed+' km/h';$('#nitro').textContent=nitro+' km/h'
 $('#barHp').style.width=hp/1016*100+'%'
 $('#barTop').style.width=topSpeed/432*100+'%'
 $('#barNitro').style.width=nitro/432*100+'%'
}
all('.pick button').forEach(b=>b.onclick=()=>pick(+b.dataset.car))
pick(0)

// Finish line: your run down this page, scored like the game's results.
new IntersectionObserver(([e])=>{
 if(!e.isIntersecting)return
 const t=Math.round((performance.now()-started)/1000)
 $('#runTop').textContent=peak+' km/h'
 $('#runTime').textContent=Math.floor(t/60)+':'+String(t%60).padStart(2,'0')
 $('#runDist').textContent=(furthest/1000).toFixed(2)+' km'
},{threshold:.4}).observe($('#finish'))

// Build bay: load the game's car builder only when the section is close, then tie the build to scroll.
const section=$('#build'),steps=all('#steps li')
let scene=null
function buildProgress(){
 const r=section.getBoundingClientRect()
 return Math.min(1,Math.max(0,-r.top/(r.height-innerHeight)))
}
function buildFrame(){
 const p=calm?1:buildProgress()
 scene?.set(p)
 steps.forEach(li=>li.classList.toggle('done',p>=+li.dataset.at))
}
new IntersectionObserver(([e])=>{
 if(!e.isIntersecting||scene)return
 scene={set(){}}
 import('./assembly.js').then(({bay})=>{scene=bay($('#bay'));buildFrame()}).catch(()=>section.classList.add('failed'))
},{rootMargin:'100% 0px'}).observe(section)
addEventListener('scroll',buildFrame,{passive:true})
addEventListener('resize',()=>{scene?.resize?.();buildFrame()})
buildFrame()
