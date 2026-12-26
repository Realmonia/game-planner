import assert from 'node:assert/strict'
import test from 'node:test'
import { collectionFor } from '../src/save/collection.ts'
import { readEvents } from '../src/save/events.ts'
import { graceFlags } from '../src/save/flagGraces.ts'
import { inventoryFor } from '../src/save/inventory.ts'
import { mapPoints } from '../src/save/mapPoints.ts'
import { hasTile } from '../src/save/mapTiles.ts'
import { MAP_SIZE } from '../src/save/projectPosition.ts'

const graces = mapPoints.filter((point) => point.kind === 'grace')

test('标记逐个落在可显示的原图范围内，缩放后仍有对应图块', () => {
  assert.equal(new Set(mapPoints.map((point) => point.id)).size, mapPoints.length)
  for (const { id, name, x, y, layer } of mapPoints) {
    assert.ok(id && name.trim())
    for (const n of [x, y]) assert.ok(Number.isInteger(n) && n >= 0 && n < MAP_SIZE, id)
    for (let z = 0; z <= 6; z++) {
      const span = 256 * 2 ** (6 - z)
      assert.ok(hasTile(layer, z, Math.floor(x / span), Math.floor(y / span)), id)
    }
  }
})

test('以休息地点编号查赐福，以点亮记录查收集状态，同一位置可以对应王城与灰城', () => {
  const byRest = new Map(graces.map((point) => [point.graceId, point]))
  assert.equal(byRest.size, graces.length)
  for (const point of graces) assert.ok(Number.isSafeInteger(point.graceId) && point.graceId > 0)
  assert.equal(byRest.get(1042362951).collectionId, 'grace-76101')
  assert.equal(byRest.get(1042362951).name, '引导之始')
  assert.equal(byRest.get(1042361951), undefined)
  assert.equal(byRest.get(76101), undefined)
  assert.equal(byRest.get(12052950).layer, 'M01')
  assert.equal(byRest.get(19002950).name, '濒毁玛莉卡')
  const theatre = byRest.get(20002950)
  assert.deepEqual([theatre.name, theatre.layer, theatre.x, theatre.y], ['神兽舞台', 'M10', 4282, 5283])
  assert.equal(theatre.collectionId, undefined)
  const overlapping = graces.filter((point) => point.name.includes('艾尔登宝座'))
  assert.equal(overlapping.length, 2)
  assert.deepEqual(overlapping.map((p) => p.collectionId).sort(), ['grace-71100', 'grace-71120'])
  assert.equal(overlapping[0].x, overlapping[1].x)
  assert.equal(overlapping[0].y, overlapping[1].y)
  const linked = new Set(graces.map((p) => p.collectionId))
  assert.deepEqual(
    Object.keys(graceFlags).filter((flag) => !linked.has('grace-' + flag)),
    ['71190'],
  )
})

test('地图目标与收集清单共用编号、名称和状态，未接入清单的标记不冒充可规划目标', () => {
  const events = readEvents({ flag: (id) => id === 76101, cycle: 1 })
  const inventory = inventoryFor({
    items: [{ kind: 'weapon', id: 2140000, quantity: 1, stored: true, upgrade: 0 }],
  })
  const catalog = collectionFor(events, inventory)
  const rows = new Map(catalog.rows.map((row) => [row.id, row]))
  const linked = mapPoints.filter((point) => point.collectionId)
  assert.equal(new Set(linked.map((p) => p.collectionId)).size, linked.length)
  for (const p of linked) {
    assert.equal(rows.get(p.collectionId)?.name, p.name, p.id)
    assert.equal(rows.get(p.collectionId).kind === 'grace', p.kind === 'grace')
  }
  const sword = linked.find((p) => p.name === '夜与火之剑')
  assert.deepEqual([sword.layer, sword.x, sword.y, sword.collectionId], ['M00', 1958, 3755, '0020A760'])
  assert.equal(rows.get(sword.collectionId).status, 'done')
  assert.equal(rows.get('grace-76101').status, 'done')
  assert.equal(rows.get('grace-76100').status, 'open')
  assert.ok(!linked.some((p) => p.kind === 'npc' || p.layer === 'M10' || p.name === '黄金种子'))
})

test('人物可以在不同地图出现，塔之镇在神兽舞台附近能找到战前人物与战后物品', () => {
  const blaidd = mapPoints.filter((p) => p.kind === 'npc' && p.name === '半狼布莱泽')
  assert.deepEqual(new Set(blaidd.map((p) => p.layer)), new Set(['M00', 'M01']))
  const theatre = graces.find((p) => p.name === '神兽舞台')
  const close = mapPoints.filter(
    (p) => p.layer === theatre.layer && Math.hypot(p.x - theatre.x, p.y - theatre.y) < 90,
  )
  assert.ok(close.some((p) => p.kind === 'npc' && p.name === '红狮子弗蕾亚' && p.hint.includes('召唤')))
  assert.ok(close.some((p) => p.kind === 'item' && p.name === '神兽头部' && p.hint.includes('击败')))
  assert.ok(close.some((p) => p.kind === 'item' && p.name === '幽影树碎片'))
})
