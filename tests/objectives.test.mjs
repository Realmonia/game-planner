import test from 'node:test'
import assert from 'node:assert/strict'
import {
  achievementBosses,
  battleName,
  itemCategories,
  itemCategory,
  objectives,
  questOutcomes,
  questItems,
} from '../src/games/elden-ring/objectives.ts'
import { keys, routeBattles, rules, steps } from '../src/games/elden-ring/progress.ts'
import {
  equipment,
  emptyOutfit,
  togglePickup,
  changeSlot,
  validOutfit,
  acquisitions,
  inspectOutfit,
  itemsById,
} from '../src/games/elden-ring/equipment.ts'
import { emptyIntent, derive, readIdea, upsert } from '../src/journey/goals.ts'
import { routeChoices } from '../src/journey/routeChoices.ts'
import { compromises } from '../src/journey/preferences.ts'
import { by, blank, project, restore } from '../src/journey/model.ts'
import { fileSettings, openJourney } from '../src/journey/files.ts'
import { forStorage } from '../src/planning/arsenal.ts'
import { readPlan, makePlan } from '../src/storage/plans.ts'
import { graphChange } from '../src/journey/graphActions.ts'

function build(i) {
  const { plan, warning } = derive(blank(), i, [])
  assert.ok(plan, warning)
  const j = project(plan)
  const file = {
    ...makePlan(forStorage(j.v.d, []), j.v.d.goals, '新周目', true),
    journey: fileSettings(plan, j),
  }
  const loaded = openJourney(readPlan(JSON.stringify(file)))
  assert.deepEqual(
    project(loaded).items.map((a) => a.id),
    j.items.map((a) => a.id),
  )
  return { plan: loaded, j }
}
test('categories use the full catalog, battle names and complete quest outcomes', () => {
  assert.deepEqual(
    objectives.结局,
    keys.filter((k) => rules[k].terminal),
  )
  assert.deepEqual(objectives.战斗, routeBattles)
  assert.ok(!routeBattles.includes('boc') && routeBattles.includes('coastChiefs'))
  for (const k of routeBattles) assert.doesNotMatch(battleName(k), /取得|获取|领取|拿到/)
  for (const k of objectives.剧情) {
    assert.ok(steps[k])
    assert.match(questOutcomes[k], /支线/)
  }
  for (const k of objectives.关键物品) assert.ok(steps[k] && questItems[k])
  assert.ok(!objectives.剧情.includes('alexDunes'))
  assert.equal(by.alexDunes.short, '在恸哭沙丘回访亚历山大')
  assert.equal(by.alexLava.name, steps.alexLava.name)
  assert.deepEqual([...itemCategories].sort(), ['武器', '盾牌', '防具', '法术', '战灰', '护符'].sort())
  for (const item of equipment) {
    assert.ok(itemCategories.includes(itemCategory(item)))
    const o = togglePickup(undefined, item.id)
    assert.ok(validOutfit(o), item.name)
    assert.equal(acquisitions(o)[0].item.id, item.id)
    assert.deepEqual(o.parts, {})
    assert.equal(acquisitions(togglePickup(o, item.id)).length, 0)
  }
})
test('catalog pickup is independent of wearing, keeps sources and round trips with no progress goals', () => {
  const id = '01136BD0'
  const pickup = togglePickup(emptyOutfit(), id)
  assert.ok(!validOutfit({ ...pickup, obtain: [id, id] }))
  assert.ok(!validOutfit({ ...pickup, obtain: ['missing'] }))
  assert.deepEqual(inspectOutfit(pickup, []), inspectOutfit(emptyOutfit(), []))
  const worn = changeSlot(pickup, 'right', itemsById.get(id))
  assert.equal(acquisitions(worn).length, 1)
  assert.equal(acquisitions(changeSlot(worn, 'right'))[0].item.id, id)
  assert.equal(acquisitions(togglePickup(worn, id))[0].slot, 'right')
  const { j, plan } = build({ ...emptyIntent(), outfit: pickup })
  assert.deepEqual(plan.intent.outfit.obtain, [id])
  assert.equal(j.seq.length, 0)
  assert.deepEqual(
    j.items.map((t) => t.id),
    ['gear-encounter-bellum', 'gear-01136BD0/0'],
  )
  const ban = derive(blank(), { ...emptyIntent(), outfit: { ...pickup, excluded: [id + '/0'] } }, [])
  assert.match(ban.warning, /全部来源/)
})
test('independent pickup cannot force an earlier outfit deadline and stays visible after reload', () => {
  const i = readIdea('拿尸山血海，通关', emptyIntent()).intent
  const { j, plan } = build({ ...i, outfit: { ...i.outfit, by: 'wolf' } })
  assert.ok(j.idx('wolf') < j.idx('rold'))
  assert.ok(j.items.findIndex((t) => t.id === 'okina') > j.items.findIndex((t) => t.id === 'rold'))
  assert.equal(j.items.filter((t) => t.label.includes('取得 · 尸山血海')).length, 1)
  assert.ok(!plan.workspace.rack.list.some((t) => t.name === '尸山血海'))
  assert.equal(project(restore(JSON.parse(JSON.stringify(plan)))).items.length, j.items.length)
})
test('equipment gate overrides cannot swap different night riders or similarly named armor', () => {
  const paths = (id) => itemsById.get(id).paths
  for (const [id, fight] of [
    ['01136BD0', 'bellum'],
    ['00C65D40', 'weep-night'],
  ]) {
    assert.equal(paths(id)[0].boss, fight)
    assert.equal(paths(id)[0].gate, undefined)
  }
  assert.equal(paths('100B4BCC')[0].gate, 'altus')
  assert.deepEqual(
    paths('100EA72C').map((x) => x.gate),
    ['altus', 'tanithKnight'],
  )
})
test('night preference permits required progress, supply and manual encounters', () => {
  const { intent, errors } = readIdea('目标：击败所有成就 Boss，但避免夜战', emptyIntent())
  assert.deepEqual(errors, [])
  assert.equal(new Set(achievementBosses).size, 30)
  const { j, plan } = build(intent)
  for (const k of achievementBosses) assert.ok(routeBattles.includes(k) && j.idx(k), k)
  assert.ok(!j.seq.includes('nightAccess'))
  assert.equal(j.v.d.rack.preference.night, true)
  assert.deepEqual(compromises(intent, plan, j), [])
  const added = graphChange(plan, j, by.bellum, 'add').plan
  assert.match(compromises(added.intent, added, project(added)).join(), /夜战.*黑夜骑兵.*手排/)
  const bird = build(upsert(intent, 'birdHill', 'must'))
  assert.ok(bird.j.idx('nightAccess') > 0 && bird.j.idx('nightAccess') < bird.j.idx('birdHill'))
  assert.match(compromises(bird.plan.intent, bird.plan, bird.j).join(), /夜战.*死之鸟.*必达/)
  const glaive = build(readIdea('拿黑夜骑兵剑刃戟，禁止夜战，不打 Boss', emptyIntent()).intent)
  const why = compromises(glaive.plan.intent, glaive.plan, glaive.j).join()
  assert.match(why, /夜战.*黑夜骑兵.*为取得黑夜骑兵剑刃戟/)
  assert.match(why, /1 场 Boss/)
  assert.ok(graphChange(glaive.plan, glaive.j, by.nightAccess, 'exclude').reason)
  assert.ok(graphChange(glaive.plan, glaive.j, by.bellum, 'exclude').reason)
})
test('explicit musts and achievements win in either order without losing the preference', () => {
  for (const phrase of [
    '击败所有成就 Boss，不打碎星',
    '不打碎星，全部成就 Boss',
    '拿名刀月隐，不拿月隐',
  ]) {
    const { intent, errors } = readIdea(phrase, emptyIntent())
    assert.deepEqual(errors, [])
    const { plan, j } = build(intent)
    assert.deepEqual(plan.intent.avoidKeys, intent.avoidKeys)
    assert.match(
      compromises(plan.intent, plan, j).join(),
      phrase.includes('月隐') ? /未能避开.*为取得名刀月隐/ : /未能避开.*碎星.*必达/,
    )
  }
})
test('preferences compare alternate rune witnesses and only explain the actual prefix', () => {
  const i = upsert(emptyIntent(), 'mend', 'must')
  const boss = derive(blank(), i, []).plan.order
  assert.deepEqual(derive(blank(), { ...i, priority: 'travel' }, []).plan.order, boss)
  const before = routeChoices([...boss, 'rykard']).find((x) => x.gate === 'capital' && x.min === 2)
  assert.equal(before.used.length, 2)
  assert.ok(!before.used.includes('rykard'))
  const alternate = derive(blank(), { ...i, avoidKeys: [before.used[0]] }, []).plan.order
  assert.notDeepEqual(
    routeChoices(alternate).find((x) => x.gate === 'capital' && x.min === 2).used,
    before.used,
  )
})

