import test from 'node:test'
import assert from 'node:assert/strict'
import { trial, initialEarly, sellia } from '../src/games/elden-ring/early.ts'
test('Moonveil before Loretta needs no future boss income; a detour replaces only stone 4', () => {
  const shop = trial(initialEarly, 'shop'),
    mine = trial(initialEarly, 'trap')
  assert.equal(shop.cost, 17520)
  assert.equal(shop.missing, 5520)
  assert.equal(mine.cost, 11520)
  assert.equal(mine.remaining, 480)
  assert.equal(mine.ready, true)
  assert.equal(shop.ready, false)
  assert.deepEqual(
    mine.actions.map((s) => s.key),
    ['trap', 'crystal', 'rest', 'exit', 'iji', 'purchase', 'forge'],
  )
  assert.equal(trial({ ...initialEarly, reserved: 481 }, 'trap').ready, false)
  assert.equal(trial({ ...initialEarly, runes: 17520 }, 'shop').ready, true)
})
test('route restrictions and one-time pickup identity are independent', () => {
  const restricted = { ...initialEarly, allowTrap: false }
  assert.equal(trial(restricted, 'trap').ready, false)
  assert.equal(trial(restricted, 'road').ready, true)
  for (const access of ['road', 'trap'])
    assert.equal(trial({ ...initialEarly, depleted: true }, access).ready, false)
  assert.equal(sellia.material, '失色锻造石 [4]')
})
