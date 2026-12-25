import test from 'node:test'
import assert from 'node:assert/strict'
import { createEngine } from '../src/core/progression.ts'
import {
  analyze,
  defaults,
  keys,
  steps,
  rules,
  engine,
  initial,
  presets,
  snapshot,
} from '../src/games/elden-ring/progress.ts'
import { atlas, sources } from '../src/games/elden-ring/world.ts'

const empty = snapshot([])
const windowState = snapshot(presets.window)
function verify(s, goals, plan) {
  assert.ok(plan)
  assert.equal(new Set(plan).size, plan.length)
  const end = plan.reduce(engine.apply, s)
  for (const k of goals) assert.equal(engine.value(end, k), true, k)
  return end
}
test('All milestones resolve and every scenario replays from the same start', () => {
  assert.deepEqual(new Set(keys), new Set(Object.keys(steps)))
  for (const k of keys) {
    assert.ok(atlas[steps[k].place] && sources[steps[k].source])
    const r = rules[k]
    for (const parent of [
      ...(r.needs ?? []),
      ...(r.oneOf ?? []),
      ...(r.before ?? []),
      ...Object.values(r.pause ?? {}),
    ])
      assert.ok(keys.includes(parent))
    verify(empty, [k], engine.solve(empty, [k]))
  }
  for (const preset of Object.values(presets)) verify(empty, preset, preset)
})
test('Two missing halves accumulate, lift is never marked blocked by a boss policy', () => {
  const a = analyze(empty, ['altus'], true, false)
  assert.equal(a.status('cliff'), 'restricted')
  assert.equal(a.status('altus'), 'later')
  assert.deepEqual(a.plan, ['left', 'right', 'lift'])
  const both = engine.apply(engine.apply(empty, 'right'), 'left')
  assert.equal(engine.analyze(both).status('altus'), 'ready')
  assert.deepEqual(engine.analyze(both).impact('lift', []).achieves, ['altus'])
  const end = verify(empty, ['altus'], a.plan)
  assert.equal(end.killed, false)
  assert.throws(() => engine.apply(empty, 'lift'))
  assert.throws(() => engine.apply(end, 'lift'))
  assert.throws(() => engine.apply(both, 'altus'))
})
test('A previously defeated boss remains usable, preferences cannot bypass restrictions', () => {
  const s = snapshot(['left', 'right'])
  assert.deepEqual(analyze(s, ['altus'], false, false).plan, ['lift'])
  assert.deepEqual(analyze(s, ['altus'], false, true).plan, ['killed', 'cliff'])
  assert.deepEqual(analyze(s, ['altus'], true, true).plan, ['lift'])
  assert.deepEqual(analyze(snapshot(['killed']), ['altus'], true, false).plan, ['cliff'])
})
test('Reaching the plateau, resting and starting the festival are distinct', () => {
  const s = snapshot(['left', 'right', 'lift', 'loretta'])
  const a = engine.analyze(s)
  assert.equal(a.status('joined'), 'ready')
  assert.equal(a.status('radahn'), 'later')
  const impact = a.impact('grace', ['joined'])
  assert.deepEqual(impact.pauses, ['joined', 'redDuo', 'festivalRoom'])
  assert.deepEqual(impact.closes, [])
  assert.ok(impact.unlocks.includes('radahn'))
  const paused = analyze(impact.after, ['joined'], false, false)
  assert.equal(paused.status('joined'), 'later')
  assert.deepEqual(paused.plan, ['radahn', 'joined'])
  assert.equal(analyze(impact.after, ['joined'], true, false).status('joined'), 'restricted')
  assert.equal(engine.analyze(impact.after).status('intel'), 'lost')
  assert.equal(engine.analyze(impact.after).status('festival'), 'done')
  const investigation = analyze(initial, ['radahn'], false, false)
  assert.deepEqual(investigation.plan.slice(-2), ['intel', 'radahn'])
  assert.ok(investigation.plan.includes('pumpkin') && investigation.plan.includes('siofraWell'))
})
test('Mixed goals share all prerequisites and combine in either goal order', () => {
  for (const s of [empty, initial, windowState]) {
    for (const goals of [defaults, defaults.toReversed(), ['sword', 'charm', 'delivered', 'ring']]) {
      const a = analyze(s, goals, false, false)
      const end = verify(s, goals, a.plan)
      assert.equal(end.delivered, true)
      assert.ok(a.plan.indexOf('charm') < a.plan.indexOf('delivered'))
      assert.ok(!a.plan.includes('lift') || !a.plan.includes('cliff'))
      assert.equal(s.charm, false)
      assert.equal(s.delivered, false)
    }
  }
})
test('A temporary restriction does not erase the feasible subset', () => {
  const a = analyze(initial, defaults, true, false)
  assert.equal(a.partial, true)
  assert.equal(a.status('sword'), 'restricted')
  assert.equal(a.status('charm'), 'later')
  assert.ok(a.plan.every((k) => !steps[k].boss))
  verify(initial, ['altus', 'charm'], a.plan)
  assert.equal(engine.solve(initial, defaults, a.blocked), null)
})
test('Obtaining the blade and handing it over have different consequences', () => {
  const prior = { ...windowState, knife: false }
  assert.deepEqual(engine.analyze(prior).impact('knife', ['charm']).closes, [])
  const a = engine.analyze(Object.freeze(windowState))
  assert.deepEqual(a.plan(['delivered', 'charm']), ['charm', 'delivered'])
  assert.deepEqual(a.plan(['delivered']), ['delivered'])
  const change = a.impact('delivered', ['sword', 'charm'])
  assert.deepEqual(change.closes, ['charm'])
  assert.ok(change.unlocks.includes('ranniPortal'))
  assert.equal(engine.analyze(change.after).status('charm'), 'lost')
  assert.equal(engine.solve(change.after, ['charm']), null)
  assert.equal(a.status('charm'), 'ready')
  const claimed = engine.apply(windowState, 'charm')
  assert.deepEqual(engine.analyze(claimed).impact('delivered', ['charm']).closes, [])
})
test('Unknown history cannot be silently filled in or called a permanent loss', () => {
  const unknown = analyze({ ...windowState, delivered: null }, defaults, false, false)
  assert.equal(unknown.status('charm'), 'unknown')
  assert.equal(unknown.status('sword'), 'unknown')
  assert.equal(unknown.status('altus'), 'done')
  assert.equal(
    engine.analyze({ ...windowState, delivered: true, charm: null }).status('charm'),
    'unknown',
  )
  assert.equal(engine.analyze({ ...windowState, delivered: true, charm: true }).status('charm'), 'done')
})
test('Joint search rejects impossible orders and backtracks across a closing branch', () => {
  const e = createEngine({ a: { before: ['b'] }, b: { before: ['a'] }, c: {}, d: { oneOf: ['a', 'c'] } })
  const s = { a: false, b: false, c: false, d: false }
  assert.equal(e.solve(s, ['a', 'b']), null)
  assert.deepEqual(e.solve(s, ['d', 'b'], new Set(), ['a']), ['b', 'c'])
})
