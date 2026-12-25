import {oldPrep as newPrep} from './fixtures/oldPrep.mjs'
import { loadFixture } from './fixtures/compat.mjs'
import { approach } from '../src/planning/approach.ts'
import { supplyOffers } from '../src/planning/supplyHelp.ts'
import { stops } from '../src/games/elden-ring/campaign.ts'
import { veins, byId, yieldCount } from '../src/games/elden-ring/sources.ts'
import { fieldBattles } from '../src/games/elden-ring/field.ts'
import { allowedAt } from '../src/planning/arsenal.ts'
import { attributes, suggestKit } from '../src/planning/attributes.ts'
import assert from 'node:assert/strict'
import test from 'node:test'
import { makePlan, readPlan, loadPlan } from '../src/storage/plans.ts'
import { snapshot, freshStart } from '../src/games/elden-ring/progress.ts'
import {
  place,
  setup,
  assign,
  configure,
  enlist,
  rack,
  setGrip,
  forStorage,
} from '../src/planning/arsenal.ts'
import { record, results } from '../src/planning/readiness.ts'
import { book } from '../src/planning/ledger.ts'
import { initial } from './fixtures/compat.mjs'
import { inspectPlan } from '../src/planning/plan.ts'
import { stoneOptions } from '../src/planning/stoneHelp.ts'
import { validWorkspace } from '../src/storage/workspace.ts'

const save = (d) => makePlan(forStorage(d, []), d.goals, '测试', true)
const reload = (d) => {
  const p = readPlan(JSON.stringify(save(d)))
  return setup({ ...loadPlan(p, freshStart), goals: p.goals })
}
const row = (d, id) => results(inspectPlan(d)).find((x) => x.id === id)
const moon = () =>
  setup({
    ...initial('fresh'),
    base: snapshot(['veil']),
    route: ['loretta', 'academyKey', 'wolf'],
    prep: {
      ...newPrep('veil'),
      stats: [8, 13, 18],
      checks: [
        { boss: 'loretta', target: 3 },
        { boss: 'wolf', target: 4 },
      ],
    },
  })
const values = (force = null, dex = null, int = null) => [
  null,
  force,
  dex,
  int,
  null,
  null,
  null,
  null,
  null,
]

test('legacy finances and minima cannot change routes, supply fights, upgrades or actual attributes', () => {
  const d = setup(initial('supply'))
  const r = rack(d)
  const old = record(
    configure(d, {
      cash: 5e6,
      preference: { ...r.preference, extra: 88, keep: 5e6, funding: true },
      flask: { ...r.flask, farm: 5e6, income: true },
    }),
    { goals: { radahn: values(60, 60, 60) } },
  )
  assert.deepEqual(row(old, 'radahn').sheet.values.slice(1, 4), [14, 13, 9])
  assert.deepEqual(row(old, 'radahn').issues, ['力气缺 12'])
  assert.equal(row(d, 'wolf').status, '+20')
  const v = inspectPlan(reload(old))
  assert.deepEqual([...book(v).seen], [...book(inspectPlan(d)).seen])
  assert.ok(!book(v).seen.has('greyoll') && !book(v).seen.has('bridge'))
  assert.ok(
    v.supply.stages.every((s) =>
      s.events.every((e) => e.delta === 0 && !e.label.includes('赐福 · 等级')),
    ),
  )
  assert.equal(
    book(v).timeline.some((s) => s.farm || s.boss?.runes),
    false,
  )
})

