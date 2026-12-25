import { sites } from '../games/elden-ring/sources.ts'
import { allowedAt, rack, routeGates } from './arsenal.ts'
import { enemy } from './supplyReplay.ts'
import { inspectPlan } from './plan.ts'
import { moveFights } from './trialOrder.ts'
import { engine } from '../games/elden-ring/progress.ts'
import { prepare, type Stage } from '../games/elden-ring/preparation.ts'
import { normalRecipe } from '../games/elden-ring/campaign.ts'
import { check, isBattle, keys, label, byId, type Key, type Sheet } from './model.ts'
import { ordered, title } from './plan.ts'

// Defer one fight and only the actions that cannot be done without it.
// Keep unrelated actions in place and run the same route validator before showing a candidate.
export function exchange(d: Sheet, earlier: Key, later: Key) {
  const a = d.route.indexOf(earlier),
    b = d.route.indexOf(later)
  if (a < 0 || b <= a) return { error: '两场都要先排进草稿' }
  const route = d.route.slice(0, a),
    deferred: Key[] = [earlier]
  let state = route.reduce(engine.apply, d.base)
  for (const k of d.route.slice(a + 1, b + 1)) {
    if (engine.gate(state, k) !== true) {
      deferred.push(k)
      continue
    }
    route.push(k)
    state = engine.apply(state, k)
  }
  if (deferred.includes(later)) {
    const blockers = engine.parents(state, later).filter((n) => engine.value(state, n) !== true)
    return {
      error:
        title(later) +
        '需先完成' +
        (blockers.map(label).join('、') || label(earlier)) +
        '，这两场不能对调。',
    }
  }
  route.push(...deferred, ...d.route.slice(b + 1))
  const next = ordered({ ...d, route })
  const issue = check(next)
  if (issue) return { error: issue.message }
  const pins = Object.entries(rack(next).pins)
  if (pins.length) {
    const before = inspectPlan(d),
      after = inspectPlan(next)
    for (const [id, host] of pins) {
      if (allowedAt(before, id, host) && !allowedAt(after, id, host))
        return { error: enemy[id] + '需要先满足取材前置' }
    }
  }
  return { next }
}
// Single-row callers use the same atomic replay as the desktop trial.
export function moveBattle(
  d: Sheet,
  from: Key,
  to: Key,
): { next: Sheet; error?: never } | { error: string; next?: never } {
  const list = battles(d)
  if (!list.includes(from) || !list.includes(to)) return { error: '两场都要先排进草稿' }
  if (from === to) return { next: d }
  const move = moveFights(
    inspectPlan(d),
    [from],
    to,
    list.indexOf(from) < list.indexOf(to) ? 'after' : 'before',
  )
  return 'error' in move ? move : { next: move.next }
}
export function shortIssue(issue: string) {
  return issue.startsWith('锻造石 [7] 缺')
    ? issue.split(' · 商店')[0]
    : issue.replace(/ · 商店需先(.+)$/, '。商店购买需先$1。')
}
export const seven = (s: Stage) => s.issues.some((x) => x.startsWith('锻造石 [7] 缺'))
export function sevenNote(s: Stage) {
  const used = normalRecipe
    .slice(0, s.level)
    .filter((o) => o.material === '锻造石 [7]')
    .reduce((n, o) => n + o.amount, 0)
  const count = s.available[6]
  return (
    '这条路线共备到 ' +
    (used + count) +
    ' 块，已用 ' +
    used +
    ' 块，余 ' +
    count +
    ' 块。' +
    (s.level === 20 ? '升到 +21 还要用 6 块。' : '') +
    '可从野外取石。神皮双人组的铃珠只用于解锁购买。'
  )
}
const detourSites = sites.filter((s) => s.tier === 7 && !s.somber && !s.manual && s.region === '地下')
export const underground = detourSites.map((s) => s.id)
export const supplyIds = sites
  .filter((s) => (s.boss && !s.manual && !!s.income) || (!s.somber && s.tier === 7))
  .map((s) => s.id)
export const supplyLabels: Record<string, string> = Object.fromEntries(
  sites.filter((s) => s.tier === 7).map((s) => [s.id, s.name.split(' · ')[0]]),
)
export const battles = (d: Sheet) => d.route.filter(isBattle)

export function detour(d: Sheet, host: Key) {
  const i = d.route.indexOf(host)
  const p = d.prep!
  if (i < 0 || !p) return { error: '请先安排本场战斗和强化下限。' }
  const route = d.route.slice(0, i)
  const current = route.reduce(engine.apply, d.base)
  const sources = underground.filter((id) => !p.excluded.includes(id))
  if (!sources.length) return { error: '地下来源均已排除。' }
  const goals = [...new Set(sources.flatMap(routeGates))]
  if (d.avoid) return { error: '当前限制不允许新增取材战。' }
  const path = engine.solve(current, goals, new Set([...(d.excluded ?? []), host]), d.route.slice(i + 1))
  if (!path) return { error: '本场前无法同时满足可用矿点的通行条件。' }
  const next = ordered({
    ...d,
    route: [...route, ...path, ...d.route.slice(i).filter((k) => !path.includes(k))],
    prep: { ...p, extended: true },
  })
  const issue = check(next)
  if (issue) return { error: issue.message }
  const result =
    'rack' in next ? inspectPlan(next).supply! : prepare(next.prep!, next.base, next.route, next.avoid)
  const stage = result?.report.get(host)
  if (!stage || seven(stage) || !stage.owned || stage.level < stage.target)
    return { error: '此绕行仍缺 7 级石。请核对取材排除项、亚坛通行和其他战前需求。' }
  const extra = path.filter((k) => !d.route.includes(k))
  const moved = path.filter((k) => d.route.includes(k))
  const lost = keys.filter(
    (k) =>
      !engine.lossCauses(current, k).length &&
      engine.lossCauses(path.reduce(engine.apply, current), k).length,
  )
  const collected = underground.filter((id) =>
    result.stages.some((s) => s.index <= stage.index && s.events.some((e) => e.source === id)),
  )
  return { next, stage, extra, moved, lost, collected }
}
export const loot = (id: string) => supplyLabels[id] + ' ×' + byId.get(id)?.qty
