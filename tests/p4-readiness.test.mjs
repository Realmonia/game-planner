import test from 'node:test'
import assert from 'node:assert/strict'
import { blank, project, prepared, restore } from '../src/journey/model.ts'
import { derive, emptyIntent } from '../src/journey/goals.ts'
import { openJourney, currentSignature } from '../src/journey/files.ts'
import { readPlan } from '../src/storage/plans.ts'
import {
  equipment,
  armId,
  gearGoals,
  changeSlot,
  emptyOutfit,
  choices,
  equipmentReady,
} from '../src/games/elden-ring/equipment.ts'
import { engine, freshStart } from '../src/games/elden-ring/progress.ts'
import { addBattleArm } from '../src/planning/arsenal.ts'
import {
  dragonIncome,
  heartsFrom,
  heartDates,
  planSupplies,
} from '../src/games/elden-ring/routeSupplies.ts'
import { spendingLog } from '../src/games/elden-ring/resources.ts'
const item = (name) => equipment.find((i) => i.name === name)
const outfitOf = (...names) => ({ ...emptyOutfit(), obtain: names.map((n) => item(n).id) })
function route(outfit, ...targets) {
  const r = derive(
    blank(),
    { ...emptyIntent(), outfit, targets: targets.map((key) => ({ key, mode: 'must' })) },
    [],
  )
  assert.ok(r.plan, r.warning)
  return r.plan
}
const reload = (p) =>
  openJourney(readPlan(JSON.stringify({ id: 'review', ...JSON.parse(currentSignature(p, project(p))) })))
