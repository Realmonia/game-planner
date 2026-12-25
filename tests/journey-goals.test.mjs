import assert from 'node:assert/strict'
import test from 'node:test'
import { initial } from './fixtures/legacyJourney.mjs'
import { project, restore, blank, prepared, clean, keys } from '../src/journey/model.ts'
import { upsert, derive, readIdea, emptyIntent, legacyIntent, achieved } from '../src/journey/goals.ts'
import { assign, configure, place, rack } from '../src/planning/arsenal.ts'
import { exchange } from '../src/planning/trial.ts'
import { check } from '../src/planning/model.ts'

const intent = (...list) => list.reduce((e, k) => upsert(e, k, 'must'), emptyIntent())
function build(p, goals, manual = p.optional, via = p.via) {
  const attempt = derive(p, goals, project(p).seq, manual, via)
  assert.ok(attempt.plan, attempt.warning)
  const plan = clean(attempt.plan)
  assert.equal(check(project(plan).v.d), null)
  return plan
}
test('blank journeys and all singleton objectives have no fixed milestones or empty itinerary phases', () => {
  const p = blank()
  assert.deepEqual(project(p).items, [])
  assert.equal(p.workspace.rack.list.length, 0)
  for (const k of keys) {
    const plan = build(p, intent(k))
    const j = project(plan)
    assert.ok(j.position(k) > 0, k)
    assert.ok(j.phases.every((_, i) => j.groups.some((g) => g.phase === i)))
    assert.ok(j.items.every((t) => t.phase < j.phases.length))
    assert.deepEqual(project(restore(JSON.parse(JSON.stringify(plan)))).seq, j.seq)
  }
  const sword = project(build(p, intent('sword')))
  assert.equal(sword.seq.length, 23)
  assert.ok(sword.seq.includes('grace') || sword.seq.includes('intel'))
  assert.equal(sword.idx('veil'), 0)
  assert.deepEqual(build(p, intent('veil')).order, ['veil'])
})
test('local parser preserves polarity, handles Ranni and rejects ambiguous or unknown input atomically', () => {
  assert.deepEqual(readIdea('拿月隐，走完菈妮支线，尽量少打 Boss 通关', emptyIntent()).intent, {
    ...legacyIntent,
    avoid: true,
  })
  assert.deepEqual(readIdea('打碎星，尽量拿魔力对蝎，不拿月隐', emptyIntent()).intent, {
    ...upsert(intent('radahn'), 'charm', 'wish'),
    avoidKeys: ['veil'],
  })
  assert.deepEqual(readIdea('不打马卡尔和罗蕾塔，通关', emptyIntent()).intent, {
    ...intent('mend'),
    avoidKeys: ['killed', 'loretta'],
  })
  assert.deepEqual(readIdea('不打 Boss，拿左符节', emptyIntent()).intent, {
    ...intent('left'),
    avoid: true,
  })
  for (const part of [
    '通关，减少折返',
    '通关，少走步骤',
    '拿月隐，去外星',
    '拿月隐，尽量拿月隐',
    '不打火星人',
  ]) {
    const r = readIdea(part, intent('queen'))
    assert.ok(r.errors.length)
    assert.deepEqual(r.intent, intent('queen'))
  }
})
test('route comparison honors strict exclusions, alternative entrances, and optional budget', () => {
  const p = blank(),
    goal = intent('altus')
  assert.deepEqual(build(p, goal).order, ['left', 'right', 'lift'])
  for (const priority of ['steps', 'travel']) {
    assert.deepEqual(build(p, { ...goal, priority }).order, build(p, goal).order)
  }
  assert.deepEqual(build(p, upsert(goal, 'lift', 'exclude')).order, ['killed', 'cliff'])
  const ban = upsert(upsert(goal, 'lift', 'exclude'), 'cliff', 'exclude')
  assert.match(derive(p, ban, []).warning, /排除/)
  const tunnel = build(p, upsert(intent('mend'), 'altus', 'exclude'))
  assert.ok(
    tunnel.order.includes('champions') &&
      !tunnel.order.includes('sentinel') &&
      !tunnel.order.includes('lift'),
  )
  assert.equal(
    derive(p, upsert(upsert(intent('mend'), 'altus', 'exclude'), 'champions', 'exclude'), []).plan,
    undefined,
  )
  assert.ok(build(p, { ...intent('sword'), avoid: true }).order.includes('sword'))
  assert.deepEqual(build(p, { ...goal, avoid: true }).order, ['left', 'right', 'lift'])
  const soft = derive(p, upsert(upsert(goal, 'amber', 'wish'), 'veil', 'wish'), [])
  assert.deepEqual(soft.skipped, ['veil'])
  assert.ok(soft.plan.order.includes('amber'))
})
test('replanning keeps compatible manual order, supply placement, gear, flasks and checks across reload', () => {
  let p = build(build(blank(), legacyIntent), legacyIntent, ['bolt'], 'cliff')
  const move = exchange(project(p).v.d, 'loretta', 'killed')
  assert.ok(move.next, move.error)
  let d = place(assign(move.next, 'loretta', 'veil', 3), 'roots', 'astel')
  d = configure(d, { flask: { ...rack(d).flask, pickups: ['manor', 'bellum'] } })
  p = prepared(p, d)
  p = {
    ...p,
    checked: ['loretta', 'flask-bellum', 'bolt'],
    workspace: { ...p.workspace, stars: ['loretta'] },
  }
  p = restore(JSON.parse(JSON.stringify(p)))
  const old = JSON.stringify(p)
  const edited = restore(JSON.parse(JSON.stringify(build(p, upsert(legacyIntent, 'charm', 'must')))))
  assert.deepEqual(
    edited.order.filter((k) => p.order.includes(k)),
    p.order,
  )
  assert.equal(edited.via, 'cliff')
  assert.ok(edited.order.indexOf('charm') < edited.order.indexOf('delivered'))
  assert.deepEqual(edited.workspace, p.workspace)
  assert.deepEqual(edited.checked, p.checked)
  assert.ok(project(edited).battles.some((b) => b.id === 'site/roots'))
  assert.equal(JSON.stringify(p), old)
  const cut = build(edited, upsert(intent('veil'), 'bolt', 'exclude'))
  assert.deepEqual(cut.order, ['veil'])
  assert.deepEqual(cut.checked, [])
  assert.deepEqual(cut.workspace, p.workspace)
  const revived = build(cut, legacyIntent)
  assert.equal(revived.workspace.rack.goals.loretta.veil, 3)
  assert.ok(project(revived).items.some((t) => t.id === 'flask-bellum'))
})
test('old example choices survive goal editing, and unreachable manual detours are reported', () => {
  const p = restore({ ...initial, cliff: true, optional: ['charm'] })
  const moved = derive(p, upsert(legacyIntent, 'charm', 'exclude'), project(p).seq)
  assert.deepEqual(moved.dropped, ['charm'])
  assert.ok(moved.plan.order.includes('cliff'))
  assert.ok(!achieved(moved.plan.order, 'charm'))
  assert.deepEqual(moved.plan.workspace, p.workspace)
})
