import {oldPrep as newPrep} from './fixtures/oldPrep.mjs'
import { loadFixture, magicExample } from './fixtures/compat.mjs'
import { readFileSync } from 'node:fs'
import test from 'node:test'
import assert from 'node:assert/strict'
import { makePlan, readPlan, loadPlan } from '../src/storage/plans.ts'
import { defaultBuild } from '../src/games/elden-ring/build.ts'
import { validPrep } from '../src/games/elden-ring/preparation.ts'
import { bosses, rewards } from '../src/games/elden-ring/campaign.ts'
import { freshStart, snapshot } from '../src/games/elden-ring/progress.ts'
import {
  forStorage,
  setup,
  assign,
  configure,
  rack,
  place,
  prioritize,
  setGrip,
  enlist,
} from '../src/planning/arsenal.ts'
import { reordered, breakdown } from '../src/planning/supplyReplay.ts'
import { initial, preset } from './fixtures/compat.mjs'
import { inspectPlan } from '../src/planning/plan.ts'
import { record, results } from '../src/planning/readiness.ts'
import { book } from '../src/planning/ledger.ts'
import { endingChoices, runeKeys } from '../src/games/elden-ring/endings.ts'
import { auditData } from '../scripts/check-data.mjs'

const save = (d, stars = preset, full = true) =>
  makePlan(forStorage(d, stars), d.goals, '整合测试', full)
const load = (p) => setup({ ...loadPlan(readPlan(JSON.stringify(p)), freshStart), goals: p.goals })
const summary = (d) =>
  results(inspectPlan(d)).map((x) => [x.id, x.status, x.sheet.values.slice(1, 4), x.issues])