test('base values persist by attribute, talismans must be available and equipped for each encounter', () => {
  const d = record(place(moon(), 'iron', 'loretta'), {
    panels: { loretta: values(12), wolf: values(null, 18) },
    accessories: {
      loretta: { slots: 2, ids: ['prosthesis', 'stargazer'] },
      wolf: { slots: 1, ids: ['stargazer'] },
    },
    obtained: { prosthesis: 'start', stargazer: '>loretta' },
  })
  assert.deepEqual(row(d, 'loretta').issues, ['智力缺 5', '观星少女的传说尚未取得'])
  assert.deepEqual(row(d, 'wolf').issues, ['智力缺 5', '观星少女的传说 · 需先交出猎杀指头刀'])
  assert.deepEqual(row(d, 'wolf').sheet.base.slice(1, 4), [12, 18, 18])
  const early = reload(record(d, { obtained: { ...d.hero.obtained, stargazer: 'start' } }))
  assert.deepEqual(row(early, 'loretta').issues, [])
  assert.deepEqual(row(early, 'wolf').sheet.values.slice(1, 4), [12, 18, 23])
  const swapped = { ...early, route: ['academyKey', 'wolf', 'loretta'] }
  assert.deepEqual(row(swapped, 'wolf').issues, ['力气缺 4'])
  assert.deepEqual(row(setGrip(swapped, 'veil', true), 'wolf').issues, [])
})
test('manual talismans cannot exceed slots, stack duplicate families or reference invalid dates', () => {
  const w = save(moon()).workspace
  const accessory = (ids) => ({ ...w, hero: { accessories: { wolf: { slots: 2, ids } } } })
  for (const ids of [
    ['unknown'],
    ['radagon', 'radagon-sore'],
    ['marika', 'marika-sore'],
    ['stargazer', 'stargazer'],
    ['prosthesis', 'radagon', 'starscourge'],
  ])
    assert.equal(validWorkspace(accessory(ids)), false)
  assert.ok(validWorkspace(accessory(['marika', 'radagon-sore'])))
  for (const hero of [
    { panels: { wolf: values(100) } },
    { obtained: { marika: '>bad' } },
    { obtained: { fake: 'start' } },
    { accessories: { wolf: { slots: 0, ids: [] } } },
  ])
    assert.equal(validWorkspace({ ...w, hero }), false)
  for (const gather of [{ bellum: 'wolf' }, { 'altus-somber-five': 'left' }, { fake: 'wolf' }])
    assert.equal(validWorkspace({ ...w, rack: { ...w.rack, gather } }), false)
})
test('custom weapons check five stats, grip and the talisman bonus, including unrecorded faith', () => {
  let d = assign(
    enlist(moon(), {
      id: 'custom-1',
      name: '手填长枪',
      recipe: 'uchi',
      custom: true,
      minimum: [12, 0, 0, 15, 0],
    }),
    'wolf',
    'custom-1',
    0,
  )
  d = setGrip(d, 'custom-1', true)
  assert.deepEqual(row(d, 'wolf').sheet.frame.weapons['custom-1'].issues, ['信仰未填，需 15'])
  d = record(d, {
    panels: { wolf: values().with(7, 10) },
    accessories: { wolf: { slots: 1, ids: ['marika-sore'] } },
    obtained: { 'marika-sore': '<wolf' },
  })
  assert.deepEqual(row(reload(d), 'wolf').sheet.frame.weapons['custom-1'].issues, ['信仰缺 5'])
  const held = record(d, { obtained: { 'marika-sore': 'start' } })
  assert.deepEqual(row(reload(held), 'wolf').sheet.frame.weapons['custom-1'].issues, [])
})
function offers(d, id, weapon) {
  const v = inspectPlan(d),
    a = results(v).find((x) => x.id === id)
  return stoneOptions(v, a, weapon, a.sheet.frame.weapons[weapon].gap)
}
test('one extra somber [5] resolves competition without stealing a weapon or duplicating pickup', () => {
  const d = loadFixture(initial('gear'), 'arsenal')
  const options = offers(d, 'morgott', 'sword')
  assert.ok(!options.find((x) => x.site.id === 'nokron-bridge').next)
  const next = reload(options.find((x) => x.site.id === 'altus-somber-five').next)
  assert.match(row(next, 'morgott').status, /月隐 \+5.*暗月大剑 \+9/)
  assert.equal(row(next, 'morgott').sheet.frame.rare[4], 0)
  const later = assign(next, 'loux', 'veil', 6)
  assert.equal(row(later, 'loux').sheet.frame.weapons.veil.gap.tier, 6)
  assert.deepEqual(next.route, d.route)
  assert.equal(row(d, 'morgott').sheet.frame.weapons.sword.actual, 4)
})
test('blocked sources explain gates, exhausted self drops and restoring a vendor', () => {
  const d = moon()
  const p = configure(d, {
    sources: rack(d).sources.with(0, 'stock'),
    preference: { ...d.prep, excluded: ['iji'] },
  })
  const iji = offers(p, 'loretta', 'veil').find((x) => x.site.id === 'iji')
  assert.match(iji.action, /恢复/)
  assert.equal(row(iji.next, 'loretta').sheet.frame.weapons.veil.actual, 3)
  const early = assign(d, 'wolf', 'veil', 5)
  const detours = offers(early, 'wolf', 'veil')
  assert.ok(detours.every((x) => x.reason.includes('先完成')))
  const altus = detours.find((x) => x.site.id === 'altus-somber-five').next
  assert.ok(altus.route.includes('lift') || altus.route.includes('cliff'))
  assert.equal(row(reload(altus), 'wolf').sheet.frame.weapons.veil.actual, 5)
  const locked = offers({ ...early, excluded: ['cliff', 'lift'] }, 'wolf', 'veil')
  assert.ok(!locked.find((x) => x.site.id === 'altus-somber-five').next)
  const sword = assign(setup(initial('supply')), 'wolf', 'glaive', 21)
  const stones = offers(sword, 'wolf', 'glaive')
  assert.match(stones.find((x) => x.site.id === 'bell4').reason, /神皮双人组/)
  const earlier = assign(sword, 'site/sellia-beast', 'glaive', 21)
  assert.match(
    offers(earlier, 'site/sellia-beast', 'glaive').find((x) => x.site.id === 'sellia-beast').reason,
    /战后/,
  )
})
test('ordinary shortage counts the entire missing tier and a bell supplies the remaining stones', () => {
  const d = setup({ ...initial('fresh'), route: ['loretta'] })
  const extra = assign(enlist(d, { id: 'uchi', name: '打刀', recipe: 'uchi' }), 'loretta', 'uchi', 3)
  const gap = row(extra, 'loretta').sheet.frame.weapons.uchi.gap
  assert.equal(gap.need, 4)
  const bell = offers(extra, 'loretta', 'uchi').find((s) => s.site.id === 'bell1')
  assert.match(bell.action, /取材战/)
  assert.equal(row(reload(bell.next), 'loretta').sheet.frame.weapons.uchi.actual, 3)
  const banned = configure(extra, { preference: { ...rack(extra).preference, excluded: ['bell1'] } })
  assert.match(offers(banned, 'loretta', 'uchi').find((x) => x.site.id === 'bell1').action, /恢复/)
  assert.ok(!book(inspectPlan(banned)).seen.has('bell1'))
})

