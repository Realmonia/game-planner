import test from 'node:test'
import assert from 'node:assert/strict'
import { all, any, not, replay } from '../src/core/rules.ts'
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
test('a blocked branch and an unknown are not global locks', () => {
  assert.equal(any(all(true, not(true)), true), true)
  assert.equal(any(all(true, not(null)), false), null)
  assert.equal(all(false, null), false)
})
test('repeated actions and failed debits are atomic', () => {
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
