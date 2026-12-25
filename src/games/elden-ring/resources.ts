import { extraLocks } from './supplyRecords.ts'
import { rules, type Key } from './progress.ts'

// A lock is paid for once per visit to the gate, not once per item behind it.
// Keep the two kinds of keys separate. We don't infer a player's inventory.
const locks: Partial<Record<Key, '石剑钥匙' | '魔石剑钥匙'>> = {
  'weep-zamor': '石剑钥匙',
  chapelWay: '魔石剑钥匙',
  belfryNok: '魔石剑钥匙',
  belfrySky: '魔石剑钥匙',
  manorCurse: '石剑钥匙',
  cliffSeal: '石剑钥匙',
  knifeSeal: '石剑钥匙',
  trinaSeal: '石剑钥匙',
  stormArmory: '石剑钥匙',
  stormCellar: '石剑钥匙',
  fringeEntry: '石剑钥匙',
  crystalCave: '石剑钥匙',
  prisonCave: '石剑钥匙',
  goldenPrison: '石剑钥匙',
  uglySeal: '石剑钥匙',
  seetheSeal: '石剑钥匙',
  spiritCave: '石剑钥匙',
  forlornSeal: '石剑钥匙',
  elevatorJar: '石剑钥匙',
  assassinBook: '石剑钥匙',
  oldAltusSeal: '石剑钥匙',
  keyCellar: '石剑钥匙',
  jarStones: '石剑钥匙',
}
for (const key of extraLocks) locks[key] = '石剑钥匙'
locks.alexDuel = '石剑钥匙'
const doubleLocks = new Set<Key>([
  'manorCages',
  'fringeEntry',
  'crystalCave',
  'prisonCave',
  'uglySeal',
  'seetheSeal',
  'spiritCave',
  'forlornSeal',
  'elevatorJar',
  'assassinBook',
  'oldAltusSeal',
  'alexDuel',
])
export type Purchase = { spend?: 'heart' | 'remembrance' | 'seal'; amount?: number; gate?: Key }
type Cost = { type: string; id: string; unit: string; amount?: number }
export function lockCost(key: Key): Cost | undefined {
  const type = locks[key]
  const id = key === 'manorCurse' ? 'manorCages' : key
  return type ? { type, id, unit: '把', amount: doubleLocks.has(id) ? 2 : 1 } : undefined
}
export function costs(s: Purchase, ref: string) {
  const result: Cost[] = []
  if (s.spend === 'remembrance') result.push({ type: '追忆', id: ref, unit: '份', amount: 1 })
  if (s.spend === 'heart') result.push({ type: '龙心脏', id: ref, unit: '颗', amount: s.amount })
  if (s.spend === 'seal') result.push({ type: '石剑钥匙', id: ref, unit: '把', amount: 1 })
  const seen = new Set<Key>()
  function collect(key: Key) {
    if (seen.has(key)) return
    seen.add(key)
    const lock = lockCost(key)
    if (lock) result.push(lock)
    // Optional routes only incur a cost if the selected route actually uses them.
    for (const k of rules[key].needs ?? []) collect(k)
  }
  if (s.gate) collect(s.gate)
  return result
}
export function resourceNote(s: Purchase) {
  const entries = costs(s, '')
  return [
    ...new Set(entries.map((c) => (c.type !== '追忆' && c.amount ? c.type + ' ×' + c.amount : c.type))),
  ].join('、')
}
type Claim = { source?: Purchase & { id: string }; start?: boolean; confirmed?: boolean }
export function resourceReview(seq: Key[], claims: Claim[]) {
  const groups = new Map<string, Map<string, Cost>>()
  const pending = new Set<string>()
  const confirmed = new Set<string>()
  function add(cost: Cost, group = cost.type) {
    const items = groups.get(group) ?? new Map<string, Cost>()
    items.set(cost.id, cost)
    groups.set(group, items)
  }
  for (const k of seq) {
    const lock = lockCost(k)
    if (lock) {
      add(lock)
      pending.add(lock.id)
    }
  }
  for (const { start, source, confirmed: ok } of claims) {
    if (!source || start) continue
    for (const cost of costs(source, source.id)) {
      add(cost, cost.type === '追忆' ? cost.type + '/' + source.gate : cost.type)
      if (ok) confirmed.add(cost.id)
      else pending.add(cost.id)
    }
  }
  const notes: string[] = []
  for (const items of groups.values()) {
    const rows = [...items.values()]
    const { type, unit } = rows[0]
    if (!rows.some((c) => pending.has(c.id) && !confirmed.has(c.id))) continue
    const count = rows.every((c) => c.amount)
      ? rows.reduce((n, c) => n + c.amount!, 0) + unit
      : rows.length + ' 项兑换，数量待核对'
    notes.push(
      type === '追忆' && rows.length > 1
        ? '同一追忆需 ' + count + '，请先复制追忆'
        : type + ' · ' + count + (unit === '把' ? '（' + rows.length + '处封印）' : ''),
    )
  }
  return notes
}

// Replay only what the route actually visits, in checklist order. One gate
// opens once, even if several items or routes reference the same lock.
export function spendingLog(seq: Key[], claims: Claim[], visits: readonly string[]) {
  const at = new Map<string, { group: string; cost: Cost }>()
  for (const k of seq) {
    const cost = lockCost(k)
    if (cost) at.set(k, { group: cost.type, cost })
  }
  for (const { source: s, start } of claims) {
    if (!s?.spend || start) continue
    const cost = costs(s, s.id)[0]
    const group = s.spend === 'remembrance' ? cost.type + '/' + s.gate : cost.type
    at.set('gear-' + s.id, { group, cost })
  }
  const doors = new Set<string>()
  const totals = new Map<string, { used: number; unknown: number }>()
  const result = new Map<string, string>()
  for (const id of visits) {
    const row = at.get(id)
    if (!row || result.has(id)) continue
    const { group, cost } = row
    if (cost.unit === '把') {
      if (doors.has(cost.id)) {
        result.set(id, '与之前共用封印，无需再次用钥匙')
        continue
      }
      doors.add(cost.id)
    }
    const total = totals.get(group) ?? { used: 0, unknown: 0 }
    if (cost.amount) total.used += cost.amount
    else total.unknown++
    totals.set(group, total)
    const amount = total.used ? total.used + cost.unit : ''
    const unknown = total.unknown ? (amount ? ' + ' : '') + total.unknown + ' 项数量待核对' : ''
    const repeat =
      cost.type === '追忆' && total.used > 1 ? '，需额外复制 ' + (total.used - 1) + ' 份' : ''
    result.set(
      id,
      (cost.type === '追忆' ? '同一追忆' : cost.type) +
        '累计需 ' +
        amount +
        unknown +
        repeat +
        (cost.unit === '把' ? '（本次 ' + cost.amount + ' 把）' : ''),
    )
  }
  return result
}
