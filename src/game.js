import * as T from 'three'
import {precipitation,surfaceWater} from './precipitation.js'
import {skidMarks} from './skid.js'
import {crashEffects} from './sparks.js'
import {atmosphere} from './atmosphere.js'
import {highway} from './asphalt.js'
import {reflectionPass} from './reflections.js'
import {supercar} from './car.js'
import {city} from './city.js'
import {pi,mix,clamp} from './geometry.js'
import {visibility} from './visibility.js'
import {district,districtIndex,districts,local,circuit} from './route.js'
import {postprocess} from './post.js'
import {Race,difficulties,NITRO_RESTART} from './race.js'
import {createEconomy,roadTest} from './economy.js'
import {createShop} from './shop.js'
import {Mileage,METERS_PER_COIN} from './mileage.js'
import {Engine} from './audio.js'
import {rival,finishLine} from './rival.js'
import {Bot,botLevels} from './bot.js'
import {connect,makeCode,cleanCode,readHello,readState,configured,LENGTHS} from './versus.js'
import {traffic} from './traffic.js'
import {env} from './weather.js'
import {Pursuit,escapeAt,requiredLead} from './pursuit.js'
import {lineAt,nowPlaying} from './lyrics.js'
import {lyricSky,lyricFonts,lyricStyles} from './lyricsky.js'
import {fleet,swatches,alloys,calipers,finishes,rims,roofs,spoilers,restoreBuilds,plateText} from './catalogue.js'

const $=id=>document.getElementById(id)
const desktop=window.astraDesktop===true && typeof window.ipc?.postMessage==='function'
const renderer=new T.WebGLRenderer({canvas:$('track'),powerPreference:'high-performance',alpha:false})
renderer.shadowMap.enabled=true
renderer.shadowMap.type=T.PCFSoftShadowMap
const scene=new T.Scene(),camera=new T.PerspectiveCamera(39,innerWidth/innerHeight,.07,640)
camera.layers.enable(2)
const viewFilter=scene.userData.view=visibility()
const climate=atmosphere(scene,renderer)
const surface=highway(scene),cityStep=city(scene),player=supercar()
const reflection=reflectionPass(renderer,scene,player.car,surface.road),showTraffic=traffic(scene)
const post=postprocess(renderer),race=new Race()
const precip=precipitation(scene)
const opponent=rival(scene),showFinish=finishLine(scene)
const wallet=createEconomy(read,save),trails=new Mileage()
// Pool two moving lights at the nearest lamp pair to put highlights across the paint.
const lampLights=[-1,1].map(s=>{
 const l=new T.PointLight(0xffcc99,0,22,2)
 l.position.set(8.88*s,8.39,0)
 scene.add(l)
 return l
})
scene.add(player.car)

function read(key,fallback){
 try{return JSON.parse(localStorage.getItem('astra.'+key))??fallback}catch{return fallback}
}
function save(key,n){
 try{localStorage.setItem('astra.'+key,JSON.stringify(n))}catch{}
}
const config={quality:read('quality',2),view:read('view',0),blur:read('blur',true),shake:read('shake',true),
 light:read('light','sunset'),weather:read('weather','dry')}
