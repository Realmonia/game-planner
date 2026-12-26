import { choices, equipment } from '../games/elden-ring/equipment.ts'
import { engine, snapshot, steps, type Key, type RecordState } from '../games/elden-ring/progress.ts'
import { atlas, type Id } from '../games/elden-ring/world.ts'
import type { Inventory } from './inventory.ts'
import { bossFlags } from './flagMilestones.ts'
import { graceFlags } from './flagGraces.ts'
import { graceGate, graceRegion } from './graceAreas.ts'
import { pickupGates } from './continue.ts'
import type { readEvents } from './events.ts'

export const categories = {
  weapon: '武器',
  shield: '盾牌',
  head: '头部',
  body: '身体',
  arms: '手臂',
  legs: '腿部',
  charm: '护符',
  spell: '法术',
  ash: '战灰',
  battle: '首领',
  grace: '赐福',
}
// 核对范围和指引来源见 docs/collection.md。结果只说明当前持有情况。
export const legendary = {
  传说武器: [
    '003E8FA0',
    '0020A760',
    '003E4180',
    '002F2650',
    '003010B0',
    '00F58390',
    '006C5660',
    '00305ED0',
    '00BA2840',
  ],
  传说护符: [
    '20000412',
    '2000041B',
    '20000474',
    '200004C5',
    '20000BF4',
    '20000BFE',
    '20000C12',
    '20000FA3',
  ],
  传说魔法和祷告: ['40001068', '40001072', '4000107C', '40001109', '400017DE', '40001A40', '40001BB2'],
}
const hints: Record<string, string> = {
  '0020A760':
    '从「城寨下部」赐福走上石桥，岔路先左转，再沿桥右转。看向左下方，依次跳到两层屋顶，沿梯子下到锁着的房间，开宝箱。',
  '0089C970': '到盖利德的驿站街遗迹西北侧找向下的楼梯。进入地下室，穿过房间后开门取宝箱。',
  '0010EFF0': '从野兽神殿往西，沿崖边逐层向下，寻找与龙徽盾护符同层的尸体。注意落差。',
}
export type Entry = {
  id: string
  kind: keyof typeof categories
  name: string
  region: Id
  status: 'done' | 'open' | 'check' | 'closed'
  reason: string
  detail: string
  search: string
  gates: Key[]
  source?: ReturnType<typeof choices>[number]
  // 进度变化可能使之前可行的途径关闭。
  before?: Key
}
type Events = ReturnType<typeof readEvents>
const kinds = new Map(equipment.map((item) => [item, choices(item).filter((p) => p.local !== 'start')]))
export function pickupHint(id: string) {
  const item = equipment.find((item) => item.id === id)
  return hints[id] ?? (item && kinds.get(item)?.[0]?.note)
}
const bossKeys = Object.keys(bossFlags) as Key[]
const locations = Object.entries(graceFlags).map(([id, name]) => ({
  id: +id,
  name,
  region: graceRegion(+id),
  gate: graceGate(+id),
}))
export function losses(state: RecordState, gates: Key[], before?: Key) {
  const causes = new Set(gates.flatMap((g) => engine.lossCauses(state, g)))
  if (before && state[before]) causes.add(before)
  return Array.from(causes, (k) => steps[k].name).join('、')
}
export function collectionFor(events: Events, inventory: Inventory, manual: Key[] = []) {
  const done = new Set([...events.done, ...manual.filter((k) => !events.pending.includes(k))])
  const base = snapshot([...done])
  const rows: Entry[] = []
  const blocked = new Set<string>()
  for (const [item, paths] of kinds) {
    const held = inventory.gear.get(item.id)
    const options = paths.map((source) => {
      const gates = pickupGates(source)
      const before =
        source.gate === 'capital' &&
        source.place === 'city' &&
        source.note.includes('王城罗德尔') &&
        !source.note.includes('神授桥')
          ? ('maliketh' as const)
          : undefined
      const lost = losses(base, gates, before)
      const resolved =
        source.boss && (done.has(source.boss as Key) || events.encounters.includes(source.boss))
      const handled =
        source.gate &&
        done.has(source.gate) &&
        !source.random &&
        !source.spend &&
        (source.gate in bossFlags || /^(取得|领取)/.test(steps[source.gate].name))
      const uncertain =
        resolved ||
        handled ||
        (source.conditional && !source.random) ||
        source.spend ||
        /支线|委托|入侵|改装|修改服装/.test(source.note)
      const rank = lost ? 4 : resolved || handled ? 3 : uncertain ? 2 : source.random ? 1 : 0
      return { gates, source, before, lost, rank }
    })
    // 优先可行途径，保留同级别来源的原有顺序。
    const { gates, source, before, lost, rank } = options.sort((a, b) => a.rank - b.rank)[0]
    const status = held ? 'done' : lost ? 'closed' : rank >= 2 ? 'check' : 'open'
    if (status === 'closed') blocked.add(item.id)
    const reason = held
      ? [
          held.carried ? '背包 ×' + held.carried : '',
          held.stored ? '仓库 ×' + held.stored : '',
          held.level ? '最高 +' + held.level : '',
        ]
          .filter(Boolean)
          .join(' · ')
      : lost
        ? '原途径已关闭，已记录「' + lost + '」。若曾取得，可手动确认。'
        : rank === 3
          ? '关联行动已完成，库存未找到。请核对是否已领取、卖出或转交。'
          : rank === 2
            ? '请先核对领取条件、任务或消耗品。'
            : source.random
              ? '随机掉落，可能需要反复刷取。'
              : '背包和仓库都未找到。'
    rows.push({
      id: item.id,
      kind: item.kind as Entry['kind'],
      name: item.name,
      region: source.place,
      status,
      reason,
      gates,
      source,
      before,
      detail: hints[item.id] ?? source.note,
      search: [item.name, item.en, item.group, source.note].join(' '),
    })
  }
  for (const key of bossKeys) {
    const step = steps[key],
      lost = losses(base, [key])
    const status = done.has(key)
      ? 'done'
      : lost
        ? 'closed'
        : events.pending.includes(key)
          ? 'open'
          : 'check'
    rows.push({
      id: 'battle-' + key,
      kind: 'battle',
      name: step.name,
      region: step.place,
      status,
      gates: [key],
      detail: step.detail,
      search: step.name + ' ' + step.detail,
      reason:
        status === 'done'
          ? '已击败'
          : lost
            ? '已记录「' + lost + '」'
            : status === 'check'
              ? '无法确认战斗记录。'
              : '尚无击败记录。',
    })
  }
  const graces = new Set(events.graces)
  for (const { id, name, region, gate } of locations) {
    const before = id >= 71100 && id <= 71109 ? ('maliketh' as const) : undefined
    const gates = gate ? [gate] : []
    const lost = losses(base, gates, before)
    const ended = events.ended && id === 71900
    const status = graces.has(name)
      ? 'done'
      : lost || ended
        ? 'closed'
        : events.incomplete
          ? 'check'
          : 'open'
    const detail = '前往「' + name + '」触碰赐福。' + atlas[region].summary
    rows.push({
      id: 'grace-' + id,
      kind: 'grace',
      name,
      region,
      status,
      detail,
      search: name,
      gates,
      before,
      reason:
        status === 'done'
          ? '已点亮'
          : ended
            ? '本周目已经看过结局。'
            : lost
              ? '原地点已关闭或改变，已记录「' + lost + '」。'
              : '未查到点亮记录。',
    })
  }
  return { rows, blocked, done, base }
}
export type Collection = ReturnType<typeof collectionFor>
export function countRegions(rows: Entry[]) {
  const counts: Partial<Record<Id, number>> = {}
  for (const r of rows) counts[r.region] = (counts[r.region] ?? 0) + 1
  return counts
}
