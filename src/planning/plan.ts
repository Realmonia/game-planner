import { fightNames } from '../games/elden-ring/names.ts'
import { replay } from './ledger.ts'
import { needs, configure } from './arsenal.ts'
import { newPrep } from '../games/elden-ring/preparation.ts'
import { preview } from '../games/elden-ring/draft.ts'

import { label, unique, type Key, type Sheet } from './model.ts'
import { review } from './logic.ts'
export const title = (k: Key) => fightNames[k] ?? label(k)
export { validMinima } from '../games/elden-ring/preparation.ts'
export function minimum(d: Sheet, boss: Key, target: number): Sheet {
  const p = d.prep ?? { ...newPrep(), checks: [] }
  const checks = p.checks.filter((c) => c.boss !== boss)
  if (target) checks.push({ boss, target })
  return { ...d, prep: checks.length ? { ...p, checks } : undefined }
}
// Compute the order from the actual route, using the ordinary progression
// solver as a tie-breaker for future fights. Adding a minimum never moves a step.
export function ordered(d: Sheet): Sheet {
  if (!d.prep) return d
  const pending = d.prep.checks.filter((c) => !d.route.includes(c.boss)).map((c) => c.boss)
  const tail =
    pending.length > 1
      ? preview({ ...d, prep: undefined }, unique([...d.goals, ...pending]), d.avoid, d.blade).propose()
          .plan
      : []
  const route = [...d.route, ...tail]
  const rank = (k: Key) => (route.includes(k) ? route.indexOf(k) : Infinity)
  return {
    ...d,
    prep: { ...d.prep, checks: [...d.prep.checks].sort((a, b) => rank(a.boss) - rank(b.boss)) },
  }
}
export function inspectPlan(d: Sheet) {
  const state = ordered(configure(d, {}))
  const v = review({ ...state, goals: unique([...d.goals, ...needs(d)]) })
  // Preserve player goals separately from the action list derived from weapon checks.
  v.d = state
  const exclude = v.exclude
  v.exclude = (k: Key) => ({ ...exclude(k), goals: d.goals })
  return replay(v)
}
