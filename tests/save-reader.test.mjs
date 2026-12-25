import test from 'node:test'
import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { saveFixture } from './fixtures/save.mjs'
import { readSave } from '../src/save/reader.ts'
import { readFlag } from '../src/save/binaryFlags.ts'

test('角色资料与事件独立，跳过空槽，兼容两种物品表长度', () => {
  const file = saveFixture([
    { version: 81, name: '第一个角色', flags: [50, 10000800, 1034509421, 71000] },
    {
      slot: 9,
      name: '第十个角色',
      level: 12,
      cycle: 3,
      seconds: 888,
      deaths: 23,
      lastGrace: 11002950,
      stats: [13, 12, 12, 11, 11, 11, 11, 10],
      flags: [1252380800, 12027080, 400159, 14000850],
    },
  ])
  // 检查读取器遵守传入的视图范围，不修改输入，也不把后续字节变化带入旧结果。
  const input = Buffer.concat([Buffer.from([23]), file]).subarray(1)
  const hash = () => createHash('sha256').update(input).digest('hex')
  const before = hash()
  const [a, b, ...rest] = readSave(input)
  assert.equal(hash(), before)
  input.fill(0)
  assert.deepEqual(rest, [])
  assert.deepEqual([a.slot, a.name, a.cycle, a.level, a.version], [0, '第一个角色', 1, 11, 81])
  assert.deepEqual([b.slot, b.name, b.cycle, b.level, b.version], [9, '第十个角色', 3, 12, 251])
  assert.deepEqual([b.seconds, b.lastGrace, b.deaths], [888, 11002950, 23])
  assert.deepEqual(b.stats, [13, 12, 12, 11, 11, 11, 11, 10])
  for (const id of [50, 10000800, 1034509421, 71000]) {
    assert.equal(a.flag(id), true)
    assert.equal(b.flag(id), false)
  }
  for (const id of [1252380800, 12027080, 400159, 14000850]) {
    assert.equal(a.flag(id), false)
    assert.equal(b.flag(id), true)
  }
  for (const id of [-1, Infinity, 0.5, 10006800, 1034501421, 1030280800, 20000800]) {
    assert.equal(a.flag(id), null)
  }
  assert.equal(readFlag(new Uint8Array(1), 8), null)
})

test('区分武器强化和质变，保留重复武器、稀疏物品格、关键道具与仓库', () => {
  const items = [
    { kind: 'weapon', id: 1000100, upgrade: 25 },
    { kind: 'weapon', id: 1000100, upgrade: 3 },
    { kind: 'armor', id: 10000 },
    { kind: 'talisman', id: 1100 },
    { kind: 'ash', id: 11000 },
    { kind: 'goods', id: 10100, quantity: 7 },
    { kind: 'goods', id: 8000, key: true, quantity: 3 },
    { kind: 'goods', id: 10100, quantity: 2, stored: true },
    { kind: 'goods', id: 8186, stored: true, key: true },
  ]
  const [role] = readSave(saveFixture([{ items }]))
  assert.deepEqual(
    role.items,
    items.map(({ key, ...item }) => ({ quantity: 1, stored: false, upgrade: 0, ...item })),
  )
})

test('拒绝截断文件、空目录、无效槽位，校验失败时不返回部分读数', () => {
  assert.throws(() => readSave(new Uint8Array()), /完整/)
  assert.throws(() => readSave(saveFixture([])), /可用角色/)
  const file = saveFixture([{}, { slot: 5 }])
  assert.throws(() => readSave(file.subarray(0, -1)), /完整/)
  for (const [offset, expected] of [
    [0, /完整/],
    [0x50, /版本/],
    [0x19003b4, /校验/],
    [0x310 + 5 * 0x280010 + 321, /校验/],
  ]) {
    file[offset] ^= 1
    assert.throws(() => readSave(file), expected)
    file[offset] ^= 1
  }
})

test('校验值正确仍须核对版本、属性、等级、物品数量', () => {
  for (const values of [
    { version: 252 },
    { version: 0 },
    { stats: [100] },
    { level: 714 },
    { inventoryCount: 2690 },
    { inventoryCount: 1 },
  ]) {
    assert.throws(() => readSave(saveFixture([values])), /不支持|不一致|不完整/)
  }
})
