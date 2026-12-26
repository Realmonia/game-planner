import { randomBytes } from 'node:crypto'
import { lstat, open, readFile } from 'node:fs/promises'
import { createServer } from 'node:http'
import { basename, resolve } from 'node:path'

const host = '127.0.0.1'
const ticket = () => randomBytes(32).toString('hex')
const saveSize = 0x1ba03d0

// 文件路径只由启动者指定。浏览器不能提交路径或列出目录。
export async function playLocal(path, html) {
  const file = resolve(path)
  if (basename(file).toLowerCase() !== 'er0000.sl2' || file.startsWith('\\\\'))
    throw Error('请选择本机的 ER0000.sl2 文件。')
  if (!(await lstat(file)).isFile()) throw Error('请选择普通文件。')
  const entry = '/' + ticket()
  const key = ticket()
  const page = html.replace('</head>', '<meta name="save-source" content="' + key + '"></head>')
  const server = createServer(async (req, res) => {
    const { method, url, headers } = req
    const site = headers['sec-fetch-site']
    res.setHeader('Cache-Control', 'no-store')
    res.setHeader('Referrer-Policy', 'no-referrer')
    res.setHeader('X-Content-Type-Options', 'nosniff')
    res.setHeader('Cross-Origin-Resource-Policy', 'same-origin')
    const deny = (status) => res.writeHead(status).end()
    if (headers.host !== address || (headers.origin && headers.origin !== 'http://' + address))
      return deny(403)
    if (method === 'GET' && url === entry && (site === 'none' || site === 'same-origin')) {
      res.setHeader(
        'Content-Security-Policy',
        "default-src 'none'; script-src 'unsafe-inline'; worker-src blob:; style-src 'unsafe-inline'; img-src data: blob: https://raw.githubusercontent.com/EthanShoeDev/elden-ring-compass/43ea2265e0fc4afdbba4443eb3c21d2eec8c0556/packages/data/images/map-tiles/; connect-src 'self'; base-uri 'none'; form-action 'none'; frame-ancestors 'none'",
      )
      res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' }).end(page)
      return
    }
    if (url !== '/save' || (method !== 'HEAD' && method !== 'GET')) return deny(404)
    if (site !== 'same-origin' || headers['x-save-key'] !== key) return deny(403)
    try {
      const info = await lstat(file)
      if (!info.isFile() || info.size !== saveSize) return deny(409)
      const stamp = String(info.mtimeMs)
      let bytes
      if (method === 'GET') {
        if (headers['x-save-time'] !== stamp) return deny(409)
        const input = await open(file, 'r')
        try {
          const current = await input.stat()
          if (current.dev !== info.dev || current.ino !== info.ino || current.size !== info.size)
            return deny(409)
          bytes = await input.readFile()
          if (
            bytes.length !== saveSize ||
            bytes.toString('ascii', 0, 4) !== 'BND4' ||
            (await input.stat()).mtimeMs !== info.mtimeMs
          )
            return deny(409)
        } finally {
          await input.close()
        }
      }
      res
        .writeHead(200, {
          'Content-Type': 'application/octet-stream',
          'Content-Length': info.size,
          'X-Save-Time': stamp,
        })
        .end(bytes)
    } catch {
      deny(404)
    }
  })
  await new Promise((ok, fail) => {
    server.once('error', fail)
    server.listen(0, host, ok)
  })
  const address = host + ':' + server.address().port
  return { server, url: 'http://' + address + entry }
}

if (import.meta.main) {
  if (process.argv.length !== 3) {
    console.error('请运行 node scripts/play-local.mjs "存档所在目录/ER0000.sl2"')
    process.exitCode = 1
  } else {
    try {
      const html = await readFile(new URL('../dist/index.html', import.meta.url), 'utf8')
      const { url } = await playLocal(process.argv[2], html)
      console.log('仅限本机。请在浏览器打开以下临时网址，不要分享。按 Ctrl+C 结束。')
      console.log(url)
    } catch {
      console.error('启动失败。请确认已运行 npm run build，并指定本机原版 ER0000.sl2 文件。')
      process.exitCode = 1
    }
  }
}
