import test from 'node:test'
import assert from 'node:assert/strict'
import { walkthroughFor } from '../src/save/walkthroughs.ts'
import { blank } from '../src/journey/model.ts'
import { derive, readIdea } from '../src/journey/goals.ts'
import { engine, snapshot } from '../src/games/elden-ring/progress.ts'
import { heartDates, planSupplies } from '../src/games/elden-ring/routeSupplies.ts'
import { continueRoute, sameCharacter } from '../src/save/continue.ts'
import { inventoryFor, battleChecks } from '../src/save/inventory.ts'
import { catalog } from '../src/planning/arsenal.ts'
import { readEvents } from '../src/save/events.ts'
import { readSave } from '../src/save/reader.ts'
import { saveFixture } from './fixtures/save.mjs'

const slot = (options = {}) => readSave(saveFixture([options]))[0]
const stats = Array(8).fill(50)
function planTo(...ids) {
  const p = blank()
  p.intent.targets = ids.map((key) => ({ key, mode: 'must' }))
  const result = derive(p, p.intent, [])
  assert.ok(result.plan, result.warning)
  return result.plan
}
const live = (p, s) => continueRoute(p, readEvents(s), inventoryFor(s), s.stats)
const ids = (report) => report.actions.map((action) => action.id)
const inventory = (...items) =>
  inventoryFor({
    items: items.map((x) => ({ kind: 'goods', quantity: 1, upgrade: 0, stored: false, ...x })),
  })