test('old loadouts assigned to returning the needle migrate to the actual fight, keeping the narrative step', () => {
  const p = derive(blank(), upsert(emptyIntent(), 'boc', 'must'), []).plan
  p.workspace.rack.list = [{ id: 'uchi', recipe: 'uchi', name: '打刀' }]
  p.workspace.rack.goals.boc = { uchi: 1 }
  const loaded = restore(p)
  assert.deepEqual(loaded.workspace.rack.goals.coastChiefs, { uchi: 1 })
  assert.ok(project(loaded).idx('boc') > project(loaded).idx('coastChiefs'))
  assert.ok(p.workspace.rack.goals.boc)
})

test('character charms follow every stat talisman, both paths and original save keys', async () => {
  const { charms, attributes } = await import('../src/planning/attributes.ts')
  const { createPickupLog } = await import('../src/planning/charmAccess.ts')
  assert.deepEqual(
    new Set(charms.map((c) => c.item.id)),
    new Set(equipment.filter((t) => t.kind === 'charm' && t.bonus).map((t) => t.id)),
  )
  assert.equal(charms.find((t) => t.id === 'marika-sore').item.id, '200004C5')
  const worn = {
    accessories: { wolf: { ids: ['20000442'], slots: 1 } },
    obtained: { 20000442: 'start' },
  }
  assert.equal(attributes(worn, 'wolf', Array(9).fill(10), new Set()).values[7], 15)
  const check = (state, seen = []) =>
    createPickupLog()('<wolf', state, new Set(seen), () => {})['200004E2']
  assert.ok(check({}))
  assert.equal(check({ earlyProsthesis: true }), '')
  assert.equal(check({ 'duel-millicent': true }, ['duel-millicent']), '')
})
