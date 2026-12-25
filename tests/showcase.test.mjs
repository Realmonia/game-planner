import assert from 'node:assert/strict'
import test from 'node:test'
import { readdirSync } from 'node:fs'
import sample from '../examples/showcase.json' with { type: 'json' }
import { openJourney, currentSignature } from '../src/journey/files.ts'
import { project, blank, restore } from '../src/journey/model.ts'
import { emptyIntent, derive } from '../src/journey/goals.ts'
import { armItem, emptyOutfit, equipment } from '../src/games/elden-ring/equipment.ts'
import { engine, freshStart } from '../src/games/elden-ring/progress.ts'
import { readPlan } from '../src/storage/plans.ts'
import { catalog, requires } from '../src/planning/arsenal.ts'
import { spendingLog } from '../src/games/elden-ring/resources.ts'
function encode(p) {
  return { id: 'example', ...JSON.parse(currentSignature(p, project(p))) }
}
function from(targets, obtain = []) {
  const outfit = { ...emptyOutfit(), obtain: obtain.map((n) => equipment.find((i) => i.name === n).id) }
  const a = derive(
    blank(),
    { ...emptyIntent(), outfit, targets: targets.map((key) => ({ key, mode: 'must' })) },
    [],
  )
  assert.ok(a.plan, a.warning)
  return a.plan
}
test('only the portable showcase is shipped, with no implicit template or unresolved battle', () => {
  assert.deepEqual(readdirSync(new URL('../examples/', import.meta.url)), ['showcase.json'])
  const p = openJourney(readPlan(JSON.stringify(sample))),
    j = project(p)
  assert.deepEqual(j.seq, sample.route)
  assert.deepEqual(
    j.battles.flatMap((b) => b.issues),
    [],
  )
  assert.ok(j.battles.some((b) => b.source?.id === 'okina'))
  assert.equal(j.seq.at(-1), 'endStars')
  assert.ok(j.idx('charm') < j.idx('delivered'))
  assert.ok(j.idx('bolt') < j.idx('maliketh'))
  assert.ok(j.items.some((i) => i.id.startsWith('flask-')))
  assert.ok(j.items.every((i) => i.phase >= 0 && i.phase < j.phases.length))
  assert.deepEqual(project(openJourney(readPlan(JSON.stringify(encode(p))))).items, j.items)
  assert.equal(blank().workspace.rack.list.length, 0)
  assert.equal(project(blank()).items.length, 0)
  for (const w of catalog) assert.deepEqual(requires(w), armItem(w.id).req)
})
test('Patches chest is shared, both choices require it and base-5 orders migrate without changing the fight', () => {
  const only = from([], ['布质上衣', '布质长裤'])
  assert.deepEqual(only.order, ['patchesChest'])
  assert.equal(project(only).items.filter((i) => i.id.startsWith('gear-')).length, 2)
  for (const k of ['patchesKill', 'patchesMercy']) {
    assert.equal(engine.gate(freshStart, k), false)
    const plan = from([k])
    const expected = ['patchesChest', k]
    assert.deepEqual(plan.order, expected)
    const f = { ...encode(plan), pack: 'base-5', route: [k] }
    assert.deepEqual(openJourney(readPlan(JSON.stringify(f))).order, expected)
    assert.deepEqual(restore({ ...plan, order: [k] }).order, expected)
  }
  const old = { ...encode(only), pack: 'base-5', goals: [], route: [] }
  assert.deepEqual(openJourney(readPlan(JSON.stringify(old))).order, only.order)
})
test('deadline hints disappear on fulfillment and on deliberate exclusion, entry follows actual witnesses', () => {
  const p = from(['sword', 'mend'])
  let j = project(p)
  assert.ok(j.deadlines.get('delivered')?.includes('charm'))
  const reroute = derive(p, p.intent, j.seq, p.optional, 'cliff').plan
  assert.match(project(reroute).entry('altus').detail, /断崖/)
  assert.doesNotMatch(project(reroute).entry('altus').detail, /迪可达斯/)
  assert.ok(
    !project(from(['sword', 'charm']))
      .deadlines.get('delivered')
      ?.includes('charm'),
  )
})
test('spending follows the actual order and never assumes unseen, starting or repeated pickups', () => {
  const spend = (id, amount) => ({ source: { id, spend: 'heart', amount } })
  const uses = spendingLog(
    ['fringeEntry'],
    [spend('a', 2), spend('b', 1), spend('c', 5), { ...spend('d', 3), start: true }],
    ['gear-b', 'gear-b', 'gear-d', 'fringeEntry', 'gear-a'],
  )
  assert.equal(uses.size, 3)
  assert.equal(uses.get('gear-b'), '龙心脏累计需 1颗')
  assert.equal(uses.get('gear-a'), '龙心脏累计需 3颗')
  assert.match(uses.get('fringeEntry'), /累计需 2把/)
  const j = project(from([], ['接肢飞龙', '葛瑞克的王斧']))
  assert.equal(j.items.filter((v) => v.note?.includes('需额外复制 1 份')).length, 1)
})
