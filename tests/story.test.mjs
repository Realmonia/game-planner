import assert from 'node:assert/strict'
import test from 'node:test'
import { engine, keys, freshStart, rules, originalSteps } from '../src/games/elden-ring/progress.ts'
import { equipment } from '../src/games/elden-ring/equipment.ts'
import { makePlan, readPlan, loadPlan } from '../src/storage/plans.ts'
import { by, blank, project, restore, prepared } from '../src/journey/model.ts'
import { derive, emptyIntent } from '../src/journey/goals.ts'
import { supplyOffers } from '../src/planning/supplyHelp.ts'
import { addBattleArm } from '../src/planning/arsenal.ts'
import { check } from '../src/planning/model.ts'
const intent = (...goals) => ({ ...emptyIntent(), targets: goals.map((key) => ({ mode: 'must', key })) })
const state = (...goals) => engine.solve(freshStart, goals).reduce(engine.apply, freshStart)
const solve = (...goals) => engine.solve(freshStart, goals)
test('each goal survives reload with a valid itinerary, matching graph and working gates', () => {
  for (const key of keys) {
    const r = rules[key]
    const expected = new Set([
      ...(r.needs ?? []),
      ...(r.oneOf ?? []),
      ...(r.via ?? []),
      ...(r.count?.of ?? []),
    ])
    assert.deepEqual(new Set(by[key].parents), expected, key)
    const proposal = derive(blank(), intent(key), [])
    assert.ok(proposal.plan, key + ' ' + proposal.warning)
    const j = project(restore(JSON.parse(JSON.stringify(proposal.plan))))
    assert.deepEqual(j.seq, proposal.plan.order, key)
    assert.equal(check(j.v.d), null, key)
    assert.ok(j.position(key) > 0, key)
    assert.ok(j.phases.every((_, i) => j.groups.some((g) => g.phase === i)), key)
    assert.ok(j.items.every((t) => t.phase < j.phases.length), key)
    assert.equal(engine.value(j.v.state, key), true, key)
    if (r.oneOf) continue
    assert.equal(j.items.filter((t) => t.id === key).length, 1, key)
    const prefix = j.v.history[j.seq.indexOf(key)]
    assert.equal(engine.gate(prefix, key), true, key)
    assert.equal(engine.gate(engine.apply(prefix, key), key), false, key)
    for (const dep of r.needs ?? []) {
      const clear = rules[dep].oneOf ?? [dep]
      const snapshot = { ...prefix, ...Object.fromEntries(clear.map((x) => [x, false])) }
      assert.equal(engine.gate(snapshot, key), false, key + ' requires ' + dep)
    }
    for (const closes of r.before ?? [])
      assert.equal(engine.gate({ ...prefix, [closes]: true }, key), false, key + ' before ' + closes)
    for (const group of [r.via, r.count?.of])
      if (group)
        assert.equal(
          engine.gate({ ...prefix, ...Object.fromEntries(group.map((x) => [x, false])) }, key),
          false,
          key,
        )
  }
})
test('six single-choice endings have real prefixes, support file round trips and reject double selection', () => {
  const endings = keys.filter((k) => rules[k].terminal)
  assert.equal(endings.length, 6)
  for (const k of endings) {
    const { plan } = derive(blank(), intent(k), [])
    const j = project(plan)
    assert.equal(j.items.at(-1).id, k)
    assert.ok(j.seq.includes('beast'))
    const saved = makePlan({ ...j.v.d, workspace: plan.workspace }, [k], k, true)
    assert.deepEqual(loadPlan(readPlan(JSON.stringify(saved)), freshStart).route, j.seq)
    for (const other of endings.filter((x) => x !== k)) assert.equal(solve(k, other), null)
  }
})
test('terminal locks, keeper departure, cure without killing the Dragonlord, and closure windows', () => {
  const flame = state('frenzy', 'beast')
  assert.equal(engine.gate(flame, 'mend'), false)
  assert.equal(engine.gate(flame, 'endFlame'), true)
  const unlocked = solve('frenzy', 'endStars')
  assert.ok(unlocked.indexOf('cure') > unlocked.indexOf('frenzy'))
  assert.ok(
    unlocked.includes('aid-millicent') &&
      unlocked.includes('malenia') &&
      !unlocked.includes('placidusax'),
  )
  assert.equal(solve('cure', 'endFlame'), null)
  assert.equal(solve('duel-millicent', 'frenzy', 'mend'), null)
  const ashes = state('maliketh')
  for (const k of ['bolt', 'regression', 'vargram', 'prison'])
    assert.equal(engine.analyze(ashes).status(k), 'lost', k)
  assert.ok(
    solve('vargram', 'rykard', 'mend').indexOf('vargram') <
      solve('vargram', 'rykard', 'mend').indexOf('rykard'),
  )
  const gate = engine.solve(freshStart, ['capital'], new Set(['sentinel']))
  assert.ok(gate.includes('champions'))
  assert.equal(engine.solve(freshStart, ['capital'], new Set(['sentinel', 'champions'])), null)
})
test('exclusive outcomes and five of six seedbed curses', () => {
  for (const [a, b] of [
    ['alexEarly', 'alexDuel'],
    ['ryaForget', 'ryaLeave'],
    ['potionDung', 'runeCurse'],
    ['potionNepheli', 'throne'],
    ['aid-sellen', 'aid-jerren'],
    ['beautiful', 'rebirth'],
    ['earlyProsthesis', 'needle'],
  ]) {
    assert.equal(solve(a, b), null, a + ' ' + b)
    assert.equal(engine.analyze(state(a)).status(b), 'lost', b)
  }
  const sources = rules.runeCurse.count.of
  for (const key of sources) {
    const route = engine.solve(freshStart, ['runeCurse'], new Set([key]))
    assert.ok(route, key)
    assert.equal(route.filter((k) => sources.includes(k)).length, 5)
  }
  assert.equal(engine.solve(freshStart, ['runeCurse'], new Set(sources.slice(0, 2))), null)
})
test('battle-only Rivers of Blood repair can replace Radahn at the capital gate', () => {
  const { plan } = derive(blank(), intent('mend'), [])
  const river = equipment.find((t) => t.name === '尸山血海')
  const j = project(prepared(plan, addBattleArm(project(plan).v.d, 'radahn', river)))
  const offer = supplyOffers(
    j.v,
    j.battles.find((b) => b.id === 'radahn'),
  ).find((o) => o.name === river.name)
  assert.ok(offer?.next, offer?.reason)
  const after = project(restore(JSON.parse(JSON.stringify(prepared(plan, offer.next)))))
  assert.ok(after.position('rold') < after.position('radahn'))
  assert.equal(after.items.filter((t) => t.id === 'okina').length, 1)
  assert.ok(after.battles.find((b) => b.id === 'radahn').sheet.frame.weapons[offer.weaponId].owned)
})

test('legacy custom start preserves unknown facts and does not invent story victories', () => {
  const old = Object.fromEntries(Object.keys(originalSteps).map((k) => [k, false]))
  old.left = true
  old.veil = null
  const plan = makePlan(
    { base: freshStart, route: [], excluded: [], avoid: false, blade: false },
    [],
    'legacy',
    true,
  )
  const before = JSON.stringify({ ...plan, pack: 'base-3', start: old })
  const migrated = readPlan(before)
  assert.equal(migrated.pack, 'base-7')
  assert.deepEqual(migrated.start, { ...freshStart, ...old })
  assert.throws(() =>
    readPlan(JSON.stringify({ ...plan, pack: 'base-3', start: { ...old, typo: true } })),
  )
})
