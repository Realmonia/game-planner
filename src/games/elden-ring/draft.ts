import {
  engine,
  isBattle,
  keys,
  steps,
  preferences,
  rules,
  type Key,
  type RecordState,
} from './progress.ts'

import { simulateBuild, type Build } from './build.ts'
import { preconditions, type Prep } from './preparation.ts'
export type Draft = { base: RecordState; route: Key[]; excluded?: Key[]; build?: Build; prep?: Prep }
export const names = (list: readonly Key[]) => list.map((k) => steps[k].name).join('、')

export type Comparison = { original: Key[]; originalExcluded: Key[]; seen: Key[] }

// Automatic milestones have no executable step. Exclude all their entry actions.
function excludedActions(excluded: readonly Key[]) {
  return new Set(excluded.flatMap((k) => rules[k].oneOf ?? [k]))
}

// Replay in the original order. Another entrance may still satisfy the same gate.
export function cancelStep(
  { base, route, comparison, excluded = [] }: Draft & { comparison?: Comparison },
  target: Key,
  goals: Key[],
) {
  const before = route.reduce(engine.apply, base)
  const planned = keys.filter((k) => engine.value(before, k) === true && engine.value(base, k) !== true)
  if (!planned.includes(target)) return null
  const cancelled = excludedActions([target])
  const protect = goals.filter((k) => planned.includes(k))
  const kept: Key[] = []
  let state = base
  for (const k of route) {
    if (cancelled.has(k) || engine.gate(state, k) !== true) continue
    // Removing a reward may make a subsequent handover unsafe again.
    const effect = engine.analyze(state).impact(k, protect)
    if (effect.closes.length) continue
    kept.push(k)
    state = effect.after
  }
  return {
    route: kept,
    excluded: [...excluded, target],
    comparison: {
      original: comparison?.original ?? route,
      originalExcluded: comparison?.originalExcluded ?? excluded,
      seen: [...new Set([...(comparison?.seen ?? []), ...planned])],
    },
  }
}

// Explicit positive goals only. Never discard an unknown clause or polarity.
const aliases: Partial<Record<Key, string[]>> = {
  godrick: ['葛瑞克', '接肢'],
  rykard: ['拉卡德'],
  'blood-lord': ['鲜血君王蒙格'],
  iron: ['玛尔基特'],
  veil: ['月隐', '名刀月隐', '盖尔坑道熔岩土龙'],
  mend: ['通关', '修复法环', '普通结局'],
  bolt: ['古兰桑克斯的雷电', '雷枪'],
  maliketh: ['黑剑', '玛利喀斯'],
  morgott: ['蒙葛特', '恶兆王'],
  radahn: ['碎星', '拉塔恩', '碎星拉塔恩'],
  killed: ['马卡尔'],
  queen: ['满月女王', '蕾娜菈'],
  loretta: ['罗蕾塔'],
  sword: ['暗月大剑', '月光大剑'],
  charm: ['魔力对蝎'],
  altus: ['亚坛高原', '亚坛'],
  knife: ['猎杀指头刀'],
  delivered: ['交刀'],
  mimic: ['仿身泪滴'],
  ring: ['暗月戒指'],
  astel: ['艾丝缇'],
}
export function parseTargets(text: string) {
  const goals = new Set<Key>(),
    unmatched: string[] = []
  const normalized = text
    .trim()
    .replace(/的情况下(?:通过|通关)[。！!]?$/, '，通关')
    .replace(/(击败|打败|打|拿到|拿|取得|获取|领取)([^，,、。；;\s]+)通关[。！!]?$/, '$1$2，通关')
  for (const part of normalized.split(/(?:[，,、。；;\s]+|以及|和|并且|并)/).filter(Boolean)) {
    const noun = part.replace(/^(?:击败|打败|打|拿到|拿|取得|获取|领取|到达|抵达)/, '')
    const matches = keys.filter(
      (k) =>
        steps[k].name === part ||
        [steps[k].name.replace(/^(?:击败|取得|领取|抵达)/, ''), ...(aliases[k] ?? [])].includes(noun),
    )
    if (
      matches.length === 1 &&
      (!/^(?:击败|打)/.test(part) || isBattle(matches[0])) &&
      (!/^(拿|取得|获取|领取)/.test(part) ||
        matches[0] === 'veil' ||
        /^(取得|领取)/.test(steps[matches[0]].name))
    )
      goals.add(matches[0])
    else unmatched.push(part)
  }
  return { goals: [...goals], unmatched }
}

