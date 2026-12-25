import { engine, rules, steps, type Key } from '../games/elden-ring/progress.ts'
import { closingAt } from '../games/elden-ring/itinerary.ts'
import { dragonIncome, heartsFrom, planSupplies } from '../games/elden-ring/routeSupplies.ts'
import { atlas, ids } from '../games/elden-ring/world.ts'
import { encounters } from '../planning/arsenal.ts'
import { by } from '../journey/model.ts'
import { losses, type Collection, type Entry } from './collection.ts'
import type { Action, Facts } from './continue.ts'
import type { Inventory } from './inventory.ts'

export function outstanding(row: Entry, marked: ReadonlySet<string>) {
  return row.status !== 'done' && row.status !== 'closed' && !marked.has(row.id)
}
export function collectionRoute(
  collection: Collection,
  targets: readonly string[],
  events: Facts,
  inventory: Inventory,
  marked: ReadonlySet<string>,
) {
  const wanted = new Set(targets)
  const actions: Action[] = []
  const notices: string[] = []
  const placed = new Set(events.encounters)
  const known = new Set(events.pending)
  const sequence: Key[] = []
  const claims: { source: NonNullable<Entry['source']> }[] = []
  const { base, done } = collection
  let current = base
  let hearts = inventory.available.龙心脏 ?? 0
  const rows = collection.rows.filter((r) => wanted.has(r.id))
  const missing = rows.filter((r) => outstanding(r, marked))
  const skipped = rows
    .filter((r) => r.status === 'closed' && !marked.has(r.id))
    .map((r) => r.name + ' · ' + r.reason)
  // 先按各目标实际需要的前置找截止条件。不能把所有可选入口都算作必经之路。
  const deadlines = new Map<Key, Entry[]>()
  const paths = new Map<Entry, Key[]>()
  for (const row of missing) {
    const path = row.gates.length ? (engine.solve(base, row.gates) ?? []) : []
    paths.set(row, path)
    const before = new Set(path.flatMap((k) => rules[k].before ?? []))
    if (row.before) before.add(row.before)
    for (const key of before)
      for (const stop of rules[key].oneOf ?? [key]) {
        const due = deadlines.get(stop) ?? []
        due.push(row)
        deadlines.set(stop, due)
      }
  }
  // 遇到会关闭其他目标的步骤，先安排受影响的收集。互斥分支留给下面的逐步检查。
  const ordered: Entry[] = []
  const visited = new Set<Entry>()
  function visit(row: Entry) {
    if (visited.has(row)) return
    visited.add(row)
    for (const key of paths.get(row)!) for (const due of deadlines.get(key) ?? []) visit(due)
    ordered.push(row)
  }
  missing.sort((a, b) => ids.indexOf(a.region) - ids.indexOf(b.region)).forEach(visit)
  // 按目标逐项求解。每次只追加在前一步已成功的状态下仍合法的行动，
  // 避免相斥的支线使整张收集清单无解。
  for (const row of ordered) {
    const loss = losses(current, row.gates, row.before)
    const missingGates = row.gates.filter((k) => engine.value(current, k) !== true)
    const path = loss ? null : missingGates.length ? engine.solve(current, missingGates) : []
    if (!path || (row.before && path.includes(row.before))) {
      skipped.push(
        row.name +
          ' · ' +
          (loss
            ? '路线中的「' + loss + '」会关闭此途径，请单独规划或更换目标。'
            : '无法同时满足前置条件，请单独核对。'),
      )
      continue
    }
    const { source } = row
    const price = source?.spend === 'heart' ? (source.amount ?? 0) : 0
    let balance = hearts + heartsFrom(path) - price
    if (balance < 0) {
      // 只在这笔兑换能付清时才把额外战斗写入路线。
      let trial = path.reduce(engine.apply, current)
      while (balance < 0) {
        const next = [...dragonIncome.keys()]
          .flatMap((key) => {
            if (trial[key]) return []
            const extra = engine.solve(trial, [key])
            if (!extra?.length) return []
            const gain = heartsFrom(extra)
            return [{ extra, gain, cost: extra.length / Math.min(gain, -balance) }]
          })
          .sort((a, b) => a.cost - b.cost || a.gain - b.gain)[0]
        if (!next) break
        trial = next.extra.reduce(engine.apply, trial)
        path.push(...next.extra)
        balance += next.gain
      }
      if (balance < 0) {
        skipped.push(row.name + ' · 计入可补排的战斗后仍缺 ' + -balance + ' 颗龙心脏。')
        continue
      }
    }
    hearts = balance
    for (const key of path) {
      current = engine.apply(current, key)
      sequence.push(key)
      const step = steps[key]
      actions.push({
        id: key,
        name: step.name,
        place: atlas[step.place].name,
        detail: step.detail,
        warnings: [],
        confirm: known.has(key) ? undefined : key,
      })
    }
    if (row.kind === 'battle') continue
    if (source) {
      claims.push({ source })
      for (const id of source.boss ? encounters(source.boss) : []) {
        if (Object.hasOwn(steps, id) || placed.has(id)) continue
        placed.add(id)
        const site = by[id]
        actions.push({
          id,
          name: site.name,
          place: atlas[site.place].name,
          detail: site.detail,
          warnings: ['请先核对这场战斗是否已完成。'],
        })
      }
    }
    const verify = row.status === 'check'
    const warnings = verify || source?.random ? [row.reason] : []
    actions.push({
      id: source ? 'gear-' + source.id : row.id,
      name: (row.kind === 'grace' ? '点亮' : verify ? '核对并收集' : '取得') + row.name,
      place: atlas[row.region].name,
      detail: row.detail,
      warnings,
      collectionId: row.id,
    })
  }
  const risks = closingAt(sequence, [...done])
  const supplies = planSupplies(
    claims,
    actions.map((a) => a.id),
    { done, available: inventory.available },
  )
  const feasible = actions.filter((a) => {
    const problem = supplies.problems.get(a.id)
    if (!a.collectionId || !problem) return true
    skipped.push(a.name + ' · ' + problem)
    return false
  })
  for (const a of feasible) {
    const risk = risks.get(a.id)?.filter((k) => !engine.lossCauses(base, k).length)
    if (risk?.length) a.warnings.push('继续前核对，可能错过' + risk.map((k) => steps[k].name).join('、'))
    for (const message of [supplies.problems.get(a.id), supplies.advice.get(a.id)])
      if (message) a.warnings.push(message)
  }
  if (skipped.length) notices.push('有 ' + skipped.length + ' 项未能排入，请查看原因。')
  const finished = rows.filter((r) => r.status === 'done' || marked.has(r.id)).map((r) => r.id)
  return {
    actions: feasible,
    notices,
    finished,
    confirm: [] as Key[],
    owned: [] as string[],
    skipped,
    planned: rows.length - finished.length - skipped.length,
  }
}
