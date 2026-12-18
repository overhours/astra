import { build } from 'esbuild'
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs'
import { dirname } from 'node:path'
// The root index.html is the released game. Replacing it requires an explicit path.
export const out = process.argv[2] ?? '.test/preview.html'
const read = path => readFileSync(path, 'utf8')
const built = await build({entryPoints:['src/main.js'],bundle:true,format:'iife',minify:true,write:false,legalComments:'inline'})
let css = (read('src/styles.css')+'\n'+read('src/shop.css')).replace(/fontfile\(([-\w]+)\)/g, (_, id)=>{
  const family=id.split('-')[0]
  const font = readFileSync('node_modules/@fontsource/'+family+'/files/'+id+'.woff2')
  return 'url(data:font/woff2;base64,'+font.toString('base64')+') format("woff2")'
})
const html=read('src/page.html').replace('/*css*/',()=>css).replace('/*js*/',()=>built.outputFiles[0].text)
const notices=['three','@fontsource/barlow'].map(name=>read('node_modules/'+name+'/LICENSE')).join('\n')+'\n'+read('AUDIO-CREDITS.md')
mkdirSync(dirname(out),{recursive:true})
writeFileSync(out,html.replace('</head>',() => '<script type="text/plain" id="licenses">'+notices+'</script></head>'))
console.log('Built '+out,Math.round(html.length/1024)+' KiB')
