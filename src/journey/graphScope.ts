import { defaultMilestones as milestones } from '../games/elden-ring/objectives.ts'
import { acquisitions } from '../games/elden-ring/equipment.ts'
import { rules, type Key } from '../games/elden-ring/progress.ts'
import { access } from '../planning/charmAccess.ts'
import { by, type Plan, type Journey } from './model.ts'

export { milestones }

// One hop towards prerequisites keeps alternatives visible without expanding
// every quest that happens to depend on a hub. The solver still sees all nodes.
export function keyNodeIds(plan: Plan, j: Journey, focus = '') {
  const active = new Set<string>([
    ...j.seq,
    ...j.v.d.goals,
    ...plan.optional,
    ...plan.workspace.stars,
    ...Object.keys(plan.workspace.rack.pins),
    ...(plan.intent?.targets.map((t) => t.key) ?? []),
  ])
  const include = (id?: string) => {
    if (id && by[id]) active.add(id)
  }
  const outfit = plan.workspace.outfit
  for (const { start, source } of outfit ? acquisitions(outfit) : []) {
    if (start) continue
    include(source?.boss)
    include(source?.gate)
  }
  for (const b of j.battles) {
    include(b.source?.id ?? b.host)
    const frame = b.sheet.frame
    if (!frame) continue
    for (const w of b.slots) {
      if (!w.chosen) continue
      const source = frame.weapons[w.id]?.pickup?.source
      include(source?.boss)
      include(source?.gate)
    }
    for (const id of frame.kit.ids) {
      include(access[id]?.battle)
      include(access[id]?.gate)
    }
  }
  if (!active.size) for (const id of milestones) active.add(id)
  include(focus)
  const ids = new Set(active)
  for (const id of active) {
    const rule = rules[id as Key]
    for (const k of by[id]?.parents ?? []) {
      ids.add(k)
      // Automatic results (e.g. reaching Altus) are absent from the step list.
      for (const option of rules[k as Key]?.oneOf ?? []) ids.add(option)
    }
    for (const k of rule?.before ?? []) ids.add(k)
    if (rule?.pause) {
      ids.add(rule.pause.from)
      const triggers = rules[rule.pause.from]?.oneOf ?? []
      for (const key of triggers) ids.add(key)
      if (active.has(rule.pause.from) || triggers.some((key) => active.has(key))) {
        ids.add(rule.pause.until)
        for (const key of rules[rule.pause.until]?.oneOf ?? []) ids.add(key)
      }
    }
  }
  return ids
}
