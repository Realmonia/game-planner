import { readFileSync } from 'node:fs'
import { defineConfig } from 'vite'
import { viteSingleFile } from 'vite-plugin-singlefile'
const notices = ['game-planner', 'react', 'react-dom', 'scheduler', 'lucide-react']
  .map(
    (id) =>
      id +
      '\n' +
      readFileSync(id === 'game-planner' ? 'LICENSE' : 'node_modules/' + id + '/LICENSE', 'utf8'),
  )
  .join('\n')
export default defineConfig({
  plugins: [
    viteSingleFile(),
    {
      name: 'embed-license-notices',
      transformIndexHtml(html) {
        return (
          html +
          '\n<!--\n' +
          (notices + '\n' + readFileSync('THIRD_PARTY_NOTICES.md', 'utf8')).replaceAll('--', '—') +
          '\n-->'
        )
      },
    },
  ],
  build: { target: 'es2022' },
})