test('打乱计划后从实际进度续排，重复读取不改变原方案或勾选', () => {
  const p = planTo('godrick', 'queen')
  p.checked = ['godrick']
  const original = structuredClone(p)
  const s = slot({ flags: [10000850, 14000800] })
  assert.deepEqual(ids(live(p, s)), ['godrick'])
  assert.deepEqual(live(p, s), live(p, s))
  assert.deepEqual(p, original)
  const updated = slot({ flags: [10000850, 10000800, 14000800] })
  assert.deepEqual(ids(live(p, updated)), [])
})
test('已有不同的大卢恩时不强制重复原来的战斗，仍尊重排除项', () => {
  const p = planTo('capital')
  p.intent.targets.push({ key: 'sentinel', mode: 'exclude' })
  const done = ['rykard', 'queen', 'audience', 'champions']
  const r = continueRoute(p, { done, pending: [] }, inventory(), stats)
  assert.deepEqual(ids(r), ['capital'])
  assert.equal(ids(r).reduce(engine.apply, snapshot(done)).capital, true)
})
test('选完结局仍可探索，未领取与无法核对的支线有不同提示', () => {
  const p = planTo('mend', 'charm', 'godrick')
  const s = slot({ flags: [19000800, 120, 1034509421] })
  const r = live(p, s)
  assert.deepEqual(ids(r), ['iron', 'godrick'])
  assert.ok(r.notices.some((n) => n.includes('已错过')))
  assert.ok(r.notices.some((n) => n.includes('已选过结局')))
  const uncertain = continueRoute(p, { done: ['delivered', 'beast'], pending: [] }, inventory(), stats)
  assert.deepEqual(uncertain.confirm, ['charm'])
  assert.ok(!uncertain.notices.some((n) => n.includes('已错过')))
  const confirmed = continueRoute(p, { done: ['delivered', 'beast'], pending: [] }, inventory(), stats, [
    'charm',
  ])
  assert.equal(confirmed.confirm.length, 0)
})
test('必达结局已关闭时，保留仍能完成的手动追加战斗', () => {
  const p = planTo('mend')
  const original = derive(p, p.intent, p.order, ['ekzykes']).plan
  const r = live(original, slot({ flags: [19000800, 120] }))
  assert.deepEqual(ids(r), ['ekzykes'])
  assert.ok(r.notices.some((n) => n.includes('已选过结局')))
})
test('装备依赖的委托已错过时，说明原因并保留独立目标', () => {
  const p = planTo('ekzykes')
  const { intent } = readIdea('取得鳞片头盔', p.intent)
  const original = derive(p, intent, p.order).plan
  assert.ok(original.order.includes('istvan'))
  const r = continueRoute(
    original,
    { done: ['altus', 'rykard'], pending: ['istvan'] },
    inventory(),
    stats,
  )
  assert.deepEqual(ids(r), ['ekzykes'])
  assert.ok(r.notices.some((n) => n.includes('鳞片头盔') && n.includes('无法继续')))
})
test('四钟楼先核对可到达的宝箱，随身钥匙和已用钥匙不重复计算', () => {
  const facts = (done) => ({ done, pending: [] })
  const one = continueRoute(planTo('chapelWay'), facts([]), inventory(), stats)
  assert.deepEqual(ids(one), ['chapelWay'])
  assert.match(one.actions[0].warnings.join(''), /四钟楼最高处/)
  const two = planTo('chapelWay', 'belfrySky')
  const accessible = continueRoute(two, facts(['wolf']), inventory(), stats)
  assert.deepEqual(ids(accessible).sort(), ['belfrySky', 'chapelWay'])
  const carried = continueRoute(two, facts(['wolf']), inventory({ id: 8186 }), stats)
  assert.match(carried.actions[0].warnings.join(''), /从背包使用/)
  assert.match(carried.actions[1].warnings.join(''), /学院讨论室/)
  const spent = continueRoute(two, facts(['wolf', 'chapelWay']), inventory(), stats)
  assert.deepEqual(ids(spent), ['belfrySky'])
  assert.match(spent.actions[0].warnings.join(''), /学院讨论室/)
})
test('交付任务道具前保留不可逆提醒，不把已经领取的奖励重新列为风险', () => {
  const p = planTo('delivered')
  const first = continueRoute(p, { done: ['joined', 'knife'], pending: ['charm'] }, inventory(), stats)
  assert.match(first.actions[0].warnings.join(''), /魔力对蝎/)
  const after = continueRoute(p, { done: ['joined', 'knife', 'charm'], pending: [] }, inventory(), stats)
  assert.doesNotMatch(after.actions[0].warnings.join(''), /魔力对蝎/)
})
test('周目方案里的取装备行动可以查走法，保留原来的收集确认方式', () => {
  for (const name of ['夜与火之剑', '拉达冈的糜烂烙印', '陨石杖']) {
    const p = blank()
    const { intent } = readIdea('取得' + name, p.intent)
    const source = derive(p, intent, []).plan
    const action = continueRoute(source, { done: [], pending: [] }, inventory(), stats).actions.find(
      (a) => a.name === '取得' + name,
    )
    assert.equal(walkthroughFor(action?.itemId)?.end.name, name)
    assert.equal(action.collectionId, undefined)
  }
})
test('背包有目标装备时跳过重复获取，不推断该角色的首领击杀记录', () => {
  const p = blank()
  const { intent } = readIdea('取得名刀月隐', p.intent)
  const source = derive(p, intent, []).plan
  const owned = slot({ items: [{ kind: 'weapon', id: 9060000, upgrade: 10 }] })
  assert.ok(ids(live(source, slot())).includes('veil'))
  assert.deepEqual(ids(live(source, owned)), [])
  assert.deepEqual(live(source, owned).owned, ['名刀月隐 +10'])
  assert.ok(ids(live(planTo('veil'), owned)).includes('veil'))
})
test('两把武器共用失色石，强化按现有等级逐级计算，不借用仓库材料', () => {
  const inv = inventory(
    { kind: 'weapon', id: 9060000, upgrade: 3 },
    { kind: 'weapon', id: 3090000, upgrade: 3 },
    { id: 10163 },
    { id: 10163, stored: true, quantity: 10 },
  )
  const rack = {
    ...blank().workspace.rack,
    list: catalog,
    goals: { iron: { veil: 4 }, godrick: { sword: 4 }, queen: { veil: 4 } },
  }
  const result = battleChecks(inv, stats, rack, ['iron', 'godrick', 'queen'])
  assert.match(result.get('iron').join(''), /够用/)
  assert.match(result.get('godrick').join(''), /还缺失色锻造石 \[4\] ×1/)
  assert.equal(result.has('queen'), false)
  assert.equal(inv.available['失色锻造石 [4]'], 1)
})
test('保留质变武器的最高等级，分别识别两种古龙岩和九级失色石', () => {
  const inv = inventory(
    { kind: 'weapon', id: 9000100, upgrade: 7 },
    { kind: 'weapon', id: 9000000, upgrade: 24, stored: true },
    { id: 10140 },
    { id: 10168, quantity: 2 },
    { id: 10200, quantity: 3 },
  )
  assert.equal(inv.gear.get('00895440').level, 24)
  assert.equal(inv.gear.get('00895440').carriedLevel, 7)
  assert.deepEqual(inv.available, { 古龙岩锻造石: 1, 古龙岩失色锻造石: 2, '失色锻造石 [9]': 3 })
})
test('门锁和兑换按背包起点扣减，已发生的战斗不重复发放材料', () => {
  const initial = { done: new Set(['hold', 'agheel']), available: { 石剑钥匙: 1, 龙心脏: 2 } }
  const claims = [{ source: { id: 'a', spend: 'heart', amount: 2, gate: 'hold' } }]
  assert.equal(heartDates([], claims, undefined, initial).get('a'), 0)
  const result = planSupplies(claims, ['stormArmory', 'cliffSeal', 'gear-a'], initial)
  assert.match(result.advice.get('stormArmory'), /背包使用/)
  assert.match(result.advice.get('cliffSeal'), /缺石剑钥匙/)
  assert.match(result.advice.get('gear-a'), /余 0/)
})
test('自动读取必须保持相同槽位和角色，拒绝换周目或回退', () => {
  const a = slot()
  assert.ok(sameCharacter(a, { ...a, seconds: a.seconds + 10 }))
  for (const change of [
    { slot: 1 },
    { name: '另一角色' },
    { version: 81 },
    { seconds: 1 },
    { level: 1 },
    { cycle: 2 },
    { deaths: 0 },
  ])
    assert.ok(!sameCharacter(a, { ...a, ...change }))
})
