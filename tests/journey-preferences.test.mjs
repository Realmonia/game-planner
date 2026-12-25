import test from 'node:test'
import assert from 'node:assert/strict'
import { blank, by, prepared, project, restore } from '../src/journey/model.ts'
import {
  derive,
  emptyIntent,
  preferSkip,
  readIdea,
  setFightOption,
  upsert,
  validIntent,
} from '../src/journey/goals.ts'
import { compromises, fightComparison, fightCosts } from '../src/journey/preferences.ts'
import { families, formations } from '../src/games/elden-ring/fightPreferences.ts'
import { achievementBosses } from '../src/games/elden-ring/objectives.ts'
import { graphChange, isExcluded } from '../src/journey/graphActions.ts'
import { fileSettings, openJourney } from '../src/journey/files.ts'
import { forStorage, place } from '../src/planning/arsenal.ts'
import { makePlan, readPlan } from '../src/storage/plans.ts'

function parse(text) {
  const result = readIdea(text, emptyIntent())
  assert.deepEqual(result.errors, [])
  return result.intent
}
function build(intent) {
  const { plan, warning } = derive(blank(), intent, [])
  assert.ok(plan, warning)
  return plan
}
function save(plan) {
  const j = project(plan)
  return {
    ...makePlan(forStorage(j.v.d, []), j.v.d.goals, plan.name, true),
    journey: fileSettings(plan, j),
  }
}
const load = (data) => openJourney(readPlan(JSON.stringify(data)))

test('encounter tags reference actual fights and distinguish groups, waves, phases and variants', () => {
  const both = parse('尽量优先单体战，少打多人战和重复换皮 Boss，通关')
  assert.deepEqual(both.fightPreferences, ['solo', 'variety'])
  assert.deepEqual(both.targets, [{ key: 'mend', mode: 'must' }])
  assert.deepEqual(setFightOption(setFightOption(both, 'solo', false), 'variety', false), parse('通关'))
  for (const id of new Set([...formations.keys(), ...families.keys()])) assert.ok(by[id]?.fight, id)
  assert.equal(fightCosts(both, ['beast', 'loux', 'godskinSpirits', 'great-jar', 'unknown']).cost, 0)
  assert.equal(fightCosts(both, ['champions', 'roots', 'niall', 'putridCrystals']).groups.length, 4)
  assert.equal(fightCosts(both, ['duo', 'duo']).cost, 1)
  assert.equal(fightCosts(both, ['dominula', 'noble', 'duo']).repeats.length, 1)
  assert.equal(fightCosts(both, ['bellum', 'bridge', 'snow-night']).repeats.length, 2)
  assert.equal(fightCosts(both, ['killed', 'veil', 'agheel']).repeats.length, 1)
  assert.equal(fightCosts(emptyIntent(), ['duo', 'roots', 'bellum', 'bridge']).cost, 0)
})

test('solo selects the alternate entrance, shows the extra travel, and never overrides a ban or a manual fight', () => {
  const i = upsert(emptyIntent(), 'deepAccess', 'must')
  const solo = setFightOption(i, 'solo', true)
  const normal = build(i)
  const alternate = build(solo)
  assert.ok(normal.order.includes('roots'))
  assert.ok(alternate.order.includes('sewerPass') && !alternate.order.includes('roots'))
  assert.match(
    fightComparison(solo, project(alternate), project(normal)),
    /多人战 1 → 0 场.*多 .*进度步骤/,
  )
  const blocked = build(upsert(solo, 'sewerPass', 'exclude'))
  assert.ok(blocked.order.includes('roots'))
  assert.match(compromises(solo, blocked, project(blocked)).join(), /多人战.*双英雄石像鬼/)
  assert.ok(derive(blank(), upsert(blocked.intent, 'roots', 'exclude'), []).warning)
  const manual = derive(blank(), solo, [], ['roots']).plan
  assert.ok(manual.order.includes('roots'))
  assert.match(compromises(solo, manual, project(manual)).join(), /手排/)
})

test('switching on solo cannot quietly remove the host of a manual supply fight', () => {
  const normal = build(parse('通关'))
  const pinned = prepared(normal, place(project(normal).v.d, 'bellum', 'queen'))
  assert.ok(project(pinned).position('bellum'))
  const intent = setFightOption(pinned.intent, 'solo', true)
  const plan = derive(pinned, intent, pinned.order).plan
  const j = project(plan)
  assert.ok(j.position('bellum') && j.idx('queen'))
  assert.match(compromises(intent, plan, j).join(), /满月女王.*手排补给/)
})

test('variety replaces several repeated witnesses without bypassing any deathroot threshold', () => {
  const i = upsert(emptyIntent(), 'rootGift3', 'must')
  const variety = setFightOption(i, 'variety', true)
  const normal = build(i)
  const alternate = build(variety)
  assert.ok(fightCosts(variety, normal.order).repeats.length > 0)
  assert.equal(fightCosts(variety, alternate.order).repeats.length, 0)
  assert.ok(project(alternate).idx('rootGift3'))
  assert.deepEqual(project(alternate).v.d.excluded, [])
  const all = build(upsert(variety, 'gurranq', 'must'))
  assert.equal(fightCosts(variety, all.order).repeats.filter((r) => r.family === '唤声船').length, 3)
  assert.match(compromises(variety, all, project(all)).join(), /再次遇到唤声船/)
})

