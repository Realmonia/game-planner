import test from 'node:test'
import assert from 'node:assert/strict'
import { endpointView } from '../src/save/endpointView.ts'
import { walkthroughs } from '../src/save/walkthroughs.ts'

test('三条分步指引在宽屏和小窗口都能同时看到两端，短距离优先放大', () => {
  assert.ok(walkthroughs.length >= 3)
  for (const { start, end } of walkthroughs) {
    for (const [width, height] of [
      [840, 600],
      [320, 270],
      [320, 200],
    ]) {
      const { focus, scale } = endpointView({ start, end }, width, height)
      assert.equal(focus.x, (start.x + end.x) / 2)
      assert.equal(focus.y, (start.y + end.y) / 2)
      if (width === 840) assert.equal(scale, 2)
      for (const point of [start, end]) {
        assert.equal(point.layer, focus.layer)
        assert.ok(Math.abs(point.x - focus.x) * scale <= width / 2 - 80)
        assert.ok(Math.abs(point.y - focus.y) * scale <= height / 2 - 70)
      }
      assert.ok(Math.hypot(end.x - start.x, end.y - start.y) * scale >= 36)
    }
  }
})

test('重合点、单轴路线和等待测量的地图均保持有效缩放比例', () => {
  const start = { layer: 'M10', x: 3000, y: 4000 }
  assert.deepEqual(endpointView({ start, end: start }, 800, 480), { focus: start, scale: 2 })
  const end = { ...start, y: 7100 }
  const { scale } = endpointView({ start, end }, 800, 480)
  assert.ok(scale > 0.03125 && (end.y - start.y) * scale < 480)
  assert.equal(endpointView({ start, end }, 0, 0).scale, 0.03125)
})
