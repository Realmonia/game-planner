import { validOutfit, acquisitions, type Outfit } from '../games/elden-ring/equipment.ts'
import { equipWorkspace, prerequisites } from './kitPlan.ts'
import { preview, checkRoute, parseTargets } from '../games/elden-ring/draft.ts'
import { engine, freshStart, keys, rules, steps, type Key } from '../games/elden-ring/progress.ts'
import { byId, label, start, unique } from '../planning/model.ts'
import { catalog, encounters } from '../planning/arsenal.ts'
import type { Plan } from './model.ts'

export const modes = { must: '必达', wish: '尽量达成', exclude: '排除' }
export type Mode = keyof typeof modes
export const priorities = { boss: '少打 Boss', steps: '少走步骤', travel: '减少折返' }
export type Priority = keyof typeof priorities
export type Target = { key: Key; mode: Mode }
export type Intent = { outfit?: Outfit; targets: Target[]; priority: Priority; avoid: boolean }
export type Editor = { name: string; intent: Intent; fresh: boolean; text: string }
export const emptyIntent = (): Intent => ({ targets: [], priority: 'boss', avoid: false })
export const sampleIntent: Intent = {
  ...emptyIntent(),
  targets: [
    { key: 'veil', mode: 'must' },
    { key: 'sword', mode: 'must' },
    { key: 'mend', mode: 'must' },
  ],
}
export const requestOf = (plan: Plan) => plan.intent ?? sampleIntent
export const editorFor = (plan: Plan, fresh = false): Editor => ({
  name: plan.name,
  intent: requestOf(plan),
  fresh,
  text: '',
})
export const targetName = (key: Key) =>
  key === 'sword' ? '完成菈妮支线 · 暗月大剑' : key === 'mend' ? '通关 · 修复法环' : steps[key].name
export const listFor = (intent: Intent, mode: Mode) =>
  intent.targets.filter((t) => t.mode === mode).map((t) => t.key)
export function validIntent(value: Intent) {
  return (
    value &&
    typeof value.avoid === 'boolean' &&
    (value.outfit === undefined || validOutfit(value.outfit)) &&
    Object.hasOwn(priorities, value.priority) &&
    Array.isArray(value.targets) &&
    value.targets.length <= keys.length &&
    value.targets.every((t) => t && keys.includes(t.key) && Object.hasOwn(modes, t.mode)) &&
    new Set(value.targets.map((t) => t.key)).size === value.targets.length
  )
}
export function upsert(intent: Intent, key: Key, mode?: Mode): Intent {
  const exists = intent.targets.some((t) => t.key === key)
  const targets = mode
    ? exists
      ? intent.targets.map((t) => (t.key === key ? { key, mode } : t))
      : [...intent.targets, { key, mode }]
    : intent.targets.filter((t) => t.key !== key)
  return { ...intent, targets }
}
// The product parser handles positive game objectives. Split explicit modes first so that
// an unrecognized negative clause can never silently become a positive goal.
export function readIdea(text: string, base: Intent) {
  let intent = base
  const errors: string[] = []
  const seen = new Map<Key, Mode>()
  const clauses = text
    .trim()
    .replace(/的情况下(?:通过|通关)[。！!]?$/, '，通关')
    .replace(/不打\s*(?:boss|首领)/gi, '，不打首领，')
    .replace(/(?:尽量)?少打\s*(?:boss|首领)/gi, '，少打首领，')
    .split(/(以及|和|、)|(?:[，,。；;\s]+|并且|并)/)
    .filter(Boolean)
  let previous: Mode = 'must',
    linked = false
  for (const part of clauses) {
    if (['以及', '和', '、'].includes(part)) {
      linked = true
      continue
    }
    const inherited: Mode = linked ? previous : 'must'
    linked = false
    if (part === '不打首领') {
      intent = { ...intent, avoid: true }
      continue
    }
    if (part === '少打首领') {
      intent = { ...intent, priority: 'boss' }
      continue
    }
    if (part === '减少折返' || part === '少走回头路') {
      intent = { ...intent, priority: 'travel' }
      continue
    }
    const mode: Mode = /^(排除|不打|不拿|跳过|避开)/.test(part)
      ? 'exclude'
      : /^(顺路|尽量|可选)/.test(part)
        ? 'wish'
        : /^(必达|打|击败|拿|取得|通关|完成|领取|走完)/.test(part)
          ? 'must'
          : inherited
    previous = mode
    const phrase = part
      .replace(/^(排除|不打|不拿|跳过|避开|顺路|尽量|可选|必达)/, '')
      .replace(/^(完成|走完|做完|做)?[菈拉][妮尼](的)?(支线|任务)$/, '暗月大剑')
    const result = parseTargets(phrase)
    if (!result.goals.length || result.unmatched.length) {
      errors.push(part)
      continue
    }
    for (const k of result.goals) {
      if (seen.has(k) && seen.get(k) !== mode) errors.push(part)
      seen.set(k, mode)
      intent = upsert(intent, k, mode)
    }
  }
  return { intent: errors.length ? base : intent, errors }
}
export function measure(route: Key[]) {
  const regions = route.map((k) => steps[k].place).filter((x, i, all) => x !== all[i - 1])
  return {
    boss: route.filter((k) => steps[k].boss).length,
    steps: route.length,
    travel: regions.length - new Set(regions).size,
  }
}
export const achieved = (order: Key[], k: Key) =>
  engine.value(order.reduce(engine.apply, freshStart), k) === true