export type RouteData = Draft & { avoid: boolean; blade: boolean }
export function protectedGoals(draft: Draft, goals: Key[]): Key[] {
  return draft.build?.campaign?.charm && !goals.includes('charm') ? [...goals, 'charm'] : goals
}
// Edits and imported plans both stop at the first invalid step, before applying its effects.
export function checkRoute(draft: RouteData, goals: Key[]) {
  goals = protectedGoals(draft, goals)
  const { base, route, excluded = [], avoid, blade } = draft
  const { blocked } = preferences(base, avoid, blade, goals)
  const ban = excludedActions(excluded)
  let state = base
  for (const [index, k] of route.entries()) {
    const r = rules[k]
    const missing = engine.parents(state, k).filter((x) => engine.value(state, x) !== true)
    const late = r.before?.filter((x) => engine.value(state, x) === true) ?? []
    const fail = (reason: string) => ({
      index,
      message: '第 ' + (index + 1) + ' 步「' + steps[k].name + '」' + reason,
    })
    if (r.oneOf) return fail('这是自动达成的结果，请插入对应的行动。')
    if (ban.has(k)) return fail('已在本草稿排除。')
    if (blocked.has(k)) return fail('与不再打 Boss 的限制冲突。')
    if (state[k] === true) return fail('这一步已完成，不能重复。')
    if (late.length) return fail('已过获取时机，需先于「' + names(late) + '」。')
    if (r.via && engine.entrances(state, k) !== true)
      return fail('需任选一条入口 · ' + names([...r.via]))
    const threshold = engine.count(state, k)
    if (threshold && threshold.met !== true)
      return fail(
        '需从「' +
          names([...threshold.of]) +
          '」中完成至少 ' +
          threshold.min +
          ' 项，当前 ' +
          threshold.have.length +
          ' 项。',
      )
    if (missing.length) return fail('需先完成「' + names(missing) + '」。')
    if (engine.gate(state, k) !== true) return fail('进度不确定，请核对起点。')
    if (k === 'delivered' && state.charm === null && goals.includes('charm'))
      return fail('请先核对护符进度。')
    const after = engine.apply(state, k)
    const closes =
      engine.closures.has(k) || r.terminal
        ? goals.filter((g) => engine.lossCauses(after, g).length && !engine.lossCauses(state, g).length)
        : []
    if (closes.length) return fail('会错过追踪目标「' + names(closes) + '」，请先完成它。')
    state = after
  }
  return null
}

