import test from 'node:test'
import assert from 'node:assert/strict'
import {parseLRC,lineAt,cleanTitle,nowPlaying} from '../src/lyrics.js'

test('timed lyrics parse, sort and repeat shared lines',()=>{
 const lines=parseLRC('[ar:Someone]\n[00:12.50]Second\n[00:03.00][01:00.25]Chorus\n[00:20.00]\nnot timed')
 assert.deepEqual(lines,[{t:3,text:'Chorus'},{t:12.5,text:'Second'},{t:20,text:''},{t:60.25,text:'Chorus'}])
})

test('the sung line and its progress follow the song clock',()=>{
 const lines=parseLRC('[00:10.00]one two three\n[00:20.00]\n[00:30.00]last')
 assert.equal(lineAt(lines,5),null)
 const a=lineAt(lines,10.5)
 assert.equal(a.text,'one two three')
 assert.ok(a.progress>0&&a.progress<1)
 assert.equal(lineAt(lines,15).progress,1)
 assert.equal(lineAt(lines,25),null,'empty stamps are instrumental gaps')
 assert.equal(lineAt(lines,31).index,2)
})

test('title suffixes that break lookups are removed',()=>{
 assert.equal(cleanTitle('Song - Remastered 2011'),'Song')
 assert.equal(cleanTitle('Song (feat. Guest)'),'Song')
 assert.equal(cleanTitle('Song - 2009 Remaster'),'Song')
 assert.equal(cleanTitle('Hyphen-ated Song'),'Hyphen-ated Song')
})

test('song clock runs between updates, ignores jitter and snaps on seeks',()=>{
 const s=nowPlaying()
 s.load=()=>{}
 globalThis.fetch=()=>new Promise(()=>{})
 s.feed({title:'T',artist:'A',playing:true,position:10,duration:100},0)
 assert.equal(s.time(1000),11)
 s.feed({title:'T',artist:'A',playing:true,position:11.2,duration:100},1000)
 assert.ok(Math.abs(s.time(1000)-11.05)<1e-9)
 s.feed({title:'T',artist:'A',playing:true,position:50,duration:100},2000)
 assert.equal(s.time(2000),50)
 s.feed({title:'T',artist:'A',playing:false,position:50,duration:100},3000)
 assert.equal(s.time(9000),50)
})
