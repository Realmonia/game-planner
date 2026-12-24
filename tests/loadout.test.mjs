import { attributes, suggestKit } from '../src/planning/attributes.ts'
import assert from 'node:assert/strict'
import test from 'node:test'
import { makePlan, readPlan, loadPlan } from '../src/storage/plans.ts'
import { snapshot, freshStart } from '../src/games/elden-ring/progress.ts'
import { newPrep } from '../src/games/elden-ring/preparation.ts'
import { setup, assign, configure, enlist, rack, setGrip, forStorage } from '../src/planning/arsenal.ts'
import { record, results } from '../src/planning/readiness.ts'
import { book } from '../src/planning/ledger.ts'
import { initial, inspectPlan } from '../src/planning/plan.ts'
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
  const d = record(moon(), {
    panels: { loretta: values(12), wolf: values(null, 18) },
    accessories: {
      loretta: { slots: 2, ids: ['prosthesis', 'stargazer'] },
      wolf: { slots: 1, ids: ['stargazer'] },
    },
    obtained: { prosthesis: '<loretta', stargazer: '>loretta' },
  })
  assert.deepEqual(row(d, 'loretta').issues, ['智力缺 5', '观星少女的传说尚未取得'])
  assert.deepEqual(row(d, 'wolf').issues, [])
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
  assert.deepEqual(row(reload(d), 'wolf').sheet.frame.weapons['custom-1'].issues, [])
})
function offers(d, id, weapon) {
  const v = inspectPlan(d),
    a = results(v).find((x) => x.id === id)
  return stoneOptions(v, a, weapon, a.sheet.frame.weapons[weapon].gap)
}
test('one extra somber [5] resolves competition without stealing a weapon or duplicating pickup', () => {
  const d = setup(initial('gear'), 'arsenal')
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
  assert.ok(offers(early, 'wolf', 'veil').every((x) => !x.next && x.reason.includes('先完成')))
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