export function preview(draft: Draft, goals: Key[], avoid: boolean, blade: boolean) {
  goals = protectedGoals(draft, goals)
  const { base, route, excluded = [] } = draft
  const { blocked: policy } = preferences(base, avoid, blade, goals)
  const blocked = new Set([...policy, ...excludedActions(excluded)])
  let state = base
  const history = [base]
  for (const k of route) {
    if (blocked.has(k) || engine.gate(state, k) !== true) throw new Error('无法回放 ' + steps[k].name)
    state = engine.apply(state, k)
    history.push(state)
  }
  const { prefer } = preferences(state, avoid, blade, goals)
  if (draft.prep)
    prefer.unshift(
      ...(blade ? ['cliff' as Key, 'killed' as Key] : ['lift' as Key, 'left' as Key, 'right' as Key]),
      'grace',
    )
  if (draft.build?.campaign?.side === 'veil') prefer.unshift('veil')
  const analysis = engine.analyze(state, blocked, prefer)
  function propose(target?: Key) {
    const build = !target && draft.build ? simulateBuild(history, draft.build) : undefined
    const requested = target ? [target] : [...new Set([...goals, ...(build?.needed ?? [])])]
    const boss = draft.build?.campaign?.boss
    let plan: Key[] | null
    if (!target && draft.prep) {
      // Preserve the player's prefix. A later checkpoint cannot fund or unlock an earlier one.
      let current = state
      const result: Key[] = []
      const checks = draft.prep.checks
      const remaining = checks.filter((x) => engine.value(current, x.boss) !== true)
      for (const [i, check] of remaining.entries()) {
        const later = remaining.slice(i + 1).map((x) => x.boss)
        const prevent = new Set([...blocked, ...later])
        const prep = new Set(preconditions(draft.prep, check))
        const before = new Set([...prevent, check.boss])
        let path = engine.solve(current, [...prep], before, prefer)
        while (path) {
          const next = path.reduce(engine.apply, current)
          const lost = goals.filter((k) => !prep.has(k) && engine.lossCauses(next, k).length)
          if (!lost.length) break
          lost.forEach((k) => prep.add(k))
          path = engine.solve(current, [...prep], before, prefer)
        }
        const battle =
          path && engine.solve(path.reduce(engine.apply, current), [check.boss], prevent, prefer)
        if (!path || !battle)
          return {
            plan: [],
            warning: '无法排到「' + steps[check.boss].name + '」 · 请核对阶段顺序、前置与排除项。',
          }
        result.push(...path, ...battle)
        current = battle.reduce(engine.apply, path.reduce(engine.apply, current))
      }
      const tail = engine.solve(current, requested, blocked, prefer)
      plan = tail ? [...result, ...tail] : null
    } else if (build && boss && build.battle.index < 0 && build.beforeBattle.length) {
      // Only bring unrelated goals forward if a prerequisite would close their window.
      const prep = new Set(build.beforeBattle)
      const pending = new Set([...blocked, boss])
      let first = engine.solve(state, [...prep], pending, prefer)
      while (first) {
        const checkpoint = first.reduce(engine.apply, state)
        const lost = goals.filter((k) => !prep.has(k) && engine.lossCauses(checkpoint, k).length)
        if (!lost.length) break
        lost.forEach((k) => prep.add(k))
        first = engine.solve(state, [...prep], pending, prefer)
      }
      if (!first)
        return {
          plan: [],
          warning:
            '无法在「' +
            steps[boss].name +
            '」前按当前限制排齐装备前置。请检查取材点、目标等级或排除项。',
        }
      const rest = engine.solve(first.reduce(engine.apply, state), requested, blocked, prefer)
      plan = rest ? [...first, ...rest] : null
    } else plan = analysis.plan(requested)
    if (!plan) {
      const fallback = excluded.length && engine.solve(state, requested, policy, prefer)
      if (fallback) {
        const conflicts = excluded.filter((k) =>
          fallback.some((action) => excludedActions([k]).has(action)),
        )
        return {
          plan: [],
          warning: '没有满足当前排除条件的路线。可尝试解除「' + names(conflicts) + '」或调整目标。',
        }
      }
      return { plan: [], warning: '当前进度或限制下无法满足所选目标。' }
    }
    const after = plan.reduce(engine.apply, state)
    const closes = goals.filter(
      (k) => engine.lossCauses(after, k).length && !engine.lossCauses(state, k).length,
    )
    if (closes.length)
      return { plan, warning: '将错过「' + names(closes) + '」。请先规划该目标，或移除它。' }
    if (plan.includes('delivered') && state.charm === null && goals.includes('charm'))
      return { plan, warning: '先核对魔力对蝎的实际进度。' }
    return { plan, warning: '' }
  }
  return { state, history, analysis, propose, blocked }
}

// Keep the existing order. Only insert missing actions, never move a later user step.
export function projected(draft: RouteData, goals: Key[], prep: Prep) {
  const route: Key[] = []
  const input = { ...draft, build: undefined, prep, route }
  for (const k of draft.route) {
    const c = prep.checks.find((x) => x.boss === k)
    if (c) {
      const { state, blocked } = preview(input, goals, draft.avoid, draft.blade)
      const actions = engine.solve(
        state,
        preconditions(prep, c),
        new Set([...blocked, ...draft.route]),
        draft.blade ? ['cliff', 'killed'] : ['lift', 'left', 'right', 'grace'],
      )
      if (actions) route.push(...actions)
    }
    route.push(k)
    const issue = checkRoute(input, goals)
    if (issue) return { route: draft.route, warning: issue.message }
  }
  const suggestion = preview(input, goals, draft.avoid, draft.blade).propose()
  if (suggestion.warning) return { route: draft.route, warning: suggestion.warning }
  const combined = [...route, ...suggestion.plan]
  const error = checkRoute({ ...input, route: combined }, goals)
  return error ? { route: draft.route, warning: error.message } : { route: combined, warning: '' }
}
