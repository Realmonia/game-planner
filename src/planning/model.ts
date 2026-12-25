import { short } from '../games/elden-ring/names.ts'
import type { Session } from './arsenal.ts'
import type { EndingInput } from '../games/elden-ring/endings.ts'
import {
  preview,
  cancelStep,
  checkRoute,
  protectedGoals,
  type RouteData,
} from '../games/elden-ring/draft.ts'
import { engine, freshStart, steps, keys, rules, type Key } from '../games/elden-ring/progress.ts'
import { traceLosses, recoveryPoint } from '../games/elden-ring/conflicts.ts'
import { prepare } from '../games/elden-ring/preparation.ts'
import { simulateBuild } from '../games/elden-ring/build.ts'
import { byId } from '../games/elden-ring/sources.ts'

export type { Key }
export { isBattle } from '../games/elden-ring/progress.ts'
export { steps, keys, rules, byId }
export type Sheet = RouteData & { goals: Key[]; ending?: EndingInput }
export function start(_scene: 'fresh' = 'fresh'): Sheet {
  return { goals: [], route: [], base: freshStart, avoid: false, blade: false, excluded: [] }
}
export const label = (k: Key) => short[k] ?? steps[k].name.replace(/^(取得|击败|领取|抵达|进入)/, '')
export const track = (items: readonly Key[]) => items.map(label).join(' → ')
export const unique = (list: Key[]) => [...new Set(list)]
export const toggle = <T>(list: T[], value: T) =>
  list.includes(value) ? list.filter((x) => x !== value) : [...list, value]
export const sibling = (k: Key) => keys.find((other) => rules[other].oneOf?.includes(k))
export const links = (k: Key) =>
  keys.filter(
    (x) =>
      rules[x].oneOf?.includes(k) ||
      rules[x].needs?.includes(k) ||
      rules[x].count?.of.includes(k) ||
      rules[x].via?.includes(k),
  )
export const check = (s: Sheet) => checkRoute(s, s.goals)
export function inspect(d: Sheet) {
  const p = preview(d, d.goals, d.avoid, d.blade)
  const done = (k: Key) => engine.value(p.state, k) === true
  const parents = (k: Key) => engine.parents(p.state, k)
  const ready = (k: Key) => p.analysis.available.includes(k)
  const lost = traceLosses(p.history)
  const losses = (k: Key) => recoveryPoint(p.history, [k])
  const supply = d.prep && prepare(d.prep, d.base, d.route, d.avoid, (d as Session).rack?.sources)
  const build = d.build && simulateBuild(p.history, d.build)
  const goals = unique([
    ...d.goals,
    ...(d.prep?.checks.map((c) => c.boss) ?? []),
    ...(build?.needed ?? []),
  ])
  const pending = goals.filter((k) => !done(k))
  const needed = p.analysis.dependencies(pending)
  const next = p.analysis.available.filter((k) => needed.has(k))
  const excluded = (k: Key) => d.excluded?.includes(k)
  const note = (k: Key) => {
    if (excluded(k)) return '已排除'
    if (done(k)) return rules[k].oneOf ? '已达成' : '第 ' + (d.route.indexOf(k) + 1) + ' 步'
    if (ready(k)) return '现在可做'
    return {
      later: '缺前置',
      ready: '任选其一',
      restricted: '受限制',
      lost: '已错过',
      unknown: '待确认',
      done: '已达成',
    }[p.analysis.status(k)]
  }
  const exclude = (k: Key): Sheet => {
    const edit = done(k) ? cancelStep(d, k, protectedGoals(d, goals)) : null
    return {
      ...d,
      route: edit?.route ?? d.route,
      excluded: edit?.excluded ?? toggle(d.excluded ?? [], k),
    }
  }
  return {
    ...p,
    d,
    done,
    ready,
    parents,
    lost,
    losses,
    goals,
    pending,
    next,
    note,
    exclude,
    excluded,
    supply,
    build,
  }
}
export type View = ReturnType<typeof inspect>
