import { out } from '../build.mjs'
import { execFileSync } from 'node:child_process'
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { createHash } from 'node:crypto'
import { join, resolve } from 'node:path'

if (process.platform !== 'win32') throw new Error('Build the Windows app on Windows.')
execFileSync('cargo', ['build', '--release', '--locked'], {
  stdio: 'inherit', env: {...process.env, ASTRA_GAME_HTML: resolve(out)}
})
const output = join(process.env.CARGO_TARGET_DIR || 'target', 'release', 'astra.exe')
const bytes = readFileSync(output)
const hash = createHash('sha256').update(bytes).digest('hex').toUpperCase()
const { version } = JSON.parse(readFileSync('package.json', 'utf8'))
const file = `ASTRA-${version}-win64-${hash.slice(0,8)}.exe`
mkdirSync('releases', {recursive:true})
const path = join('releases',file)
if (!existsSync(path)) writeFileSync(path,bytes,{flag:'wx'})
else if (!bytes.equals(readFileSync(path))) throw new Error('Different build already at '+path)
writeFileSync(path+'.sha256',hash+'  '+file+'\n')
console.log('Built '+path)
