import {
  equipment,
  indexes,
  statIndex as panelIndex,
  charmAliases,
} from '../games/elden-ring/equipment.ts'
export { statIndex as panelIndex, weaponStats } from '../games/elden-ring/equipment.ts'
import type { PanelValues, Profile } from './readiness.ts'

export type Kit = { slots: number; ids: string[] }
// Keep the existing proposal order for saved builds. Newly cataloged stat
// talismans follow it automatically, regardless of the current translation.
const prior = Object.keys(charmAliases)
const priority = (id: string) => (prior.includes(id) ? prior.indexOf(id) : prior.length)
export const charms = equipment
  .filter((t) => t.kind === 'charm' && t.bonus && Object.keys(t.bonus).some((key) => indexes[key]))
  .sort((a, b) => priority(a.id) - priority(b.id))
  .map((t) => {
    const bonuses = Object.entries(t.bonus!)
      .filter(([key]) => indexes[key])
      .sort(([a], [b]) => indexes[a] - indexes[b])
    return {
      id: charmAliases[t.id] ?? t.id,
      item: t,
      name: t.name,
      indices: bonuses.map(([key]) => indexes[key]),
      effects: Object.fromEntries(bonuses.map(([key, n]) => [indexes[key], n])) as Record<
        number,
        number
      >,
      family: t.family,
    }
  })
type Charm = (typeof charms)[number]
export const charmById = new Map(charms.map((t) => [t.id, t]))
export function validKit(kit: Kit) {
  if (!Array.isArray(kit.ids) || kit.ids.length > kit.slots) return false
  const groups = new Set<string>()
  for (const id of kit.ids) {
    const t = charmById.get(id)
    if (!t || groups.has(t.family ?? id)) return false
    groups.add(t.family ?? id)
  }
  return true
}
export function attributes(
  hero: Profile | undefined,
  id: string,
  previous: PanelValues,
  completed: Set<string>,
  limit = hero?.accessories?.[id]?.slots ?? 1,
  blocks: Record<string, string> = {},
) {
  const base = previous.map((n, i) => hero?.panels?.[id]?.[i] ?? n)
  const values = [...base],
    unavailable: string[] = []
  const kit = hero?.accessories?.[id] ?? { slots: limit, ids: [] }
  const available = (key: string) => {
    const at = hero?.obtained?.[key]
    return at === 'start' || at === '<' + id || !!(at && completed.has(at.slice(1)))
  }
  const candidates = charms.filter(
    (t) =>
      !blocks[t.id] &&
      !kit.ids.includes(t.id) &&
      (hero?.obtained?.[t.id] === undefined || available(t.id)),
  )
  if (kit.ids.length > limit) unavailable.push('本场只能佩戴 ' + limit + ' 枚护符，超出槽位的加成不计')
  for (const [index, key] of kit.ids.entries()) {
    const t = charmById.get(key)!
    if (!available(key)) {
      unavailable.push(t.name + '尚未取得')
      continue
    }
    if (blocks[key]) {
      unavailable.push(t.name + ' · ' + blocks[key])
      continue
    }
    if (index >= limit) continue
    for (const i of t.indices) if (values[i] != null) values[i] = Math.min(99, values[i]! + t.effects[i])
  }
  return { inherited: previous, base, values, unavailable, kit, candidates, limit, blocks }
}

// Search only free slots. Never replace a chosen item or assume a known late pickup.
export function suggestKit(panel: ReturnType<typeof attributes>, requirements: number[][]) {
  const { values, kit, candidates } = panel
  const needs = panelIndex.map((_, i) => Math.max(0, ...requirements.map((r) => r[i] ?? 0)))
  const fits = (items: Charm[]) =>
    panelIndex.every(
      (idx, i) =>
        !needs[i] ||
        (values[idx] != null &&
          values[idx]! + items.reduce((n, t) => n + (t.effects[idx] ?? 0), 0) >= needs[i]),
    )
  if (fits([]) || panel.unavailable.length) return
  let options: Charm[][] = [[]]
  for (let i = kit.ids.length; i < Math.min(kit.slots, panel.limit); i++) {
    const next: Charm[][] = []
    for (const row of options)
      for (const t of candidates.slice(row.length ? candidates.indexOf(row.at(-1)!) + 1 : 0)) {
        const trial = [...row, t]
        if (!validKit({ ...kit, ids: [...kit.ids, ...trial.map((c) => c.id)] })) continue
        if (fits(trial)) return trial
        next.push(trial)
      }
    options = next
  }
}
