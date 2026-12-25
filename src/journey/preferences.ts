import { acquisitions } from '../games/elden-ring/equipment.ts'
import { families, formations } from '../games/elden-ring/fightPreferences.ts'
import { battleName } from '../games/elden-ring/objectives.ts'
import { engine, freshStart, nightGate, rules, steps, type Key } from '../games/elden-ring/progress.ts'
import { encounters } from '../planning/arsenal.ts'
import { byId, label } from '../planning/model.ts'
import type { Intent } from './intent.ts'
import type { Journey, Plan } from './model.ts'

const atNight = (id: string) => !!byId.get(id)?.night || !!rules[id as Key]?.needs?.includes(nightGate)
const hits = (route: Key[], k: Key) =>
  route.includes(k) || !!rules[k].oneOf?.some((x) => route.includes(x))

export function preferenceCost(intent: Intent, route: Key[]) {
  let cost = 0
  for (const key of intent.avoidKeys ?? []) {
    if (key === nightGate) cost += route.filter(atNight).length
    else if (hits(route, key)) cost++
  }
  return cost
}

// Count a battle once per selected criterion. In particular, both Godskins
// can be familiar without making the duo two extra battles.
export function fightCosts(intent: Intent, ids: string[]) {
  const solo = intent.fightPreferences?.includes('solo')
  const variety = intent.fightPreferences?.includes('variety')
  const groups: { id: string; detail: string }[] = []
  const repeats: { id: string; previous: string; family: string }[] = []
  if (solo || variety) {
    const first = new Map<string, string>()
    for (const id of new Set(ids)) {
      const detail = formations.get(id)
      if (solo && detail) groups.push({ id, detail })
      if (!variety) continue
      for (const family of families.get(id) ?? []) {
        const previous = first.get(family)
        if (!previous) first.set(family, id)
        else if (repeats.at(-1)?.id !== id) repeats.push({ id, previous, family })
      }
    }
  }
  return { groups, repeats, cost: groups.length + repeats.length }
}

// A single witness swap can just bring in the next copy of the same enemy.
// Explore cumulative substitutions, retaining the original legal route as a candidate.
export function fightDetours(
  intent: Intent,
  route: Key[],
  goals: Key[],
  blocked: ReadonlySet<Key>,
  extraFights: (seq: Key[]) => string[],
  initial = freshStart,
) {
  if (!intent.fightPreferences?.length) return []
  const candidates: Key[][] = []
  const tried = new Set<string>([...blocked, ...goals])
  let current = route
  const removed = new Set(blocked)
  while (true) {
    const { groups, repeats } = fightCosts(intent, [...extraFights(current), ...current])
    const alternatives = [
      ...groups.map((x) => x.id),
      ...repeats.map((x) => x.id),
      ...repeats.map((x) => x.previous),
    ]
    const key = alternatives.find((id): id is Key => !tried.has(id) && current.includes(id as Key))
    if (!key) return candidates
    tried.add(key)
    const next = engine.solve(initial, goals, new Set([...removed, key]), route)
    if (!next) continue
    candidates.push(next)
    removed.add(key)
    current = next
  }
}

// Probe a joint detour, then keep feasible skips together when one of them
// conflicts with a goal. Never add these temporary bans to the replay state.
export function detours(
  intent: Intent,
  goals: Key[],
  blocked: Set<Key>,
  prefer: Key[],
  dependencies: ReadonlySet<Key>,
  initial = freshStart,
) {
  const relevant = (intent.avoidKeys ?? []).filter(
    (k) => dependencies.has(k) && !goals.includes(k) && !blocked.has(k),
  )
  if (!relevant.length) return []
  const actions = (k: Key) => rules[k].oneOf ?? [k]
  const all = engine.solve(initial, goals, new Set([...blocked, ...relevant.flatMap(actions)]), prefer)
  if (all) return [all]
  if (relevant.length === 1) return []
  const candidates: Key[][] = []
  let kept = blocked
  for (const key of relevant) {
    const test = new Set([...kept, ...actions(key)])
    const route = engine.solve(initial, goals, test, prefer)
    if (route) {
      kept = test
      candidates.push(route)
    }
  }
  return candidates
}

