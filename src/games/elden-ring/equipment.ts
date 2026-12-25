import { planSupplies } from './routeSupplies.ts'
import { npcSourceNotes } from './npcReview.ts'
import { resourceNote, type Purchase } from './resources.ts'
import { acquisitionGates } from './acquisitionGates.ts'
import records from './items.json' with { type: 'json' }
import { engine, steps, isBattle, keys, type Key, type RecordState } from './progress.ts'
import type { Id } from './world.ts'

type Acquisition = Purchase & {
  local?: 'pickup' | 'trade' | 'drop' | 'condition' | 'farm' | 'start'
  note: string
  place: Id
  gate?: Key
  manualGate?: Key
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
// These quest conditions supplement the fight already present in the catalog.
// A rule for every other path replaces the imported, coarse location gate.
const preserveFight = new Set(['2000042E/0', '200004E2/1', '20000821/0'])
const notes: Record<string, string> = {
  ...npcSourceNotes,
  '000F6950/0': '【掉落】亚坛高原 · 尊贵者的英雄墓地入口外黑刀刺客',
  '1013D620/0': '【拾取】湖之利耶尼亚 · 断崖下的地下墓地，石剑钥匙封印后',
  '01EAB900/0': '【拾取】盖利德 · 奇列姆废墟，双南瓜头战后的宝箱',
  '20000BF4/0': '【拾取】逐渐崩毁的法姆·亚兹拉 · 大桥侧边反向走到塔内宝箱',
}
// Each of these rewards is fixed by the action itself. Other drops still require confirmation.
const guaranteed = new Set([
  '000F6950/0',
  '001F6EE0/0',
  '001FBD00/0',
  '003010B0/0',
  '003DF360/0',
  '003E4180/0',
  '007A8730/0',
  '00B964F0/0',
  '0113E100/0',
  '01602C40/0',
  '01E9A790/0',
  '020768C0/0',
  '10029874/0',
  '100298D8/0',
  '1002993C/0',
  '1007EF40/0',
  '1007EFA4/0',
  '1007F008/0',
  '1007F06C/0',
  '100E7EF0/0',
  '100E7F54/0',
  '100E7FB8/0',
  '100E801C/0',
  '20000456/0',
  '2000083E/0',
  '20000C12/0',
  '20000FB4/0',
  '200013B0/0',
  '200013BA/0',
  '200013C4/0',
  '40001860/0',
  '40001A90/0',
  '40001A9A/0',
  '40001AA4/0',
  '40001AAE/0',
  '40001AB8/0',
  '40001B3A/0',
  '8000FEB0/0',
])
function progressPath(id: string, path: Acquisition, index: number): Acquisition {
  const ref = id + '/' + index
  const gate = acquisitionGates.get(ref)
  if (gate) {
    // Replacement rules include their own encounter. Keeping the imported
    // placeholder (e.g. Niall for every Snowfield drop) would force two routes.
    const result: Acquisition = { ...path, gate }
    if (!preserveFight.has(ref)) delete result.boss
    if (
      gate.startsWith('enia-') ||
      gate.startsWith('rootGift') ||
      /(?:Miriel|Sellen|Seluvis|Corhyn)$/.test(gate)
    )
      result.place = steps[gate].place
    if (notes[ref]) {
      result.note = notes[ref]
      if (gate === 'duo') result.place = 'farum'
    }
    if (guaranteed.has(ref) && !result.random) delete result.conditional
    return result
  }
  return path
}
export const equipment: Item[] = records.map((r) => ({
  ...r,
  paths: (r.paths as Acquisition[]).map((p, i) => {
    const source = progressPath(r.id, p, i)
    return resourceNote(source) ? { ...source, conditional: true } : source
  }),
  note: r.paths.map((p: { note: string }, i: number) => notes[r.id + '/' + i] ?? p.note).join(' / '),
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
// Preserve the keys from older character sheets, even if the game's localization changes.
export const charmAliases: Record<string, string> = {
  '20000424': 'starscourge',
  '2000042E': 'prosthesis',
  '20000438': 'stargazer',
  '2000041A': 'radagon',
  '2000041B': 'radagon-sore',
  '200004C4': 'marika',
  '200004C5': 'marika-sore',
}
export const itemsById = new Map(equipment.map((x) => [x.id, x]))
export const hands = ['right', 'left', 'right2', 'left2', 'right3', 'left3']
export const clothing = ['head', 'body', 'arms', 'legs']
export const talismans = ['charm1', 'charm2', 'charm3', 'charm4']
export const baseMemoryLimit = 10
const memoryBonuses: Record<string, number> = { '20000474': 2 }
export const incantations = Array.from(
  { length: baseMemoryLimit + Math.max(...Object.values(memoryBonuses)) },
  (_, i) => 'spell' + (i + 1),
)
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
  // Item goals share sources with the kit but do not occupy a slot.
  obtain?: string[]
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
// Pre-catalog saves use symbolic weapon IDs. Resolve the same item and path as the picker.
export const presetItems = new Map(
  Object.entries(preset).map(([id, code]) => [code, itemsById.get(id)!]),
)
export function armItem(id: string) {
  return presetItems.get(id) ?? (id.startsWith('gear-') ? itemsById.get(id.slice(5)) : undefined)
}
export const isSomber = (id: string) => armItem(id)?.mat === 10
// Recipe codes stay stable for format 5 files. The item's table determines
// the upgrade family, cost and requirements even for named legacy weapons.
export const recipeCode = (mat: number | undefined) =>
  mat === 10 ? ('veil' as const) : ('uchi' as const)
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
    o.memory > incantations.length ||
    (o.by !== undefined && (!keys.includes(o.by) || !isBattle(o.by)))
  )
    return false
  if (
    o.obtain !== undefined &&
    (!Array.isArray(o.obtain) ||
      new Set(o.obtain).size !== o.obtain.length ||
      !o.obtain.every((id) => itemsById.has(id)))
  )
    return false
  const worn = Object.values(o.parts)
  const ids = [...worn, ...(o.obtain ?? [])]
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
      ['parts', 'obtain', 'owned', 'confirmed', 'excluded', 'memory', 'by', 'affinity'].includes(k),
    ) &&
    Object.entries(o.parts).every(
      ([s, id]) => slots.includes(s) && itemsById.has(id) && fits(s, itemsById.get(id)!),
    ) &&
    new Set(worn).size === worn.length &&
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
  return retainSources({ ...o, parts, affinity })
}
export function togglePickup(o: Outfit = emptyOutfit(), id: string) {
  const prior = o.obtain ?? []
  const obtain = prior.includes(id) ? prior.filter((k) => k !== id) : [...prior, id]
  return retainSources({ ...o, obtain: obtain.length ? obtain : undefined })
}
function retainSources(o: Outfit): Outfit {
  const ids = [...Object.values(o.parts), ...(o.obtain ?? [])]
  return {
    ...o,
    confirmed: o.confirmed?.filter((k) => ids.includes(k.split('/')[0])),
    owned: o.owned.filter((id) => ids.includes(id)),
    excluded: o.excluded.filter((k) => ids.includes(k.split('/')[0])),
  }
}
export function choices(item: Item) {
  return item.paths.map((p, i) => ({ ...p, id: item.id + '/' + i }))
}
export function acquisitions(o: Outfit) {
  const all = equipped(o)
  for (const id of o.obtain ?? []) {
    if (!all.some((a) => a.item.id === id)) all.push({ slot: '', item: itemsById.get(id)! })
  }
  return all.map(({ item, slot }) => ({
    item,
    slot,
    start: o.owned.includes(item.id),
    source: choices(item).find((c) => !o.excluded.includes(c.id)),
  }))
}
// The native affinity and Standard are available on application. Extra
// options require a physical whetblade, even if the ash was already owned.
const whetblades: Record<string, Key> = {
  厚重: 'stormArmory',
  锋利: 'stormArmory',
  优质: 'stormArmory',
  魔力: 'glintWhetblade',
  寒冷: 'glintWhetblade',
  火焰: 'hotWhetblade',
  焰术: 'hotWhetblade',
  神圣: 'sacredWhetblade',
  雷电: 'sacredWhetblade',
  毒: 'blackWhetblade',
  血: 'blackWhetblade',
  神秘: 'blackWhetblade',
}
export function whetblade(ash: Item, affinity?: string) {
  return affinity && affinity !== ash.group && ash.aff?.includes(affinity)
    ? whetblades[affinity]
    : undefined
}
export function gearGoals(o?: Outfit) {
  if (!o) return []
  return [
    ...new Set([
      ...acquisitions(o).flatMap((a) => (!a.start && a.source?.gate ? [a.source.gate] : [])),
      ...equipped(o).flatMap(({ item, slot }) => {
        const gate = slot.startsWith('ash-') && whetblade(item, o.affinity[slot.slice(4)])
        return gate ? [gate] : []
      }),
      ...(o.by ? [o.by] : []),
    ]),
  ]
}
export function pickupIssue(s: Acquisition, confirmed: boolean, state: RecordState, seen: Set<string>) {
  if (s.gate && engine.value(state, s.gate) !== true) return '进度未到'
  if (s.boss && !seen.has(s.boss)) return '前置战未完成'
  if (confirmed) return ''
  const spend = resourceNote(s)
  return s.random ? '刷取待确认' : spend ? spend + '待确认' : s.conditional ? '取得条件待确认' : ''
}
export function equipmentReady(o: Outfit, state: RecordState, seen: Set<string>) {
  const claims = acquisitions(o)
  // Confirming a purchase cannot make a later dragon drop or inaccessible
  // mausoleum available at an earlier fight.
  const paid = claims.flatMap(({ source: s, start }) =>
    !start &&
    s?.gate &&
    (s.spend === 'heart' || s.spend === 'remembrance') &&
    engine.value(state, s.gate) === true
      ? [s]
      : [],
  )
  const problems = paid.length
    ? planSupplies(claims, [
        ...Object.keys(state).filter((k) => state[k as Key] === true),
        ...paid.map((s) => s.gate!),
        ...paid.map((s) => 'gear-' + s.id),
      ]).problems
    : undefined
  return claims.map((a) => {
    const { source: s, start } = a
    const missing = start
      ? ''
      : !s
        ? '已排除全部来源'
        : (problems?.get('gear-' + s.id) ?? pickupIssue(s, !!o.confirmed?.includes(s.id), state, seen))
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
export const indexes: Record<string, number> = {
  STR: 1,
  DEX: 2,
  INT: 3,
  VIG: 4,
  MND: 5,
  END: 6,
  FAI: 7,
  ARC: 8,
}
export const weaponStats = ['力气', '灵巧', '智力', '信仰', '感应']
export const statIndex = [indexes.STR, indexes.DEX, indexes.INT, indexes.FAI, indexes.ARC]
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
  const entries = (
    options
      ? equipmentReady(o, options.state, options.seen)
      : acquisitions(o).map((a) => ({ ...a, missing: !a.start && !a.source ? '已排除全部来源' : '' }))
  ).filter((a) => a.slot)
  const families = new Set<string>()
  let capacity = 1,
    weight = options?.manualWeight ?? 0,
    memory = 0
  const warnings: string[] = []
  const available: Item[] = []
  const worn = entries
    .filter((e) => e.item.kind === 'charm')
    .sort((a, b) => a.slot.localeCompare(b.slot))
  const limit = options?.limit ?? talismans.length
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
      const gate = whetblade(t, affinity)
      if (gate && (!options || engine.value(options.state, gate) !== true))
        warnings.push(affinity + '质变 · 需要' + steps[gate].name)
    }
  }
  const maxMemory = Math.min(
    incantations.length,
    o.memory + available.reduce((n, t) => n + (memoryBonuses[t.id] ?? 0), 0),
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
            ? weaponStats[i] + (v ? '差 ' + (required - v) : '未填，需 ' + required)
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
