import assert from 'node:assert/strict'
import test from 'node:test'
import { initial } from './fixtures/legacyJourney.mjs'
import { by, project, blank, prepared } from '../src/journey/model.ts'
import { keyNodeIds } from '../src/journey/graphScope.ts'
import { addBattleArm } from '../src/planning/arsenal.ts'
import { derive, emptyIntent } from '../src/journey/goals.ts'
import { rules } from '../src/games/elden-ring/progress.ts'
import { sword, maleniaPlan } from './giant-fixture.mjs'

test('key view follows gates, not all branches leaving a region or a story hub', () => {
  const j = project(initial)
  const ids = keyNodeIds(initial, j)
  assert.ok(ids.size < 65)
  for (const k of [
    ...j.seq,
    'cliff',
    'intel',
    'altus',
    'festival',
    ...rules.capital.count.of,
    ...rules.capital.via,
  ])
    assert.ok(ids.has(k), k)
  assert.ok(!ids.has('okina'))
  assert.ok(!ids.has('radahn-cat'))
  const search = keyNodeIds(initial, j, 'radahn-cat')
  assert.ok(search.has('radahn-cat') && search.has('radahn'))
  const p = prepared(initial, addBattleArm(j.v.d, 'radahn', sword))
  assert.ok(keyNodeIds(p, project(p)).has('okina'))
  const plan = maleniaPlan()
  const after = project(plan)
  const visible = keyNodeIds(plan, after)
  for (const b of after.battles) assert.ok(visible.has(b.source?.id ?? b.id))
})

test('goals and cutoff conditions stay visible without unrelated endings', () => {
  const { plan } = derive(
    blank(),
    {
      ...emptyIntent(),
      targets: [
        { key: 'bolt', mode: 'must' },
        { key: 'charm', mode: 'wish' },
        { key: 'godrick', mode: 'exclude' },
      ],
    },
    [],
  )
  const j = project(plan)
  const ids = keyNodeIds(plan, j)
  for (const k of ['godrick', 'bolt', 'maliketh', 'charm', 'delivered', ...by.bolt.parents])
    assert.ok(ids.has(k), k)
  assert.ok(!ids.has('mend'))
})
