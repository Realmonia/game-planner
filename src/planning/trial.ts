import { allowedAt, rack } from './arsenal.ts'
import { enemy } from './supplyReplay.ts'
import { inspectPlan } from './plan.ts'
import { engine } from '../games/elden-ring/progress.ts'
import { preview } from '../games/elden-ring/draft.ts'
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
// Moving one row must preserve the relative order of every other fight. Check
// each crossed fight, but publish only the final candidate (one undo step).
export function moveBattle(
  d: Sheet,
  from: Key,
  to: Key,
): { next: Sheet; error?: never } | { error: string; next?: never } {
  const list = battles(d)
  const start = list.indexOf(from),
    end = list.indexOf(to)
  if (start < 0 || end < 0) return { error: '两场都要先排进草稿' }
  let next = d
  const dir = Math.sign(end - start)
  for (let i = start; i !== end; i += dir) {
    const other = list[i + dir]
    const step = dir > 0 ? exchange(next, from, other) : exchange(next, other, from)
    if (!step.next) return { error: step.error! }
    next = step.next
  }
  return { next }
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
export const underground = ['cloister', 'roots', 'dynasty']
export const supplyLabels: Record<string, string> = {
  skull: '龙墓头骨',
  'guest-cave': '火山官邸',
  cloister: '大回廊',
  roots: '深根底层',
  dynasty: '蒙格温王朝',
}
export const supplyIds = [
  'greyoll',
  'bridge',
  'bellum',
  'iron',
  'bell1',
  'altus-beast',
  'sellia-beast',
  'skull',
  'guest-cave',
  ...underground,
]
export const battles = (d: Sheet) => d.route.filter(isBattle)

export function detour(d: Sheet) {
  const i = d.route.indexOf('wolf')
  const p = d.prep!
  if (i < 0) return { error: '请先将红狼排入草稿。' }
  const route = d.route.slice(0, i)
  const current = route.reduce(engine.apply, d.base)
  if (!current.radahn && d.route.includes('radahn'))
    return { error: '此绕行要先打碎星。把碎星调到红狼前再试。' }
  const missing = underground.filter((id) => p.excluded.includes(id))
  if (missing.length)
    return {
      error: '已排除' + missing.map((id) => supplyLabels[id]).join('、') + '，可恢复来源后重试。',
    }
  if (d.avoid) return { error: '此绕行包含额外战斗，与当前限制冲突。' }
  const input = preview({ ...d, route, prep: undefined }, d.goals, d.avoid, d.blade)
  const path = current.lakeRot ? [] : input.propose('lakeRot').plan
  if (!current.lakeRot && !path.length) return { error: '当前进度、排除或追踪目标阻止了腐败湖路线。' }
  const next = ordered({
    ...d,
    route: [...route, ...path, ...d.route.slice(i).filter((k) => !path.includes(k))],
    prep: { ...p, extended: true },
  })
  const issue = check(next)
  if (issue) return { error: issue.message }
  const result =
    'rack' in next ? inspectPlan(next).supply! : prepare(next.prep!, next.base, next.route, next.avoid)
  const wolf = result.report.get('wolf')!
  if (seven(wolf)) return { error: '此绕行仍缺 7 级石。请核对取材排除项、亚坛通行和其他战前需求。' }
  const extra = path.filter((k) => !d.route.includes(k))
  const moved = path.filter((k) => d.route.includes(k))
  const lost = keys.filter(
    (k) =>
      !engine.lossCauses(current, k).length &&
      engine.lossCauses(path.reduce(engine.apply, current), k).length,
  )
  const collected = underground.filter((id) =>
    result.stages.some((s) => s.index <= wolf.index && s.events.some((e) => e.source === id)),
  )
  return { next, wolf, extra, moved, lost, collected }
}
export const loot = (id: string) => supplyLabels[id] + ' ×' + byId.get(id)?.qty
