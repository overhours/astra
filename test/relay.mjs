// Checks the race relay (run `npm run dev` in server/ first, or pass RELAY=wss://…).
import assert from 'node:assert/strict'
const base=(process.env.RELAY||'ws://127.0.0.1:8787')+'/race/'
const code='T'+Math.random().toString(36).slice(2,7).toUpperCase()
function open(path){
 const ws=new WebSocket(base+path),inbox=[]
 let wake=()=>{}
 ws.onmessage=e=>{inbox.push(JSON.parse(e.data));wake()}
 ws.closed=new Promise(r=>ws.onclose=r)
 ws.next=async()=>{while(!inbox.length)await new Promise(r=>{wake=r;setTimeout(r,5000)});return inbox.shift()}
 return ws
}
const nobody=open(code+'?join')
assert.equal((await nobody.next()).t,'nobody');await nobody.closed
const host=open(code)
assert.deepEqual(await host.next(),{t:'joined',role:'host',peer:false})
const guest=open(code+'?join')
assert.deepEqual(await guest.next(),{t:'joined',role:'guest',peer:true})
assert.deepEqual(await host.next(),{t:'peer',here:true})
const third=open(code+'?join')
assert.equal((await third.next()).t,'full');await third.closed
host.send(JSON.stringify({t:'hello',n:1}))
assert.deepEqual(await guest.next(),{t:'hello',n:1})
guest.send(JSON.stringify({t:'s',d:5}))
assert.deepEqual(await host.next(),{t:'s',d:5})
guest.close()
assert.deepEqual(await host.next(),{t:'peer',here:false})
host.close()
console.log('Relay pairs two players by code, passes messages, refuses a third and reports leaving')
