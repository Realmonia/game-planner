import type { Key } from '../games/elden-ring/progress.ts'
import type { SaveSlot } from './reader.ts'
import { graceFlags } from './flagGraces.ts'
import {
  actionFlags,
  bossFlags,
  conversationFlags,
  encounterFlags,
  rewardFlags,
} from './flagMilestones.ts'

// undefined / null 均保留为未知。赐福没点亮，不能证明玩家没到过该地区。
export function readEvents(slot: Pick<SaveSlot, 'flag' | 'cycle'>) {
  const { cycle } = slot
  let incomplete = false
  function flag(id: number) {
    const value = slot.flag(id)
    if (value == null) incomplete = true
    return value
  }
  const done: Key[] = []
  const pending: Key[] = []
  const notes: string[] = []
  const graces = Object.entries(graceFlags).flatMap(([id, name]) => (flag(+id) ? [name] : []))
  function record(key: Key, state: boolean | null) {
    if (state === true) done.push(key)
    if (state === false) pending.push(key)
  }
  function read(table: Partial<Record<Key, number>>) {
    for (const [key, id] of Object.entries(table)) record(key as Key, flag(id))
  }
  function reached(key: Key, ...ids: number[]) {
    if (ids.some((id) => flag(id) === true)) done.push(key)
  }

  const encounters = Object.entries(encounterFlags).flatMap(([key, id]) => (flag(id) ? [key] : []))
  read(bossFlags)
  // 看过结局后可以继续探索。规则中完成结局会终止整条路线，不能当作普通行动写入。
  const ended = flag(120) === true && done.includes('beast')
  if (ended) {
    const stars = flag(21)
    const flame = flag(22)
    const ending = stars && flame === false ? '群星时代' : flame && stars === false ? '癫火之王' : ''
    notes.push('本周目已看过结局' + (ending ? '「' + ending + '」' : '') + '，仍可继续探索。')
  }
  function result() {
    if (incomplete) notes.push('部分事件记录无法读取。未确认的进度不会直接标为未完成。')
    return { done, pending, graces, notes, ended, encounters, incomplete }
  }
  if (cycle !== 1) {
    notes.push('仅在首周目核对支线进度。这里列出已识别的首领和赐福。')
    return result()
  }

  for (const [key, id] of Object.entries(rewardFlags)) if (flag(id)) encounters.push(key)
  read(actionFlags)
  for (const [key, id] of Object.entries(conversationFlags)) reached(key as Key, id)

  // 取得猎杀指头刀、把刀交出去和领取魔力对蝎是三个不同的行动。
  // 不同版本有些对话记录不会保留，优先采用交付奖励和后续阶段交叉确认。
  const turnedIn = [400391, 1034509421, 1034509433, 3749]
  if (turnedIn.some((id) => flag(id))) done.push('delivered')
  else if (turnedIn.every((id) => flag(id) === false) && flag(1034509420) === false)
    pending.push('delivered')
  if (done.includes('delivered')) done.push('joined')
  else reached('joined', 1034509416, 3748)
  if (flag(1034509424) && flag(3741)) done.push('amberBetrayal')
  reached('doll', 12019257, 12019258)
  reached('ring', 114, 14000676)
  if (done.includes('delivered') && !done.includes('charm')) {
    notes.push(
      pending.includes('charm')
        ? '已向菈妮交刀，未见塞尔维斯发放魔力对蝎的记录。此途径已关闭。'
        : '已向菈妮交刀。无法确定之前是否领过魔力对蝎，请核对。',
    )
  }

  // 癫火是否已经解除和当初是否接受过癫火分开记录。
  record('frenzy', done.includes('cure') || flag(108))
  if (!ended && done.includes('frenzy') && pending.includes('cure'))
    notes.push('仍有癫火。要选择其他结局，需要先用米凯拉的针解除。')
  if (flag(1051569255) && flag(15009205)) done.push('millicentPrayer')
  if (done.includes('maliketh') && pending.includes('bolt'))
    notes.push('王城已变成灰城，原位置无法再拾取古兰桑克斯的雷电。')

  // 用实际到达的赐福或区域内部战斗作为正面证据。神授桥可经传送陷阱到达，不能当作进城。
  reached('capital', 71100, 71101, 71102, 71103, 71104, 71105, 71107, 71108, 11000850, 11000800)
  reached('fortManor', 71108)
  reached('shunningGrounds', 73500, 73501, 73502, 73503, 73504)
  reached(
    'rold',
    76501,
    76503,
    76504,
    76505,
    76506,
    76507,
    76508,
    76509,
    76510,
    76520,
    76521,
    76522,
    76523,
    76524,
    1252520800,
  )
  reached('forge', 118, 71302, 71303, 71304, 71306, 13000850)
  reached('manorGate', 71602, 71603, 71604)
  reached('prisonTown', 71603, 71604)
  reached('nokron', 71271, 71221, 71224, 71225, 71226, 12020850)
  reached('necropolis', 71214, 71215, 71219, 400394)
  reached('lakeRot', 71216, 71218, 12040800)
  reached('waterfall', 71218, 12040800)
  reached('moon', 76250, 76251, 76252, 1035420150)
  reached('deepAccess', 71230, 71231, 71232, 71233, 71234, 71235, 12030800)
  reached('mohgAccess', 71250, 71251, 71252, 71253, 12050800)
  if (done.includes('solHalf') && done.includes('albus'))
    reached('secret', 73020, 76550, 76551, 76652, 76653, 71506)
  reached(
    'altus',
    76300,
    76301,
    76302,
    76303,
    76304,
    76305,
    76306,
    76307,
    76308,
    76309,
    76310,
    76311,
    76312,
    76313,
    76314,
  )
  return result()
}
