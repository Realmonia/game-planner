import { build } from 'vite'
import { writeFile, mkdir } from 'node:fs/promises'
import { fileURLToPath } from 'node:url'

// Run from the repository root so the shared license plugin can find the dependencies.
const here = new URL('./', import.meta.url)
const bundle = await build({
  root: fileURLToPath(here),
  configFile: fileURLToPath(new URL('../../vite.config.ts', here)),
  build: { write: false },
})
const html = bundle.output.find((item) => item.fileName === 'index.html').source
if (!html.includes('data-view="atlas"') || !html.includes('lucide-react\n'))
  throw Error('Unexpected single-file build')
await mkdir(new URL('offline/', here), { recursive: true })
await writeFile(new URL('offline/A.html', here), html)
await writeFile(
  new URL('offline/B.html', here),
  html
    .replace('data-view="atlas"', 'data-view="journal"')
    .replace('<title>交界地手札 · 岔路图', '<title>交界地手札 · 行程簿'),
)
