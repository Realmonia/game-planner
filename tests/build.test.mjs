import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { post } from '../src/core/resources.ts'
import { defaultBuild, simulateBuild, tiers } from '../src/games/elden-ring/build.ts'
import { preview } from '../src/games/elden-ring/draft.ts'
import { freshStart } from '../src/games/elden-ring/progress.ts'
import { readPlan, loadPlan, makePlan } from '../src/storage/plans.ts'
const sample = readPlan(
  readFileSync(new URL('../tests/fixtures/imports/altus-ranni-finale.json', import.meta.url), 'utf8'),
)
const draft = loadPlan(sample, freshStart)
const { history } = preview(draft, sample.goals, false, false)

test('resource transactions are atomic and a pickup cannot be reused after spending it', () => {
  const account = { balances: { runes: 5 }, claimed: new Set() }
  const take = post(account, { stone: 1 }, 'ore')
  const fail = post(take.account, { stone: -1, runes: -6 })
  assert.equal(fail.ok, false)
  assert.equal(fail.account, take.account)
  assert.equal(fail.account.balances.stone, 1)
  const spent = post(take.account, { stone: -1, runes: -5 })
  assert.equal(spent.account.balances.stone, 0)
  assert.equal(post(spent.account, { stone: 1 }, 'ore').reason, 'duplicate')
  assert.equal(post(account, { stone: 0.5 }).ok, false)
  assert.equal(account.claimed.size, 0)
  assert.equal(new Set(tiers.map((t) => t.id)).size, 10)
})
test('47-step run reaches +9 on acquisition and +10 after the duo; truncating recomputes inventory', () => {
  const config = defaultBuild()
  const report = simulateBuild(history, config)
  assert.equal(report.weaponAt, 32)
  assert.equal(report.completeAt, 42)
  assert.equal(report.cost, 18810)
  assert.equal(report.remaining.runes, 1190)
  assert.equal(report.rows[8].spentAt, 32)
  assert.equal(report.rows[9].spentAt, 42)
  const partial = simulateBuild(history.slice(0, 42), config)
  assert.equal(partial.level, 9)
  assert.deepEqual(partial.needed, ['duo'])
  assert.equal(partial.remaining.runes, 4610)
  assert.equal(simulateBuild(history.slice(0, 32), config).remaining.runes, 20000)
  assert.deepEqual(simulateBuild(history, config), report)
})
test('skipping one tier prevents later upgrades; starting stock never duplicates a pickup', () => {
  for (const tier of tiers) {
    const config = defaultBuild()
    config.sources[tier.level - 1] = 'stock'
    const missing = simulateBuild(history, config)
    assert.equal(missing.level, tier.level - 1)
    assert.equal(missing.completeAt, -1)
    assert.match(missing.missing[0], /缺 1/)
    config.stock[tier.level - 1] = 2
    config.sources[tier.level - 1] = 'field'
    const fixed = simulateBuild(history, config)
    assert.equal(fixed.level, 10)
    assert.equal(fixed.remaining[tier.material], 1)
  }
})
test('purchase budget and smith fees are separate; a failed upgrade retains the stone', () => {
  const config = defaultBuild()
  config.sources.fill('shop', 0, 4)
  config.target = 4
  config.budget = 18989
  const result = simulateBuild(history, config)
  assert.equal(result.purchases, 15000)
  assert.equal(result.cost, 18990)
  assert.equal(result.gap, 1)
  assert.equal(result.level, 3)
  assert.equal(result.remaining[tiers[3].material], 1)
  assert.equal(result.remaining.runes, 1424)
  config.budget++
  assert.equal(simulateBuild(history, config).remaining.runes, 0)
  config.budget = 0
  const failed = simulateBuild(history, config)
  assert.equal(failed.rows[0].obtained, false)
  assert.equal(failed.remaining.runes, 0)
})
test('equipment goals use the planner, obey exclusions and can finish with stock at +10', () => {
  const config = defaultBuild()
  config.stock[9] = 1
  const start = { base: freshStart, route: [] }
  const { needed } = simulateBuild([freshStart], config)
  assert.ok(!needed.includes('duo'))
  assert.ok(preview({ ...start, excluded: ['sword'] }, needed, false, false).propose().warning)
  const route = preview(start, needed, false, false).propose().plan
  assert.equal(
    simulateBuild(preview({ ...start, route }, needed, false, false).history, config).level,
    10,
  )
})
test('version 1 stays readable; version 2 persists only validated build inputs', () => {
  const build = defaultBuild()
  build.stock[8] = 2
  const plan = makePlan({ ...draft, build }, sample.goals, '强化', false)
  assert.equal(plan.format, 2)
  assert.equal(sample.format, 1)
  assert.deepEqual(loadPlan(readPlan(JSON.stringify(plan)), freshStart).build, build)
  for (const invalid of [
    { target: 11 },
    { budget: -1 },
    { weapon: 'bad' },
    { stock: [] },
    { stock: Array(10).fill(0.5) },
    { sources: Array(10).fill('shop') },
    { remaining: 9000 },
  ]) {
    assert.throws(() => readPlan(JSON.stringify({ ...plan, build: { ...build, ...invalid } })))
  }
  assert.throws(() => readPlan(JSON.stringify({ ...plan, format: 1 })))
})
