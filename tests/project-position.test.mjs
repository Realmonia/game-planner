import assert from 'node:assert/strict'
import test from 'node:test'
import { MAP_SIZE, projectPosition } from '../src/save/projectPosition.ts'

function locate(mapId, x = 0, z = 0, y = 0) {
  return projectPosition({ mapId, x, y, z })
}

test('地表小格、中格、大格表达同一点时重合，向东向北移动与原图像素一一对应', () => {
  const point = { layer: 'M00', x: 3712, y: 7296 }
  assert.deepEqual(locate('m60_42_36_00'), point)
  assert.deepEqual(locate('m60_21_18_01', -128, -128), point)
  assert.deepEqual(locate('m60_10_09_02', 128, -384), point)
  assert.deepEqual(locate('m60_42_36_00', 9.25, 19.5, 350), { layer: 'M00', x: 3721.25, y: 7276.5 })
  assert.deepEqual(locate('m60_45_36_10'), locate('m60_45_36_00'))
  assert.deepEqual(locate('m61_44_45_10'), { layer: 'M10', x: 4224, y: 4992 })
})

test('相连场景跨区定位一致，能识别灰城、最终战及塔之镇', () => {
  const capital = { layer: 'M00', x: 4537, y: 3761 }
  assert.deepEqual(locate('m11_05_00_00', 40, -440), capital)
  assert.deepEqual(locate('m19_00_00_00', 40, -440), capital)
  assert.deepEqual(locate('m20_00_00_00', 20, 525), locate('m20_01_00_00'))
  assert.deepEqual(locate('m20_00_00_00', 12, 18), { layer: 'M10', x: 4344, y: 5577 })
  assert.deepEqual(locate('m13_00_00_00'), { layer: 'M00', x: 8489, y: 4836 })
  assert.deepEqual(locate('m15_00_00_00'), { layer: 'M00', x: 5614, y: 1369 })
})

test('地下河流按近处参照点选择偏移，地表洞窟沿用相应地图', () => {
  assert.deepEqual(locate('m12_01_00_00', 400, -120), { layer: 'M01', x: 2776, y: 4657 })
  assert.deepEqual(locate('m12_01_00_00', 1690, 1240), { layer: 'M01', x: 4031, y: 3291 })
  assert.deepEqual(locate('m12_02_00_00', 930, 1180), { layer: 'M01', x: 4770, y: 7012 })
  assert.deepEqual(locate('m12_02_00_00', 1550, 1910), { layer: 'M01', x: 5392, y: 6285 })
  assert.deepEqual(locate('m30_02_00_00', -25, 10), locate('m60_41_37_00', -25, 10))
  assert.deepEqual(locate('m43_01_00_00', 0, -70), locate('m61_48_41_00', 0, -70))
})

test('缺少可信对应位置、编号错误或坐标越界时不返回定位', () => {
  assert.equal(projectPosition(), undefined)
  for (const mapId of [
    'm11_10_00_00',
    'm11_71_00_00',
    'm25_00_00_00',
    'm60_41_37_99',
    'm20_00_01_00',
    'm60_00_00_00',
    'm61_99_99_00',
    'm60_41_37_00_more',
    'm20_00',
    'm31_08_00_00',
  ]) {
    assert.equal(locate(mapId), undefined, mapId)
  }
  assert.equal(locate('m20_00_00_00', Infinity), undefined)
  assert.equal(locate('m20_00_00_00', 1, NaN), undefined)
  assert.equal(locate('m20_00_00_00', 1, 2, -Infinity), undefined)
  assert.equal(locate('m20_00_00_00', -MAP_SIZE), undefined)
  assert.equal(locate('m20_00_00_00', 0, -MAP_SIZE), undefined)
})
