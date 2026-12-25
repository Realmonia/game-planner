import {
  mapScale,
  layers,
  connections,
  planeOf,
  geography,
  localPositions,
} from '../src/journey/geography.ts'
import { record, pickupWindow } from '../src/planning/readiness.ts'
import { supplyOffers } from '../src/planning/supplyHelp.ts'
import test from 'node:test'
import assert from 'node:assert/strict'
import { blank, project, prepared, by, restore, nodes } from '../src/journey/model.ts'
import { derive, emptyIntent } from '../src/journey/goals.ts'
import { quickPlace, allowedAt, configure, rack, place } from '../src/planning/arsenal.ts'
import { book } from '../src/planning/ledger.ts'
import { sites, byId, mineLandmarks, veins, yieldCount } from '../src/games/elden-ring/sources.ts'
import { engine, freshStart } from '../src/games/elden-ring/progress.ts'
import { lockCost } from '../src/games/elden-ring/resources.ts'
import { equipment, emptyOutfit, changeSlot } from '../src/games/elden-ring/equipment.ts'

const { plan } = derive(blank(), { ...emptyIntent(), targets: [{ mode: 'must', key: 'mend' }] }, [])
const addExtras = (base, ...ids) =>
  ids.reduce((j, id) => {
    const d = quickPlace(j.v, id)
    assert.ok(d, id)
    return project(restore(JSON.parse(JSON.stringify(prepared(base, d)))))
  }, project(base))
const journey = (...ids) => addExtras(plan, ...ids)
const extra = (j) => j.battles.flatMap((b) => (b.source ? [b.source.id] : []))

test('the Hammer Talisman precedes Manor membership, even if membership was requested first', () => {
  const talisman = equipment.find((item) => item.name === '大槌护符')
  const intent = {
    ...emptyIntent(),
    targets: [{ key: 'guestKey', mode: 'must' }],
    outfit: changeSlot(emptyOutfit(), 'charm1', talisman),
  }
  const { plan } = derive(blank(), intent, [])
  const j = project(restore(JSON.parse(JSON.stringify(plan))))
  assert.ok(j.idx('henricus') > 0 && j.idx('henricus') < j.idx('guestKey'))
  assert.deepEqual(j.deadlines.get('guestKey')?.includes('henricus') ?? false, false)
  const membership = engine.solve(freshStart, ['guestKey'])
  const state = membership.reduce(engine.apply, freshStart)
  assert.equal(engine.gate(state, 'henricus'), false)
  assert.equal(!!engine.solve(state, ['henricus']), false)
  assert.equal(
    derive(
      blank(),
      { ...intent, targets: [...intent.targets, { key: 'henricus', mode: 'exclude' }] },
      [],
    ).plan,
    undefined,
  )
})

test('the gaol key is a planned cost and the oil pot meeting is optional', () => {
  assert.equal(lockCost('weep-zamor').type, '石剑钥匙')
  const scarseal = equipment.find((item) => item.id === '2000041A')
  assert.ok(scarseal.paths[0].conditional)
  assert.equal(scarseal.paths[0].gate, 'weep-zamor')
  const duel = engine.solve(freshStart, ['alexDuel'], new Set(['alexOil']))
  assert.ok(duel.includes('alexLava') && !duel.includes('alexOil'))
  assert.ok(!engine.solve(engine.apply(freshStart, 'alexEarly'), ['alexDuel']))
})

test('named ore pickups and optional detours do not require the dungeon boss', () => {
  for (const [id, n] of [
    ['lucaria-yellow', 9],
    ['sealed-yellow', 4],
    ['gael-yellow', 7],
  ]) {
    assert.equal(new Set(mineLandmarks[id]).size, n)
    assert.equal(veins[id].length, n)
    assert.equal(yieldCount(byId.get(id), [veins[id].at(-1)]), n - 1)
    assert.equal(yieldCount(byId.get(id), [id]), 0)
    assert.equal(byId.get(id).requires, undefined)
  }
  assert.equal(byId.get('morne-tunnel-wall').requires, undefined)
  assert.equal(byId.get('morne-yard').gate, 'morneKeep')
  assert.equal(byId.get('storm-secluded').gate, 'iron')
})

