import { preview } from '../games/elden-ring/draft.ts'
import { engine } from '../games/elden-ring/progress.ts'
import { check, type Sheet, type Key } from './model.ts'

// Insert the missing chain at the last possible boundary. Do not delete a
// manual choice, duplicate a later action or rely on the fight being prepared.
export function approach(d: Sheet, host: Key, gates: Key[]) {
  const at = d.route.indexOf(host)
  if (at < 0) return
  const prefix = d.route.slice(0, at)
  const path: Key[] = []
  for (const gate of gates) {
    const route = [...prefix, ...path]
    if (engine.value(route.reduce(engine.apply, d.base), gate) === true) continue
    const extra = preview({ ...d, route, prep: undefined }, d.goals, d.avoid, d.blade).propose(gate).plan
    if (!extra.length || extra.includes(host)) return
    path.push(...extra)
  }
  const next = {
    ...d,
    route: [...prefix, ...path, ...d.route.slice(at).filter((k) => !path.includes(k))],
  }
  if (check(next)) return
  return { next, path }
}
