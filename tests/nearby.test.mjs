import assert from 'node:assert/strict'
import test from 'node:test'
import { nearbyPoints } from '../src/save/nearby.ts'
import { mapPoints } from '../src/save/mapPoints.ts'

const empty = new Set()
const save = { layer: 'M00', x: 1958, y: 3755, kind: 'save', label: '上次保存位置' }
const screen = { layer: 'M10', x: 4282, y: 5283, kind: 'screen', label: '上次开图定位' }

test('没有位置或坐标无效时不猜测附近地点', () => {
  assert.deepEqual(nearbyPoints(undefined, empty), [])
  assert.deepEqual(nearbyPoints({ ...save, x: NaN }, empty), [])
})

test('从存档切到开图、地下手动选点和赐福时，依据同层直线距离重新排列', () => {
  const manual = { ...save, layer: 'M01', kind: 'manual' }
  const grace = { ...save, kind: 'grace', x: 3695, y: 7344 }
  for (const center of [save, screen, manual, grace]) {
    const rows = nearbyPoints(center, empty)
    assert.equal(rows.length, 3)
    assert.ok(rows.every(({ point }) => point.layer === center.layer))
    assert.ok(rows.every((r, i) => !i || r.distance >= rows[i - 1].distance))
  }
  assert.equal(nearbyPoints(save, empty)[0].point.name, '夜与火之剑')
  assert.deepEqual(
    nearbyPoints(screen, empty).map((r) => r.point.name),
    ['神兽舞台', '神兽头部', '红狮子弗蕾亚'],
  )
  assert.equal(nearbyPoints(grace, empty)[0].point.name, '白面具梵雷')
})

test('地图北朝上，更新坐标后方位改变，重合时不给方向', () => {
  for (const [dx, dy, expected] of [
    [0, 0, '图上重合'],
    [0, 2, '北'],
    [2, -2, '西南'],
    [-1, 0, '东'],
  ]) {
    const center = { ...save, x: save.x + dx, y: save.y + dy }
    assert.equal(nearbyPoints(center, empty)[0].direction, expected)
  }
})

test('按收集编号隐藏已确认目标，未记录收集状态的地点保留参考', () => {
  const completed = new Set(['0020A760', '01CBE660'])
  const items = nearbyPoints(save, completed, 'item')
  assert.ok(items.every(({ point }) => point.kind === 'item' && !completed.has(point.collectionId)))
  assert.equal(items[0].point.name, '黄金种子')
  assert.equal(items[0].point.collectionId, undefined)
  const all = new Set(mapPoints.map((p) => p.collectionId).filter(Boolean))
  assert.deepEqual(nearbyPoints(save, all, 'grace'), [])
  assert.ok(nearbyPoints(screen, all, 'npc').every(({ point }) => point.kind === 'npc'))
})

test('同名材料只列最近一处，王城和灰城同位置赐福分别核对再去重', () => {
  const fragments = nearbyPoints({ ...screen, x: 5522, y: 3863 }, empty, 'item')
  assert.equal(fragments[0].point.name, '幽影树碎片')
  assert.equal(fragments[0].distance, 0)
  assert.equal(new Set(fragments.map((r) => r.point.name)).size, 3)
  const throne = { ...save, x: 4534, y: 3737 }
  assert.equal(nearbyPoints(throne, empty, 'grace').filter((r) => r.distance === 0).length, 1)
  assert.equal(
    nearbyPoints(throne, new Set(['grace-71100']), 'grace')[0].point.collectionId,
    'grace-71120',
  )
})
