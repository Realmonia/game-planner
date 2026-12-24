import { inspect, start, toggle, byId, type Key, type Sheet, type View } from '../model'
import {
  prepare,
  type Prep,
  type Stage,
  type PrepReport,
} from '../../../src/games/elden-ring/preparation'
import { fmt } from '../../../src/games/elden-ring/build'
import { readPlan, loadPlan } from '../../../src/storage/plans'
import { freshStart, engine } from '../../../src/games/elden-ring/progress'
import campaign from '../../../examples/moonveil-morgott.json'

export const variants = { C: '节点侧栏', D: '补给支线', E: '强化刻度', F: '路线对照' }
export const scenes = {
  supply: '剑刃戟两战',
  fresh: '从零开始',
  run: '38 步周目',
  gear: '月隐与暗月',
  live: '从实玩试排',
}
export type Mode = keyof typeof variants
export type Scene = keyof typeof scenes
export function seed(scene: Scene, live?: Sheet): Sheet {
  if (scene === 'live') return live ?? start('fresh')
  if (scene !== 'gear') return start(scene)
  const p = readPlan(JSON.stringify(campaign))
  return { ...loadPlan(p, freshStart), goals: p.goals }
}
export function review(d: Sheet) {
  const v = inspect(d)
  const note = v.note
  return { ...v, note: (k: Key) => (engine.value(d.base, k) === true ? '实玩已达成' : note(k)) }
}
export type Desk = {
  v: View
  base: View
  mode: Mode
  selected: Key
  select: (k: Key) => void
  locate: (k: Key) => void
  apply: (d: Sheet, message: string) => void
  edit: (prep: Prep, message: string) => void
}
export const shortSites: Record<string, string> = {
  greyoll: '桂奥尔',
  bridge: '龙墓桥黑夜骑兵',
  'altus-beast': '亚坛坠星兽',
  'sellia-beast': '瑟利亚坠星兽',
  bellum: '湖区黑夜骑兵',
  iron: '铁砥石刀',
  bell1: '矿工铃珠 1',
}
export const site = (id: string) => shortSites[id] ?? byId.get(id)?.name ?? id
export const setSource = (p: Prep, id: string): Prep => ({ ...p, excluded: toggle(p.excluded, id) })
export const setTarget = (p: Prep, k: Key, target: number): Prep => ({
  ...p,
  checks: p.checks.map((c) => (c.boss === k ? { ...c, target } : c)),
})
export function limits(p: Prep, k: Key) {
  const i = p.checks.findIndex((c) => c.boss === k)
  return [p.checks[i - 1]?.target ?? 1, p.checks[i + 1]?.target ?? 25]
}
export function calculate(v: View, p: Prep) {
  return prepare(p, v.d.base, v.d.route, v.d.avoid)
}
export const stageTitle = (k: Key) => (k === 'wolf' ? '红狼' : k === 'radahn' ? '碎星' : '')
export const delta = (n: number) => (n > 0 ? '+' : '') + fmt(n)
export function changes(before: PrepReport, after: PrepReport) {
  const log: string[] = []
  const fights = (s: Stage) => s.events.filter((e) => e.boss && e.source).map((e) => e.source!)
  for (const s of after.stages) {
    for (const id of fights(s)) {
      const was = before.stages.find((x) => fights(x).includes(id))
      if (!was) log.push('新增' + site(id) + '（' + delta(byId.get(id)?.income ?? 0) + '）')
      else if (was.boss !== s.boss)
        log.push(site(id) + (was.index > s.index ? '提前' : '推后') + '到' + stageTitle(s.boss) + '前')
    }
  }
  for (const s of before.stages)
    for (const id of fights(s)) if (!after.used.has(id)) log.push('移出' + site(id))
  return log
}