test('Iji is available for a second tier even after a previous purchase', () => {
  const d = moon(),
    p = configure(d, { sources: rack(d).sources.with(1, 'stock') })
  const now = row(p, 'loretta').sheet.frame
  assert.ok(now.collected.has('iji'))
  const next = offers(p, 'loretta', 'veil').find((x) => x.site.id === 'iji').next
  assert.equal(row(next, 'loretta').sheet.frame.weapons.veil.actual, 3)
})

test('suggestions combine free slots for all weapons and never assume a known late item', () => {
  const profile = { accessories: { wolf: { slots: 2, ids: [] } } }
  const suggest = (hero) =>
    suggestKit(attributes(hero, 'wolf', values(11, 13, 18), new Set()), [
      [16, 11, 0],
      [12, 18, 23],
    ])?.map((x) => x.id)
  assert.deepEqual(suggest(profile), ['stargazer', 'radagon-sore'])
  assert.equal(suggest({ ...profile, obtained: { 'radagon-sore': '>wolf' } }), undefined)
  assert.equal(suggest({}), undefined)
})

test('a planned quest pickup needs the encounter first and never applies to its own fight', () => {
  const d = record(place(moon(), 'oneil', 'loretta'), {
    accessories: {
      'site/oneil': { slots: 1, ids: ['prosthesis'] },
      loretta: { slots: 1, ids: ['prosthesis'] },
    },
    obtained: { prosthesis: '<site/oneil' },
  })
  assert.equal(row(d, 'site/oneil').sheet.values[2], 13)
  assert.equal(row(d, 'loretta').sheet.values[2], 13)
  const fixed = reload(record(d, { obtained: { prosthesis: '>site/oneil' } }))
  assert.equal(row(fixed, 'site/oneil').sheet.values[2], 13)
  assert.equal(row(fixed, 'loretta').sheet.values[2], 13)
  // Killing O'Neil is insufficient until Gowry repairs the needle and Millicent receives it.
  const before = inspectPlan(fixed)
  const offer = supplyOffers(
    before,
    results(before).find((b) => b.id === 'loretta'),
  ).find((o) => o.charm === 'prosthesis')
  assert.ok(offer?.next, offer?.reason)
  const completed = reload(offer.next)
  assert.ok(completed.route.includes('repairNeedle') && completed.route.includes('millicent'))
  assert.equal(row(completed, 'loretta').sheet.values[2], 18)
  assert.equal(row(place(fixed, 'oneil', 'wolf'), 'loretta').sheet.values[2], 13)
  assert.equal(
    row(completed, 'loretta').sheet.frame.events.filter((e) => e.source === 'charm/prosthesis').length,
    1,
  )
})
test('pouches are awarded after fights, not before, and exceeding capacity never yields a bonus', () => {
  const d = record(place(moon(), 'iron', 'loretta'), {
    accessories: {
      'site/iron': { slots: 2, ids: ['starscourge', 'radagon-sore'] },
      loretta: { slots: 2, ids: ['starscourge', 'radagon-sore'] },
    },
    obtained: { starscourge: '<site/iron', 'radagon-sore': '<site/iron' },
  })
  assert.equal(row(d, 'site/iron').sheet.values[1], 13)
  assert.equal(row(d, 'loretta').sheet.values[1], 18)
  const changed = place(d, 'iron', 'wolf')
  assert.equal(row(changed, 'loretta').sheet.frame.limit, 1)
  assert.ok(row(changed, 'loretta').issues.some((x) => x.includes('超出槽位')))
})
test('optional battles keep their route gates, transit chain and invalid order diagnostics', () => {
  const early = place(moon(), 'tree-knight', 'wolf')
  assert.ok(book(inspectPlan(early)).invalid.includes('tree-knight'))
  const d = place(setup(initial('supply')), 'godrick', 'wolf')
  assert.equal(rack(d).pins.iron, 'wolf')
  const isolated = place(moon(), 'godrick', 'wolf')
  const plan = inspectPlan(reload(isolated))
  assert.deepEqual([...book(plan).frames.keys()].slice(-3), ['site/iron', 'site/godrick', 'wolf'])
  const bad = inspectPlan({ ...isolated, support: { orders: { wolf: ['godrick', 'iron'] } } })
  assert.ok(book(bad).invalid.includes('godrick'))
  assert.ok(!book(bad).seen.has('godrick'))
})

