import test from 'node:test'
import assert from 'node:assert/strict'
import { all, any, not, replay } from '../src/core/rules.ts'
import { routes, simulate } from '../src/games/elden-ring/logic.ts'
import { atlas, ids, layouts, visible, edges, sources } from '../src/games/elden-ring/world.ts'

test('Every diagram edge, node and source resolves', () => {
  const placed = new Set()
  const listed = new Set()
  for (const [layer, data] of Object.entries(layouts)) {
    for (const [id, xy] of Object.entries(data)) {
      assert.ok(atlas[id])
      assert.ok(xy[0] >= 55 && xy[0] <= 905 && xy[1] >= 50 && xy[1] <= 660)
      placed.add(id)
    }
    visible(layer).forEach((e) => listed.add(e.id))
  }
  assert.deepEqual(placed, new Set(ids))
  assert.equal(listed.size, edges.length)
  for (const item of [...edges, ...Object.values(atlas)])
    assert.equal(new URL(sources[item.source]).protocol, 'https:')
  for (const e of edges) assert.ok(atlas[e.from] && atlas[e.to] && e.from !== e.to)
})
test('Every modeled region has a directed path from Limgrave ignoring gates', () => {
  const reached = new Set(['start'])
  for (let i = 0; i < ids.length; i++) for (const e of edges) if (reached.has(e.from)) reached.add(e.to)
  assert.deepEqual(reached, new Set(ids))
  assert.equal(edges.filter((e) => e.from === 'lake' && e.to === 'altus').length, 2)
  assert.ok(!edges.some((e) => e.from === 'ainsel' && e.to === 'main'))
  for (const e of edges.filter((e) => e.kind === '单向'))
    assert.ok(!edges.some((x) => x.from === e.to && x.to === e.from))
})
test('M1 · all 32 variants of the two entrances', () => {
  for (let n = 0; n < 32; n++) {
    const [left, right, killed, avoid, blade] = [1, 2, 4, 8, 16].map((bit) => !!(bit & n))
    const r = routes({ left, right, killed, avoid, blade })
    assert.equal(r.lift, left && right)
    assert.equal(r.cliff, killed || !avoid)
    assert.equal(r.pick === null, !r.lift && !r.cliff)
    if (r.pick) assert.equal(r[r.pick], true)
    if (blade && r.cliff) assert.equal(r.pick, 'cliff')
    if (!blade && r.lift) assert.equal(r.pick, 'lift')
    assert.equal(r.missing.length, 2 - Number(left) - Number(right))
  }
})
test('M2 · a blocked branch and an unknown are not global locks', () => {
  assert.equal(any(all(true, not(true)), true), true)
  assert.equal(any(all(true, not(null)), false), null)
  assert.equal(all(false, null), false)
})
test('Q1/Q2/Q5 · planning an order never edits the same actual state', () => {
  const s = Object.freeze({ delivered: false, charm: false })
  assert.deepEqual(simulate(s, false).state, { delivered: true, charm: true })
  assert.equal(simulate(s, false).history[0].allowed, true)
  const risk = simulate(s, true)
  assert.equal(risk.status, 'risk')
  assert.deepEqual(risk.state, { delivered: true, charm: false })
  assert.equal(risk.history[1].allowed, false)
})
test('Q3/Q4 · history, uncertainty and already claimed rewards', () => {
  for (const order of [true, false]) {
    assert.equal(simulate({ charm: false, delivered: true }, order).status, 'lost')
    assert.equal(simulate({ charm: null, delivered: true }, order).status, 'unknown')
    assert.equal(simulate({ charm: false, delivered: null }, order).status, 'unknown')
    assert.equal(simulate({ charm: true, delivered: false }, order).status, 'ok')
    assert.deepEqual(simulate({ charm: true, delivered: true }, order).steps, [])
  }
})
test('R1 · repeated actions and failed debits are atomic', () => {
  const rules = { use: { requires: (s) => s.n >= 2, apply: (s) => ({ n: s.n - 2 }) } }
  assert.equal(replay({ n: 1 }, rules, ['use']).state.n, 1)
  assert.equal(replay({ n: 2 }, rules, ['use']).state.n, 0)
  const r = replay({ n: 5 }, rules, ['use', 'use', 'use', 'use'])
  assert.equal(r.state.n, 1)
  assert.deepEqual(
    r.history.map((h) => h.allowed),
    [true, true, false],
  )
})
