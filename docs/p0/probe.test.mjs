// P0 counterexamples for comparing modeling choices. No game data is imported.
import { test } from 'node:test'
import assert from 'node:assert/strict'

// null means unknown. An explicit false is a known fact.
const not = x => x === null ? null : !x
const all = (...xs) => xs.includes(false) ? false : xs.includes(null) ? null : true
const any = (...xs) => xs.includes(true) ? true : xs.includes(null) ? null : false

// The player has both quest items and meets all other dialogue prerequisites.
// Only the two order-sensitive actions are in scope.
function preview(actual, steps) {
  const state = { ...actual }
  const issues = []
  for (const [index, action] of steps.entries()) {
    if (action === 'handOverBlade') {
      if (state.delivered !== false) {
        issues.push([index, state.delivered === null ? 'unknown' : 'alreadyDone'])
        break
      }
      if (state.charm === false) issues.push([index, 'closesWindow'])
      if (state.charm === null) issues.push([index, 'checkInventory'])
      state.delivered = true
    } else if (action === 'getCharm') {
      const allowed = all(not(state.delivered), not(state.charm))
      if (allowed !== true) {
        issues.push([index, allowed === null ? 'unknown' : state.charm ? 'alreadyDone' : 'closed'])
        break
      }
      state.charm = true
    } else {
      throw new Error('Unknown probe action')
    }
  }
  return { state, issues }
}

test('Q1/Q2: same actions, different consequences, no changes to progress', () => {
  const actual = Object.freeze({ delivered: false, charm: false })
  const a = preview(actual, ['getCharm', 'handOverBlade'])
  const b = preview(actual, ['handOverBlade', 'getCharm'])
  assert.deepEqual(a, { state: { delivered: true, charm: true }, issues: [] })
  assert.deepEqual(b, { state: { delivered: true, charm: false }, issues: [[0, 'closesWindow'], [1, 'closed']] })
  assert.deepEqual(actual, { delivered: false, charm: false })
})

test('Q3: an observed handover cannot be reordered away', () => {
  const actual = { delivered: true, charm: false }
  assert.deepEqual(preview(actual, ['getCharm']), { state: actual, issues: [[0, 'closed']] })
})

test('Q4: missing history is not proof that a window is open', () => {
  const actual = { delivered: null, charm: false }
  assert.deepEqual(preview(actual, ['getCharm']), { state: actual, issues: [[0, 'unknown']] })
  assert.deepEqual(preview({ delivered: false, charm: null }, ['handOverBlade']).issues, [[0, 'checkInventory']])
})

test('Q5: holding the blade alone does not close the window', () => {
  const result = preview({ delivered: false, charm: false }, ['getCharm'])
  assert.deepEqual(result, { state: { delivered: false, charm: true }, issues: [] })
})

test('M1: failure of one entrance cannot invalidate an alternative', () => {
  const reachable = (left, right, otherRoute) => any(all(left, right), otherRoute)
  assert.equal(reachable(true, false, true), true)
  assert.equal(reachable(true, false, null), null)
  assert.equal(reachable(true, true, null), true)
  assert.equal(reachable(false, null, false), false) // only the two modeled routes
})

test('M2: a forbidden action in one branch is not a global exclusion', () => {
  const available = (a, b, c) => any(all(a, not(b)), c)
  assert.equal(available(true, true, true), true)
  assert.equal(available(true, true, false), false)
  assert.equal(available(true, null, false), null)
})

test('R1: a set of owned items loses multiplicity', () => {
  const one = ['stone']
  const two = ['stone', 'stone']
  assert.deepEqual(new Set(one), new Set(two))
  const consume = stock => stock >= 2 ? { ok: true, left: stock - 2 } : { ok: false, left: stock }
  assert.deepEqual(consume(one.length), { ok: false, left: 1 })
  assert.deepEqual(consume(two.length), { ok: true, left: 0 })
})
