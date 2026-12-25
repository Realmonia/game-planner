import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { base6Keys, engine, expandLegacy, freshStart, rules } from '../src/games/elden-ring/progress.ts'
import { makePlan, readPlan, loadPlan } from '../src/storage/plans.ts'
import { currentSignature, openJourney } from '../src/journey/files.ts'
import { npcAdditions, npcSourceNotes } from '../src/games/elden-ring/npcReview.ts'
import { checkRegression } from '../src/games/elden-ring/npcCasting.ts'
import { choices, equipment, emptyOutfit, pickupIssue } from '../src/games/elden-ring/equipment.ts'
import { by, blank, project, restore } from '../src/journey/model.ts'
import { emptyIntent, derive } from '../src/journey/goals.ts'
import { createEngine } from '../src/core/progression.ts'

test('mandatory exclusions prune only incompatible alternatives, retaining ordered and counted choices', () => {
  const e = createEngine({
    live: { before: ['dead'] },
    dead: { before: ['live'] },
    bell: { needs: ['dead'] },
    early: { before: ['dead'] },
    sale: { via: ['live', 'bell'] },
    conflict: { needs: ['dead', 'sale'] },
    any: { oneOf: ['live', 'bell'] },
    two: { count: { min: 2, of: ['live', 'early', 'bell'] } },
  })
  const base = Object.fromEntries(e.keys.map((k) => [k, false]))
  assert.equal(e.solve(base, ['conflict'], new Set(['bell'])), null)
  for (const goals of [
    ['dead', 'any'],
    ['dead', 'sale'],
    ['dead', 'two'],
    ['conflict', 'early'],
  ]) {
    const path = e.solve(base, goals)
    assert.ok(path.includes('bell') && !path.includes('live'))
    if (path.includes('early')) assert.ok(path.indexOf('early') < path.indexOf('dead'))
    path.reduce(e.apply, base)
  }
  assert.deepEqual(e.solve(base, ['sale'], new Set(['dead'])), ['live', 'sale'])
})

function route(goals, excluded = [], base = freshStart) {
  const path = engine.solve(base, goals, new Set(excluded))
  assert.ok(path, goals.join(','))
  const result = path.reduce(engine.apply, base)
  for (const key of goals) assert.equal(engine.value(result, key), true, key)
  for (const key of excluded) assert.ok(!path.includes(key), key)
  return path
}
const state = (...goals) => route(goals).reduce(engine.apply, freshStart)
const after = (s, ...goals) => route(goals, [], s).reduce(engine.apply, s)
function locked(s, ...goals) {
  for (const goal of goals) {
    assert.equal(engine.gate(s, goal), false, goal)
    assert.equal(engine.solve(s, [goal]), null, goal)
  }
}
function pickup(s, id, ready) {
  const path = choices(equipment.find((x) => x.id === id))[0]
  assert.equal(pickupIssue(path, true, s, new Set()), ready ? '' : '进度未到', id)
}

