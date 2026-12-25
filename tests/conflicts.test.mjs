import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { createEngine } from '../src/core/progression.ts'
import { engine, freshStart, snapshot, presets } from '../src/games/elden-ring/progress.ts'
import { preview } from '../src/games/elden-ring/draft.ts'
import { recoveryPoint, traceLosses } from '../src/games/elden-ring/conflicts.ts'

const example = JSON.parse(
  readFileSync(new URL('../tests/fixtures/imports/altus-ranni-finale.json', import.meta.url), 'utf8'),
)
const replay = (route, base = freshStart) => preview({ base, route }, [], false, false).history

test('first loss uses the step that closed the window, including when a different trigger happens later', () => {
  const history = replay(example.route)
  const point = recoveryPoint(history, ['intel'])
  assert.deepEqual(point.first, { goal: 'intel', causes: ['grace'], index: 18 })
  assert.equal(point.keep, 17)
  assert.equal(engine.analyze(history[point.keep]).status('intel'), 'later')
  assert.equal(recoveryPoint(history, example.goals), null)
  assert.equal(history.at(-1).delivered, true)
  assert.equal(freshStart.grace, false)
})

test('late goal selection finds earliest relevant conflict independently of goal order', () => {
  const route = example.route.filter((k) => !['charm', 'scheme', 'bolt'].includes(k))
  const history = replay(route)
  const point = recoveryPoint(history, ['bolt', 'charm', 'scheme'])
  assert.equal(point.keep, route.indexOf('delivered'))
  assert.deepEqual(
    point.affected.map((l) => l.causes),
    [['delivered'], ['delivered'], ['maliketh']],
  )
  assert.equal(recoveryPoint(history, ['bolt']).keep, route.indexOf('maliketh'))
  assert.equal(recoveryPoint(history, ['bolt', 'intel', 'charm']).keep, route.indexOf('grace'))
  assert.equal(recoveryPoint(history.slice(0, point.keep + 1), ['bolt', 'charm', 'scheme']), null)
})

test('a preset is a new boundary and a first-step loss can return to that preset', () => {
  const base = snapshot(presets.window)
  const history = replay(['delivered', 'ranniPortal', 'doll'], base)
  assert.equal(recoveryPoint(history, ['charm']).keep, 0)
  assert.equal(recoveryPoint(history, ['intel']).keep, null)
  assert.deepEqual(recoveryPoint(history, ['intel']).first.causes, ['grace'])
  assert.equal(recoveryPoint([], ['intel']), null)
})

test('corrections reopen windows and unknown snapshots do not count as safe recovery points', () => {
  const base = snapshot(presets.window)
  const closed = engine.apply(base, 'delivered')
  const unknown = { ...base, charm: null }
  assert.equal(recoveryPoint([base, closed, base], ['charm']), null)
  assert.equal(recoveryPoint([base, closed, base, closed], ['charm']).keep, 2)
  assert.equal(recoveryPoint([base, unknown, closed], ['charm']).keep, 0)
  assert.equal(recoveryPoint([unknown, closed], ['charm']).keep, null)
  assert.equal(recoveryPoint([base, { ...closed, charm: null }, closed], ['charm']).first.index, 1)
  assert.equal(recoveryPoint([base, { ...closed, charm: true }], ['charm']), null)
  assert.deepEqual(traceLosses([freshStart]), [])
})

test('a missing prerequisite propagates closure only when all alternative paths are lost', () => {
  const e = createEngine({
    a: { before: ['stopA'] },
    b: { before: ['stopB'] },
    either: { oneOf: ['a', 'b'] },
    reward: { needs: ['either'] },
    stopA: {},
    stopB: {},
  })
  const start = { a: false, b: false, either: false, reward: false, stopA: true, stopB: false }
  assert.deepEqual(e.lossCauses(start, 'reward'), [])
  assert.deepEqual(e.lossCauses({ ...start, stopB: null }, 'reward'), [])
  assert.deepEqual(e.lossCauses({ ...start, stopB: true }, 'reward'), ['stopA', 'stopB'])
  assert.deepEqual(e.lossCauses({ ...start, stopB: true, b: true }, 'reward'), [])
})
