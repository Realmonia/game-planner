import assert from 'node:assert/strict'
import test from 'node:test'
import { readPlan, makePlan } from '../src/storage/plans.ts'
import { forStorage, setup, place } from '../src/planning/arsenal.ts'
import { initial as sample } from './fixtures/compat.mjs'
import { inspectPlan } from '../src/planning/plan.ts'
import { initial } from './fixtures/legacyJourney.mjs'
import { project, prepared, restore } from '../src/journey/model.ts'
import { openJourney, fileSettings } from '../src/journey/files.ts'
import { supplyOffers } from '../src/planning/supplyHelp.ts'
import { results } from '../src/planning/readiness.ts'
import { supplyReason, removalEffect } from '../src/planning/explainSupply.ts'
import { giantPlan, maleniaPlan, radahnPlan, sword } from './giant-fixture.mjs'

function save(plan) {
  const j = project(plan)
  const d = j.v.d
  return {
    ...makePlan(forStorage(d, plan.workspace.stars), d.goals, plan.name, true),
    journey: fileSettings(plan, j),
  }
}
const parse = (file) => readPlan(JSON.stringify(file))

test('journey library round-trip distinguishes selected targets from gear prerequisites and resets execution only', () => {
  const plan = giantPlan(false)
  plan.intent.targets.push({ key: 'charm', mode: 'wish' }, { key: 'killed', mode: 'exclude' })
  plan.intent.priority = 'travel'
  plan.optional = ['hold']
  plan.via = 'lift'
  plan.checked = ['hold']
  plan.name = '跨设备'
  const file = save(plan)
  const copy = openJourney(parse(file))
  assert.deepEqual(copy.intent, JSON.parse(JSON.stringify(plan.intent)))
  assert.deepEqual(copy.order, plan.order)
  assert.deepEqual(copy.optional, plan.optional)
  assert.equal(copy.name, plan.name)
  assert.equal(copy.via, plan.via)
  assert.deepEqual(JSON.parse(JSON.stringify(copy.workspace)), parse(file).workspace)
  assert.deepEqual(copy.checked, [])
  assert.deepEqual(project(copy).items, project(plan).items)
  for (const change of [
    { via: 'other' },
    { optional: ['morne'] },
    { priority: 'other' },
    { targets: [] },
  ]) {
    assert.throws(() => parse({ ...file, journey: { ...file.journey, ...change } }))
  }
  assert.throws(() => openJourney(parse({ ...file, goals: [...file.goals, 'wolf'] })), /不一致/)
})
test('older fresh plans work without journey metadata and incompatible starts cannot replace a run', () => {
  const file = save(initial)
  delete file.journey
  assert.deepEqual(project(openJourney(parse(file))).seq, project(initial).seq)
  assert.throws(() => openJourney(parse({ ...file, start: 'current' })), /实玩/)
  assert.throws(() => openJourney(parse({ ...file, route: [] })), /必达目标/)
})

function explain(v, id) {
  const encounter = results(v).find((row) => row.source?.id === id).source
  const original = JSON.stringify(v.d)
  const why = supplyReason(v, encounter)
  const effect = removalEffect(v, encounter)
  assert.equal(JSON.stringify(v.d), original)
  return { ...why, effect }
}

test('supply explanation traces actual weapon, charm, and nested fight deadlines without mutating the route', () => {
  const late = explain(project(giantPlan(false)).v, 'okina')
  assert.match(late.summary, /需提前.*尸山血海.*火焰巨人前/)
  assert.equal(late.placement, '最终战前')
  let v = project(giantPlan()).v
  for (const name of ['玛莉卡的糜烂烙印', '尸山血海']) {
    const giant = results(v).find((b) => b.id === 'giant')
    v = inspectPlan(supplyOffers(v, giant).find((o) => o.name === name).next)
  }
  const why = explain(v, 'okina')
  assert.equal(why.summary, '尸山血海 · 火焰巨人前')
  assert.match(why.chains[0], /血指老翁 → 尸山血海 → 火焰巨人前/)
  assert.match(why.effect, /火焰巨人前 · 未取得尸山血海/)
  assert.match(explain(v, 'tree-knight').summary, /玛莉卡的糜烂烙印/)
  const nested = project(maleniaPlan()).v
  assert.match(explain(nested, 'niall').effect, /圣树骑士罗蕾塔.*缺少前置/)
  const fixed = supplyOffers(
    nested,
    results(nested).find((a) => a.id === 'site/malenia'),
  ).find((o) => o.name === '尸山血海').next
  assert.match(explain(inspectPlan(fixed), 'okina').summary, /米凯拉的锋刃前/)
})

test('material costs are replayed and an unrelated manual battle is not presented as mandatory', () => {
  const supply = inspectPlan(setup(sample('supply')))
  assert.match(explain(supply, 'bellum').summary, /黑夜骑兵剑刃戟/)
  assert.match(explain(supply, 'sellia-beast').effect, /红狼前.*锻造石/)
  const v = inspectPlan(place(project(initial).v.d, 'smarag', 'loretta'))
  assert.match(explain(v, 'smarag').summary, /手动加入.*无目标依赖/)
})

test('example and legacy saves keep the accepted gate witnesses through replay and export', () => {
  const plan = radahnPlan()
  assert.equal(plan.intent, undefined)
  const j = project(plan)
  assert.equal(j.position('radahn'), 13)
  const offer = supplyOffers(
    j.v,
    j.battles.find((b) => b.id === 'radahn'),
  ).find((o) => o.name === sword.name)
  assert.ok(offer?.next, offer?.reason)
  const fixed = prepared(plan, offer.next)
  const legacy = { ...fixed, intent: undefined, optional: [], checked: ['veil'] }
  const migrated = restore(JSON.parse(JSON.stringify(legacy)))
  assert.deepEqual(migrated.checked, ['veil'])
  for (const p of [
    fixed,
    migrated,
    openJourney(parse(save(fixed))),
    restore(JSON.parse(JSON.stringify(fixed))),
  ]) {
    const after = project(p)
    assert.deepEqual(after.seq, offer.next.route)
    assert.deepEqual(p.optional, ['iron', 'godrick'])
    assert.equal(p.workspace.rack.pins.okina, 'radahn')
    const chain = [
      'iron',
      'godrick',
      'capital',
      'shade',
      'morgott',
      'rold',
      'okina',
      'gear-' + sword.id + '/0',
      'radahn',
    ]
    const ids = after.items.map((v) => v.id)
    assert.deepEqual(
      ids.filter((id) => chain.includes(id)),
      chain,
    )
    const row = after.battles.find((b) => b.id === 'radahn')
    assert.equal(row.sheet.frame.weapons[offer.weaponId].actual, 1)
    assert.ok(row.issues.every((i) => !i.includes('未取得')))
    assert.ok(row.issues.some((i) => i.includes('感应')))
  }
})
