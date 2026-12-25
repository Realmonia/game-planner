import { runeSources, requiredRunes } from '../games/elden-ring/greatRunes.ts'
import type { Id } from '../games/elden-ring/world.ts'
import { steps, type Key, type RecordState } from '../games/elden-ring/progress.ts'
import type { Profile } from './readiness.ts'
import { charms } from './attributes.ts'

type Access = { place: Id; path: string; battle?: string; gate?: Key }
// The catalog is authoritative for place and encounters. Keep extra directions
// only where reaching the reward requires more than the short source note.
export const access: Record<string, Access> = Object.fromEntries(
  charms.map(({ id, item }) => {
    const source = item.paths[0]
    const base: Access = {
      place: source.place,
      path: source.note,
      gate: source.manualGate ?? source.gate,
      battle: source.boss,
    }
    if (item.paths.length > 1) base.path = item.paths.map((p) => p.note).join(' / ')
    return [id, base]
  }),
)

export function pouchLimit(state: RecordState, seen: Set<string>) {
  const runes = runeSources.filter((id) => state[id] === true || seen.has(id)).length
  const enia = runes >= requiredRunes
  return {
    enia,
    limit:
      1 +
      Number(state.iron === true || seen.has('iron') || state.morgott === true) +
      Number(enia) +
      Number(state.shade === true),
  }
}

// A pickup is validated once, at the stated time. A later unlock cannot repair
// an impossible date. Replaying after edits starts with an empty record.
export function createPickupLog(hero?: Profile) {
  const recorded = new Map<string, string>()
  const equipped = new Set(Object.values(hero?.accessories ?? {}).flatMap((k) => k.ids))
  return (
    date: string,
    state: RecordState,
    seen: Set<string>,
    emit: (text: string, source: string) => void,
  ) => {
    const blocks: Record<string, string> = {}
    for (const { id, name, item } of charms) {
      const rule = access[id],
        at = hero?.obtained?.[id]
      const alternate = item.paths
        .slice(1)
        .some((p) => (!p.gate || state[p.gate] === true) && (!p.boss || seen.has(p.boss)))
      const blocked = alternate
        ? ''
        : rule.gate && state[rule.gate] !== true
          ? rule.gate === 'cursemark' && !state.delivered
            ? '需先交出猎杀指头刀'
            : '需先' + steps[rule.gate].name
          : rule.battle && !seen.has(rule.battle)
            ? '缺前置战斗'
            : ''
      if (at === date) {
        recorded.set(id, blocked)
        if (!blocked && equipped.has(id)) emit(rule.path + ' · 取得' + name, 'charm/' + id)
      }
      blocks[id] = at === 'start' ? '' : (recorded.get(id) ?? (at === undefined ? blocked : '尚未取得'))
    }
    return blocks
  }
}