// Try to insert only the missing steps, retaining every pair of surviving steps in order.
// A new deadline can force insertions before the old handover or burning of the capital.
function mergeOrder(route: Key[], old: Key[], blocked: Set<Key>) {
  if (!old.length) return route
  const kept = old.filter((k) => route.includes(k))
  const order = kept.slice()
  for (const [i, k] of route.entries()) {
    if (order.includes(k)) continue
    const next = route.slice(i + 1).find((x) => order.includes(x))
    order.splice(next ? order.indexOf(next) : order.length, 0, k)
  }
  const allowed = (list: Key[]) => {
    let state = freshStart
    for (const k of list) {
      if (engine.gate(state, k) !== true) return false
      state = engine.apply(state, k)
    }
    return true
  }
  if (allowed(order)) return order
  // Protect the old milestones, but permit missing prerequisites to go ahead of them.
  const pending = new Set(order),
    merged: Key[] = []
  let state = freshStart
  while (pending.size) {
    const head = kept.find((k) => pending.has(k))
    const k = order.find(
      (k) =>
        pending.has(k) &&
        (!kept.includes(k) || k === head) &&
        engine.gate(state, k) === true &&
        ![...pending].some((x) => rules[x].before?.includes(k)),
    )
    if (!k) break
    pending.delete(k)
    merged.push(k)
    state = engine.apply(state, k)
  }
  if (!pending.size) return merged
  return (
    engine.solve(
      freshStart,
      route,
      new Set([...blocked, ...keys.filter((k) => !route.includes(k))]),
      order,
    ) ?? route
  )
}

type Proposal =
  { plan: Plan; skipped: Key[]; dropped: Key[]; warning?: never } | { warning: string; plan?: never }
