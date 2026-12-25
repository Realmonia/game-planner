import { travelMode } from '../games/elden-ring/itinerary.ts'
import { nightGate, engine, freshStart, rules, type Key } from '../games/elden-ring/progress.ts'
import { configure, encounters, place, quickPlace, rack, routeGates } from '../planning/arsenal.ts'
import { byId, check, label } from '../planning/model.ts'
import { validMinima } from '../planning/plan.ts'
import { validWorkspace } from '../storage/workspace.ts'
import { type Editor, achieved, derive, listFor, requestOf, upsert } from './goals.ts'
import { by, prepared, project, type Journey, type Node, type Plan } from './model.ts'

export type Command = 'add' | 'remove' | 'exclude' | 'restore'
export type Change = { plan: Plan; reason?: never } | { reason: string; plan?: never }

export function isExcluded(p: Plan, t: Node) {
  return t.site
    ? p.workspace.rack.preference.excluded.includes(t.id)
    : listFor(requestOf(p), 'exclude').includes(t.id as Key)
}

function encounterChange(p: Plan, j: Journey, id: string, action: Command): Change {
  const v = j.v
  const d = v.d
  const r = rack(d)
  const pref = d.prep ?? r.preference
  const site = byId.get(id)!
  let next = d
  if (action === 'add') {
    const sheet = quickPlace(v, id)
    if (!sheet) {
      const chain = encounters(id)
      const excluded = chain.find((k) => pref.excluded.includes(k))
      const gate = chain.flatMap(routeGates).find((k) => !v.done(k))
      const conflict = site.incompatible && r.pins[site.incompatible]
      return {
        reason: d.avoid
          ? '周目目标限制了额外战斗。'
          : excluded
            ? '请先取消对「' + by[excluded].short + '」的排除。'
            : gate
              ? '需先完成「' + label(gate) + '」，并安排后续战斗。'
              : conflict
                ? '与「' + by[site.incompatible!].short + '」互斥。'
                : site.night && !pref.night
                  ? '请在补给支线允许夜战。'
                  : r.pins[id]
                    ? '原安排已失效，请先移出或在详情更新顺序。'
                    : '暂无符合前置和时限的后续战斗，请查看节点详情。',
      }
    }
    next = sheet
  } else {
    if (action !== 'restore') {
      // Orphaning a pinned descendant would leave an unreachable fight on reload.
      const dependents = Object.keys(r.pins).filter((k) => k !== id && encounters(k).includes(id))
      if (dependents.length)
        return {
          reason: '请先移出依赖此战的「' + dependents.map((k) => by[k].short).join('、') + '」。',
        }
      if (p.workspace.autoGear?.[id]) return { reason: '目标配装需要这场战斗，请先在周目目标调整来源。' }
      if (r.pins[id]) next = place(d, id)
    }
    if (action === 'exclude' || action === 'restore') {
      const excluded =
        action === 'restore' ? pref.excluded.filter((k) => k !== id) : [...pref.excluded, id]
      next = configure(next, { preference: { ...pref, excluded } })
    }
  }
  const plan = prepared(p, next)
  const problem = check(next)
  if (problem || !validWorkspace(plan.workspace) || (next.prep && !validMinima(next.prep)))
    return { reason: problem?.message ?? '请先检查战前配置。' }
  const after = project(plan)
  if (action === 'add' && !after.position(id))
    return { reason: '无法排入当前战斗顺序，请在详情选择其他场次。' }
  if (action === 'remove' && after.position(id))
    return { reason: '补给支线仍会自动安排这场战斗。可选择排除，或调整补给需求。' }
  // A standalone gear pickup can need the encounter without a battle host.
  if (action === 'exclude' && (after.position(id) || after.items.some((v) => v.fight && v.focus === id)))
    return { reason: '这场战斗仍被引用，请先调整补给或配装。' }
  return { plan }
}

