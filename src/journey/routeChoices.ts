import { rules, keys, type Key } from '../games/elden-ring/progress.ts'

// One record per choice in the actual prefix. Extra runes earned after a gate
// never count towards it. An automatic fact has no step of its own.
export function routeChoices(seq: Key[]) {
  const choices: { gate: Key; choices: readonly Key[]; used: Key[]; min: number }[] = []
  const visited: Key[] = []
  const add = (gate: Key, options: readonly Key[], min = 1) => {
    if (options.length <= min) return
    const used = visited.filter((k) => options.includes(k))
    if (used.length >= min) choices.push({ gate, choices: options, used, min })
  }
  for (const k of seq) {
    const { via, count } = rules[k]
    if (via) add(k, via)
    if (count) add(k, count.of, count.min)
    visited.push(k)
  }
  for (const k of keys) if (rules[k].oneOf) add(k, rules[k].oneOf!)
  return choices
}
// Probe one change at a time. Do not take the cartesian product of threshold
// witnesses or ban other witnesses when a route requires several of them.
export function replaceable(seq: Key[], goals: Key[], blocked: ReadonlySet<Key>) {
  const swaps = new Set<Key>()
  for (const { gate, choices, used, min } of routeChoices(seq)) {
    if (
      rules[gate].oneOf ||
      used.length > min ||
      !choices.some((k) => !used.includes(k) && !blocked.has(k))
    )
      continue
    for (const k of used) if (!goals.includes(k)) swaps.add(k)
  }
  return swaps
}
