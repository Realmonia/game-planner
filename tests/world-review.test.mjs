import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { blank, by, project, prepared, restore, locationOf } from '../src/journey/model.ts'
import { derive, emptyIntent } from '../src/journey/goals.ts'
import { configure, rack, quickPlace } from '../src/planning/arsenal.ts'
import { book } from '../src/planning/ledger.ts'
import { byId, veins, yieldCount, sourceIds } from '../src/games/elden-ring/sources.ts'
import { dungeonHints } from '../src/games/elden-ring/dungeonHints.ts'
import { engine, freshStart } from '../src/games/elden-ring/progress.ts'
import { worldStones, wallSlots } from '../src/games/elden-ring/worldStones.ts'
import { evidence } from '../docs/p3/evidence.mjs'

const review = readFileSync(new URL('../docs/p4/world-review.md', import.meta.url), 'utf8')
const rows = (section) =>
  section
    .split(/\r?\n/)
    .filter((line) => line.startsWith('| '))
    .slice(2)
    .map((line) =>
      line
        .split('|')
        .slice(1, -1)
        .map((cell) => cell.trim()),
    )
const planFor = (...keys) => {
  const { plan, warning } = derive(
    blank(),
    {
      ...emptyIntent(),
      targets: keys.map((key) => ({ key, mode: 'must' })),
    },
    [],
  )
  assert.ok(plan, warning)
  return plan
}
const reload = (plan, sheet) => project(restore(JSON.parse(JSON.stringify(prepared(plan, sheet)))))

test('the 53 reviewed entrances map to distinct branches and have exactly their documented gates', () => {
  const places = rows(review.split('## 强化石核对')[0])
  assert.equal(places.length, 53)
  assert.equal(new Set(places.map((row) => row[1])).size, 53)
  const used = new Set()
  for (const [area, name, ids, gate, reward] of places) {
    for (const id of ids.split(' ')) {
      assert.ok(!used.has(id), id)
      used.add(id)
      const n = by[id]
      assert.equal(n.place, area, name)
      assert.deepEqual(n.parents, gate === '当地' ? [] : [gate], id)
      if (dungeonHints[id]) assert.equal(n.detail, dungeonHints[id], id)
      if (byId.get(id)) assert.ok(byId.get(id).rewards?.length, id)
    }
    if (!['tutorial', 'killed', 'patchesMercy patchesKill'].includes(ids)) {
      const loot = ids
        .split(' ')
        .map((id) => [by[id].detail, ...(byId.get(id)?.rewards ?? [])].join(' '))
        .join(' ')
      for (const term of reward.split('，')[0].split('、'))
        assert.ok(loot.includes(term), name + ' ' + term)
    }
  }
  assert.equal(used.size, 56)
})

test('each reviewed entrance has a legal route and rejects an unavailable or excluded fight', () => {
  const plans = new Map()
  for (const [, , ids, gate] of rows(review.split('## 强化石核对')[0]))
    for (const id of ids.split(' ')) {
      if (!by[id].site) {
        const path = engine.solve(freshStart, [id])
        assert.ok(path?.includes(id), id)
        const state = path.slice(0, path.indexOf(id)).reduce(engine.apply, freshStart)
        assert.equal(engine.gate(state, id), true, id)
        assert.equal(engine.gate(engine.apply(state, id), id), false, id)
        if (gate !== '当地') assert.equal(engine.gate(freshStart, id), false, id)
        continue
      }
      if (!plans.has(gate)) plans.set(gate, gate === '当地' ? planFor('mend') : planFor(gate, 'mend'))
      const plan = plans.get(gate)
      const { v } = project(plan)
      const manual = quickPlace(v, id)
      assert.ok(manual, id)
      const j = reload(plan, manual)
      assert.equal(j.items.filter((item) => item.id === id).length, 1, id)
      const blocked = configure(v.d, { preference: { ...rack(v.d).preference, excluded: [id] } })
      assert.equal(quickPlace(project(prepared(plan, blocked)).v, id), undefined, id)
    }
})

