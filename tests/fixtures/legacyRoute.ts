import { replay, type Action, type Fact } from '../../src/core/rules.ts'
import { engine, presets, snapshot } from '../../src/games/elden-ring/progress.ts'
export const start = { left: true, right: false, killed: false, avoid: false, blade: false }
export type Loadout = typeof start
export function routes(f: Loadout) {
  const state = { ...snapshot([]), left: f.left, right: f.right, killed: f.killed }
  const lift = engine.gate(state, 'lift') === true
  const cliff = engine.gate(state, 'cliff') === true || !f.avoid
  const pick = cliff && (f.blade || !lift) ? 'cliff' : lift ? 'lift' : null
  const missing = [!f.left && '海德要塞取左符节', !f.right && '法洛斯要塞取右符节'].filter(Boolean)
  return { lift, cliff, pick, missing }
}
export type Quest = { delivered: Fact; charm: Fact }
export type Step = 'claim' | 'give'
const windowState = snapshot(presets.window)
function project(k: keyof Quest): Action<Quest> {
  return {
    requires: (s) => engine.gate({ ...windowState, ...s }, k),
    apply: (s) => ({ ...s, [k]: true }),
  }
}
const rules: Record<Step, Action<Quest>> = {
  claim: project('charm'),
  give: project('delivered'),
}
export function simulate(actual: Quest, giveFirst: boolean) {
  const ordered: Step[] = giveFirst ? ['give', 'claim'] : ['claim', 'give']
  const steps = ordered.filter((id) => !(id === 'give' ? actual.delivered : actual.charm))
  const result = replay(actual, rules, steps)
  const lost = actual.delivered === true && actual.charm === false
  const unknown = actual.charm === null || actual.delivered === null
  const risk = result.history.some((h) => h.id === 'give' && h.allowed && h.before.charm === false)
  return {
    ...result,
    steps,
    status: unknown ? 'unknown' : lost ? 'lost' : risk ? 'risk' : 'ok',
  } as const
}