test('each field encounter can enter the shared route, save and replay in order', () => {
  const sample = initial('many')
  const start = setup({
    ...sample,
    route: [
      'fringeEntry',
      ...sample.route.flatMap(key => key === 'cliff' ? [key, 'oldAltusSeal', 'shadowDuelist'] : [key]),
      'maliketh',
    ],
  })
  const d = configure(start, {
    goals: {},
    preference: { ...rack(start).preference, night: true, excluded: [] },
  })
  const view = inspectPlan(d)
  for (const site of fieldBattles) {
    const host = d.route.find((k) => allowedAt(view, site.id, k))
    assert.ok(host, site.id)
    const v = inspectPlan(reload(place(d, site.id, host)))
    const frames = [...book(v).frames.keys()]
    const i = frames.indexOf('site/' + site.id)
    assert.ok(i >= 0 && i < frames.indexOf(host), site.id)
    if (site.requires)
      assert.ok(
        book(v)
          .frames.get('site/' + site.id)
          .collected.has(site.requires),
        site.id,
      )
  }
})

test('ten partial deposits share their parent claim with auto-gather and survive a round trip', () => {
  assert.equal(Object.keys(veins).length, 10)
  for (const [id, keys] of Object.entries(veins)) {
    const s = byId.get(id)
    assert.equal(yieldCount(s, [id]), 0)
    assert.equal(yieldCount(s, keys), 0)
    assert.equal(yieldCount(s, [keys[0]]), s.qty - 1)
  }
  const d = setup({ ...initial('fresh'), route: ['loretta'] })
  const r = rack(d)
  const extra = assign(enlist(d, { id: 'uchi', name: '打刀', recipe: 'uchi' }), 'loretta', 'uchi', 3)
  const plan = reload(
    configure(extra, {
      flask: { ...r.flask, tunnel: true },
      gather: { 'limgrave-tunnels': 'loretta' },
      preference: { ...r.preference, excluded: veins['limgrave-tunnels'].slice(0, 3) },
    }),
  )
  const frame = row(plan, 'loretta').sheet.frame
  assert.equal(frame.weapons.uchi.gap.need, 7)
  assert.equal(frame.events.filter((e) => e.source === 'limgrave-tunnels').length, 1)
  const anvil = offers(plan, 'loretta', 'uchi').find((s) => s.site.id === 'elleh-anvil')
  assert.equal(row(anvil.next, 'loretta').sheet.frame.weapons.uchi.gap.need, 6)
})
test('a full flask route reaches both caps, and rewinding removes later pickups', () => {
  const sample = initial('many')
  const d = setup({ ...sample, base: freshStart, route: ['left', 'right', ...sample.route] })
  const saved = reload(
    configure(d, { goals: {}, flask: { ...rack(d).flask, pickups: stops.map((s) => s.id) } }),
  )
  const line = book(inspectPlan(saved)).timeline
  assert.equal(line.at(-1).flask.charges, 14)
  assert.equal(line.at(-1).flask.potency, 12)
  assert.equal(line.flatMap((s) => s.picked).length, stops.length)
  assert.equal(line[0].flask.charges, 4)
  assert.equal(line[0].flask.potency, 0)
})
test('capital pickups can be moved before the ash transition but cannot be taken afterwards', () => {
  const sample = initial('many')
  const d = setup({ ...sample, route: [...sample.route, 'maliketh', 'gideon'] })
  const owned = (k) =>
    book(inspectPlan(configure(d, { goals: {}, gather: { 'capital-east': k } }))).seen.has(
      'capital-east',
    )
  assert.equal(owned('wolf'), false)
  assert.equal(owned('maliketh'), true)
  assert.equal(owned('gideon'), false)
})

