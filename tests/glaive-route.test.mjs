import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { loadPlan, readPlan } from '../src/storage/plans.ts'
import { freshStart, engine } from '../src/games/elden-ring/progress.ts'
import { checkRoute, preview } from '../src/games/elden-ring/draft.ts'
import { normalRecipe } from '../src/games/elden-ring/campaign.ts'

const example = new URL('../tests/fixtures/imports/glaive-route-prefix.json', import.meta.url)

test('Route prefix reaches the lake before the academy bosses and stops before ignition', () => {
  const plan = readPlan(readFileSync(example, 'utf8'))
  const draft = loadPlan(readPlan(JSON.stringify(plan)), freshStart)
  assert.deepEqual(draft.base, freshStart)
  assert.equal(draft.build, undefined)
  const { state, history } = preview(draft, plan.goals, false, false)
  const before = (k) => history[draft.route.indexOf(k)]
  assert.ok(before('joined').radahn)
  assert.ok(before('wolf').lakeRot && before('wolf').shadow)
  assert.ok(!before('wolf').ring && before('astel').ring)
  assert.ok(before('capital').sword && before('capital').queen)
  assert.ok(plan.goals.every((k) => state[k]))
  assert.equal(draft.route.at(-1), 'giant')
  assert.equal(state.forge, false)
  const alternate = ['forge', 'duo', 'maliketh', 'gideon', 'loux', 'beast']
  const route = [...draft.route, ...alternate]
  assert.equal(checkRoute({ ...draft, route }, ['beast']), null)
  assert.ok(alternate.reduce(engine.apply, state).beast)
  const missing = checkRoute({ ...draft, route: route.filter((k) => k !== 'forge') }, ['beast'])
  assert.equal(missing.index, draft.route.length)
  assert.match(missing.message, /大锅/)
})

test('Ordinary weapon milestones separate stone tiers from weapon-specific fees', () => {
  const needs = (from, to) => {
    const counts = new Map()
    for (const { material, amount } of normalRecipe.slice(from, to))
      counts.set(material, (counts.get(material) ?? 0) + amount)
    return Object.fromEntries(counts)
  }
  assert.deepEqual(needs(0, 8), { '锻造石 [1]': 12, '锻造石 [2]': 12, '锻造石 [3]': 6 })
  assert.deepEqual(needs(8, 16), {
    '锻造石 [3]': 6,
    '锻造石 [4]': 12,
    '锻造石 [5]': 12,
    '锻造石 [6]': 2,
  })
  assert.deepEqual(needs(16, 21), { '锻造石 [6]': 10, '锻造石 [7]': 12 })
  assert.deepEqual(needs(20, 21), { '锻造石 [7]': 6 })
})
