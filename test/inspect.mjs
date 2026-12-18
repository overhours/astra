import { chromium } from 'playwright-core'
import { pathToFileURL } from 'node:url'
import { mkdirSync } from 'node:fs'
mkdirSync('.test',{recursive:true})
const browser = await chromium.launch({channel:'chrome', headless:true,args:['--enable-unsafe-swiftshader','--disable-background-timer-throttling']})
try {
 const page=await browser.newPage({viewport:{width:+process.env.W||1440,height:+process.env.H||810}})
 page.on('pageerror',e=>console.log('PAGE ERROR', e))
 page.on('console',m=>console.log(m.type(),m.text().slice(0,2500)))
 console.log(await page.evaluate(()=>{ const g=document.createElement('canvas').getContext('webgl2');return g&&g.getParameter(g.getExtension('WEBGL_debug_renderer_info').UNMASKED_RENDERER_WEBGL)}))
 await page.goto(pathToFileURL('.test/preview.html').href)
 await page.evaluate(()=>document.fonts.ready)
 const shot=async name=>{await page.screenshot({path:'.test/'+name+'.jpg',quality:95,timeout:60000});console.log(name)}
 await shot('menu')
 if(process.argv.includes('play')){
 await page.keyboard.press('Enter')
 await page.keyboard.down('w')
 await page.waitForTimeout(3000)
 await shot('drive')
 await page.keyboard.down('Shift')
 await page.waitForTimeout(1500)
 await shot('boost')
 }
}finally{await browser.close()}
