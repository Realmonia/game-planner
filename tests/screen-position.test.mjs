import test from 'node:test'
import assert from 'node:assert/strict'
import { toScreen, fromScreen, fitLandmarks, sameLocation } from '../src/save/screenPosition.ts'

test('画面和底图按实际位置双向换算，不以屏幕中心代替角色', () => {
  const transform = { scale: 0.4, left: -1100, top: -2660 }
  const location = { x: 3600, y: 7310, layer: 'M00' }
  assert.deepEqual(toScreen(location, transform), { x: 340, y: 264 })
  assert.deepEqual(fromScreen({ x: 340, y: 264 }, transform, 'M00'), location)
  assert.equal(sameLocation(location, { ...location, layer: 'M01' }), false)
  assert.equal(sameLocation(location, { ...location, x: 3800 }), false)
  assert.equal(sameLocation(location, { ...location, x: 3610 }), true)
  assert.equal(sameLocation(undefined, location), false)
  assert.equal(fromScreen({ x: 1, y: 2 }, { ...transform, scale: 0 }, 'M00'), undefined)
  assert.equal(fromScreen({ x: 1, y: 2 }, { ...transform, left: 1000 }, 'M00'), undefined)
  assert.equal(fromScreen({ x: 1, y: 2 }, { scale: 1, left: 0, top: 0 }, 'M01'), undefined)
})

test('两处赐福可以校准缩放与平移，拒绝距离太小、方向错误和跨层的点', () => {
  const a = { map: { layer: 'M00', x: 3710, y: 7120 }, screen: { x: 110, y: 112 } }
  const b = { map: { layer: 'M00', x: 4910, y: 7520 }, screen: { x: 710, y: 312 } }
  const placement = fitLandmarks(a, b)
  assert.deepEqual(placement, { scale: 0.5, left: -1745, top: -3448 })
  assert.deepEqual(toScreen(a.map, placement), a.screen)
  assert.equal(fitLandmarks(a, a), undefined)
  assert.equal(fitLandmarks(a, { ...b, screen: { x: 300, y: 150 } }), undefined)
  assert.equal(fitLandmarks(a, { ...b, map: { ...b.map, layer: 'M10' } }), undefined)
})
