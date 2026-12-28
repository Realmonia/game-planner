import { check, label, type Key } from '../planning/model.ts'
import { book } from '../planning/ledger.ts'
import { breakdown } from '../planning/supplyReplay.ts'
import { missedDeadline } from '../planning/trialOrder.ts'
import { by, project, type Journey, type Plan } from './model.ts'

// The editor changes exactly one permutation. Don't solve a replacement route
// or infer new equipment, pins, goals or exclusions from the tentative order.
export function moveStep(order: Key[], from: Key, to: number) {
  const index = order.indexOf(from)
  if (index < 0 || to < 0 || to >= order.length || index === to) return order
  const moved = [...order]
  moved.splice(index, 1)
  moved.splice(to, 0, from)
  return moved
}

type Review = { plan: Plan; error?: never } | { error: string; index: number; plan?: never }
export function reviewOrder(p: Plan, before: Journey, order: Key[]): Review {
  if (order.length !== before.seq.length || !before.seq.every((k) => order.includes(k)))
    return { index: -1, error: '步骤已变化，请重新打开排序。' }
  const problem = check({ ...before.v.d, route: order })
  if (problem) return { index: problem.index, error: problem.message }
  const plan = { ...p, order }
  const after = project(plan)
  const old = book(before.v)
  const next = book(after.v)
  const prior = new Map(before.battles.map((row) => [row.id, row]))
  const lost = p.checked.find((id) => !after.items.some((v) => v.id === id && !v.needsCasting))
  const pins = p.workspace.rack.pins
  for (const [index, host] of order.entries()) {
    const fail = (reason: string) => ({
      index,
      error: '第 ' + (index + 1) + ' 步「' + label(host) + '」 · ' + reason,
    })
    if (after.seq[index] !== host) return fail('无法保留所选顺序。')
    const stage = next.groups.get(host)
    const previous = old.groups.get(host)
    const error = stage && breakdown(stage).error
    if (error && (!previous || error !== breakdown(previous).error)) return fail(error)
    const invalid = next.invalid.find((id) => pins[id] === host && !old.invalid.includes(id))
    if (invalid) return fail('无法安排「' + by[invalid].short + '」，请检查取材前置和时限。')

    // A saved order can become inapplicable when the automatic sources change.
    // Verify actual positions in the replay, not just preservation of the IDs on disk.
    const manual = p.workspace.support?.orders?.[host] ?? []
    const fixed = (j: Journey) =>
      j.battles.flatMap((b) =>
        b.host === host && b.source && (pins[b.source.id] || manual.includes(b.source.id))
          ? [b.source.id]
          : [],
      )
    const kept = fixed(before)
    const actual = fixed(after).filter((id) => kept.includes(id))
    const changed = kept.find((id, i) => actual[i] !== id)
    if (changed) return fail('无法保留「' + by[changed].short + '」的补给战手排。')
    for (const row of after.battles.filter((b) => b.host === host)) {
      const was = prior.get(row.id)
      const missed = was && missedDeadline(before.v, after.v, [row])
      if (missed) return fail(missed)
      const issue = row.issues.find((item) => !was?.issues.includes(item))
      if (issue) return fail(row.name + '新增缺口 · ' + issue)
    }
    for (const item of after.items.filter((v) => v.step === index + 1)) {
      const shortage = after.supplyProblems.get(item.id)
      if (shortage && before.supplyProblems.get(item.id) !== shortage)
        return fail(item.id === host ? shortage : item.label + ' · ' + shortage)
    }
  }
  if (lost)
    return {
      index: -1,
      error:
        '会移出已勾选的「' + before.items.find((v) => v.id === lost)?.label + '」，请先核对执行清单。',
    }
  return { plan }
}
