import { inspect, toggle, byId, type Key, type Sheet, type View } from './model.ts'
import type { Prep } from '../games/elden-ring/preparation.ts'
import { engine } from '../games/elden-ring/progress.ts'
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