// Removing a step can change the current route. Only exclusion persists the
// constraint for future solves. Never silently turn a required goal into a ban.
export function graphChange(p: Plan, j: Journey, t: Node, action: Command): Change {
  const excluded = isExcluded(p, t)
  const present = !!j.position(t.id)
  if (excluded && action !== 'restore') return { reason: '此节点已排除，请先右键取消排除。' }
  if (!excluded && action === 'restore') return { reason: '此节点未排除。' }
  if (action === 'add' && present) return { reason: '已在路线中。' }
  if (action === 'remove' && !present && !(t.site && p.workspace.rack.pins[t.id]))
    return { reason: '尚未加入路线。' }
  if (t.site || (j.battles.some((b) => b.source?.id === t.id) && action === 'remove'))
    return encounterChange(p, j, t.id, action)

  const k = t.id as Key
  const intent = requestOf(p)
  if (action === 'add') {
    const banned = new Set(listFor(intent, 'exclude'))
    const missing = [...engine.analyze(freshStart).dependencies([k])].find((x) => banned.has(x))
    if (missing && !engine.solve(freshStart, [k], banned))
      return { reason: '已排除所需前置「' + label(missing) + '」。' }
  }
  if (k === nightGate && (action === 'restore' || action === 'exclude')) {
    const result = derive(p, upsert(intent, k, action === 'restore' ? undefined : 'exclude'), j.seq)
    if (!result.plan) return { reason: result.warning }
    if (result.dropped.length) return { reason: '请先移出依赖夜战的支路。' }
    return { plan: result.plan }
  }
  if (action === 'restore') return { plan: { ...p, order: j.seq, intent: upsert(intent, k) } }
  const add = action === 'add'
  if (!add && listFor(intent, 'must').includes(k))
    return { reason: '这是必达目标，请先在周目目标中调整。' }
  if (action === 'exclude' && !present) {
    return { plan: { ...p, intent: upsert(intent, k, 'exclude'), order: j.seq } }
  }
  const proposal = add ? intent : upsert(intent, k, 'exclude')
  const dependents = p.optional.filter((x) => x !== k && !engine.solve(freshStart, [x], new Set([k])))
  if (!add && dependents.length)
    return { reason: '请先移出依赖此战的「' + dependents.map(label).join('、') + '」。' }
  const retained =
    !add && byId.get(k)?.boss
      ? j.seq.filter(
          (x) =>
            x !== k &&
            byId.get(x)?.boss &&
            engine.analyze(freshStart).dependencies([k]).has(x) &&
            rules[k].needs?.some(
              (parent) =>
                parent === x ||
                (engine.analyze(freshStart).dependencies([parent]).has(x) &&
                  !engine.solve(freshStart, [parent], new Set([x]))),
            ),
        )
      : []
  const manual = add
    ? [...new Set([...p.optional, k])]
    : [...new Set([...p.optional.filter((x) => x !== k), ...retained])]
  // Fighting Makar on its own must not switch an existing lift route.
  const via = travelMode(j.seq) ?? p.via
  // Keep existing witnesses when a player explicitly adds another. Only replace
  // them on removal, exclusion, or an actual objective edit.
  // One action may contribute to several thresholds at different points.
  // Preserve the witnesses of each, including those of a later gate.
  const targets = j.seq.filter((x) => rules[x].count?.of.includes(k))
  const target = targets.at(-1)
  const keep = targets.flatMap((g) =>
    rules[g].count!.of.filter((x) => x !== k && j.position(x) > 0 && j.position(x) < j.position(g)),
  )
  const result = derive(p, proposal, j.seq, [...new Set([...manual, ...keep])], via)
  if (result.plan && keep.length) result.plan.optional = manual
  if (result.plan && add && keep.length && target) {
    const route = result.plan.order!
    if (route.includes(target) && route.indexOf(k) > route.indexOf(target)) {
      const prefix = route.slice(0, route.indexOf(target))
      const extra = engine.solve(
        prefix.reduce(engine.apply, freshStart),
        [k],
        new Set([...listFor(intent, 'exclude'), target]),
        route,
      )
      if (extra && extra.every((x) => route.includes(x))) {
        const seq = [
          ...prefix,
          ...extra,
          ...route.slice(prefix.length).filter((x) => !extra.includes(x)),
        ]
        if (!check({ ...j.v.d, route: seq, goals: listFor(intent, 'must') })) result.plan.order = seq
      }
    }
  }
  if (!result.plan) {
    const goals = listFor(intent, 'must')
    const required = goals.find(
      (g) => !engine.solve(freshStart, [g], new Set([...listFor(intent, 'exclude'), k])),
    )
    if (!add && required) {
      const path = (id: Key, visited: Key[]): Key[] => {
        if (id === k) return [k]
        if (visited.includes(id)) return []
        for (const parent of rules[id].needs ?? []) {
          const via = path(parent, [...visited, id])
          if (via.length) return [...via, id]
        }
        return []
      }
      const chain = path(required, [])
      if (chain.length) return { reason: '必达目标依赖这一步 · ' + chain.map(label).join(' → ') }
    }
    return { reason: result.warning }
  }
  if (result.dropped.length || achieved(result.plan.order!, k) !== add)
    return {
      reason: result.dropped.length
        ? '与手动支路「' + result.dropped.map((id) => by[id].short).join('、') + '」冲突，请先调整支路。'
        : '当前目标和路线限制无法同时满足，请调整周目目标。',
    }
  const plan = action === 'remove' ? { ...result.plan, intent } : result.plan
  return { plan }
}

// A player may leave unsaved edits on the goals tab. Mirror only a newly
// changed exclusion, retaining independent edits and fresh-run drafts.
export function syncGraphExclusions(draft: Editor, before: Plan, after: Plan) {
  if (draft.fresh || before.intent === after.intent) return draft
  const prior = requestOf(before),
    next = requestOf(after)
  const old = listFor(prior, 'exclude'),
    current = listFor(next, 'exclude')
  let intent = draft.intent
  for (const key of new Set([...old, ...current])) {
    if (old.includes(key) === current.includes(key)) continue
    const mode = (i: Editor['intent']) => i.targets.find((t) => t.key === key)?.mode
    if (mode(intent) === mode(prior)) intent = upsert(intent, key, mode(next))
  }
  return intent === draft.intent ? draft : { ...draft, intent }
}