test('locked fights require the same entrance for route goals and manual placement after reload', () => {
  const plain = project(planFor('mend'))
  for (const [id, gate] of [
    ['old-altus', 'oldAltusSeal'],
    ['fringefolk', 'fringeEntry'],
    ['sainted', 'shadowDuelist'],
  ]) {
    assert.equal(quickPlace(plain.v, id), undefined, id)
    const plan = planFor(gate, 'mend')
    const manual = quickPlace(project(plan).v, id)
    assert.ok(manual, id)
    const j = reload(plan, manual)
    assert.ok(book(j.v).frames.has('site/' + id))
    assert.equal(j.items.filter((item) => item.id === id).length, 1)
    // Site-only fights can be pinned after their entry, but are not progress targets.
    const routes = by[id].site ? [j] : [j, project(planFor(id, 'mend'))]
    for (const route of routes) {
      const entrance = route.items.findIndex((item) => item.id === gate)
      assert.ok(entrance >= 0 && entrance < route.items.findIndex((item) => item.id === id), id)
    }
  }
})

test('the regional sample and independent evidence agree on tiers, pickup counts and one-time slots', () => {
  const expected = rows(review.split('## 强化石核对')[1]).flatMap((row) =>
    row[1] === '—' ? [] : row[1].split(' '),
  )
  assert.equal(expected.length, 40)
  assert.deepEqual(expected.sort(), worldStones.map((s) => s.id).sort())
  const facts = evidence()
  for (const site of worldStones) {
    const fact = facts['site.' + site.id + '.count']
    assert.equal(fact.value, site.qty)
    assert.equal(fact.tier, site.somber ? -site.tier : site.tier)
    assert.equal(locationOf(site), site.place)
    assert.ok(site.manual && site.optional && !site.requires)
    assert.equal(yieldCount(site, [site.id]), 0)
    for (const key of [site.id, ...(veins[site.id] ?? [])])
      assert.equal(sourceIds.filter((k) => k === key).length, 1, key)
    if (wallSlots[site.id]) {
      assert.equal(new Set(wallSlots[site.id]).size, site.qty)
      const slots = veins[site.id]
      assert.equal(yieldCount(site, [slots[0], slots[0]]), site.qty - 1)
      assert.equal(yieldCount(site, slots), 0)
    }
  }
})

test('a manual sweep respects entrance and ash windows, exclusions and shared claims through reload', () => {
  const ids = worldStones.map((s) => s.id)
  const sweep = (plan, host, excluded = []) => {
    const d = project(plan).v.d
    return reload(
      plan,
      configure(d, {
        goals: {},
        gather: Object.fromEntries(ids.map((id) => [id, host])),
        preference: { ...rack(d).preference, excluded },
      }),
    )
  }
  const plan = planFor('ravenmount', 'oldAltusSeal', 'secret', 'wolf', 'iron', 'mend')
  const early = book(sweep(plan, 'iron').v)
  for (const site of worldStones.filter((s) => s.gate === 'iron')) assert.ok(!early.seen.has(site.id))
  const j = sweep(plan, 'maliketh', ['old-white#1', 'yelough-wall#1', 'gael-shaft'])
  const frame = book(j.v).frames.get('maliketh')
  for (const site of worldStones) {
    const events = frame.events.filter((e) => e.source === site.id)
    const visits = j.items.filter((item) => item.id === 'supply-' + site.id)
    assert.equal(events.length, site.id === 'gael-shaft' ? 0 : 1, site.id)
    assert.equal(visits.length, events.length, site.id)
    if (visits.length) assert.equal(visits[0].place, site.place)
  }
  assert.match(frame.events.find((e) => e.source === 'old-white').label, /×1$/)
  assert.match(frame.events.find((e) => e.source === 'yelough-wall').label, /×8$/)
  const late = book(sweep(plan, 'gideon').v)
  for (const id of ['capital-church', 'capital-fire']) assert.ok(!late.seen.has(id))
  const closed = book(sweep(planFor('mend'), 'maliketh').v)
  for (const site of worldStones.filter((s) =>
    ['oldAltusSeal', 'secret', 'ravenmount'].includes(s.gate),
  ))
    assert.ok(!closed.seen.has(site.id), site.id)
})
