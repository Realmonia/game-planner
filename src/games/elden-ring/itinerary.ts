import { engine, keys, rules, steps, type Key, type RecordState } from './progress.ts'
import type { Id } from './world.ts'
// Some regions are entered by a transition in a different region. These are
// references into the same gate graph, never an independent access rule.
export const entrances: Partial<Record<Id, Key>> = {
  altus: 'altus',
  nokron: 'nokron',
  moon: 'moon',
  city: 'capital',
  ash: 'gideon',
  end: 'beast',
  red: 'radahn',
  academy: 'wolf',
  main: 'doll',
  peak: 'rold',
  farum: 'forge',
}
export const travelGate: Key = 'altus'
export const travelOptions = rules[travelGate].oneOf as readonly ('lift' | 'cliff')[]
export function witnesses(state: RecordState, k: Key) {
  // 求解时已满足的入口和数量门槛会从候选中消失。回放须从实际进度列出它们。
  const requirements = [
    ...engine.parents(state, k),
    ...(rules[k].via ?? []),
    ...(engine.count(state, k)?.have ?? []),
  ]
  return [
    ...new Set(
      requirements.flatMap((x) => {
        if (engine.value(state, x) !== true) return []
        return rules[x].oneOf ? rules[x].oneOf!.filter((y) => engine.value(state, y) === true) : [x]
      }),
    ),
  ]
    .map((x) => steps[x].name)
    .join('、')
}
// An action may have more than one deadline. Surface only the first
// crossed deadline, and never suggest reversing a mutually exclusive branch.
export function closingAt(seq: Key[], excluded: readonly Key[]) {
  const result = new Map<string, Key[]>()
  const index = new Map(seq.map((k, i) => [k, i]))
  for (const k of keys) {
    if (excluded.includes(k) || index.has(k)) continue
    const first = rules[k].before
      ?.flatMap((t) => rules[t].oneOf ?? [t])
      .filter((t) => index.has(t))
      .sort((a, b) => index.get(a)! - index.get(b)!)[0]
    if (!first || rules[first].before?.includes(k)) continue
    const list = result.get(first) ?? []
    list.push(k)
    result.set(first, list)
  }
  return result
}
export const stepNotes: Partial<Record<Key, (s: RecordState) => string>> = {
  forge: (s) => (s.frenzy ? '梅琳娜已离开，亲自点火' : '与梅琳娜对话，由她点火'),
}

export const melinaLeft = (seq: Key[]) =>
  seq.includes('frenzy') && seq.indexOf('frenzy') < seq.indexOf('forge')
export const openingAction = keys[0]
export const travelMode = (seq: Key[]) => travelOptions.find((k) => seq.includes(k))
export const legacyCliff = 'cliff' as const
export const mapRegion: Partial<Record<Key, Id>> = { dynasty: 'altus', forge: 'peak' }
