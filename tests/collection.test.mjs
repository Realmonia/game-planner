import test from 'node:test'
import assert from 'node:assert/strict'
import { equipment } from '../src/games/elden-ring/equipment.ts'
import { engine, steps } from '../src/games/elden-ring/progress.ts'
import { atlas } from '../src/games/elden-ring/world.ts'
import { dragonIncome, heartsFrom } from '../src/games/elden-ring/routeSupplies.ts'
import { collectionFor, countRegions, legendary } from '../src/save/collection.ts'
import { collectionRoute, outstanding } from '../src/save/collectionRoute.ts'
import { readEvents } from '../src/save/events.ts'
import { inventoryFor } from '../src/save/inventory.ts'

function sample(flags = [], items = []) {
  const events = readEvents({ flag: (id) => flags.includes(id), cycle: 1 })
  const inventory = inventoryFor({ items })
  const catalog = collectionFor(events, inventory)
  const find = (name) => catalog.rows.find((r) => r.name === name)
  const route = (ids, marked = new Set()) => collectionRoute(catalog, ids, events, inventory, marked)
  return { catalog, find, route }
}
const weapon = (id, stored = false) => ({ kind: 'weapon', id, quantity: 1, stored, upgrade: 0 })
const all = sample()
test('目录的每个目标都能定位到地区和获取提示，三组传说物品独立计数', () => {
  const rows = all.catalog.rows
  assert.equal(rows.length, equipment.length + 131 + 314)
  assert.equal(new Set(rows.map((r) => r.id)).size, rows.length)
  assert.ok(rows.every((r) => atlas[r.region] && r.detail.trim() && r.gates.every((k) => steps[k])))
  assert.equal(
    Object.values(countRegions(rows)).reduce((a, b) => a + b),
    rows.length,
  )
  assert.deepEqual(
    Object.values(legendary).map((set) => set.length),
    [9, 8, 7],
  )
  const ids = Object.values(legendary).flat()
  assert.equal(new Set(ids).size, 24)
  assert.equal(equipment.filter((t) => ids.includes(t.id)).length, 24)
  assert.ok(!rows.some((r) => r.source?.local === 'start'))
})
test('仓库和背包都计入持有，缺一件时只排这一件，手动确认可以撤销', () => {
  const wanted = legendary.传说武器
  const { route, catalog } = sample(
    [],
    wanted.filter((id) => id !== '0020A760').map((id, i) => weapon(parseInt(id, 16), i % 2 === 1)),
  )
  const first = route(wanted)
  assert.equal(first.finished.length, 8)
  assert.equal(first.planned, 1)
  assert.match(first.actions[0].detail, /城寨下部.*屋顶.*宝箱/)
  assert.equal(route(wanted, new Set(['0020A760'])).actions.length, 0)
  assert.deepEqual(route(wanted), first)
  assert.equal(catalog.rows.filter((r) => r.status === 'done').length, 8)
  assert.equal(
    sample(
      [],
      wanted.map((id) => weapon(parseInt(id, 16))),
    ).route(wanted).actions.length,
    0,
  )
})
test('已打首领与未取装备分开核对，不重复安排战斗，已点亮赐福不会重复', () => {
  const { find, route } = sample([32070800, 76101])
  const a = find('名刀月隐')
  assert.equal(a.status, 'check')
  assert.equal(find('引导之始').status, 'done')
  const r = route([a.id, 'battle-veil', 'grace-76101'])
  assert.equal(r.actions.length, 1)
  assert.equal(r.actions[0].collectionId, a.id)
  assert.match(r.actions[0].warnings.join(''), /核对/)
})
test('原途径已关闭时给出依据，灰城不会误伤地底支线，已有护符仍算持有', () => {
  const flags = [1034509421, 13000800, 19000800, 120]
  const { catalog, find, route } = sample(flags)
  assert.ok(catalog.blocked.has(find('魔力对蝎').id))
  assert.match(find('魔力对蝎').reason, /交刀/)
  assert.equal(find('王城·黄金树大教堂').status, 'closed')
  assert.equal(find('濒毁玛莉卡').status, 'closed')
  assert.notEqual(find('癫火圣印记').status, 'closed')
  const r = route([find('魔力对蝎').id, find('夜与火之剑').id])
  assert.equal(r.skipped.length, 1)
  assert.equal(r.planned, 1)
  const held = sample(flags, [{ kind: 'talisman', id: 2000, quantity: 1, stored: true, upgrade: 0 }])
  assert.equal(held.find('魔力对蝎').status, 'done')
  assert.ok(!held.catalog.blocked.has('200007D0'))
})
test('锁定奖励前先取护符和委托装备，不跨过灰城切换点补旧地点', () => {
  const a = all.route([
    '200007D0',
    all.find('暗月大剑').id,
    all.find('鳞片头盔').id,
    'battle-rykard',
    'grace-71104',
    'battle-maliketh',
  ])
  assert.equal(a.skipped.length, 0)
  const ix = (k) => a.actions.findIndex((x) => x.id === k || x.collectionId === k)
  for (const [before, after] of [
    ['200007D0', 'delivered'],
    [all.find('鳞片头盔').id, 'rykard'],
    ['grace-71104', 'maliketh'],
  ]) {
    assert.ok(ix(before) >= 0 && ix(before) < ix(after))
  }
})
test('祷告兑换按背包和新击败的龙逐项扣减，不能重复领取心脏', () => {
  const prayer = all.find('亚基尔的火焰').id
  const action = all.route([prayer]).actions
  assert.ok(heartsFrom(action.slice(0, -1).map((a) => a.id)) >= 2)
  assert.equal(action.at(-1).collectionId, prayer)
  const known = sample([1043360800])
  const r = known.route([known.find('龙焰').id, prayer])
  assert.equal(r.planned, 2)
  assert.ok(!r.actions.some((a) => a.id === 'agheel'))
  assert.ok(heartsFrom(r.actions.map((a) => a.id)) >= 3)
  const stock = sample([1043360800], [{ kind: 'goods', id: 10060, quantity: 2, stored: false }])
  assert.equal(stock.route([prayer]).actions.length, 1)
  const ev = { ...readEvents({ flag: () => false, cycle: 1 }), done: [...dragonIncome.keys()] }
  const inv = inventoryFor({ items: [] })
  const denied = collectionRoute(collectionFor(ev, inv), [prayer], ev, inv, new Set())
  assert.equal(denied.planned, 0)
  assert.match(denied.skipped[0], /龙心脏/)
})
test('整份清单按序可执行，冲突明确列出，每个目标至多安排一次', () => {
  const { catalog, route } = all
  const requested = catalog.rows.filter((r) => outstanding(r, new Set()))
  const r = route(requested.map((t) => t.id))
  assert.equal(r.planned + r.skipped.length, requested.length)
  assert.ok(r.skipped.length > 0 && r.planned > 1600)
  assert.equal(new Set(r.actions.map((a) => a.id)).size, r.actions.length)
  const items = new Map(requested.map((t) => [t.id, t]))
  let state = catalog.base
  for (const a of r.actions) {
    if (Object.hasOwn(steps, a.id)) state = engine.apply(state, a.id)
    if (!a.collectionId) continue
    const goal = items.get(a.collectionId)
    for (const key of goal.gates) assert.equal(engine.value(state, key), true)
    if (goal.before) assert.equal(state[goal.before], false)
  }
  assert.equal(r.actions.filter((a) => a.collectionId || items.has('battle-' + a.id)).length, r.planned)
  assert.ok(!r.skipped.some((t) => t.startsWith('鳞片头盔')))
  assert.ok(!r.actions.some((a) => a.warnings.some((w) => /灵庙次数已用完|兑换前缺/.test(w))))
  assert.ok(r.skipped.some((t) => t.includes('灵庙')))
})
