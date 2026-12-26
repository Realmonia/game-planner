import test from 'node:test'
import assert from 'node:assert/strict'
import { saveFixture } from './fixtures/save.mjs'
import { readSave } from '../src/save/reader.ts'
import { readSavePosition } from '../src/save/savePosition.ts'

function worldData(mapId, xyz, lengths = [4, 80, 40, 104, 44]) {
  const sections = lengths.map((size) => {
    const bytes = Buffer.alloc(4 + size, 0xff)
    bytes.writeUInt32LE(size)
    return bytes
  })
  const coordinates = Buffer.alloc(61 + 15)
  xyz.forEach((value, i) => coordinates.writeFloatLE(value, i * 4))
  coordinates.writeUInt32LE(mapId, 12)
  // 让联机记录和复活点与角色位置明显不同。
  coordinates.writeFloatLE(999, 33)
  coordinates.writeUInt32LE(11002950, 63)
  return Buffer.concat([...sections, coordinates])
}

test('同一存档里按角色读取地图和局部坐标，兼容不同长度的物品表和场景记录', () => {
  const file = saveFixture([
    {
      version: 81,
      mapId: 0x3c2a2400,
      lastGrace: 10002950,
      worldData: worldData(0x3c2a2400, [8.25, -1, 0]),
    },
    {
      slot: 9,
      items: [{ kind: 'weapon', id: 10000 }],
      mapId: 0x0c010002,
      worldData: worldData(0x0c010002, [-222.5, 3, 90.125], [0, 64, 0, 56, 4]),
    },
  ])
  const [a, b] = readSave(file)
  assert.equal(a.lastGrace, 10002950)
  assert.deepEqual(a.position, { mapId: 'm60_42_36_00', x: 8.25, y: -1, z: 0 })
  assert.deepEqual(b.position, { mapId: 'm12_01_00_02', x: -222.5, y: 3, z: 90.125 })
})

test('位置缺失、地图不一致、数据越界或数值异常时仍保留角色进度', () => {
  const mapId = 0x3d282100
  const slots = readSave(
    saveFixture(
      [
        {},
        { mapId, worldData: worldData(0x3d282200, [1, 2, 3]) },
        { mapId: 0xffffffff, worldData: worldData(0xffffffff, [1, 2, 3]) },
        { mapId, worldData: worldData(mapId, [NaN, 2, 3]) },
        { mapId, worldData: worldData(mapId, [1, 2, Infinity]) },
        { mapId, worldData: worldData(mapId, [0, 0, 0]) },
        { mapId, worldData: Buffer.alloc(4, 0xff) },
      ].map((options) => ({ ...options, flags: [50], lastGrace: 10002950 })),
    ),
  )
  for (const slot of slots) {
    assert.equal(slot.position, undefined)
    assert.equal(slot.flag(50), true)
    assert.equal(slot.lastGrace, 10002950)
  }
})

test('场景段或坐标段不完整时不越过角色边界读取后续数据', () => {
  const mapId = 0x3d282100
  const data = Buffer.alloc(128)
  data.writeUInt32LE(mapId, 4)
  worldData(mapId, [1, 2, 3], [0, 0, 0, 0, 0]).copy(data, 8)
  const read = (length) => readSavePosition(new DataView(data.buffer, data.byteOffset, length), 8)
  assert.equal(read(8 + 19), undefined)
  assert.equal(read(8 + 20 + 60), undefined)
  assert.deepEqual(read(8 + 20 + 61), { mapId: 'm61_40_33_00', x: 1, y: 2, z: 3 })
})
