import {oldPrep as newPrep} from './fixtures/oldPrep.mjs'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import test from 'node:test'
import { defaultBuild, simulateBuild } from '../src/games/elden-ring/build.ts'
import { preview, projected, checkRoute } from '../src/games/elden-ring/draft.ts'
import { prepare, levelPlan, validPrep } from '../src/games/elden-ring/preparation.ts'
import { sourceIds } from '../src/games/elden-ring/sources.ts'
import { freshStart, snapshot } from '../src/games/elden-ring/progress.ts'
import { readPlan, makePlan, loadPlan } from '../src/storage/plans.ts'
import { reference } from '../docs/p3/checks.mjs'
const sample = (name = 'checkpoints') =>
  readPlan(readFileSync('tests/fixtures/imports/glaive-' + name + '.json', 'utf8'))
const draft = loadPlan(sample(), freshStart)
const replay = (partial = {}, route = draft.route) =>
  prepare({ ...newPrep(), ...partial }, freshStart, route)

test('two deadlines share paid levels, early supplies and only past rewards', () => {
  assert.deepEqual(draft.prep, newPrep())
  // The ninth Academy pickup replaces one 600-rune purchase in this historical fixture.
  const r = replay()
  assert.ok(r.ready)
  assert.equal(r.total, 77893)
  assert.equal(r.person.fee, 19673)
  const [a, b] = r.stages
  assert.deepEqual([a.opening, a.income, a.cost, a.closing, a.level], [0, 70600, 65473, 5127, 16])
  assert.deepEqual([b.opening, b.income, b.cost, b.closing, b.level], [75127, 18600, 12420, 81307, 20])
  assert.equal(r.balance, 95307)
  assert.ok(a.heavy && a.equipped)
  const alt = replay({ excluded: ['greyoll'] })
  assert.ok(alt.ready && !alt.used.has('greyoll') && alt.used.has('bridge'))
  assert.equal(alt.stages[0].closing, 8127)
  assert.equal(replay({ path: 'thrift' }).total, 60493)
  assert.equal(replay({ path: 'buy' }).total, 84893)
})
test('no retrospective financing, no negative balance, no silent override of reserve', () => {
  const r = replay({ funding: false })
  assert.equal(r.first.boss, 'radahn')
  assert.equal(r.first.missing, 44873)
  assert.equal(r.stages[1].level, 20)
  assert.ok(!r.ready)
  const reserved = replay({ funding: false, keep: 1000, runes: 44873 })
  assert.equal(reserved.first.missing, 1000)
  assert.ok(reserved.stages.flatMap((s) => s.events).every((e) => e.balance >= 1000))
})
test('night, affinity, character and boss restrictions are separate', () => {
  assert.ok(!replay({ night: false }).stages[0].owned)
  assert.ok(!replay({ excluded: ['bellum'] }).ready)
  assert.ok(!prepare(newPrep(), freshStart, draft.route, true).ready)
  assert.ok(!replay({ excluded: ['iron'] }).ready)
  const roar = replay({ affinity: 'roar', excluded: ['iron'] })
  assert.ok(roar.ready && roar.stages[0].heavy)
  assert.equal(roar.total, replay().total + 800)
  const p = levelPlan({ ...newPrep(), twoHand: true })
  assert.deepEqual([p.req, p.levels, p.fee], [[18, 10, 0], 4, 3525])
  assert.ok(!replay({ level: 713 }).ready)
})
test('unclaimed mine may be entered by either path, starting weapon never awards a second kill', () => {
  const base = snapshot(['veil'])
  const initial = { ...newPrep('veil'), stats: [12, 18, 23], runes: 12000, funding: false }
  const moon = (changes) => prepare({ ...initial, ...changes }, base, ['loretta'])
  assert.equal(moon({ path: 'buy' }).first.missing, 5520)
  for (const path of ['trap', 'road']) {
    const r = moon({ path })
    assert.ok(r.ready && r.used.has(path))
    assert.equal(r.stages[0].closing, 480)
    assert.equal(r.bossIncome, 10000)
    assert.equal(moon({ path, keep: 1000 }).first.missing, 520)
  }
  assert.ok(moon({ excluded: ['trap'] }).used.has('road'))
  assert.equal(moon({ excluded: ['trap', 'road'] }).first.missing, 5520)
  const b = defaultBuild()
  b.sources.fill('shop', 0, 4)
  assert.ok(
    simulateBuild([freshStart], b)
      .rows.slice(0, 4)
      .every((r) => r.arrival === 0 && r.taken === 1),
  )
})
test('branch for an earlier +21 is opt-in, respects exclusions and preserves existing order', () => {
  const prep = { ...newPrep(), checks: [newPrep().checks[0], { boss: 'wolf', target: 21 }] }
  assert.match(replay(prep).first.issues[0], /缺 4 块/)
  prep.extended = true
  const plan = projected(draft, sample().goals, prep)
  assert.equal(plan.warning, '')
  assert.deepEqual(
    plan.route.filter((k) => draft.route.includes(k)),
    draft.route,
  )
  assert.ok(plan.route.includes('lakeRot'))
  assert.ok(replay(prep, plan.route).ready)
  assert.ok(!replay({ ...prep, excluded: ['roots'] }, plan.route).ready)
  const blocked = projected({ ...draft, excluded: ['delivered'] }, [], prep)
  assert.ok(!blocked.route.includes('delivered'))
  const start = { ...draft, route: [], prep }
  const auto = preview(start, ['charm'], false, false).propose()
  assert.equal(auto.warning, '')
  assert.equal(checkRoute({ ...start, route: auto.plan }, ['charm']), null)
  assert.ok(auto.plan.includes('charm') && auto.plan.indexOf('charm') < auto.plan.indexOf('delivered'))
})
test('video-inspired route pays for four stages, consumes each pickup once, and reuses the grace', () => {
  const d = loadPlan(sample('journey'), freshStart)
  assert.equal(d.route.length, 37)
  const r = replay({ ...d.prep, path: 'trap' }, d.route)
  assert.ok(r.ready)
  assert.deepEqual(
    r.stages.map((s) => s.level),
    [16, 20, 21, 25],
  )
  const ids = r.stages.flatMap((s) => s.events.map((e) => e.source).filter(Boolean))
  assert.equal(ids.length, new Set(ids).size)
  assert.ok(ids.includes('trap') && ids.includes('repose'))
  assert.equal(r.balance, r.income + r.bossIncome - r.total)
  assert.ok(!replay({ ...d.prep, excluded: ['repose'] }, d.route).ready)
  const stock = d.prep.stock.with(8, 1)
  assert.ok(replay({ ...d.prep, stock, excluded: ['repose'] }, d.route).ready)
})
test('can plan to both caps from fresh, pending and inverted battles never turn green', () => {
  for (const weapon of ['glaive', 'veil']) {
    const prep = { ...newPrep(weapon), checks: [{ boss: 'beast', target: weapon === 'veil' ? 10 : 25 }] }
    const q = preview({ base: freshStart, route: [], prep }, [], false, false).propose()
    assert.ok(!q.warning && replay(prep, q.plan).ready)
  }
  assert.ok(!replay({}, draft.route.slice(0, -1)).ready)
  assert.ok(!replay({}, ['academyKey', 'wolf', 'left', 'right', 'lift', 'grace', 'radahn']).ready)
  assert.ok(preview({ ...draft, route: [], excluded: ['radahn'] }, [], false, false).propose().warning)
})
test('version four round trip, malformed or ambiguous settings rejected', () => {
  const p = makePlan(draft, sample().goals, 'test', true)
  assert.equal(p.format, 4)
  assert.deepEqual(loadPlan(readPlan(JSON.stringify(p)), freshStart), draft)
  for (const bad of [{ format: 3 }, { build: defaultBuild() }, { prep: undefined }])
    assert.throws(() => readPlan(JSON.stringify({ ...p, ...bad })))
  for (const bad of [
    { level: -1 },
    { stock: [1] },
    { checks: [] },
    { excluded: ['unknown'] },
    { excluded: ['trap', 'trap'] },
    { checks: [{ boss: 'wolf', target: 26 }] },
    { path: 'road' },
    { unexpected: 2 },
  ]) {
    assert.ok(!validPrep({ ...p.prep, ...bad }))
    assert.throws(() => readPlan(JSON.stringify({ ...p, prep: { ...p.prep, ...bad } })))
  }
  assert.equal(new Set(sourceIds).size, sourceIds.length)
  const table = reference()
  assert.deepEqual(
    [table['glaive.25.fee'], table['site.bellum.runes'], table['normal.8.price']],
    [4002, 5600, 3600],
  )
})
