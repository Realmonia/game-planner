import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import test from 'node:test'
import {
  changeSlot,
  choices,
  emptyOutfit,
  itemsById,
  pickupIssue,
} from '../src/games/elden-ring/equipment.ts'
import { engine, freshStart } from '../src/games/elden-ring/progress.ts'
import { derive, emptyIntent } from '../src/journey/goals.ts'
import { graphChange } from '../src/journey/graphActions.ts'
import { blank, by, project, restore } from '../src/journey/model.ts'

function source(ref) {
  const [id, index] = ref.split('/')
  return choices(itemsById.get(id))[Number(index)]
}

test('the local review accounts for all 317 baseline paths by stable ID', () => {
  const note = readFileSync(new URL('../docs/p4/local-review.md', import.meta.url), 'utf8')
  const refs = [...note.matchAll(/`([\dA-F]{8}\/\d+)`/g)].map(([, ref]) => ref)
  assert.equal(refs.length, 317)
  assert.equal(new Set(refs).size, refs.length)
  for (const ref of refs) assert.equal(source(ref)?.id, ref)
})

test('documented battle, region, trade and tailoring gates apply before acquisition confirmation', () => {
  const cases = {
    iron: ['0160C880/0', '02810590/0', '101CFDE0/0', '20000FBE/0'],
    academyKey: [
      '100A3930/0',
      '100A3994/0',
      '100A39F8/0',
      '100A3A5C/0',
      '100CAA94/0',
      '100CAAF8/0',
      '100CAB5C/0',
    ],
    coastChiefs: [
      '10018AEC/0',
      '10053408/0',
      '1005346C/0',
      '1009A13C/0',
      '100D4ABC/0',
      '100DC7BC/0',
      '101B065C/0',
      '101B2D6C/0',
      '101B7B8C/0',
      '101BA29C/0',
    ],
    altus: ['10108290/0', '101C3A90/0', '02817AC0/1'],
    secret: ['101C8914/0'],
    'tree-knight': ['101CB024/0'],
    loretta: ['4000118A/0'],
    patchesStock: ['01DCAF40/0'],
  }
  const seen = new Set()
  for (const [gate, refs] of Object.entries(cases)) {
    const route = engine.solve(freshStart, [gate])
    assert.ok(route?.length, gate)
    const before = route.slice(0, -1).reduce(engine.apply, freshStart)
    const after = route.reduce(engine.apply, freshStart)
    for (const ref of refs) {
      const path = source(ref)
      assert.equal(path.gate, gate, ref)
      assert.equal(pickupIssue(path, true, before, seen), '进度未到', ref)
      assert.equal(pickupIssue(path, true, after, seen), '', ref)
      if (path.random) assert.equal(pickupIssue(path, false, after, seen), '刷取待确认', ref)
    }
  }
})

test('local drops and alternative paths remain available without unrelated fights', () => {
  const seen = new Set()
  for (const ref of ['003EB6B0/0', '40001162/0', '80005398/0', '8000ED1C/0']) {
    const path = source(ref)
    assert.equal(path.local, 'drop', ref)
    assert.equal(pickupIssue(path, false, freshStart, seen), '', ref)
  }
  for (const ref of ['0160C880/1', '02810590/1', '100CAA94/1', '100CAAF8/1', '100CAB5C/1']) {
    const path = source(ref)
    assert.equal(path.local, 'farm', ref)
    assert.equal(pickupIssue(path, false, freshStart, seen), '刷取待确认', ref)
    assert.equal(pickupIssue(path, true, freshStart, seen), '', ref)
  }
  assert.equal(source('00895440/0').local, 'pickup')
  assert.equal(source('00895440/1').local, 'start')
  assert.match(source('00895440/1').note, /玩家声明/)
})

test('a bridge source requires Margit and a selected outside drop survives manual exclusion and reload', () => {
  const halberd = itemsById.get('0160C880')
  const outfit = { ...changeSlot(emptyOutfit(), 'right', halberd), by: 'wolf' }
  const intent = { ...emptyIntent(), outfit }
  const bridge = derive(blank(), intent, [])
  assert.ok(bridge.plan, bridge.warning)
  const journey = project(bridge.plan)
  const refs = journey.items.map((item) => item.id)
  assert.ok(journey.seq.indexOf('iron') >= 0)
  assert.ok(refs.indexOf('iron') < refs.indexOf('gear-0160C880/0'))
  assert.ok(graphChange(bridge.plan, journey, by.iron, 'exclude').reason)

  const outside = derive(
    bridge.plan,
    {
      ...intent,
      outfit: { ...outfit, excluded: ['0160C880/0'] },
      targets: [{ mode: 'exclude', key: 'iron' }],
    },
    journey.seq,
  )
  assert.ok(outside.plan, outside.warning)
  const next = project(restore(JSON.parse(JSON.stringify(outside.plan))))
  assert.ok(!next.seq.includes('iron'))
  assert.ok(next.items.some((item) => item.id === 'gear-0160C880/1'))
  const battle = next.battles.find((item) => item.id === 'wolf')
  const held = battle.sheet.frame.outfit.entries.find((entry) => entry.item.id === halberd.id)
  assert.equal(held.source.id, '0160C880/1')
  assert.equal(held.missing, '刷取待确认')
})
