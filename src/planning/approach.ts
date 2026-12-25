import { preview } from '../games/elden-ring/draft.ts'
import { engine } from '../games/elden-ring/progress.ts'
import { check, type Sheet, type Key } from './model.ts'

// Insert the missing chain at the last possible boundary. Do not delete a
// manual choice, duplicate a later action or rely on the fight being prepared.
export function approach(d: Sheet, host: Key, gates: Key[]) {
  const at = d.route.indexOf(host)
  if (at < 0) return
  const prefix = d.route.slice(0, at)
  // The checkpoint cannot be used as its own prerequisite. A blocked
  // witness may change the chosen entrance or the subset of rewards.
  const atPrefix = preview({ ...d, route: prefix, prep: undefined }, d.goals, d.avoid, d.blade)
  const banned = new Set<Key>([...atPrefix.blocked, host])
  for (const id of d.prep?.excluded ?? []) banned.add(id as Key)
  const path = engine.solve(atPrefix.state, gates, banned, d.route)
  if (!path) return
  const next = {
    ...d,
    route: [...prefix, ...path, ...d.route.slice(at).filter((k) => !path.includes(k))],
  }
  if (check(next)) return
  return { next, path }
}