test('all direct gates are visible and distinct from the next planned fight', () => {
  assert.equal(nodes.length, new Set(nodes.map((n) => [n.x, n.y].join(','))).size)
  assert.deepEqual(by.okina.parents, ['rold'])
  assert.deepEqual(by['tree-knight'].parents, ['ordina'])
  assert.deepEqual(by.malenia.parents, ['tree-knight'])
  assert.deepEqual(by.lichdragon.parents, ['fiaHug'])
  assert.deepEqual(by['aid-jerren'].parents, ['queen', 'jerrenRuins'])
  assert.deepEqual(by['aid-millicent'].parents, ['halig-spirit', 'millicentPrayer'])
  assert.deepEqual(by.agheel.parents, [])
  assert.equal(sites.filter((s) => s.goldenSeeds).length, 8)
  assert.equal(sites.filter((s) => s.rewards?.some((x) => x.includes('露滴'))).length, 10)
  assert.match(by.okina.detail, /入侵.*尸山血海/)
})
test('quick placement respects gates, night, exclusions and existing manual anchors', () => {
  const j = journey('okina')
  assert.equal(rack(j.v.d).pins.okina, 'giant')
  assert.equal(quickPlace(j.v, 'okina'), undefined)
  assert.equal(allowedAt(j.v, 'okina', 'morgott'), false)
  const d = configure(j.v.d, {
    preference: { ...rack(j.v.d).preference, night: false, excluded: ['niall'] },
  })
  const view = project(prepared(plan, d)).v
  assert.equal(quickPlace(view, 'snow-night'), undefined)
  assert.equal(quickPlace(view, 'warmaster'), undefined)
  assert.equal(quickPlace(view, 'halig-spirit'), undefined)
  assert.equal(quickPlace(project(blank()).v, 'okina'), undefined)
})
test('seed drops start after victory, count once and physick tears do not upgrade flasks', () => {
  const { plan: opened } = derive(blank(), {
    ...emptyIntent(),
    targets: ['fringeEntry', 'mend'].map(key => ({ mode: 'must', key })),
  }, [])
  assert.equal(quickPlace(project(plan).v, 'fringefolk'), undefined)
  const j = addExtras(opened, 'fringefolk', 'east-avatar')
  const { frames, timeline } = book(j.v)
  assert.equal(frames.get('site/fringefolk').flask.charges, 4)
  assert.equal(frames.get('site/east-avatar').flask.charges, 5)
  assert.equal(frames.get('sentinel').flask.potency, 0)
  assert.equal(timeline.at(-1).flask.charges, 5)
  assert.equal(timeline.at(-1).flask.potency, 0)
  assert.match(j.items.find((i) => i.id === 'east-avatar').note, /带魔力破露滴/)
})
test('prioritize white mask before Mohg, respect manor contracts and reject an invalid trial order', () => {
  const j = journey('blood-lord', 'white-mask')
  assert.deepEqual(extra(j), ['dynasty', 'white-mask', 'blood-lord'])
  const host = rack(j.v.d).pins['blood-lord']
  assert.equal(allowedAt(j.v, 'white-mask', 'giant'), false)
  const invalid = project(
    prepared(plan, {
      ...j.v.d,
      support: { orders: { [host]: ['dynasty', 'blood-lord', 'white-mask'] } },
    }),
  )
  assert.ok(book(invalid.v).invalid.includes('white-mask'))
  assert.equal(book(invalid.v).seen.has('white-mask'), false)
  const manor = journey('juno', 'rykard')
  assert.deepEqual(extra(manor), ['istvan', 'rileigh', 'juno', 'noble', 'rykard'])
  assert.equal(quickPlace(journey('rykard').v, 'juno'), undefined)
  assert.equal(allowedAt(manor.v, 'vargram', 'gideon'), false)
})
test('Millicent and Sellen exclusive outcomes never grant both quest paths', () => {
  const j = journey('aid-millicent', 'aid-sellen')
  assert.equal(quickPlace(j.v, 'duel-millicent'), undefined)
  assert.equal(quickPlace(j.v, 'aid-jerren'), undefined)
  const frame = book(j.v).frames.get('site/aid-millicent')
  for (const id of ['niall', 'tree-knight', 'halig-spirit', 'oneil', 'dominula'])
    assert.ok(frame.collected.has(id), id)
  assert.ok(!frame.collected.has('aid-millicent'))
  let outfit = emptyOutfit()
  for (const [key, name] of [
    ['charm1', '腐败翼剑徽章'],
    ['charm2', '米莉森的义手'],
  ]) {
    const item = equipment.find((t) => t.name === name)
    outfit = changeSlot(outfit, key, item)
    if (key === 'charm2') outfit.excluded.push(item.id + '/0')
  }
  assert.match(derive(blank(), { ...emptyIntent(), outfit }, []).warning, /互斥/)
  const without = project(prepared(plan, place(j.v.d, 'aid-millicent')))
  assert.ok(quickPlace(without.v, 'duel-millicent'))
})

