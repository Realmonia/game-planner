import test from 'node:test'
import assert from 'node:assert/strict'
import { preview, checkRoute, parseTargets } from '../src/games/elden-ring/draft.ts'
import { freshStart, initial, engine, snapshot, presets } from '../src/games/elden-ring/progress.ts'
import { makePlan, loadPlan, readPlan, storePlan, listPlans, forgetPlan } from '../src/storage/plans.ts'

const clean = { base: freshStart, avoid: false, blade: false, route: [] }
test('Natural-language pass and finish requests map to the known ending only', () => {
  assert.deepEqual(parseTargets('打碎星，拿暗月大剑的情况下通过'), {
    goals: ['radahn', 'sword', 'mend'],
    unmatched: [],
  })
  assert.deepEqual(parseTargets('拿魔力对蝎通关'), { goals: ['charm', 'mend'], unmatched: [] })
  assert.ok(parseTargets('不打碎星通关').unmatched.length)
})
const viaLift = [
  'left',
  'right',
  'lift',
  'grace',
  'radahn',
  'academyKey',
  'wolf',
  'queen',
  'sentinel',
  'hold',
  'audience',
  'capital',
  'shade',
  'bolt',
  'morgott',
  'rold',
  'giant',
  'forge',
  'duo',
  'maliketh',
  'gideon',
  'loux',
  'beast',
  'mend',
]
test('A hand-written fresh route reaches the normal ending and the bolt window closes at Maliketh', () => {
  assert.equal(checkRoute({ ...clean, route: viaLift }, ['bolt', 'mend']), null)
  const end = viaLift.reduce(engine.apply, freshStart)
  assert.ok(end.mend && end.bolt)
  const missed = viaLift.filter((k) => k !== 'bolt')
  assert.equal(engine.analyze(missed.reduce(engine.apply, freshStart)).status('bolt'), 'lost')
  const bad = checkRoute({ ...clean, route: missed }, ['bolt', 'mend'])
  assert.equal(bad.index, missed.indexOf('maliketh'))
  assert.match(bad.message, /古兰桑克斯/)
})
test('Joint goals use the shared festival and academy and defer the end, including with exclusions', () => {
  for (const excluded of [[], ['killed'], ['lift']]) {
    const goals = parseTargets('通关，拿古兰桑克斯的雷电和暗月大剑，拿魔力对蝎').goals
    const { plan, warning } = preview({ ...clean, excluded }, goals, false, false).propose()
    assert.equal(warning, '')
    assert.equal(plan.at(-1), 'mend')
    assert.equal(checkRoute({ ...clean, excluded, route: plan }, goals), null)
    assert.equal(plan.length, new Set(plan).size)
    assert.ok(plan.indexOf('charm') < plan.indexOf('delivered'))
    assert.ok(plan.indexOf('bolt') < plan.indexOf('maliketh'))
  }
  const baseline = preview(clean, ['mend'], false, false).propose().plan
  assert.ok(!baseline.includes('joined') && !baseline.includes('intel'))
})
test('Editor reports the first invalid move and the missing or conflicting step', () => {
  const issue = (route, extra = {}, goals = []) =>
    checkRoute({ ...clean, ...extra, route }, goals)?.message
  assert.match(issue(['right', 'lift', 'left']), /第 2 步.*左符节/)
  assert.match(issue(['left', 'left']), /重复/)
  assert.match(issue(['killed'], { avoid: true }), /Boss/)
  assert.match(issue(['right'], { excluded: ['right'] }), /排除/)
  assert.match(issue(['delivered', 'charm'], { base: snapshot(presets.window) }, ['charm']), /错过/)
  assert.match(issue(['delivered', 'charm'], { base: snapshot(presets.window) }), /先于/)
  assert.match(issue(['altus']), /自动达成/)
})
test('Versioned export roundtrips IDs, sequence and restrictions without embedding arbitrary progress', () => {
  const source = { ...clean, route: viaLift, excluded: ['killed'] }
  const saved = makePlan(source, ['mend'], 'A', false)
  const plan = readPlan(JSON.stringify(saved))
  assert.deepEqual(plan, saved)
  assert.equal(plan.start, 'empty')
  assert.deepEqual(loadPlan(plan, initial), source)
  const custom = { ...clean, base: snapshot(['left', 'academyKey']), route: ['right', 'lift'] }
  const shared = makePlan(custom, ['altus'], 'B', false)
  assert.equal(shared.start, 'current')
  assert.throws(() => loadPlan(shared, freshStart), /左符节/)
  const copy = makePlan(custom, ['altus'], 'C', true)
  assert.deepEqual(loadPlan(readPlan(JSON.stringify(copy)), initial).base, custom.base)
})
test('Invalid data or incompatible versions never silently become playable plans', () => {
  const plan = makePlan({ ...clean, route: viaLift }, ['mend'], 'A', false)
  for (const change of [
    { pack: 'unknown' },
    { format: 2 },
    { game: 'other' },
    { goals: ['bad'] },
    { route: ['left', 'left'] },
    { start: 'toString' },
    { start: {} },
    { route: ['__proto__'] },
    { extra: true },
    { blade: 1 },
  ]) {
    assert.throws(() => readPlan(JSON.stringify({ ...plan, ...change })))
  }
  assert.throws(() => loadPlan({ ...plan, route: ['mend'] }, freshStart), /最终|拉达冈/)
  assert.throws(() => readPlan(' '.repeat(65000)))
})
test('Local snapshots are independent and corrupt entries do not obscure valid ones', () => {
  const data = new Map([
    ['game-planner:elden-ring:plan:broken', '{'],
    ['other', 'private'],
  ])
  const storage = {
    get length() {
      return data.size
    },
    key: (i) => [...data.keys()][i],
    getItem: (k) => data.get(k) ?? null,
    setItem: (k, v) => data.set(k, v),
    removeItem: (k) => data.delete(k),
  }
  const saved = makePlan(clean, [], 'my plan', true)
  storePlan(storage, saved)
  assert.throws(() => storePlan(storage, saved))
  assert.deepEqual(listPlans(storage), { plans: [saved], skipped: 1 })
  forgetPlan(storage, saved)
  assert.equal(data.get('other'), 'private')
  assert.equal(data.size, 2)
})

test('pin both patch numbers, load unversioned saves without overwriting and reject other patches', () => {
  const plan = makePlan({ ...clean, route: viaLift }, ['mend'], '通关', true)
  assert.equal(plan.patch, '1.17.2/1.17.3')
  const prior = JSON.stringify({ ...plan, patch: 'unverified' })
  assert.deepEqual(readPlan(prior), plan)
  assert.equal(JSON.parse(prior).patch, 'unverified')
  for (const patch of ['1.17.2/1.17.2', '1.17.1/1.17.3', '', null, undefined])
    assert.throws(() => readPlan(JSON.stringify({ ...plan, patch })), /patch/)
})
