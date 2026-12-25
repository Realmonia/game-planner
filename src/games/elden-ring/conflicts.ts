import { engine, rules, keys, type Key, type RecordState } from './progress.ts'

export type Loss = { goal: Key; causes: Key[]; index: number }

// The initial snapshot has index 0. After step n the resulting snapshot has index n.
// A correction can re-open a window. Trace only the current uninterrupted loss.
export function traceLosses(history: readonly RecordState[]): Loss[] {
  const end = history.length - 1
  if (end < 0) return []
  const losses: Loss[] = []
  const changes = history.map(
    (current, i) =>
      i > 0 &&
      keys.some(
        (k) =>
          current[k] !== history[i - 1][k] &&
          (engine.closures.has(k) || rules[k].terminal || current[k] !== true),
      ),
  )
  for (const goal of keys) {
    if (!engine.lossCauses(history[end], goal).length) continue
    let index = end
    while (index > 0) {
      const prev = history[index - 1]
      if (changes[index] && !engine.lossCauses(prev, goal).length) break
      index--
    }
    const atLoss = engine.lossCauses(history[index], goal)
    const triggers = atLoss.filter((k) => index === 0 || engine.value(history[index - 1], k) !== true)
    // The player may have corrected ownership after the triggering action.
    if (!triggers.length) {
      while (index > 0 && atLoss.some((k) => engine.value(history[index - 1], k) === true)) index--
    }
    const causes = triggers.length
      ? triggers
      : atLoss.filter((k) => engine.value(history[index], k) === true)
    losses.push({ goal, causes, index })
  }
  return losses.sort((a, b) => a.index - b.index)
}

export function recoveryPoint(history: readonly RecordState[], goals: readonly Key[]) {
  const affected = traceLosses(history).filter((l) => goals.includes(l.goal))
  if (!affected.length) return null
  const first = affected[0]
  // Earlier snapshots may be uncertain or may precede a manual correction.
  let keep = first.index - 1
  while (keep >= 0) {
    const candidate = history[keep]
    if (
      affected.every(
        ({ goal }) =>
          engine.value(candidate, goal) === true ||
          (engine.value(candidate, goal) === false &&
            !engine.lossCauses(candidate, goal).length &&
            engine.analyze(candidate).status(goal) !== 'unknown'),
      )
    )
      break
    keep--
  }
  return { affected, first, keep: keep < 0 ? null : keep, count: history.length - 1 }
}