// Explain the displayed itinerary, including supply fights without a progress step.
export function preferenceReport(intent: Intent, plan: Plan, journey: Journey) {
  const { seq, items } = journey
  const fights = items.filter((x) => x.fight).map((x) => x.focus)
  const name = (id: string) =>
    Object.hasOwn(steps, id)
      ? steps[id as Key].boss
        ? battleName(id as Key)
        : label(id as Key)
      : (byId.get(id)?.name ?? id)
  const pickups = intent.outfit ? acquisitions(intent.outfit) : []
  const reason = (id: string) => {
    const k = id as Key
    if (intent.targets.some((t) => t.mode === 'must' && t.key === k)) return '已设为必达'
    const pickup = pickups.find(
      ({ start, source }) =>
        !start && source && (source.gate === k || (source.boss && encounters(source.boss).includes(id))),
    )
    if (pickup) return '为取得' + pickup.item.name
    if (plan.optional.includes(k) || plan.workspace.rack.pins[id]) return '保留手排战斗'
    if (
      Object.entries(plan.workspace.rack.pins).some(
        ([site, host]) => host === k && !plan.workspace.autoGear?.[site],
      )
    )
      return '保留本场战前的手排补给'
    const next = seq.find((x) => rules[x].needs?.includes(k))
    if (next) return '是「' + label(next) + '」的前置'
    const gate = seq
      .slice(seq.indexOf(k) + 1)
      .find((x) => rules[x].via?.includes(k) || rules[x].count?.of.includes(k))
    if (gate) return '用于满足「' + label(gate) + '」的条件'
    return '沿用当前路线或补给安排'
  }
  const notes: string[] = []
  const fightNotes: string[] = []
  const { groups, repeats } = fightCosts(intent, fights)
  for (const { id, detail } of groups)
    fightNotes.push('保留多人战「' + name(id) + '」 · ' + detail + '，' + reason(id))
  for (const { id, previous, family } of repeats)
    fightNotes.push(
      '再次遇到' + family + ' · 「' + name(previous) + '」之后保留「' + name(id) + '」 · ' + reason(id),
    )
  for (const k of intent.avoidKeys ?? []) {
    if (k === nightGate) {
      for (const id of fights.filter(atNight)) notes.push('保留夜战「' + name(id) + '」 · ' + reason(id))
    } else if (hits(seq, k) || fights.includes(k))
      notes.push('未能避开「' + name(k) + '」 · ' + reason(k))
  }
  if (intent.avoid) {
    const bosses = fights.filter((id) => steps[id as Key]?.boss ?? byId.get(id)?.boss)
    if (bosses.length) {
      const first = bosses[0]
      notes.push('保留 ' + bosses.length + ' 场 Boss 战。首场「' + name(first) + '」 · ' + reason(first))
    }
  }
  return { notes, fightNotes }
}

export function compromises(intent: Intent, plan: Plan, journey: Journey) {
  const { notes, fightNotes } = preferenceReport(intent, plan, journey)
  return [...notes, ...fightNotes]
}

export function fightComparison(intent: Intent, journey: Journey, baseline?: Journey) {
  if (!intent.fightPreferences?.length) return ''
  const count = (j: Journey) => {
    const fights = j.items.filter((x) => x.fight).map((x) => x.focus)
    const { groups, repeats } = fightCosts(intent, fights)
    return { solo: groups.length, variety: repeats.length, fights: fights.length, steps: j.seq.length }
  }
  const now = count(journey)
  const before = baseline && count(baseline)
  const changed = before && intent.fightPreferences.some((k) => before[k] !== now[k])
  const parts = intent.fightPreferences.map((k) => {
    const label = k === 'solo' ? '多人战' : '同类再战'
    return label + ' ' + (changed && before[k] !== now[k] ? before[k] + ' → ' : '') + now[k] + ' 场'
  })
  if (changed) {
    for (const key of ['fights', 'steps'] as const) {
      const delta = now[key] - before[key]
      if (delta)
        parts.push(
          (delta > 0 ? '多 ' : '少 ') + Math.abs(delta) + (key === 'fights' ? ' 场战斗' : ' 个进度步骤'),
        )
    }
  }
  return (changed ? '与关闭这组偏好相比，' : '按已标注战斗统计，') + parts.join('，')
}
