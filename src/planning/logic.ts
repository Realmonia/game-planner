import { inspect, start, toggle, byId, type Key, type Sheet, type View } from './model.ts'
import type { Prep } from '../games/elden-ring/preparation.ts'
import { readPlan, loadPlan } from '../storage/plans.ts'
import { freshStart, engine } from '../games/elden-ring/progress.ts'
import campaign from '../../examples/moonveil-morgott.json' with { type: 'json' }

export const scenes = {
  supply: '剑刃戟两战',
  fresh: '从零开始',
  run: '38 步周目',
  gear: '月隐与暗月',
  live: '从实玩试排',
}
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
