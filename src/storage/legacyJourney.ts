// Browser drafts written before explicit targets and equipment slots.
import { engine, freshStart, keys, type Key } from '../games/elden-ring/progress.ts'
import { newPrep } from '../games/elden-ring/preparation.ts'
import { start } from '../planning/model.ts'
import { assign, setup, place, forStorage } from '../planning/arsenal.ts'
import type { Plan, Node } from '../journey/model.ts'
export const legacyGoals: Key[] = ['veil', 'sword', 'mend']
const optKeys: Key[] = ['scheme', 'amber', 'charm', 'bolt', 'intel']
export function legacyOrder(plan: Plan) {
  const goals: Key[] = [...legacyGoals, ...plan.optional.filter((k) => optKeys.includes(k))]
  let seq = engine.solve(freshStart, goals, new Set<Key>([plan.cliff ? 'lift' : 'killed']), [
    'hold',
    'grace',
  ])
  if (!seq) throw Error('当前组合没有可用路线')
  // Keep an accepted trial order verbatim. When a detour changes, retain priorities within the new gates.
  if (plan.order?.length) {
    const order = plan.order
    const expected = seq
    const merged = order.filter((k) => expected.includes(k))
    for (const [i, k] of expected.entries()) {
      if (merged.includes(k)) continue
      const anchor = expected.slice(i + 1).find((x) => merged.includes(x))
      merged.splice(anchor ? merged.indexOf(anchor) : merged.length, 0, k)
    }
    let state = freshStart
    const legal = merged.every((k) => {
      if (engine.gate(state, k) !== true) return false
      state = engine.apply(state, k)
      return true
    })
    const blocked = new Set(keys.filter((k) => !expected.includes(k)))
    seq = legal ? merged : (engine.solve(freshStart, expected, blocked, merged) ?? expected)
  }
  return seq
}
export type SingleWeaponDraft = Omit<Plan, 'workspace'> & {
  min: Record<string, number>
  mine: boolean
  fights: string[]
}
export function upgradeSingle(raw: SingleWeaponDraft, by: Record<string, Node>): Plan {
  const { min, mine, fights, ...plan } = raw
  const stop: Record<string, Key> = {
    bellum: 'radahn',
    iron: 'loretta',
    greyoll: 'radahn',
    bridge: 'radahn',
    bell1: 'radahn',
    'altus-beast': 'radahn',
    'sellia-beast': 'loretta',
    dynasty: 'sentinel',
    roots: 'astel',
  }
  let d = setup({
    ...start('fresh'),
    prep: { ...newPrep('veil'), path: mine ? 'road' : 'buy', checks: [] },
  })
  for (const [id, value] of Object.entries(min)) {
    if (value && by[id]?.fight) d = assign(d, by[id].site ? 'site/' + id : id, 'veil', value)
  }
  for (const id of fights) if (by[id]?.site) d = place(d, id, stop[id])
  return { ...plan, workspace: forStorage(d, []).workspace! }
}
