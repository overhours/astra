import {chromium} from 'playwright-core'
import assert from 'node:assert/strict'
import {createServer} from 'node:http'
import {readFile} from 'node:fs/promises'
import {extname} from 'node:path'

// Use a local origin so Chrome can import the scroll-driven WebGL assembly.
const types={'.js':'text/javascript','.css':'text/css','.html':'text/html','.svg':'image/svg+xml','.mp4':'video/mp4','.webp':'image/webp','.woff2':'font/woff2'}
const server=createServer(async(req,res)=>{
 const path=new URL(req.url,'http://localhost').pathname
 try{
  const file='docs'+(path==='/'?'/index.html':path)
  const data=await readFile(file)
  res.writeHead(200,{'Content-Type':types[extname(file)]||'application/octet-stream'})
  res.end(data)
 }catch{res.writeHead(404);res.end()}
})
const browser=await chromium.launch({channel:'chrome',headless:true})
try{
 let base=process.argv[2]
 if(!base){
  await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve))
  base='http://127.0.0.1:'+server.address().port+'/'
 }
 const page=await browser.newPage()
 page.setDefaultTimeout(20000)
 const errors=[]
 page.on('pageerror',e=>errors.push(String(e)))
 page.on('response',r=>{if(r.status()>=400)errors.push(r.url()+' '+r.status())})
 await page.goto(base)
 const go=(id,f=0)=>page.evaluate(([id,f])=>{
  const el=document.getElementById(id)
  scrollTo(0,el.offsetTop+f*(el.offsetHeight-innerHeight))
 },[id,f])
 const moving=selector=>page.waitForFunction(sel=>[...document.querySelectorAll(sel)].every(v=>v.currentTime>0&&!v.paused),selector)
 await moving('.hero video')
 assert.equal(await page.textContent('#place'),'Sunset Bay')
 assert.equal(await page.textContent('#road'),'Bayfront Expressway')
 for(const [width,height] of [[320,670],[390,844],[768,1024],[1920,810],[1366,768],[1440,900]]){
  await page.setViewportSize({width,height})
  await page.evaluate(()=>document.fonts.ready)
  assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),'overflow '+width)
  assert.ok(await page.evaluate(()=>[...document.querySelectorAll('.cta,.pick button')].every(b=>b.getBoundingClientRect().right<=innerWidth)),'buttons '+width)
 }
 await page.keyboard.down('w')
 await page.waitForFunction(()=>scrollY>100)
 await page.keyboard.down('s')
 await page.waitForFunction(()=>document.querySelector('#kmh').textContent==='000')
 await page.keyboard.up('w');await page.keyboard.up('s')
 await go('build',.5)
 await page.waitForFunction(()=>document.querySelector('#bay').width>300)
 assert.equal(await page.textContent('#road'),'Garage')
 assert.equal(await page.locator('#steps .done').count(),2)
 await go('build',1)
 await page.waitForSelector('#steps li:last-child.done')
 await go('bridge')
 await moving('#bridge video')
 await page.focus('#hour')
 await page.keyboard.press('End')
 assert.equal(await page.locator('.hours').evaluate(e=>e.style.getPropertyValue('--cut')),'100%')
 await go('modes')
 await moving('.lane:nth-child(-n+2) video')
 await page.locator('.lane:nth-child(3)').scrollIntoViewIfNeeded()
 await moving('.lane:nth-child(n+3) video')
 await go('garage')
 await page.click('[data-car="1"]');await page.click('[data-car="2"]')
 await page.waitForFunction(()=>document.querySelector('#car').src.endsWith('zenith.webp'))
 assert.equal(await page.textContent('#carName'),'Zenith X')
 await go('coast')
 await moving('#coast video')
 await go('finish')
 await page.waitForSelector('.hud.end',{state:'attached'})
 await page.waitForFunction(()=>document.querySelector('#odo').textContent==='5.73')
 assert.equal(await page.textContent('#runDist'),'5.73 km')
 await page.click('.ghost')
 await page.waitForFunction(()=>scrollY===0)
 await page.click('.intro .primary')
 // The game menu renders before its embedded WebGL bundle has bound the controls.
 await page.waitForFunction(()=>typeof document.querySelector('button#start')?.onclick==='function',null,{timeout:35000})
 assert.ok(await page.isVisible('[data-mode=pursuit]'))
 assert.ok(await page.isVisible('#versusOpen'))
 await page.click('#start')
 await page.waitForSelector('#hud')
 assert.deepEqual(errors,[])
 console.log('Layouts, route HUD, driving, assembly, bridge, clips, garage, finish and race start passed',base)
}finally{server.close();await browser.close()}