test('Haligtree stone is scheduled after both gatekeepers and never credited to either', () => {
  const d = setup(initial('many'))
  const path = place(
    configure(d, { goals: {}, gather: { 'halig-ancient': 'giant' } }),
    'tree-knight',
    'giant',
  )
  const short = inspectPlan(reload(path))
  assert.ok(!book(short).frames.get('site/tree-knight').collected.has('halig-ancient'))
  assert.ok(!book(short).frames.get('giant').collected.has('halig-ancient'))
  const ready = approach(configure(d, { goals: {}, gather: { 'halig-ancient': 'giant' } }), 'giant', [
    'tree-knight',
  ])
  assert.ok(ready?.path.includes('ordina'))
  const v = inspectPlan(reload(ready.next))
  assert.ok(!book(v).frames.get('tree-knight').collected.has('halig-ancient'))
  assert.ok(book(v).frames.get('giant').collected.has('halig-ancient'))
  const lost = inspectPlan(place(path, 'niall'))
  assert.ok(!book(lost).seen.has('halig-ancient'))
})

test('Iji limits are shared and a pickup supplements sold-out stock', () => {
  let d = setup({ ...initial('fresh'), route: ['loretta', 'academyKey', 'wolf'] })
  for (let i = 1; i <= 4; i++) {
    const id = 'custom-' + i
    d = assign(
      enlist(d, { id, name: '试验武器' + i, custom: true, recipe: 'veil', minimum: [1, 1, 1, 0, 0] }),
      i === 4 ? 'wolf' : 'loretta',
      id,
      4,
    )
  }
  d = configure(d, { sources: Array(4).fill('shop').concat(Array(6).fill('field')) })
  const before = row(d, 'wolf').sheet.frame
  assert.equal(before.weapons['custom-4'].actual, 2)
  assert.match(before.weapons['custom-4'].issues.join(''), /售罄/)
  assert.deepEqual(before.ijiRemaining, [Infinity, Infinity, 0, 0])
  const choice = offers(d, 'wolf', 'custom-4')
  assert.match(choice.find((o) => o.site.id === 'iji').reason, /售罄/)
  const extra = reload(choice.find((o) => o.site.id === 'manor-wall').next)
  assert.equal(row(extra, 'loretta').sheet.frame.weapons['custom-3'].actual, 4)
  assert.equal(row(extra, 'wolf').sheet.frame.weapons['custom-4'].actual, 3)
  const final = reload(offers(extra, 'wolf', 'custom-4').find((o) => o.site.id === 'lucaria-vein').next)
  assert.equal(row(final, 'wolf').sheet.frame.weapons['custom-4'].actual, 4)
  assert.equal(row(place(final, 'iron', 'wolf'), 'wolf').sheet.frame.ijiRemaining[3], 0)
})
test('both fallingstar beasts grant normal and somber drops once, after their own fight', () => {
  const start = setup({
    ...initial('fresh'),
    route: ['left', 'right', 'lift', 'loretta', 'academyKey', 'wolf'],
  })
  for (const [id, t] of [
    ['altus-beast', 5],
    ['sellia-beast', 6],
  ]) {
    const d = reload(place(start, id, 'loretta'))
    const frames = book(inspectPlan(d)).frames
    assert.equal(frames.get('site/' + id).rare[t - 1], 0)
    assert.equal(frames.get('loretta').rare[t - 1], 1)
    assert.equal(frames.get('wolf').rare[t - 1], 1)
    assert.equal(frames.get('wolf').stones[t], 5)
    if (id === 'sellia-beast')
      assert.ok(frames.get('site/' + id).events.some((e) => ['road', 'trap'].includes(e.source)))
  }
})
test('revised mine counts still accept earlier format 5 exclusions', () => {
  const d = moon()
  const reloaded = reload(
    configure(d, { preference: { ...d.prep, excluded: ['gael-yellow#8', 'sealed-yellow#5'] } }),
  )
  for (const [id, qty] of [
    ['gael-yellow', 7],
    ['sealed-yellow', 4],
  ])
    assert.equal(yieldCount(byId.get(id), reloaded.prep.excluded), qty)
})

