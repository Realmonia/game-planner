import test from 'node:test'
import assert from 'node:assert/strict'
import { hasTile, localTiles, overview, visibleTiles, tileRoot } from '../src/save/mapTiles.ts'
import { readFileSync } from 'node:fs'

test('地表、地下和幽影之地只请求已公布的图块，启动程序只允许对应路径', () => {
  for (const [layer, count] of Object.entries({ M00: 1839, M01: 603, M10: 683 })) {
    let found = 0
    for (let zoom = 0; zoom <= 6; zoom++)
      for (let y = 0; y <= 41; y++) for (let x = 0; x <= 41; x++) if (hasTile(layer, zoom, x, y)) found++
    assert.equal(found, count)
    const view = overview(layer, 850, 650)
    assert.ok(visibleTiles(view, view.scale, 850, 650).length)
  }
  const server = readFileSync(new URL('../scripts/play-local.mjs', import.meta.url), 'utf8')
  assert.ok(server.includes('img-src data: blob: ' + tileRoot + "; connect-src 'self';"))
})

test('原图比例下横向对应列、纵向对应行，平移与缩放后中心位置不变', () => {
  const center = { layer: 'M00', x: 3978, y: 8596 }
  const [tile] = visibleTiles(center, 1, 120, 40)
  assert.equal(tile.path, 'M00/base/6/33/15.webp')
  assert.deepEqual(tile.style, { left: -78, top: -128, width: 256, height: 256 })
  const [zoomed] = visibleTiles(center, 2, 120, 40)
  assert.equal(zoomed.path, tile.path)
  assert.equal(zoomed.style.left, 60 - 138 * 2)
  assert.equal(zoomed.style.top, 20 - 148 * 2)
  assert.deepEqual(visibleTiles({ layer: 'M01', x: 20, y: 20 }, 1, 300, 300), [])
})

test('本地地图只接受同一目录结构下的 WebP 图块', () => {
  const files = [
    'map-tiles/M00/base/6/0/1.webp',
    'map-tiles/M10/base/6/4/7.webp',
    'other/file.webp',
    '../M05/base/6/4/7.webp',
    'map-tiles/M10/base/9/6/0.webp',
  ].map((webkitRelativePath) => ({ webkitRelativePath, type: 'image/webp' }))
  assert.deepEqual([...localTiles(files).keys()], ['M00/base/6/0/1.webp', 'M10/base/6/4/7.webp'])
})