test('all bundled old files and all four previous formats convert without overwriting originals', () => {
  const snapshots = [
    'altus-ranni-finale',
    'moonveil-morgott',
    'glaive-checkpoints',
    'glaive-journey',
    'glaive-route-prefix',
  ].map((name) => readPlan(readFileSync('tests/fixtures/imports/' + name + '.json', 'utf8')))
  snapshots.push(makePlan({ ...initial('run'), build: defaultBuild() }, [], 'single', true))
  for (const p of snapshots) {
    const frozen = JSON.stringify(p),
      d = load(p)
    assert.equal(save(d).format, 5)
    assert.deepEqual(d.route, p.route)
    assert.deepEqual(load(save(d)).base, d.base)
    assert.deepEqual(summary(load(save(d))), summary(d))
    assert.equal(JSON.stringify(p), frozen)
  }
  const b = {
    ...defaultBuild(),
    campaign: { ...initial('gear').build.campaign, side: 'uchi', sideTarget: 6 },
  }
  const d = setup({ ...initial('gear'), build: b })
  assert.equal(rack(d).goals.morgott.uchi, 6)
  assert.deepEqual(
    rack(d).list.map((w) => w.id),
    ['uchi', 'sword'],
  )
})
test('a Moonveil legacy draft never turns into a glaive or receives retroactive funding', () => {
  const prep = { ...newPrep('veil'), stats: [12, 18, 23], runes: 12000, funding: false }
  const orig = { ...initial('fresh'), base: snapshot(['veil']), route: ['loretta'], prep }
  const d = load(makePlan(orig, [], '月隐', true))
  assert.deepEqual(rack(d).goals.loretta, { veil: 4 })
  assert.deepEqual(summary(d), [['loretta', '+4', [12, 18, 23], []]])
  assert.deepEqual(summary(load(save(d))), summary(d))
  assert.equal(save(d, [], false).start, 'current')
})
test('distinct deadlines, custom order, pins, priority, stocks and actor profile survive a round trip', () => {
  let d = setup(initial('supply'))
  d = assign(d, 'wolf', 'glaive', 12)
  assert.equal(validPrep(d.prep), false)
  d = record(d, {
    values: [9, 14, 13, 9, null, null, null, 10, null],
    goals: { wolf: [1, 11, 11, 1, null, null, null, 10, null] },
    items: [{ kind: '祷告', name: '示例', at: '>site/bellum', needed: ['wolf'] }],
  })
  const stage = inspectPlan(d).supply.report.get('radahn')
  const ids = breakdown(stage).rows.map((x) => x.id)
  d = reordered(d, stage, ids.at(-1), -1)
  d = place(d, 'bridge', 'wolf')
  d = assign(d, 'site/bridge', 'glaive', 15)
  const x = save(d, ['radahn'])
  const copy = load(x)
  assert.deepEqual(save(copy, ['radahn']).workspace, x.workspace)
  assert.deepEqual(summary(copy), summary(d))
  assert.equal(summary(copy).find((x) => x[0] === 'wolf')[1], '+16')
  assert.deepEqual(
    breakdown(inspectPlan(copy).supply.report.get('radahn')).rows.map((x) => x.id),
    x.workspace.support.orders.radahn,
  )
  const arsenal = loadFixture(initial('gear'), 'arsenal')
  const alt = prioritize(arsenal, 1, -1)
  const battle = (a) => results(inspectPlan(a)).find((e) => e.id === 'morgott')
  assert.match(battle(arsenal).status, /月隐 \+5.*暗月大剑 \+4/)
  assert.match(battle(load(save(alt))).status, /暗月大剑 \+9.*月隐 \+4/)
  const extra = configure(arsenal, { stock: rack(arsenal).stock.with(4, 1) })
  assert.deepEqual(battle(load(save(extra))).issues, ['力气缺 10'])
  const report = book(inspectPlan(extra))
  assert.ok(!('balance' in report))
})
test('version five rejects unknown references and malformed nested inputs', () => {
  const p = save(loadFixture(magicExample(initial('gear')), 'magic'))
  for (const mutate of [
    (s) => (s.rack.goals.wolf.veil = 11),
    (s) => (s.rack.goals.wolf.invalid = 2),
    (s) => s.rack.list.push(s.rack.list[0]),
    (s) => s.rack.normal.pop(),
    (s) => (s.rack.pins.roots = 'left'),
    (s) => (s.rack.sources[8] = 'shop'),
    (s) => (s.rack.preference.checks = []),
    (s) => (s.rack.preference.night = 1),
    (s) => s.stars.push('left'),
    (s) => (s.hero.items[0].at = '>site/invalid'),
    (s) => (s.hero.items[0].needed = ['sword']),
    (s) => (s.support = { orders: { wolf: ['roots', 'roots'] } }),
    (s) => (s.ending = { flame: 'unknown', runes: ['bad'] }),
  ]) {
    const copy = structuredClone(p)
    mutate(copy.workspace)
    assert.throws(() => readPlan(JSON.stringify(copy)))
  }
  for (const patch of [{ format: 4 }, { format: 1 }, { build: defaultBuild() }, { prep: newPrep() }])
    assert.throws(() => readPlan(JSON.stringify({ ...p, ...patch })))
})
test('ending checks use only the prefix, leave unknown states open and never change the route', () => {
  const d = setup(initial('run'))
  assert.equal(endingChoices(d.base, d.route).options.filter((x) => x.available).length, 0)
  for (const flame of ['before', 'after']) {
    const locked = { ...d, ending: { flame, runes: runeKeys } }
    const copy = load(save(locked))
    const r = endingChoices(copy.base, copy.route, copy.ending)
    assert.ok(r.conflict)
    assert.equal(r.at, 46)
    assert.deepEqual(
      r.options.filter((x) => x.available).map((x) => x.title),
      ['癫火之王'],
    )
    assert.deepEqual(copy.route, d.route)
  }
  const normal = { flame: 'cured', runes: runeKeys }
  assert.equal(endingChoices(d.base, d.route, normal).options.filter((x) => x.available).length, 5)
  assert.equal(
    endingChoices(snapshot(['beast', 'moon']), ['mend', 'sword'], normal).options.find(
      (x) => x.title === '群星时代',
    ).available,
    false,
  )
  assert.ok(endingChoices(snapshot(['mend']), [], normal).options.every((x) => !x.available))
})
test('data coverage checks references and registration without assuming full coverage', () => {
  const data = auditData()
  assert.equal(data.endingChecks, 6)
  assert.equal(
    data.sources,
    Object.values(data.areas).reduce((a, b) => a + b, 0),
  )
  assert.equal(data.patch, '1.17.2/1.17.3')
})

test('the Baleful Shadow has a loadout without a boss reward or a change to legacy format 4', () => {
  const prep = {
    ...newPrep('veil'),
    checks: [{ boss: 'shadow', target: 2 }],
    stats: [12, 18, 23],
    runes: 12000,
    funding: false,
  }
  const d = setup({ ...initial('fresh'), base: snapshot(['veil', 'doll']), route: ['shadow'], prep })
  assert.equal(bosses.includes('shadow'), false)
  assert.equal(Object.hasOwn(rewards, 'shadow'), false)
  assert.equal(validPrep(prep), false)
  const copy = load(save(d, ['shadow']))
  assert.deepEqual(summary(copy), [['shadow', '+2', [12, 18, 23], []]])
  assert.ok(!('income' in book(inspectPlan(copy))))
})