export function derive(
  p: Plan,
  intent: Intent,
  old: Key[],
  manual = p.optional,
  via: Plan['via'] = p.via ?? (!p.intent && p.cliff ? 'cliff' : undefined),
): Proposal {
  const outfit = intent.outfit
  const selection = outfit ? acquisitions(outfit) : []
  const unavailable = selection.find((a) => !a.start && !a.source)
  if (unavailable)
    return { warning: unavailable.item.name + ' · 全部来源已排除，请恢复一种来源或标为已有。' }
  const requiredFights = new Set(
    selection.flatMap((a) => (!a.start && a.source?.boss ? encounters(a.source.boss) : [])),
  )
  for (const id of requiredFights) {
    const site = byId.get(id)!
    if (
      site.incompatible &&
      (requiredFights.has(site.incompatible) ||
        (p.workspace.rack.pins[site.incompatible] && !p.workspace.autoGear?.[site.incompatible]))
    ) {
      return {
        warning:
          site.name + '与' + byId.get(site.incompatible)!.name + '互斥，请更换来源或取消冲突战斗。',
      }
    }
  }
  const conflict = selection.find(
    (a) =>
      !a.start &&
      a.source?.boss &&
      (intent.avoid ||
        encounters(a.source.boss).some((id) => p.workspace.rack.preference.excluded.includes(id))),
  )
  if (conflict) return { warning: conflict.item.name + ' · 所需战斗已排除，请更换来源或调整限制。' }
  const must = unique([...listFor(intent, 'must'), ...prerequisites(outfit)]),
    excluded = listFor(intent, 'exclude'),
    wish = listFor(intent, 'wish')
  if (!must.length && !selection.length) return { warning: '请至少选择一个必达目标。' }
  const banned = p.workspace.rack.preference.excluded.filter((id): id is Key => Object.hasOwn(steps, id))
  const draft = { ...start('fresh'), excluded: unique([...excluded, ...banned]), avoid: intent.avoid }
  const solve = (goals: Key[]) => {
    if (!goals.length) return []
    const base = preview(draft, goals, intent.avoid, false)
    const proposal = base.propose()
    if (proposal.warning) return null
    const candidates = [proposal.plan]
    // Compare the automatic route alternatives defined by the game pack.
    // The unrestricted proposal stays available when a run needs both branches.
    const relevant = engine.dependencies(freshStart, goals)
    const groups = keys.flatMap((k) => (rules[k].oneOf && relevant.has(k) ? [rules[k].oneOf!] : []))
    let variants = [base.blocked]
    for (const group of groups) {
      variants = variants.flatMap((blocked) =>
        group
          .filter((k) => !blocked.has(k))
          .map((k) => new Set([...blocked, ...group.filter((x) => x !== k)])),
      )
    }
    for (const blocked of variants) {
      const branch = engine.solve(freshStart, goals, blocked, old)
      if (branch) candidates.push(branch)
    }
    const options = candidates.map((route) => {
      const seq = mergeOrder(route, old, base.blocked)
      const m = measure(seq)
      const preference = via && seq.includes(via === 'lift' ? 'cliff' : 'lift') ? 1 : 0
      const score = preference * 1e6 + m[intent.priority] * 10000 + m.steps * 100 + m.boss
      return { seq, score }
    })
    return options.sort((a, b) => a.score - b.score)[0].seq
  }
  let goals = must
  let route = solve(goals)
  if (!route) {
    const diagnostic = preview(draft, must, intent.avoid, false).propose().warning
    const impossible = must
      .filter((k) => !solve([k]))
      .map(label)
      .join('、')
    return {
      warning:
        (impossible ? '无法达成「' + impossible + '」。' : '') +
        (intent.avoid && preview(draft, must, false, false).propose().plan.length
          ? '「不打 Boss」与所需战斗冲突，请放宽限制或调整目标。'
          : diagnostic || '请调整目标或排除项。'),
    }
  }
  const kept: Key[] = [],
    dropped: Key[] = [],
    skipped: Key[] = []
  for (const k of unique(manual)) {
    const next = solve(unique([...goals, k]))
    if (!next) {
      dropped.push(k)
      continue
    }
    goals = unique([...goals, k])
    kept.push(k)
    route = next
  }
  // Optional goals may take a short detour but cannot force extra main-route bosses.
  const limit = measure(route)
  for (const k of wish) {
    const next = solve(unique([...goals, k]))
    if (!next || measure(next).boss > limit.boss || next.length > limit.steps + 3) {
      skipped.push(k)
      continue
    }
    goals = unique([...goals, k])
    route = next
  }
  // Insert only what must move ahead of the deadline. Leave every other pair in player order.
  if (outfit?.by) {
    const deadline = outfit.by
    const before = route.slice(0, route.indexOf(deadline))
    const gates = prerequisites({ ...outfit, by: undefined })
    const block = new Set([...excluded, deadline, ...keys.filter((k) => !route!.includes(k))])
    const move = new Set<Key>()
    for (const gate of gates) {
      if (achieved(before, gate)) continue
      const path = engine.solve(freshStart, [gate], block, route)
      if (path) for (const k of path) if (!before.includes(k)) move.add(k)
    }
    const ordered = [
      ...before,
      ...route.filter((k) => move.has(k)),
      ...route.slice(before.length).filter((k) => !move.has(k)),
    ]
    if (!checkRoute({ ...draft, route: ordered }, goals)) route = ordered
  }
  // A deadline can require a different set of witnesses, not just a reordering.
  // Search for a legal prefix without the deadline and replay it before solving the tail.
  if (outfit?.by) {
    const deadline = outfit.by
    const gates = prerequisites({ ...outfit, by: undefined })
    const before = route.slice(0, route.indexOf(deadline))
    if (gates.some((g) => !achieved(before, g))) {
      const limits = preview(draft, goals, intent.avoid, false).blocked
      const prefix = engine.solve(freshStart, gates, new Set([...limits, deadline]), route)
      if (prefix) {
        const tail = engine.solve(prefix.reduce(engine.apply, freshStart), goals, limits, route)
        if (tail && !checkRoute({ ...draft, route: [...prefix, ...tail] }, goals))
          route = [...prefix, ...tail]
      }
    }
  }
  const fail = checkRoute({ ...draft, route }, goals)
  if (fail) return { warning: fail.message }
  const rack = p.workspace.rack
  const extra = catalog.filter(
    (w) =>
      (w.id === 'veil' || w.id === 'sword') &&
      route.includes(w.id as Key) &&
      !old.includes(w.id as Key) &&
      !rack.list.some((x) => x.id === w.id),
  )
  const prior = extra.length
    ? { ...p.workspace, rack: { ...rack, list: [...rack.list, ...extra] } }
    : p.workspace
  return {
    plan: {
      ...p,
      workspace: equipWorkspace(prior, outfit, route),
      intent,
      order: route,
      optional: kept,
      cliff: route.includes('cliff'),
      via,
    },
    skipped,
    dropped,
  }
}
