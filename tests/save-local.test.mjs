import { test } from 'node:test'
import assert from 'node:assert/strict'
import { mkdtemp, rm, rmdir, utimes, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { request } from 'node:http'
import { playLocal } from '../scripts/play-local.mjs'
import { saveFixture } from './fixtures/save.mjs'

function send(url, method, headers) {
  return new Promise((resolve, reject) => {
    request(url, { method, headers, agent: false }, (res) => {
      const chunks = []
      res.on('data', (chunk) => chunks.push(chunk))
      res.on('end', () =>
        resolve({
          status: res.statusCode,
          headers: res.headers,
          body: Buffer.concat(chunks),
        }),
      )
    })
      .on('error', reject)
      .end()
  })
}

test('本机页面与存档只允许本次启动的指定来源和文件，关闭服务后停止访问', async (t) => {
  const dir = await mkdtemp(join(tmpdir(), 'planner-fixture-'))
  const file = join(dir, 'ER0000.sl2')
  const content = saveFixture()
  await writeFile(file, content)
  t.after(async () => {
    await rm(file)
    await rmdir(dir)
  })
  const html = '<html><head></head><body></body></html>'
  await assert.rejects(playLocal(file + '.bak', html), /ER0000.sl2/)
  const { server, url } = await playLocal(file, html)
  t.after(() => server.close())
  const { origin, hostname } = new URL(url)
  const api = origin + '/save'
  assert.equal(hostname, '127.0.0.1')
  assert.equal(server.address().address, hostname)
  const fromBar = { 'sec-fetch-site': 'none' }
  const page = await send(url, 'GET', fromBar)
  assert.equal(page.status, 200)
  assert.equal(page.headers['cache-control'], 'no-store')
  assert.ok(!url.includes(dir) && !page.body.includes(dir) && !page.body.includes('ER0000.sl2'))
  const [, key] = page.body.toString().match(/name="save-source" content="([0-9a-f]{64})"/)
  const source = { 'sec-fetch-site': 'same-origin', 'x-save-key': key }
  for (const [target, method, headers] of [
    [origin, 'GET', fromBar],
    [url, 'GET', { 'sec-fetch-site': 'cross-site' }],
    [api, 'HEAD', { ...source, 'sec-fetch-site': 'same-site' }],
    [api, 'HEAD', { ...source, host: 'other.example' }],
    [api, 'HEAD', { ...source, origin: 'https://other.example' }],
    [api, 'HEAD', { ...source, 'x-save-key': 'invalid' }],
    [api, 'OPTIONS', source],
    [api, 'POST', source],
    [api + '?path=other.sl2', 'GET', source],
  ]) {
    const result = await send(target, method, headers)
    assert.ok([403, 404].includes(result.status))
    assert.equal(result.body.length, 0)
    assert.equal(result.headers['access-control-allow-origin'], undefined)
  }
  const meta = await send(api, 'HEAD', source)
  assert.equal(meta.status, 200)
  assert.equal(meta.body.length, 0)
  const read = { ...source, 'x-save-time': meta.headers['x-save-time'] }
  const data = await send(api, 'GET', read)
  assert.equal(data.status, 200)
  assert.equal(data.headers['cache-control'], 'no-store')
  assert.ok(data.body.equals(content))
  await utimes(file, 100, 100)
  assert.equal((await send(api, 'GET', read)).status, 409)
  await writeFile(file, 'partial')
  assert.equal((await send(api, 'HEAD', source)).status, 409)
  await new Promise((done) => server.close(done))
  await assert.rejects(send(api, 'GET', read), { code: 'ECONNREFUSED' })
})
