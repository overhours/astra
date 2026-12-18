import '../build.mjs'
import { execFileSync } from 'node:child_process'
import { copyFileSync } from 'node:fs'
import { join } from 'node:path'

if (process.platform !== 'win32') throw new Error('Build the Windows app on Windows.')
execFileSync('cargo', ['build', '--release', '--locked'], {stdio: 'inherit'})
const output = join(process.env.CARGO_TARGET_DIR || 'target', 'release', 'astra.exe')
copyFileSync(output, 'ASTRA.exe')
console.log('Built ASTRA.exe')
