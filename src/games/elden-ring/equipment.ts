import records from './items.json' with { type: 'json' }
import { engine, isBattle, keys, type Key, type RecordState } from './progress.ts'
import type { Id } from './world.ts'

type Acquisition = {
  note: string
  place: Id
  gate?: Key
  boss?: string
  conditional?: boolean
  random?: boolean
}
export type Item = {
  paths: Acquisition[]
  id: string
  name: string
  en: string
  kind: string
  group: string
  note: string
  kg?: number
  req?: number[]
  mat?: number
  bonus?: Record<string, number>
  mult?: number
  family?: string
  allow?: string[]
  aff?: string[]
  memory?: number
}
// Stable item IDs and path indices keep localization and old plans independent.
const questPickups: Record<string, Key> = {
  '02082C10/0': 'seal',
  '200004CE/0': 'alexEarly',
  '200004CF/0': 'alexDuel',
  '200008A2/0': 'jarBairn',
  '2000042E/0': 'millicent',
  '200004E2/0': 'earlyProsthesis',
  '200004E2/1': 'duel-millicent',
  '20000821/0': 'aid-millicent',
  '40001216/0': 'thops',
  '80007918/0': 'thops',
  '100FDEE4/0': 'runeOrder',
  '100FDF48/0': 'runeOrder',
  '100FDFAC/0': 'runeOrder',
  '003DF360/0': 'sword',
  '10029874/0': 'sword',
  '100298D8/0': 'sword',
  '1002993C/0': 'sword',
  '10029C5C/0': 'sword',
  '1009EEF8/0': 'diallos',
  '004CC070/0': 'godrick',
  '40001C20/0': 'prosthesis',
}
function progressPath(id: string, path: Acquisition, index: number): Acquisition {
  const story = questPickups[id + '/' + index]
  if (story) return { ...path, gate: story }
  return path
}
export const equipment: Item[] = records.map((r) => ({
  ...r,
  paths: (r.paths as Acquisition[]).map((p, i) => progressPath(r.id, p, i)),
  note: r.paths.map((p: { note: string }) => p.note).join(' / '),
})) as Item[]
const normalize = (s: string) =>
  s
    .normalize('NFKC')
    .replace(/[\s'’·:]/g, '')
    .toLowerCase()
export function describe(t: Item) {
  const stats = t.req?.flatMap((n, i) => (n ? [['力', '敏', '智', '信', '感'][i] + n] : []))
  return [
    t.group,
    stats?.join(' '),
    t.kg != null ? t.kg + ' 重量' : '',
    t.memory ? t.memory + ' 格' : '',
    t.mat === 10 ? '失色' : t.mat === 25 ? '普通' : t.mat === 0 ? '不可强化' : '',
  ]
    .filter(Boolean)
    .join(' · ')
}
export function searchEquipment(options: Item[], query: string, filter: string) {
  const term = normalize(query)
  const exact = (item: Item) =>
    Number([item.name, item.en, item.name.replace(/^战灰：/, '')].some((s) => normalize(s) === term))
  return options
    .filter(
      (i) =>
        (!filter || i.group === filter) && normalize(i.name + i.en + i.group + i.note).includes(term),
    )
    .sort((a, b) => (term ? exact(b) - exact(a) : 0))
}
export const itemsById = new Map(equipment.map((x) => [x.id, x]))
export const hands = ['right', 'left', 'right2', 'left2', 'right3', 'left3']
export const clothing = ['head', 'body', 'arms', 'legs']
export const talismans = ['charm1', 'charm2', 'charm3', 'charm4']
export const incantations = Array.from({ length: 12 }, (_, i) => 'spell' + (i + 1))
export const slots = [
  ...hands,
  ...clothing,
  ...talismans,
  ...incantations,
  ...hands.map((h) => 'ash-' + h),
]
export const labels: Record<string, string> = {
  right: '右手',
  left: '左手',
  right2: '右手 Ⅱ',
  left2: '左手 Ⅱ',
  right3: '右手 Ⅲ',
  left3: '左手 Ⅲ',
  head: '头部',
  body: '身体',
  arms: '手部',
  legs: '腿部',
}
export const slotName = (s: string): string =>
  labels[s] ??
  (s.startsWith('ash-')
    ? slotName(s.slice(4)) + '战灰'
    : s.replace('charm', '护符 ').replace('spell', '法术 '))
export type Outfit = {
  parts: Record<string, string>
  confirmed?: string[]
  owned: string[]
  excluded: string[]
  memory: number
  by?: Key
  affinity: Record<string, string>
}
export const emptyOutfit = (): Outfit => ({
  parts: {},
  owned: [],
  excluded: [],
  memory: 2,
  affinity: {},
})
export const equipped = (o: Outfit) =>
  Object.entries(o.parts).map(([slot, id]) => ({ slot, item: itemsById.get(id)! }))
export const fits = (s: string, i: Item) =>
  hands.includes(s)
    ? ['weapon', 'shield'].includes(i.kind)
    : i.kind === (s.startsWith('ash-') ? 'ash' : s.replace(/\d+$/, ''))
export const preset: Record<string, string> = {
  '002F2650': 'sword',
  '00895440': 'uchi',
  '008A3EA0': 'veil',
  '01136BD0': 'glaive',
}
export const armId = (id: string) => preset[id] ?? 'gear-' + id
export function validOutfit(o: Outfit) {
  if (
    !o ||
    typeof o !== 'object' ||
    !o.parts ||
    typeof o.parts !== 'object' ||
    Array.isArray(o.parts) ||
    !o.affinity ||
    typeof o.affinity !== 'object' ||
    Array.isArray(o.affinity) ||
    !Array.isArray(o.owned) ||
    !Array.isArray(o.excluded) ||
    !Number.isInteger(o.memory) ||
    o.memory < 1 ||
    o.memory > 12 ||
    (o.by !== undefined && (!keys.includes(o.by) || !isBattle(o.by)))
  )
    return false
  const ids = Object.values(o.parts)
  const validPath = (key: string) => {
    if (typeof key !== 'string') return false
    const id = key.split('/')[0]
    const item = itemsById.get(id)
    return ids.includes(id) && !!item && choices(item).some((c) => c.id === key)
  }
  if (o.confirmed !== undefined && (!Array.isArray(o.confirmed) || !o.confirmed.every(validPath)))
    return false
  return (
    Object.keys(o).every((k) =>
      ['parts', 'owned', 'confirmed', 'excluded', 'memory', 'by', 'affinity'].includes(k),
    ) &&
    Object.entries(o.parts).every(
      ([s, id]) => slots.includes(s) && itemsById.has(id) && fits(s, itemsById.get(id)!),
    ) &&
    new Set(ids).size === ids.length &&
    o.owned.every((id) => ids.includes(id)) &&
    o.excluded.every(validPath) &&
    Object.entries(o.affinity).every(
      ([s, a]) => hands.includes(s) && itemsById.get(o.parts['ash-' + s])?.aff?.includes(a),
    )
  )
}
export function changeSlot(o: Outfit, slot: string, item?: Item): Outfit {
  const parts = { ...o.parts },
    affinity = { ...o.affinity }
  if (item) parts[slot] = item.id
  else delete parts[slot]
  if (slot.startsWith('ash-')) {
    const key = slot.slice(4)
    if (item) affinity[key] = item.aff?.includes(item.group) ? item.group : '标准'
    else delete affinity[key]
  }
  if (hands.includes(slot) && !item) {
    delete parts['ash-' + slot]
    delete affinity[slot]
  }
  const ids = Object.values(parts)
  return {
    ...o,
    parts,
    affinity,
    confirmed: o.confirmed?.filter((k) => ids.includes(k.split('/')[0])),
    owned: o.owned.filter((id) => ids.includes(id)),
    excluded: o.excluded.filter((k) => ids.includes(k.split('/')[0])),
  }
}
export function choices(item: Item) {
  return item.paths.map((p, i) => ({ ...p, id: item.id + '/' + i }))
}
export function acquisitions(o: Outfit) {
  return equipped(o).map(({ item, slot }) => ({
    item,
    slot,
    start: o.owned.includes(item.id),
    source: choices(item).find((c) => !o.excluded.includes(c.id)),
  }))
}
export function gearGoals(o?: Outfit) {
  if (!o) return []
  return [
    ...new Set([
      ...acquisitions(o).flatMap((a) => (!a.start && a.source?.gate ? [a.source.gate] : [])),
      ...(o.by ? [o.by] : []),
    ]),
  ]
}
export function pickupIssue(s: Acquisition, confirmed: boolean, state: RecordState, seen: Set<string>) {
  if (s.gate && engine.value(state, s.gate) !== true) return '进度未到'
  if (s.boss && !seen.has(s.boss)) return '前置战未完成'
  if (confirmed) return ''
  return s.random ? '刷取待确认' : s.conditional ? '取得条件待确认' : ''
}
export function equipmentReady(o: Outfit, state: RecordState, seen: Set<string>) {
  return acquisitions(o).map((a) => {
    const { source: s, start } = a
    const missing = start
      ? ''
      : !s
        ? '已排除全部来源'
        : pickupIssue(s, !!o.confirmed?.includes(s.id), state, seen)
    return { ...a, missing }
  })
}

const loads = [
  45, 45, 45, 45, 45, 45, 45, 45, 45, 46.6, 48.2, 49.8, 51.4, 52.9, 54.5, 56.1, 57.7, 59.3, 60.9, 62.5,
  64.1, 65.6, 67.2, 68.8, 70.4, 72, 73, 74.1, 75.2, 76.4, 77.6, 78.9, 80.2, 81.5, 82.8, 84.1, 85.4, 86.8,
  88.1, 89.5, 90.9, 92.3, 93.7, 95.1, 96.5, 97.9, 99.4, 100.8, 102.2, 103.7, 105.2, 106.6, 108.1, 109.6,
  111, 112.5, 114, 115.5, 117, 118.5, 120, 121, 122.1, 123.1, 124.1, 125.1, 126.2, 127.2, 128.2, 129.2,
  130.3, 131.3, 132.3, 133.3, 134.4, 135.4, 136.4, 137.4, 138.5, 139.5, 140.5, 141.5, 142.6, 143.6,
  144.6, 145.6, 146.7, 147.7, 148.7, 149.7, 150.8, 151.8, 152.8, 153.8, 154.9, 155.9, 156.9, 157.9, 159,
  160,
]
const indexes: Record<string, number> = {
  STR: 1,
  DEX: 2,
  INT: 3,
  VIG: 4,
  MND: 5,
  END: 6,
  FAI: 7,
  ARC: 8,
}
const names = ['力气', '灵巧', '智力', '信仰', '感应']
const statIndex = [1, 2, 3, 7, 8]
export function inspectOutfit(
  o: Outfit,
  panel: (number | null)[],
  options?: {
    state: RecordState
    seen: Set<string>
    limit: number
    manual: boolean
    manualWeight?: number
    both: string[]
  },
) {
  const values = panel.slice()
  const entries = options
    ? equipmentReady(o, options.state, options.seen)
    : acquisitions(o).map((a) => ({ ...a, missing: !a.start && !a.source ? '已排除全部来源' : '' }))
  const families = new Set<string>()
  let capacity = 1,
    weight = options?.manualWeight ?? 0,
    memory = 0
  const warnings: string[] = []
  const available: Item[] = []
  const worn = entries
    .filter((e) => e.item.kind === 'charm')
    .sort((a, b) => a.slot.localeCompare(b.slot))
  const limit = options?.limit ?? 4
  const manualCharms = !!options?.manual && worn.length > 0
  if (!options?.manual && worn.length > limit)
    warnings.push('护符需要 ' + worn.length + ' 格，本场只有 ' + limit + ' 格')
  for (const a of entries) {
    const { item: t, slot, missing } = a
    if (t.kind !== 'charm' || !options?.manual) weight += t.kg ?? 0
    memory += t.memory ?? 0
    if (options?.manual && t.kind === 'charm') continue
    if (missing) warnings.push(t.name + ' · ' + missing)
    if (t.family && families.has(t.family)) {
      warnings.push(t.name + ' · 同组护符互斥')
      continue
    }
    if (t.family) families.add(t.family)
    if (missing || (t.kind === 'charm' && worn.indexOf(a) >= limit)) continue
    available.push(t)
    capacity *= t.mult ?? 1
    for (const [stat, n] of Object.entries(t.bonus ?? {})) {
      const i = indexes[stat]
      if (values[i] != null) values[i] = Math.min(99, values[i]! + n)
    }
    if (slot.startsWith('ash-')) {
      const weapon = itemsById.get(o.parts[slot.slice(4)])
      if (!weapon?.allow?.includes(t.id))
        warnings.push(t.name + ' · ' + (weapon ? weapon.name + '不适配' : '请先选择武器'))
      const affinity = o.affinity[slot.slice(4)]
      if (affinity && affinity !== '标准' && affinity !== t.group)
        warnings.push(affinity + '质变 · 需核对对应砥石刀')
    }
  }
  const maxMemory = Math.min(
    12,
    o.memory + (available.some((t) => t.en === 'Moon of Nokstella') ? 2 : 0),
  )
  if (memory > maxMemory) warnings.push('记忆空格还差 ' + (memory - maxMemory) + ' 格')
  for (const { item: t } of entries) {
    if (t.kind === 'spell') {
      const need = t.group === '魔法' ? '法杖' : '圣印记'
      if (!available.some((x) => x.group === need)) warnings.push(t.name + ' · 缺可用' + need)
    }
    if (t.req && options) {
      const gaps = t.req
        .map((n, i) => {
          const required = i === 0 && options.both.includes(t.id) ? Math.ceil((n * 2) / 3) : n
          const v = values[statIndex[i]]
          return required && (!v || v < required)
            ? names[i] + (v ? '差 ' + (required - v) : '未填，需 ' + required)
            : ''
        })
        .filter(Boolean)
      if (gaps.length) warnings.push(t.name + ' · ' + gaps.join('、'))
    }
  }
  weight = Math.round(weight * 10) / 10
  const max = values[6] ? loads[values[6]] * capacity : 0
  const ratio = max ? weight / max : null
  if (ratio != null && ratio >= 1) warnings.push('装备超重')
  return {
    values,
    entries,
    weight,
    memory,
    maxMemory,
    manualCharms,
    warnings,
    max,
    load:
      ratio == null
        ? '耐力未填'
        : ratio >= 1
          ? '超重'
          : ratio >= 0.7
            ? '重负重'
            : ratio >= 0.3
              ? '中负重'
              : '轻负重',
  }
}
