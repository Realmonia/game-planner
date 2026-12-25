import test from 'node:test'
import assert from 'node:assert/strict'
import { blank, project, prepared, by, restore, nodes } from '../src/journey/model.ts'
import { derive, emptyIntent } from '../src/journey/goals.ts'
import { quickPlace, allowedAt, configure, rack, place } from '../src/planning/arsenal.ts'
import { book } from '../src/planning/ledger.ts'
import { sites } from '../src/games/elden-ring/sources.ts'
import { equipment, emptyOutfit, changeSlot } from '../src/games/elden-ring/equipment.ts'

const { plan } = derive(blank(), { ...emptyIntent(), targets: [{ mode: 'must', key: 'mend' }] }, [])
const journey = (...ids) =>
  ids.reduce((j, id) => {
    const d = quickPlace(j.v, id)
    assert.ok(d, id)
    return project(restore(JSON.parse(JSON.stringify(prepared(plan, d)))))
  }, project(plan))
const extra = (j) => j.battles.flatMap((b) => (b.source ? [b.source.id] : []))

test('all direct gates are visible and distinct from the next planned fight', () => {
  assert.equal(nodes.length, new Set(nodes.map((n) => [n.x, n.y].join(','))).size)
  assert.deepEqual(by.okina.parents, ['rold'])
  assert.deepEqual(by['tree-knight'].parents, ['niall'])
  assert.deepEqual(by.malenia.parents, ['tree-knight'])
  assert.deepEqual(by.lichdragon.parents, ['champions', 'delivered'])
  assert.deepEqual(by['aid-jerren'].parents, ['queen', 'radahn'])
  assert.deepEqual(by['aid-millicent'].parents, ['halig-spirit', 'oneil', 'dominula'])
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
  const j = journey('fringefolk', 'east-avatar')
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
