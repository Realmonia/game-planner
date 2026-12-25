import { fieldBattles } from '../games/elden-ring/field.ts'
import { type Stage, type StopEvent } from '../games/elden-ring/preparation.ts'
import { type Key, type Sheet } from './model.ts'

export const enemy: Record<string, string> = {
  ...Object.fromEntries(fieldBattles.map((s) => [s.id, s.name])),
  greyoll: '桂奥尔',
  bellum: '湖区黑夜骑兵',
  iron: '恶兆玛尔基特',
  bell1: '结晶人',
  'altus-beast': '亚坛坠星兽',
  'sellia-beast': '瑟利亚坠星兽',
  bridge: '龙墓桥黑夜骑兵',
  roots: '双英雄石像鬼',
  dynasty: '兽爪马格纳斯',
}
export type Settings = { orders?: Partial<Record<Key, string[]>> }
type TrialSheet = Sheet & { support?: Settings }
export type Encounter = {
  id: string
  host: Key
  level: number
  owned: boolean
  heavy: boolean
  character: number
  target: number
  shortfall: string
  stones: number[]
  before: number
}
type Breakdown = { rows: Encounter[]; error?: string }
export const projections = new WeakMap<Stage, Breakdown>()
export const breakdown = (s: Stage) => projections.get(s) ?? { rows: [] }
export const settings = (d: Sheet) => (d as TrialSheet).support ?? {}
export function reordered(d: Sheet, s: Stage, id: string, by: number): TrialSheet {
  const ids = breakdown(s).rows.map((row) => row.id)
  const i = ids.indexOf(id)
  ids.splice(i, 1)
  ids.splice(i + by, 0, id)
  const config = settings(d)
  return { ...d, support: { ...config, orders: { ...config.orders, [s.boss]: ids } } }
}

// Keep travel, waiting for night and handing in a bell with their encounter.
function blocks(events: StopEvent[]) {
  const groups: { events: StopEvent[]; id?: string }[] = []
  for (const e of events) {
    const prior = groups.at(-1)
    if (e.boss && e.source) {
      const prefix =
        prior && !prior.id && /消磨时间至夜晚|^传送回瑟利亚/.test(prior.events[0].label)
          ? groups.pop()!.events
          : []
      groups.push({ id: e.source, events: [...prefix, e] })
    } else if (prior?.id && /^(圆桌厅堂 · 交付|回到入口赐福|离开结晶坑道)/.test(e.label))
      prior.events.push(e)
    else groups.push({ events: [e] })
  }
  return groups
}
// Only an earlier, explicitly ordered window can override an automatic pickup.
// Transfer the complete visit so the original checkpoint cannot pay out a second time.
export function takeEarlierVisit(stages: Stage[], id: string, index: number) {
  const stage = stages.find((s) => s.index > index && s.events.some((e) => e.boss && e.source === id))
  if (!stage) return
  const visits = blocks(stage.events)
  const visit = visits.find((g) => g.id === id)
  if (!visit) return
  stage.events = visits.filter((g) => g !== visit).flatMap((g) => g.events)
  return visit.events
}
export function sequence(s: Stage, order?: string[]) {
  if (!order) return s.events
  const groups = blocks(s.events)
  const named = groups.filter((g) => g.id)
  if (named.length !== order.length || named.some((g) => !order.includes(g.id!))) return s.events
  let i = 0
  return groups.flatMap((g) => {
    if (!g.id) return g.events
    const id = order[i++]
    return named.find((x) => x.id === id)!.events
  })
}
