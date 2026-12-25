import { acquisitions, armId } from '../games/elden-ring/equipment.ts'
import { yieldCount } from '../games/elden-ring/sources.ts'
import { byId, label, type View } from './model.ts'
import { access } from './charmAccess.ts'
import { charmById } from './attributes.ts'
import {
  armPickups,
  battleParents,
  configure,
  encounters,
  rack,
  routeGates,
  type Session,
} from './arsenal.ts'
import { inspectPlan, title } from './plan.ts'
import { enemy, type Encounter } from './supplyReplay.ts'
import { results } from './readiness.ts'
import { site } from './logic.ts'

function pathTo(from: string, to: string): string[] {
  if (to === from) return [from]
  for (const parent of battleParents(to)) {
    const path = pathTo(from, parent)
    if (path.length) return [...path, to]
  }
  return []
}

// Trace actual source choices, including battles needed to reach the source.
// Host is an insertion point. A different fight can be the real deadline.
export function supplyReason(v: View, f: Encounter) {
  const d: Session = v.d
  const r = rack(d),
    id = f.id,
    location = byId.get(id)!
  const all = results(v)
  const index = all.findIndex((b) => b.source?.id === id)
  const chains = new Set<string>()
  const reasons = new Set<string>()
  const earliest = new Set<string>()
  const automatic = v.supply?.used.has(id)
  const requireItem = (boss: string | undefined, item: string, deadline?: string, gate?: string) => {
    if (!boss) return
    const path = pathTo(id, boss)
    if (!path.length) return
    const at = all.findIndex((b) => b.id === deadline)
    const reason = at < 0 ? '目标配装' : all[at].name + '前'
    const late = at >= 0 && index >= at
    reasons.add((late ? '需提前 · ' : '') + item + ' · ' + reason)
    chains.add(
      [...(gate ? [gate] : []), ...path.map((k) => enemy[k]), item, reason].join(' → ') +
        (late ? '（当前排得太晚）' : ''),
    )
  }
  const outfit = d.outfit
  const equipped = outfit ? acquisitions(outfit).filter((a) => !a.start) : []
  for (const b of all) {
    for (const key of b.sheet.frame?.kit.ids ?? []) {
      if (d.hero?.obtained?.[key] === 'start' || earliest.has(key)) continue
      earliest.add(key)
      const rule = access[key]
      if (rule?.battle)
        requireItem(rule.battle, charmById.get(key)!.name, b.id, rule.gate && label(rule.gate))
    }
  }
  for (const entry of [...equipped, ...armPickups(r.list, outfit)]) {
    const { source, item } = entry
    if (!source?.boss) continue
    const first = all.find((b) => r.goals[b.id]?.[armId(item.id)] != null)
    if (first) requireItem(source.boss, item.name, first.id, source.gate && label(source.gate))
    if (!('weaponId' in entry))
      requireItem(source.boss, item.name, outfit?.by, source.gate && label(source.gate))
  }
  for (const [source, host] of Object.entries(r.gather ?? {})) {
    if (!r.preference.excluded.includes(source) && battleParents(source).includes(id)) {
      reasons.add('解锁' + site(source) + ' · ' + title(host) + '前')
      chains.add([enemy[id], site(source), title(host) + '前'].join(' → '))
    }
  }
  const dependents = all.flatMap((b) =>
    b.source && battleParents(b.source.id).includes(id) ? [b.name] : [],
  )
  if (!reasons.size && dependents.length) {
    reasons.add('解锁' + dependents[0])
    for (const name of dependents) chains.add(enemy[id] + ' → ' + name)
  }
  if (automatic) {
    const stage = v.supply?.report.get(f.host)
    const material = location.tier
      ? (location.somber ? '失色锻造石' : '锻造石') +
        ' [' +
        location.tier +
        '] ×' +
        yieldCount(location, r.preference.excluded)
      : site(id)
    const arm = r.list.find((w) => w.id === d.prep?.weapon)
    const target = arm && stage ? arm.name + ' +' + stage.target : '战前取材'
    const benefit = arm && location.weapon === arm.id ? arm.name : material
    reasons.add(benefit + ' · ' + title(f.host) + '前')
    chains.add([...new Set([enemy[id], material, target, title(f.host) + '前'])].join(' → '))
  }
  if (!automatic && (location.tier || location.somberDrop || location.trade || location.goldenSeeds)) {
    const drops = [
      location.tier &&
        (location.somber ? '失色锻造石' : '锻造石') +
          ' [' +
          location.tier +
          '] ×' +
          yieldCount(location, r.preference.excluded),
      location.somberDrop && '失色锻造石 [' + location.somberDrop + ']',
      location.trade && site(id),
      location.goldenSeeds && '黄金种子 ×' + location.goldenSeeds,
    ]
      .filter(Boolean)
      .join('、')
    reasons.add('取材 · ' + drops)
    chains.add([enemy[id], drops, title(f.host) + '前'].join(' → '))
  }
  const gates = [...new Set(encounters(id).flatMap(routeGates))].map(label)
  const context = [...gates, ...battleParents(id).map((k) => enemy[k])]
  const planned = [...reasons]
  const summary = planned[0] ?? (all[index]?.planned ? '已设本场战前要求' : '手动加入 · 无目标依赖')
  return {
    summary,
    chains: [...chains],
    context,
    placement: title(f.host) + '前',
    detail: location.detail,
  }
}

// A read-only replay, performed only when the player asks. Compare new gaps
// with existing ones, so an unrelated stat deficit is never blamed on a drop.
export function removalEffect(v: View, f: Encounter) {
  const d: Session = v.d,
    r = rack(d)
  const rest = results(v).filter((b) => b.source?.id !== f.id)
  const dependent = rest.find((b) => b.source && battleParents(b.source.id).includes(f.id))
  if (dependent) return '「' + dependent.name + '」会缺少前置战斗，需先调整这条支线。'
  const pins = { ...r.pins }
  delete pins[f.id]
  const pref = d.prep ?? r.preference
  const preference = { ...pref, excluded: [...new Set([...pref.excluded, f.id])] }
  const without = inspectPlan(configure(d, { pins, preference }))
  const after = new Map(results(without).map((b) => [b.id, b]))
  const changes = new Set<string>()
  for (const before of rest) {
    const next = after.get(before.id)
    if (!next) continue
    const gap = next.issues.find((x) => !before.issues.includes(x))
    if (gap) changes.add(before.name + '前 · ' + gap)
    for (const w of before.slots.filter((w) => w.chosen && w.owned)) {
      const remaining = next.slots.find((x) => x.id === w.id)
      if (remaining?.owned && remaining.actual! < w.actual!)
        changes.add(before.name + '前 · ' + w.name + ' 从 +' + w.actual + ' 降至 +' + remaining.actual)
    }
  }
  if (changes.size) return [...changes].slice(0, 2).join('。') + '。'
  const goals = d.outfit
    ? acquisitions(d.outfit).filter(
        (a) => !a.start && a.source?.boss && encounters(a.source.boss).includes(f.id),
      )
    : []
  if (goals.length) return '目标配装的' + goals.map((a) => a.item.name).join('、') + '需另选来源。'
  const alternatives = [...(without.supply?.used ?? [])].filter((k) => !v.supply?.used.has(k))
  return alternatives.length
    ? '可改用' + alternatives.map(site).join('、') + '，未新增战前缺口。'
    : '按当前路线试算，未新增战前缺口。'
}