test('a missing somber six can be filled by the Sellia encounter', () => {
  const d = configure(assign(moon(), 'wolf', 'veil', 6), { stock: [0, 0, 0, 0, 1, 0, 0, 0, 0, 0] })
  const choice = offers(d, 'wolf', 'veil').find((o) => o.site.id === 'sellia-beast')
  assert.ok(choice?.next, choice?.reason)
  assert.equal(choice.site.tier, 6)
  const next = reload(choice.next)
  assert.equal(row(next, 'wolf').sheet.frame.weapons.veil.actual, 6)
  assert.equal(book(inspectPlan(next)).frames.get('site/sellia-beast').rare[5], 0)
})

test('somber bell two opens both tiers after the fight without using Iji stock', () => {
  const start = setup({
    ...initial('fresh'),
    route: ['left', 'right', 'lift', 'loretta', 'academyKey', 'wolf'],
  })
  const id = 'custom-1'
  const weapon = { id, name: '试验武器', custom: true, recipe: 'veil', minimum: [1, 1, 1, 0, 0] }
  const d = configure(assign(enlist(start, weapon), 'wolf', id, 4), {
    stock: [1, 1, 0, 0, 0, 0, 0, 0, 0, 0],
    sources: Array(10).fill('stock'),
  })
  const option = offers(d, 'wolf', id).find((o) => o.site.id === 'somber-bell-2')
  assert.ok(option?.next, option?.reason)
  const result = reload(option.next)
  const frames = book(inspectPlan(result)).frames
  assert.equal(frames.get('site/altus-tunnel').collected.has('somber-bell-2'), false)
  const wolf = frames.get('wolf')
  assert.equal(wolf.collected.has('somber-bell-2'), true)
  assert.equal(wolf.weapons[id].actual, 4)
  assert.equal(wolf.ijiRemaining[2], 3)
  assert.equal(wolf.ijiRemaining[3], 3)
})
