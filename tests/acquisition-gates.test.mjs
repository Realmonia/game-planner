import assert from 'node:assert/strict'
import test from 'node:test'
import { engine, freshStart, keys, legacyKeys, rules } from '../src/games/elden-ring/progress.ts'
import { deathroots } from '../src/games/elden-ring/supplement.ts'
import {
  choices,
  equipment,
  pickupIssue,
  changeSlot,
  emptyOutfit,
} from '../src/games/elden-ring/equipment.ts'
import { initial } from './fixtures/legacyJourney.mjs'
import { blank, project, restore, by } from '../src/journey/model.ts'
import { legacyIntent, derive, emptyIntent } from '../src/journey/goals.ts'
import { makePlan, readPlan, loadPlan } from '../src/storage/plans.ts'
import { sites } from '../src/games/elden-ring/sources.ts'
import { createEngine } from '../src/core/progression.ts'

const solve = (goals, bans = []) => engine.solve(freshStart, goals, new Set(bans))
const state = (order) => order.reduce(engine.apply, freshStart)
const item = (name) => equipment.find((x) => x.name === name)
const source = (name, n = 0) => choices(item(name))[n]
test('a real gate is enforced on both sides of every newly modelled encounter or hand-in', () => {
  for (const [name, key] of [
    ['颜面盾', 'doublePumpkin'],
    ['鹰纹木盾', 'stormArmory'],
    ['狩猎神祇圣印记', 'stormCellar'],
    ['诺克斯镜面盔', 'cliffSeal'],
    ['罗泽司的斧', 'knifeSeal'],
    ['钉墙盾', 'elevatorJar'],
    ['胁差', 'prisonCave'],
    ['枷锁盾', 'prisonCave'],
    ['托莉娜剑', 'trinaSeal'],
    ['黄金戟', 'treeSentinel'],
    ['猎犬长牙', 'darriwil'],
    ['黑刀', 'saintKnife'],
    ['金色粪金龟', 'rotPair'],
    ['遗迹大剑', 'redDuo'],
    ['魔力对蝎', 'charm'],
    ['蛇骨刀', 'rileigh'],
    ['黄金律法大剑', 'crusader'],
    ['观星少女的传说', 'cursemark'],
    ['义手剑士的传说', 'millicent'],
    ['罗杰尔刺剑', 'rogierRapier'],
    ['尸山血海', 'rold'],
    ['众武护符', 'spearGift'],
    ['龙飨印记', 'fringeKnight'],
    ['名刀月隐', 'veil'],
    ['卡利亚权杖', 'enia-queen'],
    ['黑焰庇佑', 'gideonTree'],
  ]) {
    const path = source(name)
    assert.equal(path.gate, key, name)
    const order = solve([key])
    const seen = new Set(path.boss ? [path.boss] : [])
    assert.ok(pickupIssue(path, true, state(order.slice(0, -1)), seen), name)
    assert.equal(pickupIssue(path, true, state(order), seen), '', name)
  }
})
test('Royal Capital, palace and isolated platforms have distinct gate witnesses', () => {
  const capital = solve(['capital'])
  assert.equal(solve(['capital'], ['audience']), null)
  assert.equal(solve(['audience'], rules.capital.count.of), null)
  assert.ok(
    capital.indexOf('hold') < capital.indexOf('audience') &&
      capital.indexOf('audience') < capital.indexOf('capital'),
  )
  for (const name of ['珍珠龙徽护符', '斑斓项链']) {
    const s = state(solve([source(name).gate], ['radahn', 'forge']))
    assert.ok(!s.forge && !s.nokron)
  }
  for (const entry of ['medal', 'snowPortal']) {
    const plan = solve(
      ['white-mask', 'blood-lord'],
      ['radahn', entry === 'medal' ? 'snowPortal' : 'medal'],
    )
    assert.ok(plan.includes(entry))
    assert.ok(plan.indexOf('white-mask') < plan.indexOf('blood-lord'))
  }
  assert.equal(solve(['capital'], ['sentinel', 'radahn']), null)
  assert.ok(solve(['deepAccess'], ['radahn']).includes('sewerPass'))
  assert.equal(engine.gate(state(solve(['blood-lord'])), 'white-mask'), false)
  assert.ok(solve(['ryaRide', 'rykard']).includes('ryaNecklace'))
})
test('nine deathroots count distinct encounters and hostility interrupts the reward ladder', () => {
  for (const id of deathroots) {
    assert.equal(solve(['gurranq'], [id]), null)
    const order = solve(['rootGift8'], [id])
    assert.equal(order.filter((k) => deathroots.includes(k)).length, 8)
  }
  const order = solve(['gurranq'])
  assert.equal(order.filter((k) => deathroots.includes(k)).length, 9)
  assert.ok(
    order.indexOf('rootGift4') < order.indexOf('quellBeast') &&
      order.indexOf('quellBeast') < order.indexOf('rootGift5'),
  )
  assert.equal(source('爪痕圣印记').gate, 'rootGift1')
  assert.equal(source('兽爪大锤').gate, 'rootGift7')
  assert.equal(sites.find((s) => s.id === 'ancient-1').gate, 'gurranq')
  assert.equal(solve(['rootGift5'], ['quellBeast']), null)
})
test('prayerbooks and scrolls bind once, known deadlines cannot be bypassed by confirmation', () => {
  for (const book of [
    'academyScroll',
    'royalScroll',
    'conspectus',
    'monk',
    'giantBook',
    'godskin',
    'fingers',
    'assassinBook',
    'law',
    'cult',
    'ancient',
  ]) {
    const teachers = keys.filter((k) => rules[k].needs?.includes(book))
    assert.ok(teachers.length >= 2, book)
    for (const a of teachers)
      for (const b of teachers.filter((x) => x !== a)) {
        assert.equal(solve([a, b]), null, a + b)
        assert.ok(by[a].parents.includes(book))
      }
  }
  const after = state(solve(['delivered']))
  assert.equal(engine.gate(after, 'selShop'), false)
  assert.equal(engine.solve(after, ['charm']), null)
  for (const path of choices(item('辉石迅魔砾'))) assert.ok(path.gate.startsWith('academyScroll'))
  assert.ok(solve(['charm', 'sword']).includes('puppets'))
  assert.equal(solve(['potionDung', 'discardPotion']), null)
  assert.equal(solve(['killYura', 'ravenmount']), null)
  assert.ok(
    solve(['latenna', 'solHalf']).indexOf('latenna') < solve(['latenna', 'solHalf']).indexOf('solHalf'),
  )
  assert.equal(engine.solve(state(solve(['solHalf'])), ['latenna']), null)
  assert.equal(solve(['hyetta'], ['grapesCastle']), null)
})
test('an outfit alone inserts real actions ahead of the visit, then survives a reload', () => {
  const outfit = changeSlot(emptyOutfit(), 'right', item('黄金戟'))
  const request = { ...emptyIntent(), outfit }
  const { plan } = derive(blank(), request, [])
  const j = project(restore(JSON.parse(JSON.stringify(plan))))
  assert.deepEqual(j.seq, ['treeSentinel'])
  assert.deepEqual(
    j.items.map((v) => v.id),
    ['treeSentinel', 'gear-' + source('黄金戟').id],
  )
  assert.ok(
    !derive(blank(), { ...request, targets: [{ key: 'treeSentinel', mode: 'exclude' }] }, []).plan,
  )
})
test('base-4 saves gain only new preconditions and keep old actions, exclusions and checks', () => {
  const intent = {
    ...emptyIntent(),
    targets: [
      { key: 'mend', mode: 'must' },
      { key: 'charm', mode: 'must' },
      { key: 'sword', mode: 'must' },
    ],
  }
  const { plan } = derive(blank(), intent, [])
  const prior = plan.order.filter((k) => legacyKeys.includes(k))
  const restored = restore({ ...plan, order: prior, checked: ['queen'] })
  assert.deepEqual(
    restored.order.filter((k) => legacyKeys.includes(k)),
    prior,
  )
  assert.deepEqual(restored.checked, ['queen'])
  assert.ok(restored.order.includes('audience') && restored.order.includes('puppets'))
  const goals = intent.targets.map((x) => x.key)
  const old = makePlan(
    { base: freshStart, route: prior, excluded: [], avoid: false, blade: false },
    goals,
    'old',
    true,
  )
  const parsed = readPlan(
    JSON.stringify({
      ...old,
      pack: 'base-4',
      start: Object.fromEntries(legacyKeys.map((k) => [k, false])),
    }),
  )
  assert.equal(parsed.pack, 'base-7')
  const loaded = loadPlan(parsed, freshStart)
  assert.deepEqual(
    loaded.route.filter((k) => legacyKeys.includes(k)),
    prior,
  )
  assert.equal(loaded.base.audience, false)
  assert.throws(() => loadPlan({ ...parsed, route: prior }, freshStart))
})
test('a transitive AND deadline is impossible but an expiring OR path is replaceable', () => {
  const e = createEngine({
    a: {},
    b: { needs: ['a'] },
    c: {},
    d: { needs: ['b'], before: ['a'] },
    e: { via: ['b', 'c'], before: ['a'] },
  })
  const start = { a: false, b: false, c: false, d: false, e: false }
  assert.equal(e.solve(start, ['d']), null)
  assert.deepEqual(e.solve(start, ['e']), ['c', 'e'])
})

test('Moonveil and Ranni remain feasible without Morne, Edgar or Smarag, including the checklist', () => {
  const absent = ['morne', 'edgar', 'smarag']
  const targets = [...legacyIntent.targets, ...absent.map((key) => ({ key, mode: 'exclude' }))]
  for (const p of [
    initial,
    derive(blank(), legacyIntent, []).plan,
    derive(blank(), { ...legacyIntent, targets }, []).plan,
  ]) {
    const j = project(p)
    for (const id of ['veil', 'sword', 'mend', 'academyKey']) assert.ok(j.seq.includes(id), id)
    for (const id of absent) {
      assert.ok(!j.seq.includes(id), id)
      assert.ok(!j.items.some((t) => t.id === id), id)
      assert.ok(!j.battles.some((b) => (b.source?.id ?? b.id) === id), id)
    }
  }
  assert.ok(solve(['hyetta']).includes('edgar'))
  assert.ok(solve(['edgar']).includes('morne'))
  const early = solve(['hyetta'], ['morne'])
  assert.ok(early.includes('killEdgar') && !early.includes('edgar'))
  assert.equal(solve(['hyetta'], ['morne', 'killEdgar']), null)
  assert.equal(source('史玛拉格的辉石').gate, 'smarag')
})
