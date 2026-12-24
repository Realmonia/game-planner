import { build } from 'vite'
import { mkdir, writeFile } from 'node:fs/promises'
import { fileURLToPath } from 'node:url'

const here = new URL('./', import.meta.url)
const result = await build({
  root: fileURLToPath(here),
  configFile: fileURLToPath(new URL('../../../vite.config.ts', here)),
  build: { write: false },
})
const html = result.output.find((f) => f.fileName === 'index.html').source
if (!html.includes('lucide-react\n')) throw Error('Unexpected build')
const out = new URL('../offline/', here)
await mkdir(out, { recursive: true })
await writeFile(new URL('G6.html', out), html)
for (const scene of ['gargoyles', 'gear', 'magic', 'arsenal', 'roots']) {
  await writeFile(
    new URL('G6-' + scene + '.html', out),
    html.replace('<html lang="zh-CN">', '<html lang="zh-CN" data-scene="' + scene + '">'),
  )
}