test('an owned pickup also counts in battle without a hand slot or a starting class', () => {
  const w = item('尸山血海')
  const o = outfitOf(w.name)
  o.owned = [w.id]
  const p = route(o, 'giant')
  const q = reload(prepared(p, addBattleArm(project(p).v.d, 'giant', w)))
  const j = project(q)
  const f = j.battles.find((x) => x.id === 'giant').sheet.frame.weapons[armId(w.id)]
  assert.equal(f.owned, true)
  assert.ok(!f.pickup)
  assert.ok(!j.seq.includes('okina'))
  assert.ok(f.issues.some((s) => s.includes('感应')))
  assert.equal(j.items.filter((x) => x.id === 'gear-owned-' + w.id).length, 1)
})
test('temporary casting conditions survive export without changing combat stats or retaining invalid checks', () => {
  const p = route(undefined, 'regression')
  const before = p.workspace.rack.preference.stats
  assert.equal(project(p).items.find((x) => x.id === 'regression').needsCasting, true)
  const setup = { intelligence: 24, temporaryIntelligence: 13, fp: 55, memorized: true, seal: true }
  const q = reload({ ...p, workspace: { ...p.workspace, regression: setup } })
  assert.deepEqual(q.workspace.regression, setup)
  assert.deepEqual(q.workspace.rack.preference.stats, before)
  assert.equal(project(q).items.find((x) => x.id === 'regression').needsCasting, false)
  const low = restore(
    JSON.parse(
      JSON.stringify({ ...q, workspace: { ...q.workspace, regression: { ...setup, fp: 54 } } }),
    ),
  )
  assert.ok(project(low).items.find((x) => x.id === 'smithRetort').needsCasting)
})
test('changing a native affinity adds the correct whetblade and city deadline', () => {
  const ash = item('战灰：狮子斩')
  const o = changeSlot(changeSlot(emptyOutfit(), 'right', item('打刀')), 'ash-right', ash)
  o.owned = Object.values(o.parts)
  assert.deepEqual(gearGoals(o), [])
  for (const [a, key] of Object.entries({
    锋利: 'stormArmory',
    寒冷: 'glintWhetblade',
    血: 'blackWhetblade',
    火焰: 'hotWhetblade',
    神圣: 'sacredWhetblade',
  })) {
    o.affinity.right = a
    assert.deepEqual(gearGoals(o), [key], a)
    const p = route(o, 'mend')
    assert.ok(p.order.includes(key))
    if (a === '神圣') {
      assert.ok(p.order.indexOf(key) < p.order.indexOf('maliketh'))
      assert.notEqual(engine.gate({ ...freshStart, fortManor: true, maliketh: true }, key), true)
    }
  }
})
test('three belfries pay for distinct keys before entry and shared doors are charged once', () => {
  const p = route(undefined, 'belfrySky', 'belfryNok', 'chapelWay')
  const s = planSupplies([], p.order)
  assert.equal(s.problems.size, 0)
  assert.equal([...s.advice.values()].filter((x) => x.includes('魔石剑钥匙')).length, 3)
  const short = planSupplies([], ['belfrySky', 'belfryNok', 'wolf'])
  assert.match(short.problems.get('belfryNok'), /瑟利亚/)
  const doors = ['manorCurse', 'manorCages']
  assert.equal(planSupplies([], doors).advice.size, 1)
  assert.match(spendingLog(doors, [], doors).get('manorCages'), /共用/)
  assert.match(spendingLog(doors, [], doors).get('manorCurse'), /2把/)
})
test('heart payments respect actual drop times and cannot be bypassed by checking the source', () => {
  assert.equal(heartsFrom([...dragonIncome.keys()]), 23)
  assert.equal(heartsFrom(['greyoll', 'greyoll']), 5)
  const claims = ['a', 'b'].map((id) => ({
    source: { gate: 'dragonAltar', id, spend: 'heart', amount: 1 },
  }))
  assert.deepEqual([...heartDates(['agheel', 'dragonAltar', 'greyoll'], claims).values()], [2, 3])
  assert.match(
    planSupplies(claims, ['agheel', 'dragonAltar', 'gear-a', 'gear-b', 'greyoll']).problems.get(
      'gear-b',
    ),
    /缺 1/,
  )
  const o = outfitOf('龙焰', '龙冰', '亚基尔的火焰')
  o.confirmed = o.obtain.map((id) => id + '/0')
  const entries = equipmentReady(
    o,
    { ...freshStart, agheel: true, dragonAltar: true, coastAltar: true },
    new Set(['agheel']),
  )
  assert.ok(entries.some((x) => x.missing.includes('龙心脏')))
  const j = project(reload(route(o)))
  assert.ok(heartsFrom(j.seq) >= 4)
  assert.ok(!j.resources.some((x) => x.includes('缺')))
  assert.equal(j.items.filter((x) => x.supplyAdvice?.includes('兑换后余')).length, 3)
})
test('a single run has five bell copies and two ordinary-only copies, each used at most once', () => {
  const bell = [
    'enia-godrick',
    'enia-queen',
    'enia-radahn',
    'enia-morgott',
    'enia-rykard',
    'enia-malenia',
  ]
  const other = ['enia-astel', 'enia-lich']
  const gates = [...other, ...bell]
  const claims = gates.flatMap((gate) =>
    [0, 1].map((i) => ({ source: { gate, spend: 'remembrance', id: gate + i } })),
  )
  const s = planSupplies(claims, [
    'deepAccess',
    'rold',
    'secret',
    ...gates,
    ...claims.map((a) => 'gear-' + a.source.id),
  ])
  assert.equal(s.advice.size, 7)
  assert.equal(new Set(s.advice.values()).size, 7)
  assert.match(s.problems.get('gear-enia-malenia1'), /有钟.*用完/)
  assert.match(s.advice.get('gear-enia-astel1'), /无钟/)
})
test('puppet purchases, prerequisite shards and absolution use distinct sources', () => {
  const a = planSupplies(
    [],
    ['scheme', 'dungPuppet', 'academyKey', 'sellenAbsolve', 'ainselWell', 'ranniAbsolve'],
  )
  assert.equal(a.problems.size, 0)
  assert.match(a.advice.get('scheme'), /星光碎片/)
  assert.match(a.advice.get('dungPuppet'), /星光碎片/)
  assert.notEqual(a.advice.get('sellenAbsolve'), a.advice.get('ranniAbsolve'))
  assert.ok(!planSupplies([], ['dungPuppet', 'scheme']).advice.has('scheme'))
})
test('a dragon cannot pay for the spell used against it and the full exchange list fits a legal run', () => {
  const spell = item('龙焰')
  const o = changeSlot(emptyOutfit(), 'spell1', spell)
  o.by = 'agheel'
  const j = project(reload(route(o)))
  const before = j.seq.slice(0, j.seq.indexOf(o.by))
  assert.ok(heartsFrom(before) >= 1)
  const order = j.items.map((x) => x.id)
  assert.ok(order.indexOf('gear-' + spell.id + '/0') < order.indexOf(o.by))
  const list = equipment.filter((t) => t.paths[0].spend === 'heart')
  const full = project(reload(route(outfitOf(...list.map((t) => t.name)))))
  assert.ok(heartsFrom(full.seq) >= 20)
  assert.equal(full.items.filter((x) => x.supplyAdvice?.includes('兑换后余')).length, list.length)
})
