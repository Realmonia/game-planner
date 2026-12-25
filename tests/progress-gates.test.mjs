import test from 'node:test'
import assert from 'node:assert/strict'
import { createEngine } from '../src/core/progression.ts'
import { blank, by, project, restore, prepared } from '../src/journey/model.ts'
import { graphChange } from '../src/journey/graphActions.ts'
import { emptyIntent, derive } from '../src/journey/goals.ts'
import { checkRoute } from '../src/games/elden-ring/draft.ts'
import { engine, freshStart, rules } from '../src/games/elden-ring/progress.ts'
import { runeSources, capitalRunes } from '../src/games/elden-ring/greatRunes.ts'
import { equipment, emptyOutfit, changeSlot } from '../src/games/elden-ring/equipment.ts'
import { quickPlace } from '../src/planning/arsenal.ts'

const intent = (...keys) => ({ ...emptyIntent(), targets: keys.map((key) => ({ key, mode: 'must' })) })
const base = derive(blank(), intent('mend'), []).plan
const change = (p, k, action) => {
  const c = graphChange(p, project(p), by[k], action)
  assert.ok(c.plan, c.reason)
  return restore(JSON.parse(JSON.stringify(c.plan)))
}
test('threshold counts unique witnesses, unknown, lost, avoid and replay', () => {
  const e = createEngine({
    a: { before: ['d'] },
    b: {},
    c: { before: ['d'] },
    d: {},
    gate: { needs: ['d'], count: { of: ['a', 'b', 'c'], min: 2 } },
  })
  const s = { a: false, b: false, c: false, d: false, gate: false }
  assert.equal(e.gate({ ...s, a: true, d: true, b: null }, 'gate'), null)
  assert.equal(e.gate({ ...s, a: true, b: true }, 'gate'), false)
  assert.equal(e.analyze({ ...s, d: true }).status('gate'), 'lost')
  assert.equal(e.analyze(s, new Set(['b', 'c'])).status('gate'), 'restricted')
  assert.deepEqual(e.solve(s, ['gate'], new Set(['b'])), ['a', 'c', 'd', 'gate'])
  assert.throws(() => createEngine({ a: { oneOf: ['b'] }, b: { oneOf: ['a'] } }))
  assert.throws(() => createEngine({ a: { via: ['missing'] } }))
  assert.throws(() => createEngine({ a: {}, b: { oneOf: ['a'], needs: ['a'] } }))
  assert.throws(() => createEngine({ a: {}, b: { count: { of: ['a', 'a'], min: 2 } } }))
})
test('all ten pre-capital pairs work independently, no later or duplicate rune opens the gate', () => {
  assert.deepEqual(new Set(by.capital.parents), new Set([...rules.capital.via, ...runeSources]))
  for (let i = 0; i < runeSources.length; i++) {
    const a = runeSources[i]
    const blocked = new Set(runeSources.filter((k) => k !== a))
    assert.equal(engine.solve(freshStart, ['capital'], blocked), null)
    for (const b of runeSources.slice(i + 1)) {
      const banned = [...blocked].filter((k) => k !== b)
      const r = derive(
        blank(),
        {
          ...intent('mend'),
          targets: [...intent('mend').targets, ...banned.map((key) => ({ key, mode: 'exclude' }))],
        },
        [],
      )
      assert.ok(r.plan, [a, b, r.warning].join(' '))
      const j = project(restore(JSON.parse(JSON.stringify(r.plan))))
      assert.deepEqual(capitalRunes(j.items).eligible, [a, b])
      assert.equal(j.items.at(-1).id, 'mend')
      assert.ok(j.battles.find((x) => x.id === 'shade').sheet.frame)
      assert.ok(
        checkRoute(
          {
            base: freshStart,
            route: j.seq.filter((k) => k !== b),
            excluded: [],
            avoid: false,
            blade: false,
          },
          ['mend'],
        ),
      )
    }
  }
})
test('Rykard can replace either route boss from new and legacy graph states, except when independently required', () => {
  const added = change(base, 'rykard', 'add')
  const legacy = prepared(base, quickPlace(project(base).v, 'rykard'))
  for (const p of [added, legacy]) {
    assert.equal(capitalRunes(project(p).items).eligible.length, 3)
    for (const k of ['radahn', 'queen'])
      for (const op of ['remove', 'exclude']) {
        const q = change(p, k, op)
        const j = project(q)
        assert.equal(j.position(k), 0)
        assert.deepEqual(capitalRunes(j.items).eligible, [k === 'queen' ? 'radahn' : 'queen', 'rykard'])
        assert.equal(j.items.filter((t) => t.id === 'rykard').length, 1)
        assert.ok(j.position('mend'))
        if (op === 'exclude') assert.ok(!derive(q, q.intent, j.seq).plan.order.includes(k))
      }
  }
  const p = derive(blank(), intent('sword', 'mend'), []).plan
  for (const k of ['queen', 'radahn'])
    assert.match(graphChange(p, project(p), by[k], 'remove').reason, /暗月大剑/)
})
test('Rivers of Blood before Radahn resolves a different gate and credits the drop only after Okina', () => {
  const item = equipment.find((t) => t.name === '尸山血海')
  const outfit = changeSlot(emptyOutfit(), 'right', item)
  outfit.by = 'radahn'
  const p = derive(base, { ...intent('mend'), outfit }, base.order).plan
  const j = project(restore(JSON.parse(JSON.stringify(p))))
  const ids = j.items.map((t) => t.id)
  const chain = ['capital', 'morgott', 'rold', 'okina', 'gear-' + item.id + '/0', 'radahn', 'mend'].map(
    (k) => ids.indexOf(k),
  )
  assert.ok(chain.every((n, i) => n >= 0 && (!i || chain[i - 1] < n)))
  const entry = (k) =>
    j.battles.find((b) => b.id === k).sheet.frame.outfit.entries.find((t) => t.item.id === item.id)
  assert.ok(entry('site/okina').missing)
  assert.equal(entry('radahn').missing, '')
})

test('two requested sources are enough without banning every other boss', () => {
  for (const [i, a] of runeSources.entries())
    for (const b of runeSources.slice(i + 1)) {
      const p = derive(blank(), intent('mend', a, b), [])
      assert.ok(p.plan, p.warning)
      const j = project(p.plan)
      assert.deepEqual(capitalRunes(j.items).eligible, [a, b], a + ' ' + b)
      assert.equal(j.seq.filter((k) => runeSources.includes(k)).length, 2)
    }
  // A requested late contract needs the capital. Rykard cannot count for
  // entry if the player also intends to finish the contract before his death.
  const j = project(derive(blank(), intent('mend', 'rykard', 'juno'), []).plan)
  assert.ok(j.position('capital') < j.position('juno'))
  assert.ok(j.position('juno') < j.position('rykard'))
  assert.equal(capitalRunes(j.items).status('rykard'), 'late')
})
