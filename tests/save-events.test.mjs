import test from 'node:test'
import assert from 'node:assert/strict'
import { engine, rules, snapshot, steps } from '../src/games/elden-ring/progress.ts'
import { by } from '../src/journey/model.ts'
import { readEvents } from '../src/save/events.ts'
import {
  actionFlags,
  bossFlags,
  conversationFlags,
  encounterFlags,
  rewardFlags,
} from '../src/save/flagMilestones.ts'
import { graceFlags } from '../src/save/flagGraces.ts'
import { readSave } from '../src/save/reader.ts'
import { saveFixture } from './fixtures/save.mjs'

function events(flags, unavailable = [], cycle = 1) {
  return readEvents({ cycle, flag: (id) => (unavailable.includes(id) ? null : flags.includes(id)) })
}

test('本体事件表只引用现有行动，整份空白样例能读取全部已支持编号', () => {
  const tables = [bossFlags, actionFlags, conversationFlags]
  const recorded = tables.flatMap((table) => Object.keys(table))
  assert.equal(new Set(recorded).size, recorded.length)
  for (const k of recorded) {
    assert.ok(steps[k], k)
    assert.ok(!rules[k].terminal, k)
  }
  for (const k of [...Object.keys(encounterFlags), ...Object.keys(rewardFlags)]) {
    assert.ok(by[k]?.site && by[k].fight, k)
    assert.ok(!Object.hasOwn(steps, k))
  }
  const names = Object.values(graceFlags)
  assert.equal(names.length, 314)
  assert.equal(new Set(names).size, names.length)
  const [slot] = readSave(saveFixture())
  const result = readEvents(slot)
  assert.deepEqual(result.done, [])
  assert.deepEqual(result.encounters, [])
  assert.equal(result.incomplete, false)
  assert.ok(!result.pending.includes('scheme'))
})

test('两名角色的事件、赐福和结局相互独立，重复读取结果相同', () => {
  const [a, b] = readSave(
    saveFixture([
      { flags: [32070800, 71000, 10000800, 12027080, 400391, 400141] },
      { flags: [39200800, 71109, 19000800, 120] },
    ]),
  )
  const first = readEvents(a)
  const second = readEvents(b)
  assert.deepEqual(first, readEvents(a))
  assert.ok(first.done.includes('veil') && first.pending.includes('killed'))
  assert.ok(second.done.includes('killed') && second.pending.includes('veil'))
  assert.deepEqual(first.graces, ['接肢葛瑞克'])
  assert.deepEqual(second.graces, ['王城·神授桥'])
  assert.ok(!second.done.includes('capital'))
  assert.equal(first.ended, false)
  assert.equal(second.ended, true)
  assert.ok(!second.done.some((k) => rules[k].terminal))
  assert.ok(!second.notes.some((n) => /群星|癫火之王/.test(n)))
  assert.equal(events([19000800]).ended, false)
  assert.equal(events([120]).ended, false)
})

test('取得猎杀指头刀不会关闭护符机会，交付后区分领取、错过和未知', () => {
  const gotKnife = events([12027080])
  assert.ok(gotKnife.done.includes('knife') && gotKnife.pending.includes('delivered'))
  const missed = events([12027080, 400391])
  assert.ok(missed.done.includes('delivered') && missed.pending.includes('charm'))
  assert.equal(engine.analyze(snapshot(missed.done)).status('charm'), 'lost')
  assert.match(missed.notes.join(' '), /此途径已关闭/)
  const claimed = events([1034509421, 400141])
  assert.ok(claimed.done.includes('charm'))
  assert.ok(!claimed.notes.some((n) => n.includes('已关闭')))
  const uncertain = events([1034509421], [400141, 10000800, 76100])
  assert.equal(uncertain.incomplete, true)
  for (const k of ['charm', 'godrick']) {
    assert.ok(!uncertain.pending.includes(k))
    assert.ok(!uncertain.done.includes(k))
  }
  assert.match(uncertain.notes.join(' '), /请核对/)
  assert.ok(!uncertain.notes.some((n) => n.includes('已关闭')))
  assert.ok(!events([1034509420]).pending.includes('delivered'))
})

test('剧情节点能区分癫火和治愈、取得武器和仅击败首领、委托战斗和交差', () => {
  const late = events([108, 13000800, 7602])
  assert.match(late.notes.join(' '), /仍有癫火/)
  assert.match(late.notes.join(' '), /灰城/)
  assert.ok(late.pending.includes('istvan'))
  const safe = events([108, 116, 13000800, 11007997, 400076, 400174, 400175])
  for (const key of ['frenzy', 'cure', 'bolt', 'istvan', 'alexDuel']) assert.ok(safe.done.includes(key))
  assert.deepEqual(safe.notes, [])
  assert.ok(!safe.done.includes('alexEarly'))
})

test('点亮赐福只能证明到过这里，不能推断经过哪个入口、已经休息或击败当地首领', () => {
  const result = events([76303, 71102, 71216, 71400, 71506, 73501, 400394])
  for (const key of ['altus', 'capital', 'lakeRot', 'shunningGrounds', 'necropolis'])
    assert.ok(result.done.includes(key), key)
  for (const key of [
    'lift',
    'cliff',
    'grace',
    'sentinel',
    'champions',
    'queen',
    'ranniPortal',
    'secret',
  ])
    assert.ok(!result.done.includes(key), key)
})

test('仅标记本周目能识别的战斗，不用继承物品或上一轮的剧情记录推断进度', () => {
  const flags = [10000800, 71000, 1036480800, 1051537500, 400141, 400391, 400393]
  const fresh = events(flags)
  assert.ok(fresh.encounters.includes('bellum') && fresh.encounters.includes('okina'))
  assert.ok(!fresh.encounters.includes('lake-night'))
  for (const cycle of [0, 2]) {
    const result = events(flags, [], cycle)
    assert.deepEqual(result.done, ['godrick'])
    assert.deepEqual(result.encounters, ['bellum'])
    assert.deepEqual(result.graces, ['接肢葛瑞克'])
    assert.ok(!result.pending.includes('charm'))
  }
})