test('42 named NPC witnesses have an independent negative case and a cited review row', () => {
  const review = readFileSync(new URL('../docs/p4/npc-review.md', import.meta.url), 'utf8')
  const checks = readFileSync(new URL('../scripts/check-story.mjs', import.meta.url), 'utf8')
  const names = checks
    .split('const people = ')[1]
    .split('const passages')[0]
    .trim()
    .slice(1, -1)
    .split('\n')
    .map((s) => s.split('|')[0])
  const rows = review
    .split('\n')
    .filter((s) => /^\| \d+ \|/.test(s))
    .map((s) => s.split('|').map((x) => x.trim()))
  assert.equal(rows.length, 42)
  assert.deepEqual(
    rows.map((r) => r[2]),
    names,
  )
  for (const [, , name, witness, block, evidence, conclusion] of rows) {
    assert.match(evidence, /\]\(https:\/\//, name)
    assert.ok(conclusion?.length > 8, name)
    assert.ok(rules[witness] && rules[block], name)
    assert.ok(route([witness]).includes(block), name)
    assert.equal(engine.solve(freshStart, [witness], new Set([block])), null, name)
  }
  for (const key of npcAdditions) assert.ok(checks.includes(key), key)
  for (const id of Object.keys(npcSourceNotes)) {
    const [item, n] = id.split('/')
    assert.equal(choices(equipment.find((x) => x.id === item))[n].note, npcSourceNotes[id], id)
  }
})

test('Fia can change her answer and skip the dagger after ignition, but early death is permanent', () => {
  const first = route(['fiaRefuse'], ['forge', 'rogier', 'twin'])
  assert.ok(first.includes('dagger'))
  const refused = first.reduce(engine.apply, freshStart)
  assert.equal(engine.gate(refused, 'fiaEmbrace'), true)
  assert.equal(engine.gate(refused, 'fiaHug'), false)
  const friendly = after(refused, 'fiaEmbrace', 'cursemark')
  assert.equal(engine.gate(friendly, 'lichdragon'), false)
  assert.equal(engine.gate(friendly, 'fiaHug'), true)
  assert.ok(after(friendly, 'runeDusk').lichdragon)
  const late = route(['runeDusk'], ['dagger', 'rogier', 'dArmor', 'twin'])
  assert.ok(late.indexOf('forge') < late.indexOf('fiaMove'))
  locked(after(refused, 'fiaKill', 'miriel'), 'fiaHug', 'lichdragon', 'endDusk')
})

test('the twins have two distinct sword routes and D’s bell bearing preserves only his stock', () => {
  const dead = state('killD')
  locked(dead, 'dagger', 'dShop', 'dBrother')
  const second = after(dead, 'twinSword', 'dStock')
  assert.ok(second.dBell && second.dRevenge && !second.runeDusk)
  pickup(second, '001FE410', true)
  const normal = after(state('dagger'), 'twinSword')
  assert.ok(normal.dBrother && normal.runeDusk && !normal.dRevenge)
  locked(normal, 'dRevenge')
})

test('Jarburg can be independent, or require both parties and the poacher refresh after relocation', () => {
  const alone = route(['jarBairn'], ['diallos', 'jarAttack', 'jarFarewell'])
  assert.ok(alone.includes('alexDuel'))
  const early = after(state('diallosKill'), 'diallosLoot', 'jarBairn')
  pickup(early, '0131F050', true)
  pickup(early, '1009EEF8', true)
  locked(early, 'jarFarewell')
  for (const [required, omitted] of [
    ['rileigh', 'rykard'],
    ['rykard', 'rileigh'],
  ]) {
    const moved = route(['diallos'], [omitted]).reduce(engine.apply, freshStart)
    assert.ok(moved[required] && moved.diallosManor)
    const s = after(moved, 'jarTalk', 'alexDuel')
    assert.equal(engine.gate(s, 'jarBairn'), false)
    const path = route(['jarBairn'], [], s)
    assert.deepEqual(path, ['jarAttack', 'jarFarewell', 'jarBairn'])
    locked(s, 'diallosKill')
  }
  locked(state('jarKill', 'miriel'), 'jarBairn', 'jarAttack')
})

test('Gostoc’s ordinary inventory has two live windows, or a bell bearing without the rare stone', () => {
  for (const entrance of ['gostocGate', 'darkRoom']) {
    const s = state(entrance)
    assert.equal(engine.gate(s, 'gostocShop'), true)
    pickup(after(s, 'gostocStock'), '01C9C380', true)
  }
  const breakInTrade = state('godrick')
  locked(breakInTrade, 'gostocShop')
  const alive = route(['gostocStock'], ['killGostoc', 'kenneth'], breakInTrade)
  assert.ok(alive.includes('gostocThrone'))
  const dead = after(breakInTrade, 'killGostoc', 'miriel', 'throne')
  locked(dead, 'gostocShop', 'gostocThrone')
  pickup(dead, '01C9C380', false)
  const shop = after(dead, 'gostocStock')
  assert.ok(shop.gostocBell && shop.throne)
  pickup(shop, '01C9C380', true)
})

test('opening a shop is not an advance purchase after relocation or death', () => {
  for (const [opened, closed, purchase, recovery] of [
    ['gostocShop', 'killGostoc', 'gostocStock', 'gostocBell'],
    ['pidiaShop', 'delivered', 'pidiaStock', 'pidiaBell'],
    ['selShop', 'delivered', 'selStock', 'selBell'],
    ['dShop', 'dagger', 'dStock', 'dBell'],
  ]) {
    const live = state(opened)
    assert.equal(engine.gate(live, purchase), true)
    const missed = after(live, closed)
    assert.equal(engine.gate(missed, purchase), false)
    assert.ok(route([purchase], [], missed).includes(recovery))
    assert.equal(engine.solve(missed, [purchase], new Set([recovery])), null)
    assert.ok(after(engine.apply(live, purchase), closed)[purchase])
  }
  const away = after(state('gostocShop'), 'godrick')
  assert.equal(engine.gate(away, 'gostocStock'), false)
  assert.ok(route(['gostocStock'], ['killGostoc'], away).includes('gostocThrone'))
})

test('Pidia and Seluvis retain ordinary stock via bells, but only the correct puppet survives', () => {
  for (const option of ['discardPotion', 'potionNepheli', 'potionDung', null]) {
    const p = option ? state(option) : freshStart
    const s = after(p, 'delivered')
    locked(s, 'selShop', 'pidiaShop', 'charm', 'puppets')
    const nepheli = option === 'potionNepheli'
    locked(s, nepheli ? 'pidiaDolores' : 'pidiaNepheli')
    const loot = after(s, nepheli ? 'pidiaNepheli' : 'pidiaDolores', 'pidiaStock', 'selStock')
    assert.ok(loot.pidiaBell && loot.selBell)
    pickup(loot, '00D662D0', true)
    pickup(loot, '400010CD', true)
    if (nepheli) locked(loot, 'throne')
    if (option === 'potionDung') locked(loot, 'runeCurse')
  }
  const dung = state('potionDung')
  assert.ok(after(dung, 'dungArmorNow', 'gavel', 'dungPuppet').puppets)
  const shop = after(dung, 'puppets', 'delivered')
  assert.ok(after(shop, 'dungPuppet').dungPuppet)
  locked(shop, 'dungArmorNow', 'gavel')
})

test('hostile living NPCs require a new absolution, which cannot undo death or a signed allegiance', () => {
  for (const [trigger, blocked, release, prep] of [
    ['amberBetrayal', 'delivered', 'ranniAbsolve', 'knife'],
    ['sellenHostile', 'sellenStudy', 'sellenAbsolve', 'pumpkin'],
  ]) {
    const s = state('miriel', trigger, prep)
    assert.equal(engine.gate(s, blocked), false)
    assert.equal(engine.solve(s, [blocked], new Set([release])), null)
    assert.deepEqual(route([blocked], [], s), [release, blocked])
    if (trigger === 'amberBetrayal') {
      const restored = after(s, 'sword')
      locked(restored, 'pidiaShop')
      assert.ok(restored.ranniAbsolve && restored.charm)
    }
  }
  locked(state('aid-jerren', 'miriel'), 'aid-sellen')
  const normal = route(['sword'], ['amberBetrayal', 'ranniAbsolve'])
  assert.ok(normal.includes('delivered'))
})

test('Law of Regression needs temporary INT, available FP, memorization and a seal in the same visit', () => {
  const setup = Object.freeze({
    intelligence: 21,
    temporaryIntelligence: 16,
    fp: 55,
    memorized: true,
    seal: true,
  })
  assert.deepEqual(checkRegression(setup), { ready: true, missing: [], intelligence: 37 })
  for (const patch of [
    { intelligence: 20 },
    { temporaryIntelligence: 15 },
    { fp: 54 },
    { seal: false },
    { memorized: false },
    { fp: NaN },
    { intelligence: Infinity },
    { temporaryIntelligence: -1 },
  ]) {
    const r = checkRegression({ ...setup, ...patch })
    assert.ok(!r.ready && r.missing.length, JSON.stringify(patch))
  }
  const early = state('corhynDeath')
  locked(early, 'mask', 'lawCorhyn', 'immutableShield')
  const gold = after(early, 'runeOrder')
  assert.ok(gold.maskAlone && gold.lawMiriel && gold.smithRetort && !gold.maskSnow)
  const learned = state('lawCorhyn', 'corhynCity')
  assert.equal(engine.gate(learned, 'regression'), false)
  assert.equal(engine.gate(learned, 'immutableShield'), false)
  const ready = after(learned, 'smithRetort')
  assert.equal(engine.gate(ready, 'regression'), true)
  assert.ok(after(ready, 'immutableShield').regression)
  locked(after(ready, 'forge'), 'regression')
})

test('late items, death, and transferred stock use the same gates as equipment planning', () => {
  for (const [before, gate, item] of [
    ['rold', 'yuraSword', '00897B50'],
    ['killYura', 'yuraArt', '800027D8'],
    ['killEdgar', 'edgarLoot', '01131DB0'],
    ['patchesKill', 'patchesStock', '000F9060'],
    ['rykard', 'bernahlStock', '80002774'],
    ['gowryShop', 'pestThreads', '40001C20'],
  ]) {
    const s = state(before)
    pickup(s, item, false)
    pickup(after(s, gate), item, true)
    assert.ok(by[gate].parents.length)
  }
  locked(state('frenzy'), 'shabriri')
  locked(state('killBoggart'), 'meetBoggart', 'moatCurse')
  const request = {
    ...emptyIntent(),
    targets: ['killGostoc', 'gostocStock'].map((key) => ({ key, mode: 'must' })),
  }
  const plan = derive(
    blank(),
    { ...request, targets: [...request.targets, { key: 'gostocShop', mode: 'exclude' }] },
    [],
  )
  assert.ok(plan.plan, plan.warning)
  const replay = project(restore(JSON.parse(JSON.stringify(plan.plan))))
  assert.ok(
    replay.seq.indexOf('killGostoc') < replay.seq.indexOf('gostocBell') &&
      replay.seq.includes('gostocStock'),
  )
})

test('legacy prefixes only acquire new prerequisites and respect explicit exclusions', () => {
  const order = route(['dagger', 'runeDusk', 'jarFarewell'])
  const old = order.filter((k) => !npcAdditions.includes(k))
  const expanded = expandLegacy(freshStart, old)
  assert.deepEqual(
    expanded.filter((k) => !npcAdditions.includes(k)),
    old,
  )
  const s = expanded.reduce(engine.apply, freshStart)
  assert.ok(s.fiaEmbrace && s.jarAttack && s.diallosManor)
  assert.deepEqual(expandLegacy(freshStart, old, ['fiaEmbrace']), old)
  const draft = { base: freshStart, route: old, avoid: false, blade: false, excluded: [] }
  const source = makePlan(draft, ['runeDusk', 'jarFarewell'], 'old NPC plan', true)
  const start = Object.fromEntries(base6Keys.map((k) => [k, false]))
  const migrated = readPlan(JSON.stringify({ ...source, pack: 'base-6', start }))
  assert.deepEqual(migrated.start, freshStart)
  assert.deepEqual(loadPlan(migrated, freshStart).route, expanded)
  assert.ok(npcAdditions.filter((k) => rules[k].oneOf).every((k) => !expanded.includes(k)))
})

test('base-6 outfit imports insert the purchase before a later shop closure, preserving early trade', () => {
  const outfit = { ...emptyOutfit(), obtain: ['01C9C380'] }
  const request = {
    ...emptyIntent(),
    outfit,
    targets: [
      { key: 'godrick', mode: 'must' },
      { key: 'gostocShop', mode: 'must' },
    ],
  }
  const { plan, warning } = derive(blank(), request, [])
  assert.ok(plan, warning)
  const file = JSON.parse(currentSignature(plan, project(plan)))
  const old = {
    ...file,
    id: 'gostoc-6',
    pack: 'base-6',
    route: ['iron', 'darkRoom', 'gostocShop', 'godrick'],
    goals: ['gostocShop', 'godrick'],
  }
  const migrated = openJourney(readPlan(JSON.stringify(old)))
  assert.deepEqual(migrated.order, ['iron', 'darkRoom', 'gostocShop', 'gostocStock', 'godrick'])
  assert.deepEqual(project(migrated).seq, migrated.order)
})
