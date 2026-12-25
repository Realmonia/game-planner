import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { readPlan, loadPlan, makePlan } from '../src/storage/plans.ts'
import { freshStart, snapshot, engine } from '../src/games/elden-ring/progress.ts'
import { preview, parseTargets, checkRoute } from '../src/games/elden-ring/draft.ts'
import { defaultBuild, simulateBuild } from '../src/games/elden-ring/build.ts'
import {
  upgradeFlask,
  defaultCampaign,
  normalRecipe,
  rewards,
  stops,
  bosses,
  statGaps,
} from '../src/games/elden-ring/campaign.ts'
const sample = readPlan(
  readFileSync(new URL('../tests/fixtures/imports/moonveil-morgott.json', import.meta.url), 'utf8'),
)
const draft = loadPlan(sample, freshStart)
const config = (c = {}, build = {}) => ({
  ...draft.build,
  ...build,
  campaign: { ...draft.build.campaign, ...c },
})
const run = (build = draft.build, route = draft.route, base = freshStart) =>
  simulateBuild(preview({ base, route }, [], false, false).history, build)
const withField = (reserve) => config({ reserve }, { sources: defaultBuild().sources })

test('example at Morgott excludes his own reward and all future flask pickups', () => {
  const r = run()
  assert.equal(r.battle.index, 39)
  assert.equal(r.battle.frame.balance, 313590)
  assert.equal(r.battle.frame.flask.charges, 9)
  assert.equal(r.battle.frame.flask.potency, 4)
  assert.equal(r.timeline[39].balance, 433590)
  assert.equal(r.battle.main.ready, true)
  assert.equal(r.battle.side.ready, true)
  assert.equal(r.cost, 47910)
  assert.equal(r.purchases, 30000)
  assert.equal(r.income, 2001500)
  assert.equal(draft.route[r.sideCompleteAt - 1], 'wolf')
  assert.equal(r.sideCompleteAt, 17)
  assert.equal(r.completeAt, 33)
  assert.equal(r.fulfilled, true)
  assert.equal(r.timeline.at(-1).flask.potency, 6)
  assert.equal(r.income - r.spent, r.remaining.runes)
  assert.equal(new Set(stops.map((s) => s.id)).size, stops.length)
  assert.deepEqual(Object.keys(rewards).sort(), [...bosses].sort())
})
test('one field source per grade; toggle who spends the unique stone', () => {
  const veilFirst = run(withField(false))
  assert.equal(veilFirst.level, 0)
  assert.equal(veilFirst.sideLevel, 4)
  assert.equal(veilFirst.rows[0].taken, 1)
  assert.match(veilFirst.summary, /已用于名刀月隐/)
  const swordFirst = run(withField(true))
  assert.equal(swordFirst.sideLevel, 0)
  assert.equal(swordFirst.level, 9)
  assert.match(swordFirst.sideIssue, /已用于暗月大剑/)
  assert.match(run(withField(true), draft.route.slice(0, 8)).sideIssue, /预留/)
  const enough = withField(true)
  enough.stock.fill(1, 0, 4)
  assert.ok(run(enough).fulfilled)
})
test('ordinary +25 has its own quantities and does not consume somber stones', () => {
  const b = config(
    { side: 'uchi', sideTarget: 25, regular: [4, 12, 12, 12, 12, 12, 12, 12, 1], tunnel: true },
    { sources: defaultBuild().sources },
  )
  const result = run(b)
  assert.equal(result.level, 9)
  assert.equal(result.sideLevel, 25)
  assert.equal(result.remaining['锻造石 [1]'], 0)
  assert.equal(result.remaining['古龙岩锻造石'], 0)
  assert.equal(result.spent, 15390 + 26350)
  assert.equal(
    normalRecipe.reduce((s, r) => s + r.amount, 0),
    97,
  )
  b.campaign.regular[1] = 11
  const short = run(b)
  assert.equal(short.sideLevel, 5)
  assert.equal(short.remaining['锻造石 [2]'], 5)
  assert.match(short.sideIssue, /缺 1/)
  assert.equal(short.level, 9)
})
test('shared runes cannot be debited twice, late farming cannot pay for earlier battles', () => {
  const b = config(
    {
      income: false,
      side: 'uchi',
      sideTarget: 1,
      regular: [2, ...Array(8).fill(0)],
      farmAt: 'morgott',
      farm: 570,
    },
    { target: 1, budget: 570, stock: [1, ...Array(9).fill(0)] },
  )
  const r = run(b)
  assert.equal(r.battle.main.actual, 0)
  assert.equal(r.battle.frame.balance, 260)
  assert.equal(r.battle.main.usable, true)
  assert.equal(r.battle.main.ready, false)
  assert.equal(r.completeAt, 39)
  assert.equal(r.farmed, 570)
  assert.equal(r.remaining.runes, 260)
  assert.equal(r.fulfilled, false)
  assert.equal(run(b, draft.route.slice(0, 38)).farmed, 0)
})
test('weapon available, strengthened, meeting stats and talisman requirements are independent', () => {
  const r = run(config({ stats: [16, 18, 37] }))
  assert.equal(r.battle.main.actual, 9)
  assert.equal(r.battle.main.usable, false)
  assert.deepEqual(r.battle.main.reasons, ['智力缺 1'])
  assert.equal(r.battle.side.usable, true)
  assert.equal(run(config({ boss: 'radahn' })).battle.main.owned, false)
  assert.equal(run(config({ boss: 'veil' })).battle.side.owned, false)
  assert.equal(run(config({ boss: 'veil' })).battle.frame.index, 0)
  assert.equal(
    run(
      config(),
      draft.route.filter((k) => k !== 'charm'),
    ).battle.main.charm,
    false,
  )
  assert.equal(statGaps('uchi', [11, 15, 1]).length, 0)
  const late = run(config({}, { target: 10 }))
  assert.equal(late.level, 10)
  assert.equal(late.battle.main.ready, false)
  assert.match(late.battle.main.reasons.join(''), /第 43 步/)
})
test('NG cash, planned farming and location pickups do not replay from previous progress', () => {
  const index = draft.route.indexOf('wolf') + 1
  const start = draft.route.slice(0, index).reduce(engine.apply, freshStart)
  const r = run(config({ farm: 50000, farmAt: 'veil', boss: 'veil' }), draft.route.slice(index), start)
  assert.equal(r.farmed, 0)
  assert.equal(r.timeline[0].balance, 0)
  assert.equal(r.battle.frame, undefined)
  assert.equal(r.fulfilled, false)
  assert.equal(r.income, run().income - 7500 - 10000 - 14000)
  assert.equal(r.timeline[0].flask.charges, 4)
  assert.equal(r.timeline[0].flask.potency, 0)
})
test('flasks consume 30 seeds for 14 charges, cap potency and retain extra resources', () => {
  const base = defaultCampaign()
  for (const [n, charges, rest] of [
    [0, 4, 0],
    [1, 5, 0],
    [2, 6, 0],
    [3, 6, 1],
    [4, 7, 0],
    [12, 10, 0],
    [29, 13, 4],
    [30, 14, 0],
    [34, 14, 4],
  ]) {
    assert.deepEqual(upgradeFlask({ ...base, seeds: n, tears: 13 }), {
      seeds: rest,
      charges,
      potency: 12,
      tears: 1,
    })
  }
  assert.equal(run(config({ pickups: [] })).timeline.at(-1).flask.charges, 4)
  assert.equal(run(config(), draft.route.slice(0, 2)).timeline.at(-1).flask.charges, 5)
})
test('auto-plan respects battle deadline, protected charm, exclusions and existing goals', () => {
  const auto = (build, excluded = [], goals = sample.goals) =>
    preview({ ...draft, build, route: [], excluded }, goals, false, false).propose()
  const candidate = auto(config())
  assert.equal(candidate.warning, '')
  assert.ok(run(config(), candidate.plan).fulfilled)
  assert.ok(candidate.plan.indexOf('charm') < candidate.plan.indexOf('delivered'))
  assert.match(auto(config({}, { target: 10 })).warning, /前置/)
  assert.ok(auto(config(), ['veil']).warning)
  assert.ok(auto(config({ boss: 'radahn' })).warning)
  assert.equal(auto(config({ boss: 'sentinel' })).warning, '')
  assert.equal(parseTargets('拿月隐').goals[0], 'veil')
  const d = { ...draft, base: snapshot(['knife', 'joined']), route: [] }
  assert.match(preview(d, [], false, false).propose('delivered').warning, /错过/)
  assert.match(checkRoute({ ...d, route: ['delivered'] }, []).message, /错过/)
})
test('all route prefixes conserve stones and funds across purchase and reserve strategies', () => {
  for (const reserve of [false, true])
    for (const shop of [false, true])
      for (const budget of [0, 4999, 50000]) {
        const build = config(
          { reserve, income: budget === 0 },
          { budget, sources: shop ? draft.build.sources : defaultBuild().sources },
        )
        for (let n = 0; n <= draft.route.length; n++) {
          const r = run(build, draft.route.slice(0, n))
          assert.equal(r.remaining.runes + r.spent, budget + r.income)
          assert.ok(Object.values(r.remaining).every((v) => v >= 0))
          for (const row of r.rows) {
            const used = Number(row.spentAt >= 0) + Number(row.sideSpentAt >= 0)
            assert.equal(r.remaining[row.material] + used, build.stock[row.level - 1] + row.taken)
            assert.ok(row.taken <= (shop ? row.demand : 1))
          }
        }
      }
})
test('end-of-route checks require sufficient stats and a selected battle must actually occur', () => {
  assert.equal(run(config({ boss: null, stats: [16, 18, 37] })).fulfilled, false)
  assert.equal(run(config({ boss: null, stats: [16, 15, 38] })).fulfilled, false)
  assert.equal(run(config({ boss: null })).fulfilled, true)
  assert.equal(run(config(), draft.route.slice(0, 38)).fulfilled, false)
  const unknown = run(config({ boss: null }), [], { ...freshStart, veil: null })
  assert.equal(unknown.battle.side.uncertain, true)
  assert.match(unknown.sideIssue, /待确认/)
})
test('v3 round trip, legacy snapshot migration, and invalid resource configurations', () => {
  const saved = makePlan(draft, sample.goals, 'test', true)
  assert.equal(saved.format, 3)
  assert.deepEqual(loadPlan(readPlan(JSON.stringify(saved)), freshStart), draft)
  const { veil, ...oldStart } = freshStart
  const old = {
    ...saved,
    start: oldStart,
    build: defaultBuild(),
    pack: 'base-2',
    format: 2,
    goals: [],
    route: [],
  }
  assert.equal(readPlan(JSON.stringify(old)).start.veil, null)
  for (const patch of [
    { stats: [0, 0, 0] },
    { stats: [17, 18, 38, 60] },
    { pickups: ['outer', 'outer'] },
    { pickups: ['bad'] },
    { regular: [1] },
    { side: 'bad' },
    { farm: -1 },
    { farmAt: 'bad' },
    { boss: 'sword' },
    { sideTarget: 11 },
    { charges: 15 },
    { potency: 13 },
    { hidden: true },
  ]) {
    assert.throws(() => readPlan(JSON.stringify({ ...saved, build: config(patch) })))
  }
  assert.throws(() => readPlan(JSON.stringify({ ...saved, format: 2 })))
})
