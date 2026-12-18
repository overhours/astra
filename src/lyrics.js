// Timed lyrics for the song Windows reports as playing, from LRCLIB (free, no account).

// "[01:02.50] text" -> {t:62.5,text}. Several stamps on one line share the text.
export function parseLRC(lrc){
 const lines=[]
 for(const row of String(lrc||'').split(/\r?\n/)){
  const stamps=[...row.matchAll(/\[(\d+):(\d+(?:[.:]\d+)?)\]/g)]
  if(!stamps.length)continue
  const text=row.slice(stamps.at(-1).index+stamps.at(-1)[0].length).trim()
  for(const m of stamps)lines.push({t:+m[1]*60+parseFloat(m[2].replace(':','.')),text})
 }
 return lines.sort((a,b)=>a.t-b.t)
}

// The line being sung at `time`, and how far through it the singer is (0..1).
export function lineAt(lines,time){
 let i=-1
 for(let j=0;j<lines.length&&lines[j].t<=time;j++)i=j
 if(i<0||!lines[i].text)return null
 const next=lines[i+1]?.t??lines[i].t+6
 // Singers usually finish well before the next stamp, so sweep at a speaking pace.
 const words=lines[i].text.split(/\s+/).length
 const span=Math.max(.6,Math.min(next-lines[i].t,.45+words*.34))
 return {index:i,text:lines[i].text,progress:Math.min(1,(time-lines[i].t)/span),age:time-lines[i].t}
}

// Remastered tags, featured artists and similar suffixes break exact title matches.
export const cleanTitle=title=>String(title).replace(/\s*[-–]\s*(?:\d{4}\s+)?(?:remaster|live|radio|mono|stereo|single|edit|version|from ).*$/i,'')
 .replace(/\s*[([](?:feat|ft|with|remaster|live|radio|explicit|clean)[^)\]]*[)\]]/gi,'').trim()

const ask=url=>fetch(url).then(r=>r.status===404?null:r.ok?r.json():Promise.reject(new Error('LRCLIB '+r.status)))

export async function findLyrics(artist,title,duration){
 const q=(o)=>Object.entries(o).filter(([,v])=>v).map(([k,v])=>k+'='+encodeURIComponent(v)).join('&')
 const exact=await ask('https://lrclib.net/api/get?'+q({artist_name:artist,track_name:title,duration:duration>0?Math.round(duration):0}))
 if(exact?.syncedLyrics)return exact
 const found=await ask('https://lrclib.net/api/search?'+q({track_name:cleanTitle(title),artist_name:artist.split(/,|&| feat/i)[0].trim()}))||[]
 const synced=found.filter(s=>s.syncedLyrics)
 synced.sort((a,b)=>Math.abs(a.duration-duration)-Math.abs(b.duration-duration))
 return synced[0]||exact||found[0]||null
}

// Keeps a smooth song clock between the desktop app's updates and fetches lyrics on each new song.
export function nowPlaying(onChange){
 const cache=new Map()
 const state={song:null,lines:[],status:'off',playing:false,position:0,at:0,
  time(now=performance.now()){return state.position+(state.playing?(now-state.at)/1000:0)},
  feed(data,now=performance.now()){
   if(!data||!data.title){
    if(state.song){state.song=null;state.lines=[]}
    state.status='nothing';onChange?.();return
   }
   state.playing=!!data.playing
   const key=data.artist+'\n'+data.title
   if(key!==state.song?.key){
    state.song={key,artist:data.artist,title:data.title,duration:data.duration}
    state.lines=[];state.position=data.position;state.at=now
    load(state.song)
   }
   else{
    // Small differences are update jitter; snap only on a real seek.
    const drift=data.position-state.time(now)
    if(Math.abs(drift)>.6){state.position=data.position;state.at=now}
    else{state.position=state.time(now)+drift*.25;state.at=now}
   }
   onChange?.()
  }
 }
 async function load(song){
  state.status='searching';onChange?.()
  try{
   if(!cache.has(song.key))cache.set(song.key,await findLyrics(song.artist,song.title,song.duration))
   if(state.song!==song)return
   const hit=cache.get(song.key)
   state.lines=hit?.syncedLyrics?parseLRC(hit.syncedLyrics):[]
   state.status=hit?.syncedLyrics?'synced':hit?.instrumental?'instrumental':hit?'unsynced':'missing'
  }catch{
   cache.delete(song.key)
   if(state.song===song)state.status='offline'
  }
  onChange?.()
 }
 return state
}
