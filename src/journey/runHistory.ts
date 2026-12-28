import type { Journey } from './model.ts'

// Only the current browser session owns this history. It never becomes part
// of the plan, the plan signature, or a newly opened run.
export type RunSnapshot = { at: number; action: string; checked: string[] }
export const historyLimit = 50

export function validHistory(value: unknown): value is RunSnapshot[] {
  return (
    Array.isArray(value) &&
    value.length <= historyLimit &&
    value.every(
      (row) =>
        row &&
        Number.isSafeInteger(row.at) &&
        row.at >= 0 &&
        row.at <= 8.64e15 &&
        typeof row.action === 'string' &&
        Array.isArray(row.checked) &&
        row.checked.every((id: unknown) => typeof id === 'string') &&
        new Set(row.checked).size === row.checked.length,
    )
  )
}

export function remember(history: RunSnapshot[] = [], checked: string[], action: string) {
  return [{ at: Date.now(), action, checked }, ...history.slice(0, historyLimit - 1)]
}

export function reviewSnapshot(j: Journey, current: string[], snapshot: RunSnapshot) {
  const ids = new Set(j.items.filter((v) => !v.needsCasting).map((v) => v.id))
  const missing = snapshot.checked.filter((id) => !ids.has(id))
  const added = j.items.filter((v) => snapshot.checked.includes(v.id) && !current.includes(v.id))
  const removed = j.items.filter((v) => current.includes(v.id) && !snapshot.checked.includes(v.id))
  return {
    missing,
    added,
    removed,
    canRestore: !missing.length && !!(added.length || removed.length),
  }
}
