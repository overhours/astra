// Head-to-head races through the relay in server/. Both games speak a few small JSON messages:
// hello (car, build, and from the host the race seed and length), go/rematch (countdown),
// s (20 Hz car state), fin (finish time) and again (rematch request).
import {fleet,restoreBuilds} from './catalogue.js'

// Replace with your own relay after `npm run deploy` in server/. ?relay=… overrides it for testing.
export const RELAY_URL='wss://astra-race.overhours-astra.workers.dev'
export function relayUrl(){
 const q=new URLSearchParams(location.search).get('relay')
 return (q||RELAY_URL).replace(/\/$/,'')
}
export const configured=()=>!relayUrl().includes('YOUR-ACCOUNT')

// No 0/O or 1/I, so a code read aloud can't be misheard.
const letters='ABCDEFGHJKLMNPQRSTUVWXYZ23456789'
export const makeCode=()=>Array.from(crypto.getRandomValues(new Uint8Array(5)),b=>letters[b%letters.length]).join('')
export const cleanCode=s=>s.toUpperCase().replace(/[^A-Z0-9]/g,'').slice(0,8)
export const LENGTHS=[3000,5000,10000]

const num=(v,a,b)=>typeof v==='number'&&Number.isFinite(v)?Math.max(a,Math.min(b,v)):0
// Everything from the other player is untrusted: keep only known fields in sane ranges.
export function readHello(m){
 const car=Number.isInteger(m.car)&&fleet[m.car]?m.car:0
 const out={car,build:restoreBuilds(Object.assign([],{[car]:m.build}))[car]}
 if(LENGTHS.includes(m.length))out.length=m.length
 if(Number.isInteger(m.seed)&&m.seed>0&&m.seed<2**32)out.seed=m.seed
 return out
}
export function readState(m){
 return {d:num(m.d,-1e3,1e6),x:num(m.x,-12,12),v:num(m.v,0,150),h:num(m.h,-7,7),r:num(m.r,-1,1),p:num(m.p,-1,1),
  st:num(m.st,-1,1),b:m.b===true,k:m.k===true,g:m.g===true,c:m.c===true}
}

// One socket to the relay. Every message, plus {t:'closed'}, goes to on(). Pings measure the round trip.
export function connect(code,join,on){
 const ws=new WebSocket(relayUrl()+'/race/'+code+(join?'?join':''))
 let rtt=0,pingAt=0,timer=0
 const send=m=>{if(ws.readyState===1)ws.send(JSON.stringify(m))}
 ws.onopen=()=>{timer=setInterval(()=>{pingAt=performance.now();send({t:'ping'})},1000)}
 ws.onmessage=e=>{
  let m
  try{m=JSON.parse(e.data)}catch{return}
  if(!m||typeof m.t!=='string')return
  if(m.t==='ping')return send({t:'pong'})
  if(m.t==='pong'){const r=performance.now()-pingAt;rtt=rtt?rtt*.7+r*.3:r;return}
  on(m)
 }
 ws.onclose=()=>{clearInterval(timer);on({t:'closed'})}
 return {send,get rtt(){return rtt||150},close(){ws.onclose=null;clearInterval(timer);ws.close()}}
}
