import test from 'node:test'
import assert from 'node:assert/strict'
import { playerIcon } from '../src/save/playerIcon.ts'

function screen(width = 960, height = 540) {
  const data = new Uint8ClampedArray(width * height * 4)
  for (let i = 0; i < data.length; i += 4) {
    data[i] = 137
    data[i + 1] = 127
    data[i + 2] = 90
    data[i + 3] = 255
  }
  return { width, height, data }
}

// 用几何形状单独控制菱形、圆环和长针，不读取图片或游戏文件。
function shape(frame, x, y, options = {}) {
  const { width, height, data } = frame
  const { type = 'player', angle = Math.PI / 3, circle = true, needle = true, scale = 1 } = options
  const span = Math.ceil(21 * scale)
  for (let i = Math.max(0, x - span); i < Math.min(width, x + span); i++) {
    for (let j = Math.max(0, y - span); j < Math.min(height, y + span); j++) {
      const u = (i + 0.5 - x) / scale,
        v = (j + 0.5 - y) / scale
      const r = Math.hypot(u, v)
      const q = u * Math.cos(angle) + v * Math.sin(angle)
      const p = u * Math.sin(angle) - v * Math.cos(angle)
      const mark = 4 * (i + j * width)
      const gold = [246, 218, 96]
      if (type === 'cursor') {
        if (
          Math.abs(r - 10) < 0.7 ||
          Math.abs(r - 12) < 0.55 ||
          (r > 7 && Math.min(Math.abs(u), Math.abs(v)) < 0.65)
        )
          data.set([245, 245, 245], mark)
        continue
      }
      if (r < 8.6) data.set([55, 43, 31], mark)
      if (circle && Math.abs(r - 7.25) < 0.55) data.set([204, 176, 66], mark)
      if (type === 'grace') {
        if (Math.abs(r - 4.7) < 0.55 || (Math.abs(u) < 1.1 && Math.abs(v) < 4)) data.set(gold, mark)
        continue
      }
      if (Math.abs(u) / 3.7 + Math.abs(v) / 5.5 <= 1) data.set(gold, mark)
      if (needle && q > 7 && q < 18 && Math.abs(p) < 0.95) data.set(gold, mark)
    }
  }
}

test('角色标记随地图平移，中心十字和赐福不能改变结果', () => {
  const frame = screen()
  shape(frame, 480, 270, { type: 'cursor' })
  shape(frame, 563, 282, { type: 'grace' })
  assert.equal(playerIcon(frame), undefined)
  shape(frame, 434, 217)
  assert.deepEqual(playerIcon(frame), { x: 434, y: 217 })
  const moved = screen()
  shape(moved, 480, 270, { type: 'cursor' })
  shape(moved, 653, 381, { angle: -1.7 })
  assert.deepEqual(playerIcon(moved), { x: 653, y: 381 })
})

test('图标可以与地图十字重合，在宽屏画面中也可偏离中央', () => {
  const frame = screen()
  shape(frame, 480, 270, { angle: 0.8 * Math.PI })
  shape(frame, 480, 270, { type: 'cursor' })
  assert.deepEqual(playerIcon(frame), { x: 480, y: 270 })
  const wide = screen(1280)
  shape(wide, 1080, 205, { angle: 0.1 })
  assert.deepEqual(playerIcon(wide), { x: 1080, y: 205 })
})

test('缺少圆环、缺少长针、近边缘不完整、两个候选或非地图画面均不认作玩家', () => {
  const frame = screen()
  shape(frame, 50, 80, { circle: false })
  shape(frame, 480, 270, { needle: false })
  shape(frame, 5, 100)
  shape(frame, 800, 130, { angle: Math.PI })
  shape(frame, 800, 130, { type: 'cursor' }) // 十字完全遮住金针。
  assert.equal(playerIcon(frame), undefined)
  shape(frame, 300, 220)
  shape(frame, 550, 410, { angle: -1.2 })
  assert.equal(playerIcon(frame), undefined)
  const noisy = screen()
  for (let i = 0; i < noisy.data.length; i += 4) {
    noisy.data[i] = (i * 163) % 263
    noisy.data[i + 1] = (i * 67) % 269
    noisy.data[i + 2] = (i * 173) % 251
  }
  assert.equal(playerIcon(noisy), undefined)
  assert.equal(playerIcon({ width: 960, height: 540, data: new Uint8ClampedArray(7) }), undefined)
})

test('轮廓模糊时不返回上一次或猜测的位置', () => {
  const frame = screen()
  shape(frame, 375, 250)
  assert.deepEqual(playerIcon(frame), { x: 375, y: 250 })
  const copy = frame.data.slice()
  for (let y = 220; y < 280; y++)
    for (let x = 345; x < 405; x++) {
      for (let channel = 0; channel < 3; channel++) {
        const center = (y * frame.width + x) * 4 + channel
        let sum = 0
        for (let dy = -2; dy <= 2; dy++)
          for (let dx = -2; dx <= 2; dx++) sum += copy[center + 4 * (dy * frame.width + dx)]
        frame.data[center] = sum / 25
      }
    }
  assert.equal(playerIcon(frame), undefined)
})
