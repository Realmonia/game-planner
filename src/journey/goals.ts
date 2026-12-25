import {
  imbuedDoor,
  imbuedSupply,
  imbuedSources,
  dragonIncome,
  heartsFrom,
  heartsNeeded,
} from '../games/elden-ring/routeSupplies.ts'
import { legacyCliff } from '../games/elden-ring/itinerary.ts'
import { legacyGoals } from '../storage/legacyJourney.ts'
import { replaceable } from './routeChoices.ts'
import { detours, fightCosts, fightDetours, preferenceCost } from './preferences.ts'
import { achievementBosses, questOutcomes, nightGate } from '../games/elden-ring/objectives.ts'
import { equipment, togglePickup, acquisitions } from '../games/elden-ring/equipment.ts'
import { equipWorkspace, prerequisites } from './kitPlan.ts'
import { preview, checkRoute, parseTargets } from '../games/elden-ring/draft.ts'
import {
  engine,
  preferredOpening,
  freshStart,
  keys,
  rules,
  steps,
  type Key,
  type RecordState,
} from '../games/elden-ring/progress.ts'
import { byId, label, start, unique } from '../planning/model.ts'
import { catalog, encounters, presetGate } from '../planning/arsenal.ts'
import type { Plan } from './model.ts'

import { setFightOption, type Intent, type Mode, type GoalMode } from './intent.ts'
export * from './intent.ts'
export type Editor = { name: string; intent: Intent; fresh: boolean; text: string }
export const emptyIntent = (): Intent => ({ targets: [], priority: 'boss', avoid: false })
export const legacyIntent: Intent = {
  ...emptyIntent(),
  targets: legacyGoals.map((key) => ({ key, mode: 'must' })),
}
export const requestOf = (plan: Plan) => plan.intent ?? legacyIntent
export const editorFor = (plan: Plan, fresh = false): Editor => ({
  name: plan.name,
  intent: requestOf(plan),
  fresh,
  text: '',
})
export const targetName = (key: Key) => questOutcomes[key] ?? steps[key].name
export const optionalStepBudget = 3
export function visibleTargets(intent: Intent): { key: Key; mode: GoalMode }[] {
  return [
    ...intent.targets.flatMap(({ key, mode }) => (mode === 'exclude' ? [] : [{ key, mode }])),
    ...(intent.avoidKeys ?? [])
      .filter((key) => key !== nightGate)
      .map((key) => ({ key, mode: 'avoid' as const })),
  ]
}
export const avoidsNight = (intent: Intent) => !!intent.avoidKeys?.includes(nightGate)
export function preferSkip(intent: Intent, key: Key, enabled = true): Intent {
  const { avoidKeys = [], ...rest } = intent
  const next = enabled ? unique([...avoidKeys, key]) : avoidKeys.filter((k) => k !== key)
  return next.length ? { ...rest, avoidKeys: next } : rest
}
export function addAchievementBosses(intent: Intent) {
  if (listFor(intent, 'exclude').some((k) => achievementBosses.includes(k))) return intent
  return achievementBosses.reduce((next, key) => upsert(next, key, 'must'), intent)
}
export const listFor = (intent: Intent, mode: Mode) =>
  intent.targets.filter((t) => t.mode === mode).map((t) => t.key)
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
  const seen = new Map<Key, GoalMode>()
  const clauses = text
    .trim()
    .replace(/^目标\s*[:：]\s*/, '')
    .replace(/但(?:是)?\s*(?=(?:尽量)?(?:避免|不打|避开|禁止|排除|少打|优先))/g, '，')
    .replace(/(多人战|群战|单体战|单挑|重复(?:或)?换皮|重复|换皮)\s*(?:boss|首领)/gi, '$1')
    .replace(/((?:单体战|单挑|多人战|群战|重复|换皮))通关/g, '$1，通关')
    .replace(/的情况下(?:通过|通关)[。！!]?$/, '，通关')
    .replace(/(?:全部|所有)成就\s*(?:boss|首领)/gi, '全部成就首领')
    .replace(/(?:尽量)?(?:不打|避免|避开|禁止|排除)\s*(?:boss|首领)/gi, '，不打首领，')
    .replace(/(排除|禁止|不打|不拿|跳过|避开|避免)([^，,、。；;\s]+)通关[。！!]?$/, '$1$2，通关')
    .replace(/(?:尽量)?少打\s*(?:boss|首领)/gi, '，少打首领，')
    .split(/(以及|和|、)|(?:[，,。；;\s]+|并且|并)/)
    .filter(Boolean)
  let previous: GoalMode = 'must',
    linked = false
  for (const part of clauses) {
    if (['以及', '和', '、'].includes(part)) {
      linked = true
      continue
    }
    const inherited: GoalMode = linked ? previous : 'must'
    linked = false
    if (
      /^(?:尽量)?(?:优先|偏好|多打)(?:单体战|单挑)$|^(?:尽量)?(?:少打|避开|避免|不打)(?:多人战|群战)$/.test(
        part,
      )
    ) {
      intent = setFightOption(intent, 'solo', true)
      previous = 'avoid'
      continue
    }
    if (
      /^(?:尽量)?(?:少打|避开|避免|不打)(?:重复(?:或)?换皮|重复|换皮)$/.test(part) ||
      (inherited === 'avoid' && /^(?:重复(?:或)?换皮|重复|换皮)$/.test(part))
    ) {
      intent = setFightOption(intent, 'variety', true)
      previous = 'avoid'
      continue
    }
    if (/^(?:打|击败)?全部成就首领$/.test(part)) {
      previous = 'must'
      const next = addAchievementBosses(intent)
      if (next === intent) errors.push(part + '（请先在路线规划取消成就 Boss 的排除）')
      else {
        intent = next
        for (const k of achievementBosses) seen.set(k, 'must')
      }
      continue
    }
    if (part === '不打首领' || part === '少打首领') {
      previous = 'avoid'
      intent = { ...intent, avoid: true }
      continue
    }
    const negative = /^(?:尽量)?(?:排除|禁止|不打|不拿|跳过|避开|避免)/
    const mode: GoalMode = negative.test(part)
      ? 'avoid'
      : /^(顺路|尽量|可选)/.test(part)
        ? 'wish'
        : /^(必达|打|击败|拿|取得|通关|完成|领取|走完)/.test(part)
          ? 'must'
          : inherited
    previous = mode
    const phrase = part
      .replace(negative, '')
      .replace(/^(顺路|尽量|可选|必达)/, '')
      .replace(/[菈拉][妮尼](?:的)?(?:支线|任务)$/, '菈妮支线')
    if (mode === 'avoid' && phrase === '夜战') {
      intent = preferSkip(intent, nightGate)
      continue
    }
    const quest = phrase.replace(/^(?:做完|完成|走完|做)/, '')
    const outcomes = Object.entries(questOutcomes).filter(([, name]) => name.split(' · ')[0] === quest)
    const result =
      outcomes.length === 1 ? { goals: [outcomes[0][0] as Key], unmatched: [] } : parseTargets(phrase)
    if (mode === 'must' && (!result.goals.length || /^(?:拿|取得|获取|领取)/.test(phrase))) {
      const noun = phrase.replace(/^(?:拿到|拿|取得|获取|领取)/, '')
      const matches = equipment.filter((i) => i.name === noun)
      if (matches.length === 1) {
        const id = matches[0].id
        for (const k of result.goals) {
          if (seen.get(k) === 'wish') errors.push(part)
          seen.set(k, mode)
        }
        if (!intent.outfit?.obtain?.includes(id))
          intent = { ...intent, outfit: togglePickup(intent.outfit, id) }
        continue
      }
      if (matches.length > 1) {
        errors.push(part)
        continue
      }
    }
    if (!result.goals.length || result.unmatched.length) {
      errors.push(part)
      continue
    }
    for (const k of result.goals) {
      if (mode === 'avoid') {
        intent = preferSkip(intent, k)
        continue
      }
      if (listFor(intent, 'exclude').includes(k)) {
        errors.push(part + '（请先在路线规划取消排除）')
        continue
      }
      if (seen.has(k) && seen.get(k) !== mode) errors.push(part)
      seen.set(k, mode)
      intent = upsert(intent, k, mode)
    }
  }
  return { intent: errors.length ? base : intent, errors }
}
function measure(route: Key[]) {
  return {
    boss: route.filter((k) => steps[k].boss).length,
    steps: route.length,
  }
}
export const achieved = (order: Key[], k: Key, initial = freshStart) =>
  engine.value(order.reduce(engine.apply, initial), k) === true
