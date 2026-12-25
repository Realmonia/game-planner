import { packVersion } from '../src/games/elden-ring/version.ts'
import { targetPatch } from '../src/games/elden-ring/version.ts'
import { equipment, itemsById } from '../src/games/elden-ring/equipment.ts'
import { pathToFileURL } from 'node:url'
import assert from 'node:assert/strict'
import { atlas, ids, edges, sources } from '../src/games/elden-ring/world.ts'
import { keys, steps, rules, routeBattles } from '../src/games/elden-ring/progress.ts'
import { bosses, stops, rewards } from '../src/games/elden-ring/campaign.ts'
import { reference } from '../docs/p3/checks.mjs'
import { sourceIds, sites, veins } from '../src/games/elden-ring/sources.ts'
import { positions, point } from '../src/planning/layout.ts'
import { enemy } from '../src/planning/supplyReplay.ts'
import { battleParents, routeGates, catalog } from '../src/planning/arsenal.ts'
import { endingChoices } from '../src/games/elden-ring/endings.ts'
import { freshStart } from '../src/games/elden-ring/progress.ts'
const unique = (ids, scope) => assert.equal(new Set(ids).size, ids.length, scope + ' ID 重复')
export function auditData() {
  unique(
    edges.map((e) => e.id),
    '通行关系',
  )
  unique(sourceIds, '来源与入口')
  unique(
    stops.map((s) => s.id),
    '种子与露滴',
  )
  unique(
    catalog.map((w) => w.id),
    '武器',
  )
  for (const e of edges) {
    assert.ok(atlas[e.from] && atlas[e.to], e.id + ' 缺地点')
    assert.ok(sources[e.source], e.id + ' 缺资料')
  }
  for (const k of keys) {
    const step = steps[k]
    assert.ok(atlas[step.place] && sources[step.source] && positions[k], k + ' 缺区域、出处或位置')
    const rule = rules[k]
    for (const parent of [
      ...(rule.needs ?? []),
      ...(rule.count?.of ?? []),
      ...(rule.via ?? []),
      ...(rule.oneOf ?? []),
      ...(rule.before ?? []),
      ...(rule.pause ? [rule.pause.from, rule.pause.until] : []),
    ])
      assert.ok(keys.includes(parent), k + ' 缺前置 ' + parent)
  }
  for (const b of bosses) assert.ok(rewards[b] != null, b + ' 缺奖励')
  for (const stop of stops) assert.ok(keys.includes(stop.anchor), stop.id + ' 缺行程节点')
  for (const site of sites) {
    assert.ok(site.region && site.detail, site.id + ' 缺地区或说明')
    if (site.tier)
      assert.ok(site.qty > 0 && site.tier <= (site.somber ? 10 : 9), site.id + ' 矿石数量或等级无效')
    if (site.closes) assert.ok(keys.includes(site.closes))
    if (site.gate) assert.ok(keys.includes(site.gate), site.id + ' 缺通行条件')
    if (site.place) assert.ok(ids.includes(site.place))
    function visit(id, path) {
      for (const parent of battleParents(id)) {
        const prereq = sites.find((s) => s.id === parent)
        assert.ok(prereq?.boss && !path.has(parent), site.id + ' 战斗前置无效或成环')
        visit(parent, new Set([...path, parent]))
      }
    }
    visit(site.id, new Set([site.id]))
    if (site.boss) {
      if (keys.includes(site.id)) assert.equal(steps[site.id].boss, true, site.id + ' 不是战斗')
      if (site.beforeBoss)
        assert.ok(sites.some((s) => s.boss && s.id === site.beforeBoss && s.id !== site.id))
      if (site.incompatible)
        assert.ok(
          sites.some(
            (s) =>
              s.boss && s.id === site.incompatible && s.incompatible === site.id && s.id !== site.id,
          ),
        )
      assert.ok(enemy[site.id], site.id + ' 未登记战斗')
      assert.ok(point(site.id).every(Number.isFinite), site.id + ' 未排入全网')
      for (const gate of routeGates(site.id)) assert.ok(keys.includes(gate))
    }
  }
  assert.equal(itemsById.size, equipment.length, '装备 ID 重复')
  const kinds = {}
  for (const item of equipment) {
    assert.ok(item.paths.length && item.name && item.en && item.group, item.id)
    kinds[item.kind] = (kinds[item.kind] ?? 0) + 1
    for (const path of item.paths) {
      assert.ok(atlas[path.place] && path.note, item.name + ' 缺获取地点')
      if (path.gate) assert.ok(keys.includes(path.gate), item.name + ' 进度无效')
      if (path.boss)
        assert.ok(
          sites.some((s) => s.id === path.boss && s.boss),
          item.name + ' 取材战无效',
        )
    }
    for (const id of item.allow ?? []) assert.equal(itemsById.get(id)?.kind, 'ash')
  }
  const supply = sites.filter((s) => s.boss)
  assert.deepEqual(supply.map((s) => s.id).sort(), Object.keys(enemy).sort())
  const areas = Object.fromEntries(
    [...new Set(sites.map((s) => s.region))].map((area) => [
      area,
      sites.filter((s) => s.region === area).length,
    ]),
  )
  return {
    pack: packVersion,
    patch: targetPatch,
    locations: ids.length,
    connections: edges.length,
    steps: keys.length,
    legacyRewardBattles: bosses.length,
    routeBattles: routeBattles.length,
    sharedBattles: supply.filter((s) => routeBattles.includes(s.id)).length,
    supplyBattles: supply.length,
    weaponPresets: catalog.length,
    equipment: equipment.length,
    kinds,
    flaskStops: stops.length,
    goldenSeeds: stops.filter((s) => s.kind === 'seeds').reduce((n, s) => n + s.qty, 0),
    sacredTears: stops.filter((s) => s.kind === 'tears').length,
    minePickups: Object.values(veins).flat().length,
    sources: sites.length,
    areas,
    endingChecks: endingChoices(freshStart, []).options.length,
    referenceValues: Object.keys(reference()).length,
  }
}
if (process.argv[1] && pathToFileURL(process.argv[1]).href === import.meta.url)
  console.log(JSON.stringify(auditData(), null, 2))