if(![0,1,2].includes(config.quality))config.quality=2
if(![0,1,2].includes(config.view))config.view=0
if(!['sunset','blue','night','day'].includes(config.light))config.light='sunset'
if(!['dry','wet','rain'].includes(config.weather))config.weather='dry'
config.reflections=config.quality
const lyricColors=['#87f5ff','#ff2f6d','#ff253f','#ffb347','#b26bff','#ffffff']
const lyric={on:false,style:'aurora',font:'barlow',color:lyricColors[0],size:1,height:.7,offset:0,...read('lyrics',{})}
if(typeof lyric.on!=='boolean')lyric.on=false
if(!lyricStyles[lyric.style])lyric.style='neon'
if(!lyricFonts[lyric.font])lyric.font='barlow'
if(!/^#[0-9a-f]{6}$/i.test(lyric.color))lyric.color=lyricColors[0]
lyric.size=clamp(+lyric.size||1,.6,1.4);lyric.height=clamp(+lyric.height||0);lyric.offset=clamp(+lyric.offset||0,-3,3)
let carId=read('car',0)
if(!Number.isInteger(carId)||!fleet[carId]){
 carId=0
 save('car',carId)
}
const builds=restoreBuilds(read('builds',[]))
const engine=new Engine(read('sound',true),clamp(+read('volume',.8)||0))
const levels=Object.keys(difficulties)
let level=read('difficulty','normal')
if(!levels.includes(level))level='normal'
// The original record belongs to Normal.
const modes=['highway','drift','pursuit']
let selectedMode=read('mode','highway')
if(!modes.includes(selectedMode))selectedMode='highway'
let drift=selectedMode==='drift',chase=null
function selectMode(id){
 selectedMode=id;drift=id==='drift'
 chooseLevel(level)
}
const scoreKey=id=>selectedMode==='pursuit'?'best.pursuit.'+id:drift?'best.drift.'+id:id==='normal'?'best':'best.'+id
const records={}
let best=0,oldBest=0
const fmt=n=>Math.floor(n).toString().padStart(6,'0')
let mode='menu',dialog='',clock=0,wreckTime=0,boostLevel=0,followX=0,shake=0,lastNotice=0
const held=new Set()
const keys={gas:false,brake:false,left:false,right:false,nitro:false}
const hud={score:$('score').querySelector('strong'),best:$('score').querySelector('b'),gear:document.querySelector('.gear'),
 tank:$('nitro').querySelector('.tank i'),amount:$('nitro').querySelector('b'),streak:$('streak').querySelector('i'),record:$('record').querySelector('b')}
const fx=crashEffects(scene)
const impactPoint=new T.Vector3(),impactDir=new T.Vector3()
const marks=skidMarks(scene)
const sky=lyricSky(scene),song=nowPlaying(lyricUI)
// The desktop app pushes the song Windows reports as playing (Spotify first).
// A Windows poll can still be in flight when lyrics are switched off.
window.astraNowPlaying=data=>{if(lyric.on)song.feed(data)}
let frameDt=0,lastPauseDraw=0,previewTime=0
function lyricsFrame(){
 const preview=dialog==='lyrics'
 let line=null
 if(lyric.on&&song.lines.length){
  const l=lineAt(song.lines,song.time()+lyric.offset)
  if(l)line={key:song.song.key+'#'+l.index,text:l.text,progress:l.progress}
 }
 if(preview&&!line){
  previewTime+=frameDt
  const samples=['Last light on Horizon Bridge','Chasing the skyline','City lights in the rain']
  const index=Math.floor(previewTime/4)%samples.length
  line={key:'preview'+index,text:samples[index],progress:clamp((previewTime%4-.25)/3.15)}
 }else previewTime=0
 const show=lyric.on&&mode!=='garage'&&mode!=='shop'?1:0
 sky.update(frameDt,line,preview?1:show*(1-env.tunnel.value)*(1-.45*env.rain.value),camera,preview)
}
function lyricUI(){
 const s=song.song,name=s?'“'+s.title+'” by '+s.artist:''
 $('lyricsState').textContent=lyric.on?'On':'Off'
 $('lyricStatus').textContent=!desktop?'Preview the style here. Open ASTRA.exe to sync lyrics with Spotify.'
  :!lyric.on?'Shows the lyrics of the song playing in Spotify, synced in the sky. Song names are looked up on lrclib.net.'
  :{nothing:'Play a song in Spotify.',off:'Play a song in Spotify.',searching:'Finding lyrics for '+name+'…',synced:'Now playing '+name+'.',
   unsynced:name+' has lyrics, but no timings to sync them.',instrumental:name+' is instrumental.',missing:'No lyrics found for '+name+'.',
   offline:'Couldn’t reach lrclib.net. Check your connection.'}[song.status]
 $('lyricOn').checked=lyric.on
 $('lyricStyle').value=lyric.style
 $('lyricFont').value=lyric.font
 $('lyricColor').value=lyric.color
 for(const b of $('lyricColors').querySelectorAll('button'))b.setAttribute('aria-pressed',String(b.dataset.color===lyric.color))
 $('lyricSize').value=Math.round(lyric.size*100);$('lyricSizeValue').textContent=Math.round(lyric.size*100)+'%'
 $('lyricHeight').value=Math.round(lyric.height*100);$('lyricHeightValue').textContent=Math.round(lyric.height*100)+'%'
 $('lyricOffset').value=Math.round(lyric.offset*10)
 $('lyricOffsetValue').textContent=(lyric.offset>0?'+':'')+lyric.offset.toFixed(1)+' s'
}
function setLyric(change){
 Object.assign(lyric,change)
 save('lyrics',lyric)
 sky.setLook(lyric)
 if('on' in change&&desktop)window.ipc.postMessage(lyric.on?'media:on':'media:off')
 if(change.on===false)song.feed(null)
 lyricUI()
}
const introDuration=1.9
let grindClock=0,wreckSide=1,intro=introDuration
const chaseQ=new T.Quaternion(),introAt=new T.Vector3()
// Dent the car where it was struck and throw sparks and debris back out of the contact.
function impact(contact){
 if(!contact)return
 impactPoint.set(race.x+contact.x,.5,contact.z)
 impactDir.set(contact.nx,0,contact.nz).normalize()
 const amount=clamp(contact.force/18,.25,2)
 const part=player.damage(impactPoint,impactDir,amount)
 const out=impactDir.clone()
 fx.burst(impactPoint,out,contact.force,player.paint)
 if(part)fx.throwPart(part,out,contact.force)
 shake=Math.max(shake,Math.min(.16,.03+amount*.06))
}
// Grinding along the barrier: a stream of sparks and the flank slowly scuffed in.
function scrape(dt){
 if(!race.scrape||race.v<2||dt<=0)return
 const side=race.scrape,[w]=race.footprint()
 impactPoint.set(race.x+side*w,.42,0)
 impactDir.set(-side,0,0)
 fx.grind(impactPoint,impactDir,Math.ceil(dt*(125+race.v*9)))
 grindClock+=dt
 if(grindClock>.18){grindClock=0;player.damage(impactPoint,impactDir.set(-side,0,0),.12)}
}
function resize(){
 lastPauseDraw=0
 config.reflections=config.quality
 cityStep.detail(config.quality)
 climate.shadows([1024,1536,2048][config.quality])
 camera.aspect=Math.max(1,innerWidth)/Math.max(1,innerHeight)
 post.resize(Math.max(1,innerWidth),Math.max(1,innerHeight),config.quality,config)
 camera.updateProjectionMatrix()
}
function soundIcon(){
 $('sound').classList.toggle('muted',!engine.enabled)
 $('sound').setAttribute('aria-pressed',String(engine.enabled))
 $('sounds').checked=engine.enabled
 $('volume').value=Math.round(engine.volume*100)
 $('volumeValue').textContent=Math.round(engine.volume*100)+'%'
}
function toggleAudio(){engine.toggle();save('sound',engine.enabled);soundIcon()}
function menuUI(){
 lastPauseDraw=0
 const home=mode==='menu',open=!!dialog,garage=mode==='garage'
 const shopping=mode==='shop'
 $('balance').textContent=wallet.balance.toLocaleString('en-US')
 $('shopOpen').hidden=!home&&!garage
 $('garage').hidden=!garage||open
 $('shading').hidden=!home
 document.querySelector('footer').hidden=!home
 $('record').hidden=!home
 $('menu').hidden=!home
 $('menu').inert=open
 $('pause').hidden=home||garage
 $('exitApp').hidden=!desktop||!home
 document.querySelector('nav').hidden=open||shopping||mode==='wreck'
 $('pursuitHud').hidden=!chase||mode!=='drive'
 $('hud').classList.toggle('pursuing',!!chase)
 $('hud').hidden=shopping||home||garage||mode==='over'||mode==='wreck'
 $('overlay').hidden=!open
 $('overlay').classList.toggle('finish',dialog==='over')
 $('overlay').classList.toggle('preview',dialog==='lyrics')
 hud.record.textContent=fmt(best)
 if(!open)return
 const pause=dialog==='pause',over=dialog==='over'
 $('kicker').textContent=over?district(race.finishDistance).name+'  ·  '+fleet[carId].name+'  ·  '+difficulties[level].name:'ASTRA  ·  '+difficulties[level].name
 if(chase)$('kicker').textContent='Police Pursuit  ·  Heat '+chase.heat+'  ·  '+difficulties[level].name
 if(drift)$('kicker').textContent='Drift Mode  ·  '+difficulties[level].name+(over?'  ·  '+district(race.finishDistance).name:'')
 $('title').textContent=$('title').dataset.text={pause:'Paused',controls:'Controls',settings:'Settings',lyrics:'Lyrics',over:chase?.result||'Wrecked',versus:'1v1 Race',result:'Finish'}[dialog]
 if(dialog==='versus')$('kicker').textContent='Bot or friend'
 if(dialog==='result')$('kicker').textContent='Race  ·  '+versus.length/1000+' km'
 if(dialog==='lyrics')$('kicker').textContent='Sky preview'
 $('keys').hidden=dialog!=='controls'
 $('options').hidden=dialog!=='settings'
 $('lyricOptions').hidden=dialog!=='lyrics'
 $('results').hidden=!over
 $('pauseOptions').hidden=!pause
 const online=dialog==='versus'||dialog==='result'
 $('versusPanel').hidden=!online
 $('close').hidden=over||dialog==='result'
 $('quit').hidden=!pause&&!over&&dialog!=='result'
 $('ok').hidden=dialog==='versus'
 $('ok').disabled=false
 $('ok').innerHTML=pause?'Resume':over?'Race again <kbd>Enter</kbd>':'Done'
 $('toGarage').innerHTML='Garage <kbd>G</kbd>'
 $('quit').innerHTML=over||dialog==='result'?'Main menu <kbd>Esc</kbd>':'Main Menu'
 if(online)versusUI()
 if(pause){
  $('pausePlace').textContent=district(race.distance).name
  $('pauseDistance').textContent=(race.distance/1000).toFixed(2)+' km'
  $('pauseScore').textContent=fmt(race.points)+' pts'
  $('pauseCoins').textContent=trails.earned+' coins'
 }
 if(over){
  const r=race,points=r.points,fresh=best>oldBest
  $('banked').textContent='+'+trails.earned+' earned'
  $('bankTotal').textContent=wallet.balance.toLocaleString('en-US')+' total'
  countUp($('final'),points)
  // Show the base score and both types of bonus separately.
  const dist=points-r.bonus,regular=r.passes-r.near,pass=100*regular,near=r.bonus-pass
  const rank=points>=15000?'S':points>=7000?'A':points>=3000?'B':points>=1000?'C':'D'
  $('rank').textContent=$('rank').dataset.rank=rank
  $('bestLabel').textContent=fresh?'New personal best':'Personal best'
  $('bestLabel').classList.toggle('plaque',fresh)
  $('bestValue').textContent=fresh?(oldBest?'+'+fmt(points-oldBest):''):fmt(best)
  const ref=Math.max(points,oldBest,1)
  $('bestFill').parentNode.style.cssText='--fill:'+(points/ref*100).toFixed(1)+'%;--mark:'+(oldBest/ref*100).toFixed(1)+'%'
  $('bestMark').hidden=!oldBest
  const labels=drift?['Drift distance','Drift passes','Tight passes']:['Distance','Regular passes','Near misses']
  labels.forEach((text,i)=>$('row'+i).textContent=text)
  $('length').textContent=drift?Math.floor(r.slideMetres)+' m':(r.finishDistance/1000).toFixed(2)+' km'
  $('passed').textContent='×'+(drift?r.driftPasses:regular)
  $('miss').textContent='×'+r.near
  $('distPts').textContent=dist
  $('passPts').textContent=drift?r.bonus-r.precision:pass
  $('missPts').textContent=drift?r.precision:near
  $('peak').textContent=Math.round(r.peak*3.6)+' km/h'
  const t=Math.floor(r.survived)
  $('time').textContent=Math.floor(t/60)+':'+String(t%60).padStart(2,'0')
  $('combo').textContent=r.bestCombo?'×'+r.bestCombo:'—'
 }
}
function countUp(el,to){
 if(matchMedia('(prefers-reduced-motion: reduce)').matches){el.textContent=fmt(to);return}
 let t0
 const tick=now=>{
  if(dialog!=='over')return
  t0??=now
  const k=clamp((now-t0)/950)
  el.textContent=fmt(to*(1-(1-k)**3))
  if(k<1&&dialog==='over')requestAnimationFrame(tick)
 }
 el.textContent=fmt(0)
 requestAnimationFrame(tick)
}
function open(name){
 if(mode==='wreck'||mode==='over')return
 held.clear()
 if(mode==='drive'&&(!versus||versus.bot)){mode='paused';pausedAt=performance.now()}
 dialog=name
 engine.update(false)
 menuUI()
}
function back(){
 if(dialog==='lyrics'){dialog='settings';return menuUI()}
 if(dialog==='versus'){leaveVersus();dialog='';return menuUI()}
 if(dialog==='result')return home()
 if(mode==='over')return home()
 if(mode==='paused'&&dialog!=='pause')dialog='pause'
 else{
  if(mode==='paused'){
   mode='drive'
   // A paused bot race resumes where it stopped: move the shared start time on by the pause.
   if(versus?.bot)versus.startAt+=performance.now()-pausedAt
  }
  dialog=''
 }
 menuUI()
}
function chooseLevel(id){
 level=id
 const key=scoreKey(id)
 best=records[key]??=read(key,0)
 const pursuit=selectedMode==='pursuit'
 const name=pursuit?'Pursuit':drift?'Drift':'Highway'
 save('mode',selectedMode)
 for(const b of $('modes').querySelectorAll('button'))b.setAttribute('aria-pressed',String(b.dataset.mode===selectedMode))
 $('handbrake').hidden=!drift
 $('rules').textContent=pursuit?
  'Drive 3 km and build an 80 m lead to escape. Near misses slow the pursuing unit. If it stays within 7 m for 3 seconds, you’re busted. Watch for marked patrols ahead.':drift?
  'Steer above 72 km/h to slide. Tap Space for more angle and countersteer to recover. Drift within 2.4 m of traffic to chain passes within '+difficulties[id].combo+' s.':
  'Pass close above 105 km/h to earn a near miss. Chain them within '+difficulties[id].combo+' seconds to multiply your bonus and refill nitro.'
 $('coinRules').textContent='You earn a coin every '+METERS_PER_COIN+' m you drive, banked as you go. Press U in the menu or garage to upgrade your car.'
 $('hud').classList.toggle('drift',drift)
 $('trafficLevel').textContent={easy:'Light',normal:'Regular',hard:'Dense'}[id]+' traffic'
 $('chainWindow').textContent=pursuit?'3 km · Escape with an 80 m lead':difficulties[id].combo+' s combo window'
 save('difficulty',id)
 for(const b of $('difficulty').querySelectorAll('button'))b.setAttribute('aria-pressed',String(b.dataset.level===id))
 $('record').querySelector('small').textContent=name+' · '+difficulties[id].name+' · Best'
 $('scoreMode').textContent=(pursuit?'Pursuit · ':drift?'Drift · ':'Score · ')+difficulties[id].name
 hud.record.textContent=fmt(best)
}
function record(){
 if(versus)return
 if(race.points>best){records[scoreKey(level)]=best=race.points;save(scoreKey(level),best)}
}
function home(){
 record()
 chase=null
 leaveVersus()
 hud.best.previousSibling.nodeValue='Best '
 chooseLevel(level)
 held.clear()
 mode='menu';dialog=''
 engine.stop()
 fx.clear();marks.clear();player.repair()
 race.reset(level,drift)
 viewFilter.update(camera,false)
 climate.update(0,clock,config.light,config.weather,true)
 surface.road.geometry.setDrawRange(0,Infinity)
 cityStep(0);surface.update(0,{...race,traffic:[]},0);showTraffic([],0)
 reflection.refresh()
 lampLights.forEach(l=>l.intensity=0)
 player.car.position.set(0,0,0);player.car.rotation.set(0,0,0)
 player.shell.rotation.set(0,0,0);player.shell.position.y=0
 player.update(0,0,0,false,false,0)
 menuUI()
}
function begin(){
 record()
 engine.init()
 const fresh=mode==='menu'||mode==='garage'
 engine.event(fresh?'start':'retry',race.car.spec.cylinders)
 // From the menu, open on the car and swing in behind it; quick restarts skip this.
 intro=fresh&&config.view!==2?0:introDuration
 trails.reset()
 $('runCoins').textContent='0'
 oldBest=best
 mode='drive';dialog=''
 race.reset(level,drift)
 chase=selectedMode==='pursuit'?new Pursuit(race,level):null
 followX=0;boostLevel=0;shake=0;wreckTime=0;lastNotice=-1;accumulator=0
 fx.clear();marks.clear();player.repair()
 $('driftMeter').hidden=true
 $('points').hidden=true
 $('hint').hidden=false
 if(fresh){
  award(chase?'Lose the patrol':'GO')
  shake=.09
 }
 menuUI()
}
function award(text,multiplier){
 const n=$('points')
 n.textContent=text
 if(multiplier>1){
  const mult=document.createElement('strong');mult.textContent='×'+multiplier;n.append(mult)
 }
 lastNotice=clock
 n.hidden=false
 replay(n,'pop')
}
function event(type,a,b,c){
 engine.event(type,a,b)
 if(type==='crash'){
  grindClock=0
  wreckSide=Math.abs(race.x)>1?-Math.sign(race.x):race.impactSide
  player.car.position.x=race.x
  impact(b)
  // Online you are back on the road in seconds, so keep the keys that are still held.
  mode='wreck';wreckTime=0;if(!versus)held.clear()
  record()
  engine.update(false)
  menuUI()
 }
 if(type==='driftPass'||type==='near'||type==='overtake')replay(hud.score,'bump')
 if(type==='near'||type==='driftPass')replay($('hud'),'flash')
 if(type==='driftPass'||type==='near'||type==='overtake'&&clock-lastNotice>.93){
  const label=type==='driftPass'?(c?'Tight drift':'Drift pass'):type==='near'?'Near miss':'Overtake'
  award(label+'  +'+a,b)
 }
 if(type==='bump'){shake=Math.max(shake,Math.min(.08,.02+b*.004));impact(c)}
 if(type==='shift'){
  shake=.013
  replay(hud.gear,'shift')
  if(b&&keys.gas)player.backfire()
 }
}
// Race a friend: lobby, countdown, a race clock shared through the wall clock, live rival and results.
let versus=null,raceLength=read('raceLength',5000),botLevel=read('botLevel','normal'),touchAt=0,resultTick=0,pausedAt=0
if(!LENGTHS.includes(raceLength))raceLength=5000
if(!botLevels[botLevel])botLevel='normal'
const raceTime=t=>Math.floor(t/60)+':'+(t%60).toFixed(2).padStart(5,'0')
const newSeed=()=>crypto.getRandomValues(new Uint32Array(1))[0]||1
const rivalName=()=>versus?.bot?botLevels[versus.level].name+' bot':fleet[versus?.them?.car??0].name
function versusStatus(text){$('versusStatus').textContent=text;$('versusStatus').hidden=!text}
function versusUI(){
 const v=versus,done=dialog==='result'
 $('versusSetup').hidden=!!v||done
 $('raceCode').hidden=!v||v.role!=='host'||v.phase!=='lobby'||done
 $('raceResult').hidden=!done
 for(const b of $('raceLength').querySelectorAll('button'))b.setAttribute('aria-pressed',String(+b.dataset.length===raceLength))
 for(const b of $('botLevel').querySelectorAll('button'))b.setAttribute('aria-pressed',String(b.dataset.bot===botLevel))
 $('hostRace').disabled=$('joinRace').disabled=!configured()
 if(v)$('codeText').textContent=v.code
 if(done)resultUI()
}
function openVersus(){
 if(mode!=='menu'||dialog)return
 dialog='versus';held.clear()
 versusStatus(configured()?'':'Racing a friend online needs the race server. See server/README.md to set it up.')
 menuUI()
}
function joinVersus(code,host){
 if(!configured()||!host&&code.length<4)return
 leaveVersus()
 versus={code,role:host?'host':'guest',phase:'lobby',length:host?raceLength:0,seed:host?newSeed():0,
  them:null,mine:0,theirs:0,again:false,theyAgain:false,left:false,sent:0,o:null}
 versus.net=connect(code,!host,onNet)
 versusStatus('Connecting…')
 versusUI()
}
// A bot race runs entirely here: same shared traffic and finish, with a computer driver in the other lane.
function raceBot(){
 if(mode!=='menu')return
 leaveVersus()
 const car=(carId+1)%fleet.length
 versus={code:'',role:'host',bot:true,level:botLevel,phase:'lobby',length:raceLength,seed:newSeed(),them:{car,build:fleet[car].factory},
  mine:0,theirs:0,again:false,theyAgain:false,left:false,sent:0,o:null,net:{send(){},close(){},rtt:0}}
 opponent.configure(car,fleet[car].factory)
 countdown(3000)
}
function leaveVersus(){
 if(!versus)return
 versus.net.close();versus=null
 opponent.clear();showFinish(1e9)
}
function hello(){
 const m={t:'hello',car:carId,build:builds[carId]}
 if(versus.role==='host')Object.assign(m,{length:versus.length,seed:versus.seed})
 versus.net.send(m)
}
function onNet(m){
 const v=versus
 if(!v)return
 const lag=n=>clamp(typeof n==='number'?n:0,0,8000)-v.net.rtt/2
 switch(m.t){
  case 'joined':
   versusStatus(v.role==='host'?'Send this code to your friend. The race starts when they join.':'Joined. Waiting for the host…')
   if(m.peer)hello()
   break
  case 'peer':
   if(m.here){v.left=false;hello();break}
   v.left=true
   if(v.phase==='lobby'){v.them=null;versusStatus('Your friend left. Waiting for them to come back…')}
   else{award(rivalName()+' left');resultUI()}
   break
  case 'nobody':v.refused='No race with that code. Check it with your friend.';break
  case 'full':v.refused='That race already has two players.';break
  case 'closed':
   if(v.phase==='lobby'){
    versus=null;versusUI()
    versusStatus(v.refused||'Couldn’t reach the race server. Check your connection and try again.')
   }else{v.left=true;award('Connection lost');resultUI()}
   break
  case 'hello':{
   const h=readHello(m)
   v.them=h
   opponent.configure(h.car,h.build)
   if(v.role==='host'){
    // Both cars are known: count down. The guest starts half a round trip after it hears this.
    v.net.send({t:'go',in:3500});countdown(3500)
   }else if(h.length&&h.seed){
    v.length=h.length;v.seed=h.seed
    versusStatus('Racing '+rivalName()+' over '+v.length/1000+' km. Get ready…')
   }
   break}
  case 'go':if(v.role==='guest'&&v.them&&v.seed)countdown(lag(m.in));break
  case 'rematch':
   if(v.role==='guest'&&Number.isInteger(m.seed)&&m.seed>0&&m.seed<2**32){v.seed=m.seed;countdown(lag(m.in))}
   break
  case 's':if(v.phase!=='lobby')opponent.feed(readState(m),performance.now());break
  case 'fin':
   if(typeof m.time==='number'&&m.time>0&&v.phase==='racing'&&!v.theirs){
    v.theirs=m.time
    if(!v.mine)award(rivalName()+' finished')
    resultUI()
   }
   break
  case 'again':v.theyAgain=true;rematch();resultUI();break
 }
}
function countdown(ms){
 chase=null
 const v=versus
 Object.assign(v,{phase:'countdown',startAt:performance.now()+Math.max(0,ms),mine:0,theirs:0,again:false,theyAgain:false,shown:4,resultAt:0,o:null})
 engine.init();engine.event('start',race.car.spec.cylinders)
 intro=config.view!==2?0:introDuration
 trails.reset();$('runCoins').textContent='0'
 mode='drive';dialog=''
 race.reset('normal',false,{seed:v.seed,length:v.length,x:(v.role==='host'?-1:1)*3.84})
 if(v.bot){v.bot=new Bot(v.level,{seed:v.seed,length:v.length,x:3.84},wallet.spec(carId));opponent.feed(v.bot.state(),performance.now())}
 followX=0;boostLevel=0;shake=0;wreckTime=0;lastNotice=-1;accumulator=0
 fx.clear();marks.clear();player.repair()
 $('driftMeter').hidden=true;$('points').hidden=true;$('hint').hidden=true
 $('hud').classList.remove('drift')
 $('scoreMode').textContent='Race · '+v.length/1000+' km'
 hud.best.previousSibling.nodeValue='Gap '
 menuUI()
}
function askRematch(){
 const v=versus
 if(!v||v.left||v.again)return
 if(v.bot){v.seed=newSeed();return countdown(3000)}
 v.again=true;v.net.send({t:'again'})
 rematch();resultUI()
}
function rematch(){
 const v=versus
 if(!v||v.role!=='host'||!v.again||!v.theyAgain||v.left)return
 v.seed=newSeed()
 v.net.send({t:'rematch',seed:v.seed,in:3500});countdown(3500)
}
// Who is ahead: finish times first, then distance down the road.
function place(){
 const v=versus
 if(v.mine)return v.theirs&&v.theirs<v.mine?2:1
 if(v.theirs)return 2
 return v.o&&v.o.d>race.distance?2:1
}
function resultUI(){
 const v=versus
 if(!v||dialog!=='result')return
 const won=place()===1
 $('place').textContent=won?'1st':'2nd'
 $('place').classList.toggle('won',won)
 $('placeNote').textContent=won?v.left&&!v.theirs?rivalName()+' left':'You win':rivalName()+' wins'
 const rows=[['You · '+fleet[carId].name,raceTime(v.mine),true],
  [rivalName(),v.theirs?raceTime(v.theirs):v.left?'Left the race':v.o?Math.max(0,(v.length-v.o.d)/1000).toFixed(2)+' km to go':'Racing',false]]
 if(v.theirs&&v.theirs<v.mine)rows.reverse()
 $('raceTimes').replaceChildren(...rows.map(([name,time,me])=>{
  const li=document.createElement('li'),a=document.createElement('span'),b=document.createElement('b')
  a.textContent=name;b.textContent=time;li.className=me?'me':'';li.append(a,b);return li
 }))
 $('ok').textContent=v.left?'Rival gone':v.again?'Waiting for '+rivalName():'Rematch'
 $('ok').disabled=v.left||v.again
 versusStatus(v.theyAgain&&!v.again?rivalName()+' wants a rematch.':'')
}
// Side by side, each game moves its own car by half the overlap, so together they separate.
function touch(o){
 if(race.crashed||race.ghost||o.ghost||o.crashed)return
 const me=race.car.spec,them=fleet[versus.them?.car??0]
 const dx=o.x-race.x,pz=(me.length+them.length)*.46-Math.abs(o.z),px=(me.width+them.width)*.47-Math.abs(dx)
 if(pz<=0||px<=0)return
 const s=Math.sign(dx)||1,hw=me.width*.5,hl=me.length*.5
 let contact
 if(px<pz){
  race.x-=s*px*.5;race.heading-=s*.04
  if(versus.bot)versus.bot.race.x+=s*px*.5
  contact={x:s*hw,z:clamp(o.z,-hl,hl),nx:-s,nz:0,force:Math.abs(race.vx)+2}
 }else{
  // Nose to tail: the car behind is held to the speed of the one in front.
  const ahead=o.z<0
  race.distance+=(ahead?-pz:pz)*.5
  if(versus.bot){const b=versus.bot.race;b.distance-=(ahead?-pz:pz)*.5;b.v=ahead?Math.max(b.v,race.v):Math.min(b.v,race.v)}
  contact={x:clamp(dx,-hw,hw),z:ahead?-hl:hl,nx:0,nz:ahead?1:-1,force:Math.abs(race.v-o.v)}
  race.v=ahead?Math.min(race.v,o.v):Math.max(race.v,o.v)
 }
 if(clock-touchAt>.4&&contact.force>1.5){touchAt=clock;event('bump',dx,contact.force,contact)}
}
function versusFrame(wall,step){
 const v=versus
 if(v.bot&&v.phase==='racing'&&mode!=='paused'){
  v.bot.advance((wall-v.startAt)/1000)
  opponent.feed(v.bot.state(),wall)
  if(v.bot.race.finished&&!v.theirs){v.theirs=v.bot.race.finished;if(!v.mine)award(rivalName()+' finished');resultUI()}
 }
 if(v.phase!=='lobby'){
  v.o=opponent.update(step,wall,race.distance,clock)
  if(v.o&&mode==='drive'&&v.phase==='racing')touch(v.o)
 }
 showFinish(race.distance-v.length)
 if(v.phase==='racing'&&wall-v.sent>=50){
  v.sent=wall
  const f=n=>Math.round(n*1000)/1000
  v.net.send({t:'s',d:f(race.distance),x:f(race.x),v:f(race.v),h:f(player.car.rotation.y),r:f(player.shell.rotation.z),p:f(player.shell.rotation.x),
   st:f(race.steer),b:race.boost,k:race.braking,g:race.ghost>0&&race.ghost<9,c:race.crashed})
 }
 if(v.resultAt&&wall>=v.resultAt&&!dialog){v.resultAt=0;held.clear();dialog='result';menuUI()}
 if(dialog==='result'&&wall-resultTick>500){resultTick=wall;resultUI()}
}
let currentSector=-1
// Replacing even identical text nodes invalidates layout in the driving HUD.
function hudText(el,value){
 if(el.textContent!==value)el.textContent=value
}
function driveUI(){
 if(chase){
  const alert=chase.capture>0
  hudText($('heat'),'Heat '+chase.heat+' / 5')
  hudText($('lead'),alert?'Busted in '+Math.max(0,3-chase.capture).toFixed(1)+' s':Math.floor(chase.gap)+' m lead')
  $('pursuitHud').classList.toggle('danger',alert)
  $('leadBar').style.transform='scaleX('+clamp(alert?1-chase.capture/3:chase.gap/requiredLead)+')'
  const left=Math.ceil(escapeAt-race.distance)
  hudText($('escapeGoal'),alert?'Boost to break contact':left>0?left+' m left  /  Need '+requiredLead+' m lead':'Build an '+requiredLead+' m lead')
 }
 if(!$('points').hidden&&clock-lastNotice>=1.2)$('points').hidden=true
 const sector=districtIndex(race.distance),start=districts[sector]
 if(sector!==currentSector){
  currentSector=sector
  $('district').textContent=start.name
  $('route').textContent=start.route
  $('avenue').textContent=start.road
 }
 const length=(districts[sector+1]?.at??circuit)-start.at
 $('sectorProgress').style.transform='scaleX('+((local(race.distance)-start.at)/length)+')'
 if(versus){
  // Online: place instead of score, and the gap to the rival instead of the record.
  const o=versus.o
  hudText(hud.score,place()===1?'1ST':'2ND')
  const gap=o?Math.round(race.distance-o.d):0
  hudText(hud.best,o?(gap>0?'+':gap<0?'−':'')+Math.abs(gap)+' M':'—')
 }else{
  hudText(hud.score,fmt(race.points))
  hudText(hud.best,fmt(Math.max(best,race.points)))
 }
 hudText(hud.gear,race.v<.1?'N':String(race.gear))
 hudText($('km'),Math.round(race.v*3.6).toString().padStart(3,'0'))
 hudText($('distance'),versus?(Math.min(race.distance,versus.length)/1000).toFixed(2)+' / '+versus.length/1000+' KM':(race.distance/1000).toFixed(2)+' KM')
 $('speed').style.setProperty('--rpm',race.rpm)
 $('rev').classList.toggle('redline',race.rpm>.89)
 $('hud').classList.toggle('boost',race.boost)
 hud.tank.style.transform='scaleX('+race.nitro+')'
 const charging=race.nitroLock&&!race.boost
 if($('nitro').classList.contains('charging')!==charging){
  $('nitro').classList.toggle('charging',charging)
  $('nitro').querySelector('span').textContent=charging?'Boost at '+NITRO_RESTART*100+'%':'Nitro'
 }
 hudText(hud.amount,(charging?Math.floor:Math.round)(race.nitro*100)+'%')
 const streak=$('streak')
 streak.toggleAttribute('hidden',!race.combo)
 if(race.combo){
  const combo='×'+race.combo
  if(streak.dataset.combo!==combo)streak.dataset.combo=combo
  hudText($('chainTime'),(Math.ceil(race.comboLeft*10)/10).toFixed(1)+' s')
  hud.streak.style.transform='scaleX('+race.comboLeft/race.difficulty.combo+')'
 }
 const meter=$('driftMeter')
 meter.toggleAttribute('hidden',!drift||mode!=='drive'||race.v<14)
 if(!meter.hidden){
  const angle=Math.abs(race.slipAngle)
  hudText(meter.querySelector('b'),Math.round(angle*180/pi)+'°')
  meter.classList.toggle('sliding',race.drifting)
  hudText(meter.querySelector('span'),race.drifting?'Drifted  ·  '+Math.floor(race.slideMetres)+' m':race.v<20?'Reach 72 km/h':'Steer + Space to slide')
  meter.querySelector('i').style.transform='scaleX('+race.slipAngle/.64+')'
 }
 $('hint').toggleAttribute('hidden',!!chase||keys.gas||race.boost||race.v>14||mode!=='drive')
}
const parts=[['finish','Finish',finishes],['wheels','Rims',rims],['alloy','Rim colour',alloys.map(a=>a[0])],
 ['brake','Calipers',calipers.map(a=>a[0])],['roof','Roof',roofs],['wing','Spoiler',spoilers]]
const sprint=fleet.map((_,id)=>roadTest(wallet.spec(id),'acceleration'))
let spin=0,drag=0,dragging=null
function applyCar(){
 const spec=wallet.spec(carId)
 player.configure(carId,builds[carId]);race.setCar(carId,spec)
 $('rideName').textContent=spec.name
 $('rideSpec').textContent=spec.hp+' hp  ·  '+Math.round(spec.max*3.6)+' km/h'
 $('ride').style.setProperty('--paint',builds[carId].paint)
}
// Restart a CSS animation by toggling its class across a reflow.
function replay(el,name){el.classList.remove(name);void el.offsetWidth;el.classList.add(name)}
function customise(key,value){
 builds[carId][key]=value
 save('builds',builds);applyCar();garageUI()
}
function pickCar(step){
 carId=(carId+step+fleet.length)%fleet.length
 save('car',carId);applyCar();garageUI()
}
function buildGarage(){
 for(const [name,colour] of swatches){
  const b=document.createElement('button')
  b.style.background=colour;b.title=name;b.dataset.paint=colour
  b.setAttribute('aria-label',name)
  b.onclick=()=>customise('paint',colour)
  $('paints').append(b)
 }
 for(const [key,label,values] of parts){
  const row=document.createElement('p')
  row.innerHTML='<span>'+label+'</span><button aria-label="Previous '+label+'"><svg viewBox="0 0 24 24"><path d="m15 4-8 8 8 8" stroke-width="3"/></svg></button><b></b><button aria-label="Next '+label+'"><svg viewBox="0 0 24 24"><path d="m9 4 8 8-8 8" stroke-width="3"/></svg></button>'
  const [prev,next]=row.querySelectorAll('button')
  prev.onclick=()=>customise(key,(builds[carId][key]+values.length-1)%values.length)
  next.onclick=()=>customise(key,(builds[carId][key]+1)%values.length)
  row.dataset.key=key
  $('parts').append(row)
 }
 $('plate').oninput=({target:field})=>{
  const text=plateText(field.value)
  if(field.value!==text){
   const caret=plateText(field.value.slice(0,field.selectionStart)).length
   field.value=text;field.setSelectionRange(caret,caret)
  }
  customise('plate',text)
 }
 $('plate').onblur=({target:field})=>{
  const text=field.value.trim()||fleet[carId].factory.plate
  if(text!==field.value)customise('plate',text)
 }
 $('plate').onkeydown=e=>{if(e.code==='Enter'||e.code==='Escape')e.target.blur()}
 $('factory').onclick=()=>{builds[carId]={...fleet[carId].factory};save('builds',builds);applyCar();garageUI()}
 $('prevCar').onclick=()=>pickCar(-1)
 $('nextCar').onclick=()=>pickCar(1)
 $('garageOpen').onclick=()=>{mode='garage';dialog='';garageUI();menuUI()}
 $('garageBack').onclick=home
 $('garageRace').onclick=begin
 const canvas=$('track')
 canvas.addEventListener('pointerdown',e=>{
  if(mode!=='garage'&&mode!=='shop')return
  dragging=e.clientX
  canvas.setPointerCapture(e.pointerId)
 })
 canvas.addEventListener('pointermove',e=>{
  if(dragging===null)return
  const turn=(e.clientX-dragging)*.008
  if(mode==='shop')shopSpin-=turn
  else drag-=turn
  dragging=e.clientX
 })
 for(const key of ['pointerup','lostpointercapture','pointercancel'])canvas.addEventListener(key,()=>dragging=null)
}
function garageUI(){
 const spec=wallet.spec(carId),b=builds[carId]
 const bar=(id,x)=>$(id).style.width=Math.round(clamp(x)*100)+'%'
 $('series').textContent=spec.series+'  /  '+spec.class
 $('carName').textContent=spec.name
 $('carSpec').textContent=spec.engine+'  ·  '+spec.hp+' hp  ·  '+spec.drive
 $('statTop').textContent=Math.round(spec.max*3.6)+' km/h'
 $('statSprint').textContent=sprint[carId].toFixed(2)+' s'
 $('statGrip').textContent=Math.round(spec.handling*100)
 bar('barTop',(spec.max-72)/53);bar('barSprint',(5-sprint[carId])/3.2);bar('barGrip',(spec.handling-.78)/.51)
 $('paintName').textContent=swatches.find(s=>s[1]===b.paint)?.[0]??''
 $('paints').querySelectorAll('button').forEach(o=>o.setAttribute('aria-pressed',String(o.dataset.paint===b.paint)))
 for(const [key,,values] of parts)$('parts').querySelector('[data-key='+key+'] b').textContent=values[b[key]]
 if(document.activeElement!==$('plate'))$('plate').value=b.plate
}
let shopOrigin='menu',shopSpin=0
function exitShop(){
 shop.close()
 applyCar()
 mode=shopOrigin
 if(mode==='garage')garageUI()
 menuUI()
}
function enterShop(){
 if(mode==='over')home()
 if(dialog||!['garage','menu'].includes(mode))return
 shopOrigin=mode
 held.clear()
 shopSpin=-.74
 mode='shop'
 menuUI()
 engine.init()
 shop.open(carId)
}
function garageView(dt){
 const editing=document.activeElement===$('plate')
 if(!editing&&dragging===null){
  if(mode==='shop')shopSpin+=dt*.11
  else spin+=dt*.11
 }
 const aspect=camera.aspect,shop=mode==='shop',tall=shop?aspect<=4/3:aspect<=.8,a=shop?shopSpin:spin+drag
 // Screen spot for the car, in normalised device units, clear of the panel.
 const [cx,cy]=shop?(tall?[0,.64]:[-.46,.02]):tall?[0,.5]:aspect<1.34?[-.47,.02]:[-.33,.02]
 // Stay inside the barriers (about 9.9 m out) and widen the lens to fit 6.3 m of car.
 const span=shop?(tall?Math.min(1.8,.58/aspect):1.02):tall?2:aspect<1.34?1.02:1.3,r=8.6
 const focus=editing?2.3:r
 if(editing){
  // Square up to the actual rear plate, keeping the driver's chosen orbit on return.
  const rear=fleet[carId].length*.5
  camera.position.set(0,.6,rear+focus)
  camera.lookAt(0,.48,rear)
  const half=Math.max(.64,(tall?1.16:aspect<1.34?2.2:1.75)/aspect)
  fov(360/pi*Math.atan(half/focus))
  shiftLens(cx,cy)
 }else{
  const half=6.3/(span*aspect),fy=Math.max(30,Math.atan(half/r)*360/pi)
  const h=r*Math.tan(fy*pi/360)
  camera.position.set(Math.sin(a)*r,1.75,Math.cos(a)*r)
  const side=-cx*h*aspect
  camera.lookAt(Math.cos(a)*side,.6-cy*h,-Math.sin(a)*side)
  fov(fy)
 }
 climate.update(0,clock,config.light,config.weather,true)
 precip(race,config,true)
 lyricsFrame()
 reflection.update(camera,0,config.reflections)
 post.draw(scene,camera,0,0,0,clock,false,{focus,aperture:1.1})
}
function shiftLens(x,y){
 camera.projectionMatrix.elements[8]=-x
 camera.projectionMatrix.elements[9]=-y
 camera.projectionMatrixInverse.copy(camera.projectionMatrix).invert()
}
function fov(n){
 camera.fov=n
 camera.updateProjectionMatrix()
}
function showcase(){
 const a=camera.aspect,preview=dialog==='lyrics',beside=preview&&a>1.2
 const tall=a<=1.3334
 const y=tall?1.59:1.56,z=beside?9:tall?7.24:6.55
 const x=beside?-.58:-3.23+Math.sin(clock*.223)*.108
 const targetWidth=tall?1.12:Math.min(1.49,1.256+Math.max(0,a-1.88)*.293)
 const fy=beside?Math.max(.8,1.36/a):targetWidth/a
 fov(360/pi*Math.atan(fy*.5))
 const dx=beside?.2*fy*a-x/z:tall?.42:.282+(x+3.23)*-.144
 const pitch=beside?.101:tall?fy*.135-.038:-.052
 camera.position.set(x,y,z)
 camera.lookAt(x+dx,y+pitch,z-1)
 climate.update(0,clock,config.light,config.weather,true)
 precip(race,config,true)
 lyricsFrame()
 reflection.update(camera,0,config.reflections)
 post.draw(scene,camera,0,0,0,clock,false,{focus:5.55,aperture:preview?0:1.72})
}
function positionView(dt){
 const r=race,hit=r.crashed?clamp(wreckTime*2.2):0
 const v=r.v/100
 const rush=clamp((r.v-32)/66)*(1-hit)
 boostLevel=mix(boostLevel,r.boost?1:0,1-Math.exp(-dt*5.7))
 // Nose follows heading; while the body is still catching up, it points a little further into the turn.
 // Low speeds get a calmer swing so parking-pace steering doesn't pivot like a tank.
 const travel=Math.atan2(r.vx,Math.max(r.v,1))
 const yaw=r.driftMode?(r.crashed?0:r.bodyYaw):-(r.heading*.85+(r.heading-travel)*1.1)*(r.v+2)/(r.v+10)
 // Reuse the nearest pair of lights for the approaching patrol. This
 // keeps the shader's point-light count constant across all modes.
 for(let i=0;i<lampLights.length;i++){
  const l=lampLights[i],side=i?1:-1
  const proximity=chase?clamp(1-chase.gap/95):0
  if(proximity>0){
   l.position.set(r.x+side*2.4,1.74,5.3)
   l.color.set(i?0x1962ff:0xff1232)
   l.intensity=proximity**2*(33+31*side*Math.sin((r.elapsed+wreckTime)*12.57))
  }else{
   l.position.set(8.88*side,8.39,(r.distance+3)%32-16)
   l.color.set(0xffcc99)
   l.intensity=47*(1-(l.position.z/16)**4)
  }
 }
 player.car.position.x=r.x
 player.car.rotation.y=yaw+r.spin
 const bounce=r.crashed?r.severity*Math.exp(-wreckTime*3.9)*Math.sin(wreckTime*16):0
 player.shell.rotation.z=r.roll+r.impactSide*(bounce*.115+hit*.014)
 player.shell.rotation.x=r.pitch-bounce*(r.kick||0)*.105
 player.shell.position.y=v*(.007*Math.sin(r.distance*1.15)+.004*Math.sin(r.distance*1.853))
 player.update(dt*(r.crashed?.15:1),r.v,r.drifting?clamp(r.steer-r.slipAngle*3.4,-1,1):r.steer,r.braking,r.boost,clock)
 followX=mix(followX,r.x,1-Math.exp(-dt*6.5))
 const view=r.crashed&&config.view===2?0:config.view
 let camY=[1.76,2.95,1.245][view],camZ=[6.36,8.36,-.842][view]
 if(r.driftMode&&view!==2){camY+=.41;camZ+=.58}
 let pitch=[-.094,-.174,-.048][view]
 // Bring the chase camera closer to the asphalt as lane markings speed up.
 if(view!==2){camY-=rush*.21;camZ-=rush*.28}
 let angle=[50,49,62][view]+v*8+rush*6.5+boostLevel*4.5
 if(camera.aspect<1.46)angle+=Math.min(28,(1.46-camera.aspect)*31)
 fov(angle-hit*6)
 shake*=Math.exp(-dt*13)
 let rumble=config.shake?(rush*rush*.024+boostLevel*.009+shake+hit*(1-hit)*.424):0
 let cx=view===2?r.x:mix(r.x,followX,.62)
 cx+=rumble*(Math.random()-.5)
 camY+=rumble*(Math.random()-.5)+Math.sin(r.distance*.49)*v*.008
 if(view===2)camY+=r.pitch*1.26
 camera.position.set(cx,camY,camZ+boostLevel*.126)
 camera.rotation.order='YXZ'
 camera.rotation.set(pitch+hit*.046,yaw*(r.driftMode?(view===2?.46:.078):view===2?.53:.265),r.roll*.247+hit*r.impactSide*.08)
 if(intro<introDuration&&!r.crashed){
  intro+=dt
  const k=clamp(intro/introDuration),e=k*k*(3-2*k),turn=(1-e)*2.3
  chaseQ.copy(camera.quaternion)
  introAt.copy(camera.position)
  // Low at the front quarter, then round to the chase camera as the car pulls away.
  const reach=mix(5.4,camZ,e)
  camera.position.set(r.x+Math.sin(turn)*reach,mix(.72,introAt.y,e),Math.cos(turn)*reach)
  camera.lookAt(r.x,mix(.55,introAt.y-1,e),0)
  camera.quaternion.slerp(chaseQ,e*e)
  camera.position.lerp(introAt,e*e)
  fov(mix(36,camera.fov,e))
 }
 if(chase?.result){
  // Frame the arrest from the front and the escape from behind.
  const caught=chase.result==='Busted',side=r.x>0?-1:1
  const swing=1-Math.exp(-wreckTime*.65)
  camera.position.set(r.x+side*(5.7+swing),2.15+swing*.62,caught?-4.9:5.6)
  camera.lookAt(r.x,.69,caught?1.15:0)
  const width=caught?1.7:1.34
  fov(Math.max(39,360/pi*Math.atan(width/(2*camera.aspect))))
  if(camera.aspect>1)shiftLens(.46,0)
 }
 if(r.crashed){
  // Cut out of the hood on contact. Blend the chase view to a bounded inboard dolly.
  const smooth=u=>u*u*(3-2*u)
  const ease=smooth(clamp(wreckTime/1.52)),up=smooth(clamp((wreckTime-1.75)/1.8))
  const orbit=1-Math.exp(-Math.max(0,wreckTime-2)*.18)
  const swing=wreckSide*(1.08*ease+.75*orbit)
  const dist=mix(camZ,7.6,ease)+up*(1.64+Math.max(0,1.7-camera.aspect)*4)
  const x=clamp(r.x+Math.sin(swing)*dist,-9.6,9.6)
  const z=Math.cos(swing)*dist
  camera.position.set(x+rumble*(Math.random()-.5),camY+ease*.83+up*1.42,z)
  camera.lookAt(r.x,mix(camY+Math.tan(pitch)*camZ,.62,hit),-.9*(1-ease))
  camera.rotateZ(-r.impactSide*.055*Math.sin(hit*pi))
  if(camera.aspect>1){
   // Shift the lens instead of yawing it. This keeps the wreck clear of the score column.
   shiftLens(.49*up,0)
  }
  else camera.rotateX(-.12*up)
  marks.update(r,player.car.rotation.y,env.wetness.value)
 }
 climate.update(r.distance,clock,config.light,config.weather)
 precip(race,config,false,player.car.rotation.y)
 viewFilter.update(camera,!r.crashed&&!chase?.result,r.distance)
 // PlaneGeometry starts at the far end. Keep only rows ahead of the camera.
 surface.road.geometry.setDrawRange(0,r.crashed||chase?.result?Infinity:6*Math.ceil((590+viewFilter.back)/2))
 cityStep(r.distance)
 surface.update(r.distance,r,lamps())
 if(chase?.result){
  const visible=r.traffic.filter(c=>c.z< -9)
  if(chase.tail)visible.push(chase.tail)
  showTraffic(visible,r.elapsed+wreckTime)
 }else if(!r.crashed)showTraffic(r.traffic,r.elapsed)
}
function bindKeys(){
 if(desktop){
  $('fullscreenRow').hidden=false
  $('fullscreenKey').hidden=false
  $('fullscreen').onchange=()=>window.ipc.postMessage('fullscreen')
  $('exitApp').onclick=()=>window.ipc.postMessage('quit')
 }
 chooseLevel(level)
 for(const b of $('modes').querySelectorAll('button'))b.onclick=()=>selectMode(b.dataset.mode)
 for(const b of $('difficulty').querySelectorAll('button'))b.onclick=()=>chooseLevel(b.dataset.level)
 $('shopOpen').onclick=enterShop
 $('payout').onclick=enterShop
 $('start').onclick=begin
 $('versusOpen').onclick=openVersus
 $('hostRace').onclick=()=>joinVersus(makeCode(),true)
 $('botRace').onclick=raceBot
 for(const b of $('botLevel').querySelectorAll('button'))b.onclick=()=>{botLevel=b.dataset.bot;save('botLevel',botLevel);versusUI()}
 $('joinRace').onclick=()=>joinVersus(cleanCode($('joinCode').value),false)
 $('joinCode').oninput=e=>e.target.value=cleanCode(e.target.value)
 $('joinCode').onkeydown=e=>{if(e.code==='Enter')$('joinRace').click()}
 $('copyCode').onclick=()=>navigator.clipboard?.writeText(versus?.code??'').then(()=>versusStatus('Code copied. Send it to your friend.'),()=>{})
 for(const b of $('raceLength').querySelectorAll('button'))b.onclick=()=>{raceLength=+b.dataset.length;save('raceLength',raceLength);versusUI()}
 $('pause').onclick=()=>open('pause')
 $('sound').onclick=toggleAudio
 $('controls').onclick=()=>open('controls')
 $('settings').onclick=()=>open('settings')
 $('close').onclick=back
 $('ok').onclick=()=>dialog==='versus'?null:dialog==='result'?askRematch():mode==='over'?begin():back()
 $('toGarage').onclick=()=>{home();$('garageOpen').click()}
 $('quit').onclick=home
 document.querySelectorAll('[data-action]').forEach(btn=>btn.onclick=()=>open(btn.dataset.action))
 document.querySelectorAll('button').forEach(btn=>btn.addEventListener('click',()=>{
  btn.blur();engine.init();if(btn.id!=='start'&&mode!=='drive')engine.event('click')
 }))
 for(let key of ['quality','view','blur','shake','light','weather']){
  const el=$(key),select=el.tagName==='SELECT'
  if(select)el.value=config[key];else el.checked=config[key]
  el.onchange=()=>{
   config[key]=select?(/^\d+$/.test(el.value)?+el.value:el.value):el.checked
   save(key,config[key])
   lastPauseDraw=0
   if(key==='view')intro=introDuration
   if(key==='quality')resize()
   if(['quality','weather','light'].includes(key)){
    reflection.refresh()
    if(mode==='menu')cityStep(0)
   }
  }
 }
 $('sounds').onchange=toggleAudio
 // Dragging the slider up from zero also unmutes, so the slider never looks broken.
 $('volume').oninput=e=>{
  const v=e.target.value/100
  engine.setVolume(v);save('volume',v)
  if(v>0&&!engine.enabled)toggleAudio();else soundIcon()
 }
 $('volume').onchange=()=>{engine.init();engine.event('click')}
 for(const [id,[name]] of Object.entries(lyricFonts))$('lyricFont').add(new Option(name,id))
 for(const [id,name] of Object.entries(lyricStyles))$('lyricStyle').add(new Option(name,id))
 for(const color of lyricColors){
  const b=document.createElement('button')
  b.dataset.color=color;b.style.setProperty('--swatch',color);b.setAttribute('aria-label','Colour '+color)
  b.onclick=()=>setLyric({color})
  $('lyricColor').before(b)
 }
 $('lyricOn').onchange=e=>setLyric({on:e.target.checked})
 $('lyricStyle').onchange=e=>setLyric({style:e.target.value})
 $('lyricFont').onchange=e=>setLyric({font:e.target.value})
 $('lyricColor').oninput=e=>setLyric({color:e.target.value})
 $('lyricSize').oninput=e=>setLyric({size:e.target.value/100})
 $('lyricHeight').oninput=e=>setLyric({height:e.target.value/100})
 $('lyricOffset').oninput=e=>setLyric({offset:e.target.value/10})
 sky.setLook(lyric);lyricUI()
 if(desktop&&lyric.on)window.ipc.postMessage('media:on')
 addEventListener('keydown',e=>{
  // Only text fields swallow keys; the volume slider handles its own arrows and must not block Esc or Enter.
  if(e.target.type==='text')return
  if(desktop&&(e.code==='F11'||(e.altKey&&e.code==='Enter'))){
   e.preventDefault()
   if(!e.repeat)window.ipc.postMessage('fullscreen')
   return
  }
  if(e.altKey||e.ctrlKey||e.metaKey)return
  const k=e.code
  // Shift doesn't auto-repeat. Remember either key even if W comes second.
  if(k==='ShiftLeft'||k==='ShiftRight'){held.add(k);return}
  if(mode==='shop'){
   if(k==='Escape'&&!e.repeat)exitShop()
   return
  }
  if(k==='KeyU'&&!e.repeat&&(!dialog||mode==='over')){enterShop();return}
  if(mode==='menu'&&!dialog&&k==='KeyM'){
   if(!e.repeat)selectMode(modes[(modes.indexOf(selectedMode)+1)%modes.length])
   return
  }
  if(mode==='menu'&&!dialog&&(k==='ArrowLeft'||k==='ArrowRight')){
   e.preventDefault()
   if(!e.repeat)chooseLevel(levels[(levels.indexOf(level)+(k==='ArrowRight'?1:2))%3])
   return
  }
  if(k==='Escape'||k==='KeyP'&&(mode==='drive'||dialog==='pause')){
   if(!e.repeat){if(dialog)back();else if(mode==='drive')open('pause');else if(mode==='garage')home()}
   return
  }
  if(k==='KeyR'&&!e.repeat&&!versus&&(mode==='drive'||mode==='wreck'||mode==='over'||dialog==='pause')){begin();return}
  if(k==='KeyG'&&!e.repeat&&mode==='over'){$('toGarage').click();return}
  if(k==='Enter'&&document.activeElement?.tagName!=='BUTTON'&&document.activeElement?.tagName!=='SELECT'){
   e.preventDefault()
   if(!e.repeat){if(dialog)$('ok').click();else if(mode==='menu'||mode==='garage')begin()}
   return
  }
  if(dialog)return
  if(mode==='garage'&&!e.repeat&&['ArrowLeft','ArrowRight'].includes(k)){pickCar(k==='ArrowLeft'?-1:1);return}
  if(k==='KeyC'&&!e.repeat&&mode==='drive'){
   intro=introDuration
   config.view=(config.view+1)%3;save('view',config.view);$('view').value=config.view
   return
  }
  if(k==='Space'&&mode!=='drive')return
  if(!['KeyA','KeyD','KeyW','KeyS','ArrowUp','ArrowDown','ArrowRight','ArrowLeft','Space'].includes(k))return
  e.preventDefault()
  if(!e.repeat&&mode==='menu'&&(k==='KeyW'||k==='ArrowUp'))begin()
  if(mode==='drive')held.add(k)
 })
 addEventListener('keyup',e=>held.delete(e.code))
 const blur=()=>{held.clear();if(mode==='drive'){record();open('pause')}}
 addEventListener('blur',blur)
 document.addEventListener('visibilitychange',()=>{if(document.hidden){blur();engine.stop()}})
 addEventListener('pagehide',record)
 addEventListener('resize',resize)
}
function poll(){
 const key=(a,b)=>held.has(a)||held.has(b)
 keys.gas=key('KeyW','ArrowUp')
 keys.brake=key('KeyS','ArrowDown')
 keys.left=key('KeyA','ArrowLeft')
 keys.right=key('KeyD','ArrowRight')
 keys.handbrake=held.has('Space')
 keys.nitro=key('ShiftLeft','ShiftRight')
}
let previous=0,accumulator=0
// Headlamp pools on the asphalt: faint by day, full strength at night, in tunnels and in rain.
const lamps=()=>.22+.95*env.night.value+.35*env.tunnel.value+.2*env.rain.value
function frame(now){
 requestAnimationFrame(frame)
 if(document.hidden){previous=now;return}
 // The slow showroom orbit can run at menu rate. Track a drag at full speed.
 const showroom=mode==='menu'||mode==='garage'||mode==='shop'
 if(showroom&&dragging===null&&now-previous<32)return
 const dt=clamp((now-previous)*.001,0,.084)
 previous=now
 frameDt=dt
 if(mode==='paused'){
  // Keep the simulation timestamp current even when the paused image is static.
  // Only the lyric preview needs continuous updates while a dialog is open.
  if(lastPauseDraw){
   if(dialog!=='lyrics'||now-lastPauseDraw<33)return
   frameDt=(now-lastPauseDraw)*.001
  }
  lastPauseDraw=now
 }else clock+=dt
 if(mode==='menu'||mode==='garage'&&dialog==='lyrics'){showcase();return}
 if(mode==='garage'||mode==='shop'){garageView(dt);return}
 const running=mode==='drive'
 if(running){
  poll()
  const prevBoost=race.boost
  const wall=performance.now()
  if(versus?.phase==='countdown'){
   // Hold the car on the line until the shared start time.
   const left=Math.ceil((versus.startAt-wall)/1000)
   if(left>0&&left<=3&&left!==versus.shown){versus.shown=left;award(String(left));engine.event('click')}
   if(wall>=versus.startAt){versus.phase='racing';award('GO');shake=.09}
  }
  if(versus?.mine)Object.assign(keys,{gas:false,nitro:false,brake:race.v>4,left:false,right:false})
  // Online, the race clock follows the wall clock so both games place traffic at the same moment.
  if(versus)accumulator=versus.phase==='racing'?Math.min(.5,(wall-versus.startAt)/1000-race.elapsed):0
  else accumulator+=dt
  while(accumulator>=1/120){
   race.step(1/120,keys,event)
   accumulator-=1/120
   if(chase){
    chase.step(race,1/120)
    if(chase.result)break
   }
  }
  const paid=race.crashed?0:trails.update(race)
  if(paid){
   wallet.earn(paid)
   $('runCoins').textContent=trails.earned
   replay($('runCoins'),'bump')
  }
  if(chase?.result){
   record();held.clear();mode='over';dialog='over'
   engine.stop();engine.event(chase.result==='Escaped'?'escape':'capture');menuUI()
  }
  if(versus&&race.finished&&!versus.mine){
   versus.mine=race.finished;race.ghost=Infinity
   versus.net.send({t:'fin',time:race.finished})
   award(place()===1?'1st':'2nd');engine.event('finish')
   versus.resultAt=wall+1800
  }
  if(!prevBoost&&race.boost)engine.event('boost')
  engine.update(mode==='drive',race,keys.gas,env.rain.value,env.tunnel.value,chase)
  driveUI()
 }
 if(chase?.result)wreckTime+=dt
 let step=running&&!chase?.result?dt:0
 if(mode==='wreck'&&versus){
  // No slow motion online: the shared clock keeps running. Back on the road after a short pause.
  wreckTime+=step=dt
  const target=(performance.now()-versus.startAt)/1000
  for(let n=0;n<60&&race.elapsed<target;n++)race.wreck(1/120,event)
  scrape(step)
  if(wreckTime>2.4){race.respawn();mode='drive';intro=introDuration;menuUI()}
 }
 else if(mode==='wreck'){
  // Slow motion through the impact, easing back to real time before the results.
  step=dt*(.24+.76*clamp((wreckTime-.45)/.8))
  wreckTime+=step
  for(let remaining=step;remaining>0;remaining-=1/120)race.wreck(Math.min(remaining,1/120),event)
  scrape(step)
  if(wreckTime>1.75){
   mode='over';dialog='over';menuUI();engine.event('finish')
  }
 }
 else if(mode==='over'&&race.crashed){
  // Keep the world alive behind the results: cars settle and drift off while the camera circles.
  step=dt;wreckTime+=dt
  for(let remaining=dt;remaining>0;remaining-=1/120)race.wreck(Math.min(remaining,1/120),(type,a,b,c)=>{if(type==='bump')impact(c)})
  scrape(dt)
 }
 positionView(step)
 if(versus)versusFrame(performance.now(),step)
 if(race.crashed){
  engine.wreck(race,wreckTime,env.rain.value,env.tunnel.value)
  // Camera collision: drop any vehicle that would sit between the orbiting camera and the wreck.
  const cam=camera.position,blocks=c=>{
   for(let k=.08;k<.85;k+=.06){
    const x=cam.x+(race.x-cam.x)*k,z=cam.z*(1-k)
    if(Math.abs(x-c.x)<c.w/2+.4&&Math.abs(z-c.z)<c.l/2+.4)return true
   }
   return false
  }
  showTraffic(race.traffic.filter(c=>!blocks(c)),race.elapsed)
 }
 if(race.crashed){
  // The worst-hit areas keep smoking while the wreck slides and sits.
  for(const s of player.sites)fx.smoke(player.car.localToWorld(impactPoint.copy(s.p)),s.h,step*Math.exp(-wreckTime*.094))
 }
 if(race.driftMode&&!race.crashed&&step>0){
  marks.update(race,race.bodyYaw,env.wetness.value,race.drifting)
  if(race.drifting){
   const spec=race.car.spec,dry=1-surfaceWater(config.weather,race.distance)
   for(const side of [-1,1]){
    impactPoint.set(side*spec.track[1],.16,spec.rear)
    fx.smoke(player.car.localToWorld(impactPoint),Math.abs(race.slipAngle)*3,step*dry,true)
   }
  }
 }
 fx.update(step,race.v,camera,env.night.value)
 lyricsFrame()
 reflection.update(camera,race.distance,config.reflections)
 // The streaks radiate from the road ahead, so they wait until the start camera has swung behind the car.
 const ahead=clamp(intro/introDuration)**3
 const speed=config.blur&&!chase?.result?ahead*clamp((race.v-22)/80)**1.23:0
 post.draw(scene,camera,speed,chase?.result?0:ahead*boostLevel,race.crashed?clamp(1-wreckTime*1.657):0,clock,config.blur&&dialog!=='lyrics')
}
applyCar();buildGarage();bindKeys();resize();soundIcon();home()
post.warm(scene,camera)
fx.prime();marks.prime()
showcase()
fx.clear();marks.clear()
const shop=createShop({wallet,onClose:exitShop,
 onPreview:id=>player.configure(id,builds[id]),
 onPurchase:id=>{
  sprint[id]=roadTest(wallet.spec(id),'acceleration')
  engine.event('install')
 }
})
requestAnimationFrame(frame)
