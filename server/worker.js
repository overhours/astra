// ASTRA race relay: two players open /race/<CODE> and every message one sends is passed to the other.
// One Durable Object per code, so both sockets of a race always meet in the same place.
export default {
 async fetch(req,env){
  const m=new URL(req.url).pathname.match(/^\/race\/([A-Z0-9]{4,8})$/)
  if(!m)return new Response('ASTRA race relay')
  if(req.headers.get('Upgrade')!=='websocket')return new Response('Expected a WebSocket',{status:426})
  return env.ROOMS.get(env.ROOMS.idFromName(m[1])).fetch(req)
 }
}

const say=(ws,msg)=>{try{ws.send(JSON.stringify(msg))}catch{}}
const role=ws=>ws.deserializeAttachment()?.role

export class Room{
 constructor(state){this.state=state}
 players(){return this.state.getWebSockets().filter(role)}
 async fetch(req){
  const peers=this.players()
  const [client,server]=Object.values(new WebSocketPair())
  this.state.acceptWebSocket(server)
  const join=new URL(req.url).searchParams.get('join')!==null
  // Refuse a third player, and a join to a code nobody has created.
  if(peers.length>=2||join&&!peers.length){
   say(server,{t:peers.length?'full':'nobody'})
   server.close(1000,'refused')
  }else{
   const mine=peers.length&&role(peers[0])==='host'?'guest':'host'
   server.serializeAttachment({role:mine})
   say(server,{t:'joined',role:mine,peer:peers.length>0})
   for(const p of peers)say(p,{t:'peer',here:true})
  }
  return new Response(null,{status:101,webSocket:client})
 }
 webSocketMessage(ws,msg){
  if(typeof msg!=='string'||msg.length>4096)return
  if(!role(ws))return
  for(const p of this.players())if(p!==ws)try{p.send(msg)}catch{}
 }
 webSocketClose(ws,code){
  if(role(ws))for(const p of this.players())if(p!==ws)say(p,{t:'peer',here:false})
  try{ws.close(code===1005?1000:code)}catch{}
 }
 webSocketError(ws){this.webSocketClose(ws,1011)}
}
