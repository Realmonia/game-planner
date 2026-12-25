import test from 'node:test'
import assert from 'node:assert/strict'
import {
  equipment,
  choices,
  emptyOutfit,
  pickupIssue,
  acquisitions,
  equipmentReady,
} from '../src/games/elden-ring/equipment.ts'
import { steps, engine, freshStart } from '../src/games/elden-ring/progress.ts'
import { costs, lockCost, resourceReview } from '../src/games/elden-ring/resources.ts'
import { derive, emptyIntent } from '../src/journey/goals.ts'
import { project, blank, restore } from '../src/journey/model.ts'
const item = (name) => equipment.find((t) => t.name === name)
const path = (name) => choices(item(name))[0]
const request = (...names) => ({ ...emptyOutfit(), obtain: names.map((name) => item(name).id) })
function run(outfit) {
  const result = derive(blank(), { ...emptyIntent(), outfit }, [])
  assert.ok(result.plan, result.warning)
  return project(restore(JSON.parse(JSON.stringify(result.plan))))
}
test('catalog resources require explicit verification even when a location is open', () => {
  for (const [k, v] of Object.entries(steps)) {
    if (JSON.stringify(v).includes('石剑钥匙')) assert.ok(lockCost(k), k)
  }
  for (const t of equipment)
    for (const s of choices(t)) {
      if (s.note.includes('【追忆】')) assert.equal(s.spend, 'remembrance', s.id)
      if (t.kind === 'spell' && s.note.includes('龙飨教堂')) assert.equal(s.spend, 'heart', s.id)
      if (s.spend === 'heart') {
        if (s.gate === 'greyoll') assert.equal(s.amount, 3)
        else
          assert.equal(s.amount, ['magma', 'dragonAltar', 'coastAltar'].includes(s.gate) ? 1 : 2, s.id)
      }
      if (s.manualGate) assert.ok(steps[s.manualGate], s.id)
      if (!costs(s, s.id).length) continue
      assert.ok(s.conditional, s.id)
      const state = engine.solve(freshStart, [s.gate]).reduce(engine.apply, freshStart)
      const seen = new Set(s.boss ? [s.boss] : [])
      assert.ok(pickupIssue(s, true, freshStart, seen), s.id)
      assert.match(pickupIssue(s, false, state, seen), /待确认/, s.id)
      assert.equal(pickupIssue(s, true, state, seen), '', s.id)
    }
})
test('two rewards use separate copies of a remembrance, even after moving or confirming one', () => {
  const o = request('葛瑞克的王斧', '接肢飞龙')
  let j = run(o)
  assert.match(j.resources.join(), /同一追忆需 2份/)
  assert.equal(j.items.filter((i) => i.pending).length, 2)
  o.confirmed = [path('接肢飞龙').id]
  o.obtain.reverse()
  j = run(o)
  assert.equal(j.items.filter((i) => i.pending).length, 1)
  assert.match(j.resources.join(), /复制追忆/)
  assert.ok(equipmentReady(o, j.v.state, new Set()).find((a) => a.item.name === '葛瑞克的王斧').missing)
  o.owned = [item('葛瑞克的王斧').id]
  assert.deepEqual(run(o).resources, [])
})
test('one key seal covers all pickups behind it while different seals and altars stay distinct', () => {
  const keys = request('慈悲短剑', '鹰纹木盾', '托莉娜剑')
  assert.deepEqual(run(keys).resources, ['石剑钥匙 · 2把（2处封印）'])
  assert.deepEqual(resourceReview(['chapelWay', 'belfryNok'], []), ['魔石剑钥匙 · 2把（2处封印）'])
  const heart = request('龙焰', '龙冰', '亚基尔的火焰')
  assert.deepEqual(run(heart).resources, ['龙心脏 · 4颗'])
  heart.confirmed = [path('龙焰').id]
  heart.excluded = [path('龙焰').id]
  assert.equal(acquisitions(heart)[0].source.gate, 'coastAltar')
  const j = run(heart)
  assert.equal(j.items.filter((i) => i.pending).length, 3)
  assert.deepEqual(j.resources, ['龙心脏 · 4颗'])
  assert.ok(j.items.some((i) => i.id === 'agheel' && i.fight))
  assert.ok(run(request('黑夜骑兵剑刃戟')).items[0].fight)
})
