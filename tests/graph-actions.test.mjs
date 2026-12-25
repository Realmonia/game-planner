import test from 'node:test'
import assert from 'node:assert/strict'
import { initial } from './fixtures/legacyJourney.mjs'
import { by, project, restore } from '../src/journey/model.ts'
import { derive, editorFor, requestOf, upsert } from '../src/journey/goals.ts'
import { graphChange, isExcluded, syncGraphExclusions } from '../src/journey/graphActions.ts'

function apply(p, id, action) {
  const r = graphChange(p, project(p), by[id], action)
  assert.ok(r.plan, r.reason)
  return restore(JSON.parse(JSON.stringify(r.plan)))
}

test('Makar can be added independently of the lift and removed without banning it', () => {
  const viaLift = project(initial).seq
  assert.ok(viaLift.includes('lift'))
  const added = apply(initial, 'killed', 'add')
  assert.deepEqual(
    added.order.filter((k) => k !== 'killed'),
    viaLift,
  )
  assert.equal(added.order.filter((k) => k === 'killed').length, 1)
  assert.equal(graphChange(added, project(added), by.killed, 'add').plan, undefined)
  const unplanned = apply(added, 'killed', 'remove')
  assert.equal(isExcluded(unplanned, by.killed), false)
  assert.deepEqual(unplanned.order, viaLift)
  assert.ok(apply(unplanned, 'killed', 'add').order.includes('killed'))
})

test('excluding a gate reroutes around it, survives another solve, and respects required targets', () => {
  const alternative = apply(initial, 'lift', 'exclude')
  assert.ok(isExcluded(alternative, by.lift))
  assert.ok(
    (alternative.order.includes('cliff') && alternative.order.includes('killed')) ||
      (alternative.order.includes('champions') && !alternative.order.includes('lift')),
  )
  const rerun = derive(alternative, alternative.intent, alternative.order, [], 'lift')
  assert.ok(
    (rerun.plan.order.includes('cliff') || rerun.plan.order.includes('champions')) &&
      !rerun.plan.order.includes('lift'),
  )
  const restored = apply(alternative, 'lift', 'restore')
  assert.equal(isExcluded(restored, by.lift), false)
  assert.deepEqual(restored.order, alternative.order)
  for (const key of ['beast', 'mend']) {
    for (const action of ['remove', 'exclude']) {
      const proposal = graphChange(restored, project(restored), by[key], action)
      assert.ok(proposal.reason)
      assert.equal(proposal.plan, undefined)
    }
  }
})
test('a pending goal edit keeps graph exclusions without erasing other or fresh edits', () => {
  const pending = { ...editorFor(initial), intent: upsert(requestOf(initial), 'bolt', 'wish') }
  const banned = apply(initial, 'killed', 'exclude')
  const updated = syncGraphExclusions(pending, initial, banned)
  assert.ok(updated.intent.targets.some((t) => t.key === 'killed' && t.mode === 'exclude'))
  assert.ok(updated.intent.targets.some((t) => t.key === 'bolt' && t.mode === 'wish'))
  const fresh = { ...pending, fresh: true }
  assert.equal(syncGraphExclusions(fresh, initial, banned), fresh)
  assert.deepEqual(syncGraphExclusions(updated, banned, apply(banned, 'killed', 'restore')), pending)
})

test('excluded encounters stay unavailable, including as prerequisites for a later fight', () => {
  const blocked = apply(initial, 'niall', 'exclude')
  assert.ok(isExcluded(blocked, by.niall))
  assert.match(graphChange(blocked, project(blocked), by.malenia, 'add').reason, /尼奥/)
  const restored = apply(blocked, 'niall', 'restore')
  const added = apply(restored, 'malenia', 'add')
  assert.ok(project(added).position('malenia'))
  assert.match(graphChange(added, project(added), by.niall, 'remove').reason, /依赖/)
  const removed = apply(added, 'malenia', 'remove')
  assert.ok(!project(removed).position('malenia'))
  assert.ok(project(removed).position('niall'))
  const banned = apply(removed, 'tree-knight', 'exclude')
  assert.equal(project(banned).position('tree-knight'), 0)
  assert.ok(isExcluded(banned, by['tree-knight']))
})
