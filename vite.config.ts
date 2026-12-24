import { readFileSync } from 'node:fs'
import { defineConfig } from 'vite'
import { viteSingleFile } from 'vite-plugin-singlefile'
const notices = ['react', 'react-dom', 'scheduler', 'lucide-react']
  .map((id) => id + '\n' + readFileSync('node_modules/' + id + '/LICENSE', 'utf8'))
  .join('\n')
export default defineConfig({
  plugins: [
    viteSingleFile(),
    {
      name: 'embed-license-notices',
      transformIndexHtml(html) {
        return html + '\n<!--\n' + notices.replaceAll('--', '—') + '\n-->'
      },
    },
  ],
  build: { target: 'es2022' },
})