test('regional and local views preserve every node and directed relationship', () => {
  assert.equal(nodes.length, 629)
  assert.deepEqual([layers.surface.length, layers.underground.length], [580, 49])
  assert.equal(connections.length, 843)
  assert.equal(connections.filter((e) => planeOf(by[e.from]) !== planeOf(by[e.to])).length, 29)
  assert.deepEqual(new Set(Object.keys(geography)), new Set(nodes.map((n) => n.id)))
  assert.equal(planeOf(by.dynasty), 'surface')
  assert.equal(planeOf(by['blood-lord']), 'underground')
  for (const group of Object.values(layers))
    for (const t of group) {
      const point = geography[t.id]
      assert.ok(
        point.x >= 0 && point.x <= 1300 * mapScale && point.y >= 0 && point.y <= 880 * mapScale,
        t.id,
      )
      for (const other of group) {
        if (t === other) continue
        const b = geography[other.id]
        assert.ok(Math.hypot(point.x - b.x, point.y - b.y) > 48, t.id + ' & ' + other.id)
      }
      const direct = new Set([
        t.id,
        ...t.parents,
        ...nodes.filter((n) => n.parents.includes(t.id)).map((n) => n.id),
      ])
      assert.deepEqual(new Set(Object.keys(localPositions(t.id, 1))), direct)
      const two = new Set([...direct].flatMap((id) => Object.keys(localPositions(id, 1))))
      assert.deepEqual(new Set(Object.keys(localPositions(t.id, 2))), two)
    }
  assert.ok(Object.hasOwn(localPositions('radahn', 1), 'nokron'))
  assert.ok(!Object.hasOwn(localPositions('radahn', 1), 'mimic'))
  assert.ok(Object.hasOwn(localPositions('radahn', 2), 'mimic'))
})

test('pickup deadlines follow actual fight order, including earlier supply fights in the same group', () => {
  const v = project(prepared(plan, place(project(plan).v.d, 'tree-knight', 'beast'))).v
  const loux = pickupWindow(v, 'loux')
  assert.equal(loux.defaultAt, '<loux')
  for (const value of ['start', '', '>gideon', '<loux']) assert.ok(loux.dates.has(value), value)
  for (const value of ['>loux', '<site/niall', '<beast', '>beast'])
    assert.ok(!loux.dates.has(value), value)
  const knight = pickupWindow(v, 'site/tree-knight')
  assert.ok(knight.dates.has('>site/niall'))
  assert.ok(knight.dates.has('<site/tree-knight'))
  assert.ok(!knight.dates.has('>site/tree-knight'))
  assert.ok(!knight.dates.has('<beast'))
})

test('Marika’s Soreseal repairs a late prerequisite chain once and replays the intended fight', () => {
  const charm = 'marika-sore'
  function repair(d, at) {
    const j = project(
      prepared(
        plan,
        record(d, { accessories: { loux: { ids: [charm], slots: 4 } }, obtained: { [charm]: at } }),
      ),
    )
    const a = j.battles.find((a) => a.id === 'loux')
    assert.ok(a.issues.some((s) => s.includes('烙印')))
    return supplyOffers(j.v, a).find((x) => x.charm === charm)
  }
  const original = place(project(plan).v.d, 'tree-knight', 'beast')
  for (const at of ['<loux', '<beast', '<gideon', '']) {
    const { next, reason } = repair(original, at)
    assert.ok(next, reason)
    assert.equal(next.hero.obtained[charm], '<loux')
    const now = project(restore(JSON.parse(JSON.stringify(prepared(plan, next)))))
    assert.deepEqual(extra(now), ['tree-knight'])
    for (const gate of ['niall', 'albus', 'solHalf', 'secret', 'ordina'])
      assert.ok(now.seq.includes(gate) && now.position(gate) < now.position('loux'))
    assert.equal(rack(now.v.d).pins['tree-knight'], 'loux')
    assert.deepEqual(now.battles.find((b) => b.id === 'loux').issues, [])
    assert.equal(rack(original).pins.niall, 'beast')
  }
  const d = project(plan).v.d
  const excluded = configure(d, { preference: { ...rack(d).preference, excluded: ['niall'] } })
  const offer = repair(excluded, '<loux')
  assert.equal(offer.next, undefined)
  assert.match(offer.reason, /已排除.*尼奥/)
})