test('handedness is set by weapon, survives reload and changes only strength requirements', () => {
  const origin = setup({
    ...initial('fresh'),
    base: snapshot(['veil']),
    route: ['loretta'],
    prep: { ...newPrep('veil'), stats: [8, 18, 23], runes: 50000, funding: false },
  })
  const both = setGrip(origin, 'veil', true)
  assert.deepEqual(inspectPlan(origin).supply.person.req, [12, 18, 23])
  assert.deepEqual(inspectPlan(load(save(both))).supply.person.req, [8, 18, 23])
  assert.equal(inspectPlan(both).supply.person.fee, 0)
  const withUchi = assign(
    enlist(both, { id: 'uchi', name: '打刀', recipe: 'uchi' }),
    'loretta',
    'uchi',
    0,
  )
  assert.ok(summary(withUchi)[0][3].includes('力气缺 3'))
  const allowed = load(save(setGrip(withUchi, 'uchi', true)))
  assert.deepEqual(summary(allowed)[0][3], [])
  assert.equal(allowed.prep.twoHand, true)
})
test('casting tools migrate to weapons, enable only matching spells and respect acquisition order', () => {
  const demo = magicExample(initial('gear'))
  const d = loadFixture(demo, 'magic')
  const row = (d, id = 'wolf') => results(inspectPlan(d)).find((x) => x.id === id)
  assert.deepEqual(
    d.hero.items.map((x) => x.kind),
    ['魔法'],
  )
  const tool = rack(d).list.find((w) => w.catalyst)
  assert.equal(tool.at, '>loretta')
  assert.equal(tool.fixed, true)
  assert.equal(row(d, 'loretta').sheet.frame.weapons[tool.id].owned, false)
  assert.deepEqual(row(d, 'loretta').sheet.missingTools, [])
  assert.deepEqual(row(load(save(d))).sheet.missingTools, [])
  const later = configure(d, { list: rack(d).list.map((w) => (w.catalyst ? { ...w, at: '>wolf' } : w)) })
  assert.deepEqual(row(later).sheet.missingTools, ['法杖'])
  assert.deepEqual(row(record(later, { items: [] })).sheet.missingTools, [])
  const seal = enlist(later, {
    id: 'custom-2',
    custom: true,
    recipe: 'uchi',
    name: '试验圣印',
    at: 'start',
    catalyst: '圣印记',
  })
  assert.deepEqual(row(seal).sheet.missingTools, ['法杖'])
  const staff = enlist(seal, {
    id: 'custom-3',
    custom: true,
    recipe: 'veil',
    name: '备用杖',
    at: '<wolf',
    catalyst: '法杖',
  })
  assert.deepEqual(row(load(save(staff))).sheet.missingTools, [])
  const upgrade = assign(staff, 'wolf', 'custom-3', 1)
  assert.equal(row(upgrade).sheet.frame.weapons['custom-3'].actual, 1)
  assert.ok(row(upgrade).sheet.frame.events.some((e) => e.label.includes('备用杖 +1')))
  const bad = save(staff)
  bad.workspace.rack.list.at(-1).at = '>invalid'
  assert.throws(() => load(bad))
})

test('planned flask pickups only count after the anchor, including automatic and missing steps', () => {
  const d = setup({
    ...initial('fresh'),
    route: ['left', 'right', 'lift', 'loretta', 'academyKey', 'wolf'],
  })
  const pickups = ['haight', 'third', 'manor', 'bellum', 'outer', 'repose']
  const plan = configure(d, { flask: { ...rack(d).flask, pickups } })
  const restored = load(save(plan, []))
  assert.deepEqual(rack(restored).flask.pickups, pickups)
  const log = book(inspectPlan(restored))
  assert.deepEqual(
    log.timeline.map((t) => t.picked.map((s) => s.id)),
    [[], ['haight', 'third'], [], ['outer'], ['manor', 'bellum'], [], []],
  )
  assert.deepEqual(log.frames.get('loretta').flask, { charges: 6, potency: 1, seeds: 1, tears: 0 })
  assert.deepEqual(log.frames.get('wolf').flask, { charges: 7, potency: 2, seeds: 0, tears: 0 })
  const past = book(inspectPlan({ ...plan, base: snapshot(['left']), route: ['loretta'] }))
  assert.deepEqual(past.frames.get('loretta').flask, { charges: 4, potency: 0, seeds: 0, tears: 0 })
  assert.deepEqual(
    past.timeline.flatMap((t) => t.picked.map((s) => s.id)),
    ['manor', 'bellum'],
  )
  assert.deepEqual(book(inspectPlan({ ...plan, route: [] })).timeline[0].picked, [])
})
