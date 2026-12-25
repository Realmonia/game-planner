import test from 'node:test'
import assert from 'node:assert/strict'
import { equipment, weaponStats } from '../src/games/elden-ring/equipment.ts'
import { inventoryFor } from '../src/save/inventory.ts'
import { suggestBuilds, buildStyles } from '../src/save/buildSuggestions.ts'

const id = (name) => equipment.find((t) => t.name === name).id
const kind = { 0: 'weapon', 1: 'armor', 2: 'talisman', 4: 'goods', 8: 'ash' }
function inventory(...rows) {
  return inventoryFor({
    items: rows.map((row) => {
      const [name, upgrade = 0, stored = false] = typeof row === 'string' ? [row] : row
      const key = id(name)
      return { kind: kind[key[0]], id: parseInt(key.slice(1), 16), quantity: 1, stored, upgrade }
    }),
  })
}
const high = Array(8).fill(99)
const none = new Set()
test('每个流派都有实际组合，空库存只建议收集核心物品', () => {
  const inv = inventory()
  const list = suggestBuilds(inv, high, none)
  assert.equal(list.length, buildStyles.length)
  assert.equal(new Set(list.map((t) => t.title)).size, 12)
  for (const t of list) {
    assert.ok(t.items.length)
    assert.deepEqual(
      t.missing,
      t.items.map((i) => i.id),
    )
    assert.equal(t.charm, undefined)
    assert.equal(t.points, 0)
    assert.equal(t.needs.length, 5)
  }
  assert.deepEqual(suggestBuilds(inv, high, none, { ownedOnly: true }), [])
})
test('只用已有装备时计入仓库，同一流派优先选强化进度更高的武器，护符只作可选项', () => {
  const inv = inventory(['打刀', 8], ['尸山血海', 9, true], '鲜血君王的欢愉')
  const list = suggestBuilds(inv, high, none, { ownedOnly: true })
  const first = list.find((t) => t.title === '出血近战')
  assert.deepEqual(
    first.items.map((i) => i.name),
    ['尸山血海'],
  )
  assert.equal(first.charm.name, '鲜血君王的欢愉')
  const pair = list.find((t) => t.title === '双刀连击')
  assert.equal(pair.items.length, 2)
  assert.ok(list.every((t) => !t.missing.length))
  assert.deepEqual(
    suggestBuilds(inventory('打刀'), high, none, { ownedOnly: true, style: '双刀连击' }),
    [],
  )
})
test('属性不足时不推荐，允许洗点后只重分可挪的点，不抹去出身或生存属性', () => {
  const inv = inventory('名刀月隐')
  const options = { style: '智力近战', query: 'moonVEIL', ownedOnly: true }
  const current = [29, 16, 17, 22, 18, 11, 22, 31]
  assert.deepEqual(suggestBuilds(inv, current, none, options), [])
  const [kit] = suggestBuilds(inv, current, none, { ...options, respec: true })
  assert.equal(kit.points, 12)
  const after = current.slice(3)
  for (const change of kit.changes) {
    assert.equal(after[weaponStats.indexOf(change.name)], change.from)
    after[weaponStats.indexOf(change.name)] = change.to
  }
  const sum = (t) => t.reduce((a, b) => a + b)
  assert.equal(sum(after), sum(current.slice(3)))
  assert.ok(after.every((n, i) => n >= Math.min(20, current[i + 3]) && n >= kit.needs[i]))
  assert.equal(after[2], 23)
  assert.deepEqual(current, [29, 16, 17, 22, 18, 11, 22, 31])
  assert.deepEqual(
    suggestBuilds(inv, [80, 80, 80, 20, 20, 11, 20, 20], none, { ...options, respec: true }),
    [],
  )
})
test('双手共持只折算力气，双刀和盾牌的单手要求保持原值', () => {
  const opt = { style: '双手重武器', query: '粉碎巨人槌' }
  const inv = inventory('粉碎巨人槌', '长牙', '打刀', '指纹石盾', '长剑')
  const forty = [10, 10, 10, 40, 25, 10, 10, 10]
  assert.equal(suggestBuilds(inv, forty, none, opt)[0].needs[0], 40)
  assert.deepEqual(suggestBuilds(inv, [10, 10, 10, 39, 25, 10, 10, 10], none, opt), [])
  assert.deepEqual(suggestBuilds(inv, forty, none, { ownedOnly: true, style: '直剑与盾' }), [])
  assert.deepEqual(
    suggestBuilds(inv, [10, 10, 10, 12, 25, 10, 10, 10], none, { ownedOnly: true, style: '双刀连击' }),
    [],
  )
})
test('法术必须配合匹配的施法工具，兼顾两者需求，最少缺件会随库存改变', () => {
  const opt = { style: '远程魔法', query: '岩石球' }
  const low = [10, 10, 10, 10, 10, 18, 10, 10]
  const inv = inventory('卡利亚权杖', '指头圣印记', '岩石球')
  const [kit] = suggestBuilds(inv, low, none, opt)
  assert.equal(kit.items[0].group, '法杖')
  assert.deepEqual(kit.missing, [kit.items[0].id])
  assert.deepEqual(suggestBuilds(inv, low, none, { ...opt, ownedOnly: true }), [])
  const full = inventory('卡利亚权杖', '陨石杖', '岩石球')
  assert.deepEqual(suggestBuilds(full, low, none, opt)[0].missing, [])
  const [dragon] = suggestBuilds(inventory('龙焰', '陨石杖'), high, none, { style: '龙飨吐息' })
  assert.equal(dragon.items[0].group, '圣印记')
  assert.deepEqual(dragon.missing, [dragon.items[0].id])
})
test('跳过无法取得的物品，但不移除已持有的同一物品', () => {
  const opt = { style: '智力近战', query: '暗月大剑' }
  const closed = new Set([id('暗月大剑')])
  assert.deepEqual(suggestBuilds(inventory(), high, closed, opt), [])
  assert.deepEqual(suggestBuilds(inventory('暗月大剑'), high, closed, opt)[0].missing, [])
  const inv = inventory('龙焰')
  const [first] = suggestBuilds(inv, high, none, { style: '龙飨吐息' })
  const alternatives = suggestBuilds(inv, high, new Set(first.missing), { style: '龙飨吐息' })
  assert.ok(alternatives.length)
  assert.ok(alternatives.every((t) => t.missing.length === 1 && !t.missing.includes(first.missing[0])))
})
test('战灰只搭配目录中可安装的武器，收集路线无需重复获取已有的武器', () => {
  const inv = inventory('名刀月隐', '打刀')
  const [kit] = suggestBuilds(inv, high, none, { style: '寒冷战灰' })
  const [weapon, ash] = kit.items
  assert.equal(weapon.name, '打刀')
  assert.ok(weapon.allow.includes(ash.id))
  assert.deepEqual(kit.missing, [ash.id])
  assert.deepEqual(suggestBuilds(inv, high, none, { style: '寒冷战灰', query: '名刀月隐' }), [])
})
