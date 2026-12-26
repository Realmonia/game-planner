import assert from 'node:assert/strict'
import test from 'node:test'
import { alignMap } from '../src/save/alignMap.ts'

function pixels(width, height, get) {
  const data = new Uint8ClampedArray(width * height * 4)
  for (let y = 0; y < height; y++)
    for (let x = 0; x < width; x++) {
      const i = 4 * (y * width + x)
      const value = get(x, y)
      if (value === undefined) continue
      data[i] = value
      data[i + 1] = value * 0.87
      data[i + 2] = value * 0.65
      data[i + 3] = 255
    }
  return { width, height, data }
}

// 测试地形只由不同尺度的伪随机线条和阴影组成。
function terrain(x, y, seed = 1) {
  let gray = 142
  for (const block of [5, 13, 27, 51]) {
    const k = seed * 11 + Math.floor(x / block) * 5.367 + Math.floor((y + x * 0.31) / block) * 2.141
    gray += Math.sin(k * 1732.19) * Math.cos(k * 3414.17) * 39
  }
  return gray
}

function crop(map, scale, left, top, width = 640, height = 360, overlay = false) {
  return pixels(width, height, (x, y) => {
    const u = Math.floor((x + 0.5 - left) / scale),
      v = Math.floor((y + 0.5 - top) / scale)
    const i = (u + v * map.width) * 4
    if (u < 0 || v < 0 || u >= map.width || v >= map.height || !map.data[i + 3]) return 42
    if (overlay) {
      if (y < 32 || y > height - 36) return 25
      if (((x % 81) - 40) ** 2 + ((y % 67) - 35) ** 2 < 9 ** 2) return 233
    }
    return 17 + map.data[i] * 0.78
  })
}

const texture = pixels(812, 608, (x, y) => terrain(x, y))

test('平移和非整数缩放后可还原坐标，画面存在遮挡与亮度差异', () => {
  for (const [scale, left, top] of [
    [0.61, 52, -12],
    [1, -69, -92],
    [1.85, -121, -80],
    [4.27, -1350, -940],
  ]) {
    const frame = crop(texture, scale, left, top, 640, 360, true)
    const result = alignMap(frame, texture)
    assert.ok(result, '未对齐比例 ' + scale)
    assert.ok(result.score > 0 && result.score <= 1)
    for (const [x, y] of [
      [100, 80],
      [512, 240],
    ]) {
      assert.ok(Math.abs(((x - left) / scale) * result.scale + result.left - x) < 4)
      assert.ok(Math.abs(((y - top) / scale) * result.scale + result.top - y) < 4)
    }
  }
})

test('底图透明边缘不参与匹配', () => {
  const map = pixels(860, 768, (x, y) =>
    x < 240 || x > 810 || y < 125 || y > 480 ? undefined : terrain(x, y),
  )
  const result = alignMap(crop(map, 1, -90, -135), map)
  assert.ok(result)
  assert.ok(Math.abs(result.top + 135) < 1 && Math.abs(result.left + 90) < 1)
})

test('纯色、不相关画面、无有效底图、格式损坏都不能给出位置', () => {
  assert.equal(
    alignMap(
      pixels(640, 360, () => 112),
      texture,
    ),
    undefined,
  )
  assert.equal(
    alignMap(
      pixels(640, 360, (x, y) => terrain(y, x, 53)),
      texture,
    ),
    undefined,
  )
  assert.equal(
    alignMap(
      texture,
      pixels(640, 360, () => undefined),
    ),
    undefined,
  )
  assert.equal(alignMap({ ...texture, width: 144 }, texture), undefined)
})

test('重复纹理不能用于唯一定位', () => {
  for (const period of [72, 347]) {
    const map = pixels(800, 510, (x, y) => terrain(x % period, y))
    const found = alignMap(crop(map, 1, -7, -35, 320, 260), map)
    assert.equal(found, undefined)
  }
})
