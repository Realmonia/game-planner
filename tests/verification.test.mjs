import test from 'node:test'
import assert from 'node:assert/strict'
import { reference, compare } from '../docs/p3/checks.mjs'
test('P3 reference uses typed item IDs and special cases for the last two somber stones', () => {
  const r = reference()
  const ids = Object.entries(r)
    .filter(([k]) => k.endsWith('.id'))
    .map(([, n]) => n)
  assert.equal(new Set(ids).size, 25)
  assert.equal(r['somber.9.id'], 0x400027d8)
  assert.equal(r['somber.10.id'], 0x400027b8)
  assert.equal(r['charm.id'], 0x200007d0)
  assert.equal(r['sword.int'], 38)
  assert.equal(r['iji.4.price'], 6000)
  assert.equal(r['normal.8.total'], 12)
  assert.equal(r['normal.9.total'], 1)
})
test('fixtures detect differences without treating unobserved fields as confirmations', () => {
  const fixture = {
    platform: 'test',
    app: 'test',
    regulation: 'test',
    dlc: 'test',
    mode: 'fixture',
    evidence: 'synthetic',
  }
  const result = compare({
    ...fixture,
    observed: { 'sword.int': 38, 'boss.gideon.runes': 180000, 'sword.id': null },
  })
  assert.equal(result.checked, 2)
  assert.equal(result.pending, Object.keys(reference()).length - 2)
  assert.deepEqual(result.diff, [{ key: 'boss.gideon.runes', reference: 150000, observed: 180000 }])
  for (const observed of [{}, { bad: 2 }, { 'sword.int': null }, { 'sword.id': -1 }])
    assert.throws(() => compare({ ...fixture, observed }))
  assert.throws(() => compare({ ...fixture, app: '', observed: { 'sword.int': 38 } }))
})
