const $=s=>document.querySelector(s)
const all=s=>[...document.querySelectorAll(s)]
const hero=$('#heroVideo'),modal=$('dialog'),video=$('dialog video')
const scenes=[['sunset','Sunset Bay'],['marina','Grand Marina'],['channel','Horizon Bridge']]
let scene=0,visible=true,playing=!matchMedia('(prefers-reduced-motion: reduce)').matches&&!navigator.connection?.saveData
function playback(){
 if(visible&&playing&&!modal.open&&!document.hidden){
  if(!hero.hasAttribute('src'))hero.src='assets/'+scenes[scene][0]+'.mp4'
  hero.play().catch(error=>{if(error.name!=='AbortError'){playing=false;playback()}})
 }else hero.pause()
 $('#playback use').setAttribute('href',playing?'#pause':'#play')
 $('#playback').setAttribute('aria-label',playing?'Pause clip':'Play clip')
}
function selectScene(step){
 scene=(scene+step+scenes.length)%scenes.length
 const [file,place]=scenes[scene]
 hero.poster='assets/'+file+'.webp'
 hero.removeAttribute('src');hero.load()
 $('#location').textContent=place
 $('#current').textContent='0'+(scene+1)
 $('.position i').style.transform='translateX('+scene*100+'%)'
 playback()
}
$('.deck .prev').onclick=()=>selectScene(-1)
$('.deck .next').onclick=()=>selectScene(1)
$('#playback').onclick=()=>{playing=!playing;playback()}
new IntersectionObserver(([entry])=>{visible=entry.isIntersecting;playback()}).observe(hero)
document.addEventListener('visibilitychange',playback)
playback()

const hamburger=$('#hamburger')
function menu(open){
 $('#navigation').classList.toggle('open',open)
 hamburger.setAttribute('aria-expanded',open)
}
hamburger.onclick=()=>menu(hamburger.getAttribute('aria-expanded')!=='true')
$('nav').onclick=()=>menu(false)
document.addEventListener('click',e=>{if(!e.target.closest('header'))menu(false)})

const cars=[
 ['vesper','Red','5.2 L V10',782,360,396],
 ['caldera','Blue','6.3 L V8',694,342,378],
 ['zenith','Orange','3.8 L V6 hybrid',1016,390,432]
]
const tabs=all('.cars button')
tabs.forEach((tab,i)=>tab.onclick=()=>{
 tabs.forEach(b=>b.setAttribute('aria-pressed',b===tab))
 const [file,paint,engine,hp,top,nitro]=cars[i]
 $('#car').src='assets/'+file+'.webp'
 $('#car').alt=paint+' '+tab.textContent
 $('.vehicle h2').textContent=tab.textContent
 $('.vehicle p').textContent=engine+' · All-wheel drive'
 all('.specs dd').forEach((d,j)=>d.textContent=[hp+' hp',top+' km/h',nitro+' km/h'][j])
})
let index=0
const gallery=all('.grid button')
function showImage(i){
 index=(i+gallery.length)%gallery.length
 const image=gallery[index].querySelector('img')
 $('dialog img').src=image.src
 $('dialog img').alt=image.alt
 $('.caption strong').textContent=image.alt
}
function openViewer(movie){
 video.hidden=!movie
 $('dialog img').hidden=movie
 all('.caption button').forEach(b=>b.hidden=movie)
 modal.showModal()
 playback()
}
all('.mode').forEach(b=>b.onclick=()=>{
 video.poster=b.querySelector('img').src
 video.src='assets/'+b.dataset.film+'.mp4'
 $('.caption strong').textContent=b.querySelector('b').textContent
 openViewer(true)
 video.play().catch(()=>{})
})
gallery.forEach((b,i)=>b.onclick=()=>{showImage(i);openViewer(false)})
$('.caption .prev').onclick=()=>showImage(index-1)
$('.caption .next').onclick=()=>showImage(index+1)
$('.close').onclick=()=>modal.close()
modal.onclick=e=>{if(e.target===modal)modal.close()}
modal.onclose=()=>{video.pause();video.removeAttribute('src');video.load();playback()}
document.addEventListener('keydown',e=>{
 if(e.key==='Escape')menu(false)
 const step=e.key==='ArrowRight'?1:e.key==='ArrowLeft'?-1:0
 if(!step)return
 if(modal.open){if(video.hidden)showImage(index+step)}
 else if(visible)selectScene(step)
})