// Try to insert only the missing steps, retaining every pair of surviving steps in order.
// A new deadline can force insertions before the old handover or burning of the capital.
function mergeOrder(route: Key[], old: Key[], blocked: Set<Key>, initial: RecordState) {
  if (!old.length) return route
  const kept = old.filter((k) => route.includes(k))
  const order = kept.slice()
  for (const [i, k] of route.entries()) {
    if (order.includes(k)) continue
    const next = route.slice(i + 1).find((x) => order.includes(x))
    order.splice(next ? order.indexOf(next) : order.length, 0, k)
  }
  const allowed = (list: Key[]) => {
    let state = initial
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
  let state = initial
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
      initial,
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
  via: Plan['via'] = p.via ?? (!p.intent && p.cliff ? legacyCliff : undefined),
  progress?: { base: RecordState; hearts: number; keys: number },
): Proposal {
  const initial = progress?.base ?? freshStart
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
  const excluded = listFor(intent, 'exclude')
  const noNight = excluded.includes(nightGate)
  const nightFight =
    noNight &&
    [
      ...requiredFights,
      ...Object.keys(p.workspace.rack.pins).filter((id) => !p.workspace.autoGear?.[id]),
    ].find((id) => byId.get(id)?.night)
  if (nightFight)
    return {
      warning:
        '「' +
        byId.get(nightFight)!.name +
        '」需要夜战，请更换来源、移出该战或在路线规划取消夜间行动的排除。',
    }
  const conflict = selection.find(
    (a) =>
      !a.start &&
      a.source?.boss &&
      encounters(a.source.boss).some(
        (id) => p.workspace.rack.preference.excluded.includes(id) || excluded.includes(id as Key),
      ),
  )
  if (conflict) return { warning: conflict.item.name + ' · 所需战斗已排除，请更换来源或调整限制。' }
  const must = unique([...listFor(intent, 'must'), ...prerequisites(outfit)]),
    wish = listFor(intent, 'wish')
  if (!progress && !must.length && !selection.length) return { warning: '请至少选择一个必达目标。' }
  const banned = p.workspace.rack.preference.excluded.filter((id): id is Key => Object.hasOwn(steps, id))
  const draft = { ...start('fresh'), base: initial, excluded: unique([...excluded, ...banned]) }
  // Equipment encounters and retained manual supply pins can make a progress
  // fight a repeat even when its family only occurs once in the main route.
  const pins = Object.entries(p.workspace.rack.pins).filter(([id]) => !p.workspace.autoGear?.[id])
  const retainedHosts = intent.fightPreferences?.length
    ? pins.map(([, host]) => host).filter((host) => old.includes(host))
    : []
  const extraFights = (seq: Key[]) => [
    ...requiredFights,
    ...pins.filter(([, host]) => seq.includes(host)).map(([id]) => id),
  ]
  const styleCost = (seq: Key[]) =>
    intent.fightPreferences?.length ? fightCosts(intent, [...extraFights(seq), ...seq]).cost : 0
  const solve = (goals: Key[]) => {
    if (!goals.length) return []
    const base = preview(draft, goals, false, false)
    const proposal = base.propose()
    if (proposal.warning) return null
    const candidates = [proposal.plan]
    // Compare the automatic route alternatives defined by the game pack.
    // The unrestricted proposal stays available when a run needs both branches.
    const relevant = engine.dependencies(initial, goals)
    const groups = keys.flatMap((k) => (rules[k].oneOf && relevant.has(k) ? [rules[k].oneOf!] : []))
    let variants = [base.blocked]
    for (const group of groups) {
      variants = variants.flatMap((blocked) =>
        group
          .filter((k) => !blocked.has(k))
          .map((k) => new Set([...blocked, ...group.filter((x) => x !== k)])),
      )
    }
    const prefer = old.length ? old : preferredOpening
    for (const blocked of variants) {
      const branch = engine.solve(initial, goals, blocked, prefer)
      if (branch) candidates.push(branch)
    }
    const defaults = candidates.length
    candidates.push(...detours(intent, goals, base.blocked, prefer, relevant, initial))
    for (const k of replaceable(proposal.plan, goals, base.blocked)) {
      const branch = engine.solve(initial, goals, new Set([...base.blocked, k]), prefer)
      if (branch) candidates.push(branch)
    }
    const evaluate = (route: Key[], index: number) => {
      const seq = mergeOrder(route, old, base.blocked, initial)
      const m = measure(seq)
      const override = via && rules.altus.oneOf!.some((k) => k !== via && seq.includes(k)) ? 1 : 0
      return {
        seq,
        override,
        lostPins: retainedHosts.filter((host) => !seq.includes(host)).length,
        m,
        cost: preferenceCost(intent, seq),
        style: styleCost(seq),
        swapped: Number(index >= defaults),
      }
    }
    const compare = (a: ReturnType<typeof evaluate>, b: ReturnType<typeof evaluate>) =>
      a.override - b.override ||
      a.lostPins - b.lostPins ||
      a.cost - b.cost ||
      (intent.avoid ? a.m.boss - b.m.boss : 0) ||
      a.style - b.style ||
      a.m.boss - b.m.boss ||
      a.swapped - b.swapped ||
      a.m.steps - b.m.steps
    const best = candidates.map(evaluate).sort(compare)[0]
    if (!best.style) return best.seq
    const more = fightDetours(intent, best.seq, goals, base.blocked, extraFights, initial)
    return [best, ...more.map((route) => evaluate(route, defaults))].sort(compare)[0].seq
  }
  let goals = must
  let route = solve(goals)
  if (!route) {
    const diagnostic = preview(draft, must, false, false).propose().warning
    const impossible = must
      .filter((k) => !solve([k]))
      .map(label)
      .join('、')
    return {
      warning:
        (impossible ? '无法达成「' + impossible + '」。' : '') + (diagnostic || '请调整目标或排除项。'),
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
    if (
      !next ||
      preferenceCost(intent, next) > preferenceCost(intent, route) ||
      styleCost(next) > styleCost(route) ||
      measure(next).boss > limit.boss ||
      next.length > limit.steps + optionalStepBudget
    ) {
      skipped.push(k)
      continue
    }
    goals = unique([...goals, k])
    route = next
  }
  // The first belfry chest is free. A second or third portal needs its
  // own chest, including when all the portals were selected manually.
  const freePortals = progress
    ? imbuedSupply(new Set(keys.filter((k) => initial[k] === true)), progress.keys).count
    : 1
  const portals = route.filter(imbuedDoor)
  const chests: Key[] = []
  for (const door of portals.slice(freePortals)) {
    const choices = [...imbuedSources]
      .filter((k) => !chests.includes(k) && initial[k] !== true)
      .sort((a, b) => Number(route!.includes(b)) - Number(route!.includes(a)))
    for (const key of choices) {
      const more = unique([...goals, key])
      const candidate: Key[] | null = route.includes(key) ? route : solve(more)
      if (!candidate) continue
      chests.push(key)
      goals = more
      route = candidate
      break
    }
  }
  // Count finite heart drops across prayers. Compare the additional fights
  // rather than assuming the first dragon pays for every exchange.
  const held = progress?.hearts ?? 0
  const need = Math.max(0, heartsNeeded(selection) - held)
  const early = outfit?.by ? Math.max(0, heartsNeeded(selection.filter((x) => x.slot)) - held) : 0
  const heartGates: Key[] = []
  if (need) {
    const candidates = [...dragonIncome.keys()].filter(
      (k) => !draft.excluded.includes(k) && initial[k] !== true,
    )
    const inTime = new Set(
      early
        ? candidates.filter(
            (k) =>
              k !== outfit?.by && engine.solve(initial, [k], new Set([...draft.excluded, outfit!.by!])),
          )
        : [],
    )
    const incomeBefore = (seq: Key[]) => heartsFrom(seq.filter((k) => inTime.has(k)))
    const shortfall = (seq: Key[]) => Math.max(need - heartsFrom(seq), early - incomeBefore(seq))
    let left = shortfall(route)
    while (left > 0) {
      const choices = candidates
        .flatMap((k) => {
          if (route!.includes(k)) return []
          const path = engine.solve(initial, [k], new Set(draft.excluded), route!)
          if (!path) return []
          const extra = path.filter((x) => !route!.includes(x))
          const gain = heartsFrom(extra)
          return [
            {
              k,
              extra,
              gain,
              ratio: Math.min(gain, left) / Math.max(1, measure(extra).boss),
              cost: preferenceCost(intent, extra),
            },
          ]
        })
        .sort(
          (a, b) =>
            a.cost - b.cost || b.ratio - a.ratio || a.extra.length - b.extra.length || a.gain - b.gain,
        )
      let improved = false
      for (const { k } of choices) {
        const more = unique([k, ...goals])
        const proposed = solve(more)
        if (!proposed || shortfall(proposed) >= left) continue
        route = proposed
        goals = more
        left = shortfall(route)
        improved = true
        break
      }
      if (!improved) break // visible shortage, no invented drop
    }
    if (early) {
      for (const k of route) {
        if (inTime.has(k)) heartGates.push(k)
        if (heartsFrom(heartGates) >= early) break
      }
    }
  }
  // Insert only what must move ahead of the deadline. Leave every other pair in player order.
  if (outfit?.by) {
    const deadline = outfit.by
    const before = route.slice(0, route.indexOf(deadline))
    const gates = unique([
      ...prerequisites({ ...outfit, obtain: undefined, by: undefined }),
      ...heartGates,
    ])
    const block = new Set([...excluded, deadline, ...keys.filter((k) => !route!.includes(k))])
    const move = new Set<Key>()
    for (const gate of gates) {
      if (achieved(before, gate, initial)) continue
      const path = engine.solve(initial, [gate], block, route)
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
    const gates = unique([
      ...prerequisites({ ...outfit, obtain: undefined, by: undefined }),
      ...heartGates,
    ])
    const before = route.slice(0, route.indexOf(deadline))
    if (gates.some((g) => !achieved(before, g, initial))) {
      const limits = preview(draft, goals, false, false).blocked
      const prefix = engine.solve(initial, gates, new Set([...limits, deadline]), route)
      if (prefix) {
        const tail = engine.solve(prefix.reduce(engine.apply, initial), goals, limits, route)
        if (tail && !checkRoute({ ...draft, route: [...prefix, ...tail] }, goals))
          route = [...prefix, ...tail]
      }
    }
  }
  // Reordering in later solves can move a chest behind its portal. Do this
  // only on the final order, preserving the order of all unrelated actions.
  const doors = route.filter(imbuedDoor)
  for (const [i, door] of doors.slice(freePortals).entries()) {
    const before = route.slice(0, route.indexOf(door))
    if (chests.filter((key) => before.includes(key)).length > i) continue
    const key = chests.find((k) => !before.includes(k))
    if (!key) continue
    const prefix = engine.solve(
      initial,
      [key],
      new Set([door, ...keys.filter((k) => !route!.includes(k))]),
      route,
    )
    if (!prefix) continue
    const move = prefix.filter((k) => !before.includes(k))
    const ordered: Key[] = [
      ...before,
      ...move,
      ...route.slice(before.length).filter((k) => !move.includes(k)),
    ]
    if (!checkRoute({ ...draft, route: ordered }, goals)) route = ordered
  }
  const fail = checkRoute({ ...draft, route }, goals)
  if (fail) return { warning: fail.message }
  const rack = p.workspace.rack
  const extra = catalog.filter((w) => {
    const gate = presetGate(w.id)
    return gate && route.includes(gate) && !old.includes(gate) && !rack.list.some((x) => x.id === w.id)
  })
  const previousNight = listFor(requestOf(p), 'exclude').includes(nightGate)
  const prior = {
    ...p.workspace,
    rack: {
      ...rack,
      preference: noNight || previousNight ? { ...rack.preference, night: !noNight } : rack.preference,
      list: extra.length ? [...rack.list, ...extra] : rack.list,
    },
  }
  return {
    plan: {
      ...p,
      workspace: equipWorkspace(prior, outfit, route, initial),
      intent,
      order: route,
      optional: kept,
      cliff: route.includes(legacyCliff),
      via,
    },
    skipped,
    dropped,
  }
}
