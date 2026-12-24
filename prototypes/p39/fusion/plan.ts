import { replay } from './ledger'
import { needs } from './arsenal'
import { snapshot } from '../../../src/games/elden-ring/progress'
import { preview } from '../../../src/games/elden-ring/draft'
import { validPrep, type Prep } from '../../../src/games/elden-ring/preparation'
import { checkpoints, check, label, unique, type Key, type Sheet } from '../model'
import { seed, review } from '../net/logic'
export const scenes = {
  many: '菈妮与法环',
  supply: '剑刃戟两战',
  fresh: '从零开始',
  run: '38 步周目',
  gear: '月隐与暗月',
}
export type Scene = keyof typeof scenes
export const preset: Key[] = ['wolf', 'radahn', 'morgott', 'giant', 'maliketh', 'beast']
export function initial(scene: Scene): Sheet {
  if (scene !== 'many') return seed(scene)
  const d: Sheet = {
    ...seed('supply'),
    base: snapshot(['right']),
    goals: [
      'altus',
      'charm',
      'sword',
      'right',
      'killed',
      'scheme',
      'intel',
      'nokron',
      'duo',
      'mend',
      'radahn',
      'wolf',
    ],
    route: [
      'killed',
      'cliff',
      'loretta',
      'joined',
      'scheme',
      'amber',
      'charm',
      'intel',
      'radahn',
      'academyKey',
      'wolf',
      'queen',
      'nokron',
      'mimic',
      'knife',
      'delivered',
      'doll',
      'shadow',
      'ring',
      'lakeRot',
      'astel',
      'moon',
      'sword',
      'sentinel',
      'capital',
      'shade',
      'morgott',
      'rold',
      'giant',
      'forge',
      'duo',
    ],
  }
  if (check(d)) throw Error(check(d)!.message)
  return d
}
export const title = (k: Key) =>
  k === 'veil' ? '盖尔坑道熔岩土龙' : k === 'radahn' ? '碎星' : k === 'wolf' ? '红狼' : label(k)
export const recommended = (k: Key) => checkpoints.checks.find((c) => c.boss === k)?.target ?? 1
export const validMinima = (p: Prep) =>
  p.checks.length > 0 &&
  new Set(p.checks.map((c) => c.boss)).size === p.checks.length &&
  p.checks.every((c) => validPrep({ ...p, checks: [{ ...c, target: c.target === 0 ? 1 : c.target }] }))
export function minimum(d: Sheet, boss: Key, target: number): Sheet {
  const p = d.prep ?? { ...checkpoints, checks: [] }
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
  const state = ordered(d)
  const v = review({ ...state, goals: unique([...d.goals, ...needs(d)]) })
  // Preserve player goals separately from the action list derived from weapon checks.
  v.d = state
  const exclude = v.exclude
  v.exclude = (k: Key) => ({ ...exclude(k), goals: d.goals })
  return replay(v)
}
