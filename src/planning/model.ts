import type { Session } from './arsenal.ts'
import type { EndingInput } from '../games/elden-ring/endings.ts'
import run from '../../examples/altus-ranni-finale.json' with { type: 'json' }
import supply from '../../examples/glaive-checkpoints.json' with { type: 'json' }
import campaign from '../../examples/moonveil-morgott.json' with { type: 'json' }
import { readPlan, loadPlan } from '../storage/plans.ts'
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
export type Scene = 'fresh' | 'run' | 'supply'
export type Sheet = RouteData & { goals: Key[]; ending?: EndingInput }
export const kit = readPlan(JSON.stringify(campaign)).build!
export const checkpoints = readPlan(JSON.stringify(supply)).prep!
export function start(scene: Scene): Sheet {
  if (scene === 'fresh')
    return { goals: [], route: [], base: freshStart, avoid: false, blade: false, excluded: [] }
  const p = readPlan(JSON.stringify(scene === 'run' ? run : supply))
  return { ...loadPlan(p, freshStart), goals: p.goals }
}
const short: Partial<Record<Key, string>> = {
  left: '左符节',
  right: '右符节',
  lift: '大升降机',
  cliff: '古遗迹断崖',
  killed: '马卡尔',
  altus: '亚坛高原',
  veil: '名刀月隐',
  loretta: '禁卫骑士罗蕾塔',
  joined: '加入菈妮',
  grace: '高原赐福休息',
  intel: '布莱泽调查',
  festival: '碎星祭典',
  radahn: '碎星拉塔恩',
  wolf: '拉达冈的红狼',
  queen: '满月女王',
  academyKey: '学院辉石钥匙',
  mend: '修复法环',
  bolt: '古兰桑克斯的雷电',
  scheme: '塞尔维斯的计划',
  delivered: '向菈妮交刀',
  morgott: '恶兆王蒙葛特',
  maliketh: '黑剑玛利喀斯',
  beast: '最终战',
  giant: '火焰巨人',
  loux: '荷莱·露',
  gideon: '百智爵士',
  rold: '洛德符节',
  forge: '点燃大锅',
  shade: '葛孚雷幻影',
  capital: '双卢恩进王城',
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