test('required group and variant fights are explained on the actual checklist and survive reload', () => {
  const intent = parse('全部成就 Boss，少打群战，少打重复或换皮 Boss')
  const p = build(intent)
  const file = save(p)
  for (const copy of [load(file), restore(JSON.parse(JSON.stringify(p)))]) {
    assert.deepEqual(copy.intent.fightPreferences, ['solo', 'variety'])
    const j = project(copy)
    for (const key of achievementBosses) assert.ok(j.idx(key), key)
    const notes = compromises(copy.intent, copy, j)
    assert.ok(notes.some((n) => /多人战.*神皮双人组.*必达/.test(n)))
    assert.ok(notes.some((n) => /再次遇到罗蕾塔.*禁卫骑士.*圣树骑士.*必达/.test(n)))
  }
  for (const fightPreferences of [null, ['missing'], ['solo', 'solo'], 'variety', [false]]) {
    assert.ok(!validIntent({ ...intent, fightPreferences }))
    assert.throws(() => load({ ...file, journey: { ...file.journey, fightPreferences } }), /周目目标/)
  }
  assert.equal(load(save(build(parse('通关')))).intent.fightPreferences, undefined)
  const gear = parse('拿黑夜骑兵剑刃戟，少打换皮 Boss')
  const rider = build(upsert(gear, 'limgrave-night', 'must'))
  assert.match(compromises(gear, rider, project(rider)).join(), /再次遇到黑夜骑兵/)
})

test('named skips and boss minimization yield to manual entrances', () => {
  assert.deepEqual(parse('避免夜战和碎星通关').avoidKeys, ['nightAccess', 'radahn'])
  assert.deepEqual(parse('尽量避开碎星和夜战，通关').avoidKeys, ['radahn', 'nightAccess'])
  const goal = parse('到达亚坛高原')
  for (const i of [preferSkip(goal, 'killed'), { ...goal, avoid: true }]) {
    assert.deepEqual(build(i).order, ['left', 'right', 'lift'])
    const pinned = derive(blank(), i, [], [], 'cliff').plan
    assert.deepEqual(pinned.order, ['killed', 'cliff'])
    assert.match(compromises(i, pinned, project(pinned)).join(), /马卡尔.*古遗迹断崖/)
  }
  const skip = parse('通关，排除碎星和满月女王')
  const plan = build(skip)
  assert.ok(plan.order.includes('capital'))
  assert.ok(!plan.order.includes('radahn') && !plan.order.includes('queen'))
  assert.deepEqual(project(plan).v.d.excluded, [])
  const mixed = build(preferSkip(skip, 'beast'))
  assert.ok(
    mixed.order.includes('beast') && !mixed.order.includes('radahn') && !mixed.order.includes('queen'),
  )
})

test('a soft skip can survive a graph ban and restore without weakening either', () => {
  const p = build(parse('到达亚坛高原，尽量避开马卡尔'))
  assert.ok(!isExcluded(p, by.killed))
  const q = graphChange(p, project(p), by.killed, 'exclude').plan
  const locked = load(save(q))
  assert.ok(isExcluded(locked, by.killed))
  assert.ok(graphChange(locked, project(locked), by.killed, 'add').reason)
  assert.match(derive(locked, upsert(locked.intent, 'cliff', 'must'), locked.order).warning, /排除/)
  assert.ok(readIdea('打马卡尔', locked.intent).errors.length)
  const r = graphChange(locked, project(locked), by.killed, 'restore').plan
  assert.deepEqual(r.intent.avoidKeys, ['killed'])
  assert.ok(graphChange(r, project(r), by.killed, 'add').plan)
})

test('files and local saves replay soft preferences without relaxing real gates', () => {
  const p = build(parse('拿暗月大剑，排除罗蕾塔，禁止夜战，不打 Boss'))
  const file = save(p)
  assert.equal(file.avoid, false)
  assert.equal(file.journey.avoid, true)
  assert.deepEqual(file.excluded, [])
  for (const copy of [load(file), restore(JSON.parse(JSON.stringify(p)))]) {
    assert.deepEqual(copy.intent.avoidKeys, ['loretta', 'nightAccess'])
    assert.equal(copy.intent.avoid, true)
    assert.deepEqual(copy.order, p.order)
    assert.match(compromises(copy.intent, copy, project(copy)).join(), /罗蕾塔.*前置/)
  }
  assert.throws(() => load({ ...file, route: file.route.filter((k) => k !== 'loretta') }))
  for (const avoidKeys of [null, ['unknown'], ['queen', 'queen'], 'queen']) {
    assert.ok(!validIntent({ ...p.intent, avoidKeys }))
    assert.throws(() => load({ ...file, journey: { ...file.journey, avoidKeys } }), /周目目标/)
  }
  assert.throws(() => load({ ...file, journey: { ...file.journey, avoid: 'yes' } }), /周目目标/)
  const legacy = save(build(upsert(parse('拿左符节'), 'nightAccess', 'exclude')))
  const copy = load({ ...legacy, avoid: true })
  assert.equal(copy.intent.avoid, true)
  assert.ok(isExcluded(copy, by.nightAccess))
  assert.ok(derive(copy, upsert(copy.intent, 'sword', 'must'), copy.order).plan)
  assert.ok(derive(copy, upsert(copy.intent, 'birdHill', 'must'), copy.order).warning)
})
