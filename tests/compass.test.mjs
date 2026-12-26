import test from 'node:test'
import assert from 'node:assert/strict'
import { compassDirection } from '../src/save/compass.ts'

// 用简单的线段和灰色背景合成测试画面，不需要游戏截图。
const strokes = {
  N: [
    [-2, 53, -2, 60],
    [2, 53, 2, 60],
    [-2, 55, 2, 59],
  ],
  E: [
    [-2, 52, -2, 60],
    [-2, 52, 2, 52],
    [-2, 56, 1, 56],
    [-2, 60, 2, 60],
  ],
  S: [
    [2, 52, -2, 56],
    [-2, 56, 2, 57],
    [2, 57, -2, 61],
  ],
  W: [
    [-2.5, 54, -2.5, 60],
    [2.5, 54, 2.5, 60],
    [-2.5, 60, 0, 58],
    [0, 58, 2.5, 60],
  ],
}

function frame(labels, { bright = false, bar = true, center = true } = {}) {
  const data = new Uint8ClampedArray(960 * 540 * 4)
  const base = bright ? 205 : 40
  const ink = bright ? 55 : 170
  const draw = (x, y, level) => {
    const i = 4 * (960 * y + x)
    data[i] = data[i + 1] = data[i + 2] = level
    data[i + 3] = 255
  }
  for (let x = 380; x < 580; x++) {
    for (let y = 50; y < 74; y++) {
      draw(x, y, bar && Math.abs(y - 67) <= 1 ? (2 * base + ink) / 3 : base)
      const radius = Math.abs(x - 479.5) + Math.abs(y - 67)
      if (center && radius < 4) draw(x, y, radius < 3 ? 155 : 65)
    }
  }
  for (const [letter, column] of labels) {
    for (const [a, b, c, d] of strokes[letter]) {
      for (let step = 0; step <= 40; step++) {
        const x = column + a + ((c - a) * step) / 40
        const y = b + ((d - b) * step) / 40
        for (let i = Math.floor(x); i <= Math.ceil(x); i++) {
          for (let j = Math.floor(y); j <= Math.ceil(y); j++) {
            const value = base + (ink - base) * (1 - Math.abs(i - x)) * (1 - Math.abs(j - y))
            const old = data[4 * (j * 960 + i)]
            if (Math.abs(value - base) > Math.abs(old - base)) draw(i, j, value)
          }
        }
      }
    }
  }
  return { width: 960, height: 540, data }
}

test('横线中点附近的四个主方向能在亮、暗两种背景上辨认', () => {
  for (const bright of [true, false]) {
    for (const [letter, name] of Object.entries({ N: '北', E: '东', S: '南', W: '西' })) {
      assert.equal(compassDirection(frame([[letter, 480]], { bright })), name, letter)
    }
  }
})

test('两个字母之间的方向按罗盘顺序读取，包括西到北的交界', () => {
  for (const [pair, name] of Object.entries({ NE: '东北', ES: '东南', SW: '西南', WN: '西北' })) {
    assert.equal(
      compassDirection(
        frame([
          [pair[0], 429],
          [pair[1], 531],
        ]),
      ),
      name,
      pair,
    )
  }
})

test('无横线、无指针、字母顺序或间距错误、接近方向分界时不猜测', () => {
  assert.equal(compassDirection(frame([])), undefined)
  assert.equal(compassDirection(frame([['N', 480]], { bar: false })), undefined)
  assert.equal(compassDirection(frame([['E', 480]], { center: false })), undefined)
  for (const labels of [
    [
      ['E', 429],
      ['N', 531],
    ],
    [
      ['N', 429],
      ['E', 524],
    ],
    [['W', 429]],
    [
      ['N', 455],
      ['E', 557],
    ],
  ])
    assert.equal(compassDirection(frame(labels)), undefined)
})

test('不完整、透明或者分辨率不符的画面不输出方向', () => {
  const input = frame([['N', 480]])
  assert.equal(compassDirection({ ...input, width: 720, height: 720 }), undefined)
  assert.equal(compassDirection({ ...input, data: input.data.slice(0, -1) }), undefined)
  input.data.fill(0)
  assert.equal(compassDirection(input), undefined)
})
