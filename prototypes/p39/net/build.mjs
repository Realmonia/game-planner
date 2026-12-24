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
if (!html.includes('data-start="C"') || !html.includes('lucide-react\n')) throw Error('Unexpected build')
const out = new URL('../offline/', here)
await mkdir(out, { recursive: true })
for (const name of ['C', 'D', 'E', 'F', 'progress'])
  await writeFile(
    new URL(name + '.html', out),
    html.replace('data-start="C"', 'data-start="' + name + '"'),
  )
