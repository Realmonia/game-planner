import { legacyCliff } from '../games/elden-ring/itinerary.ts'
import { freshStart, keys, type Key } from '../games/elden-ring/progress.ts'
import { forStorage, setup } from '../planning/arsenal.ts'
import { checkRoute } from '../games/elden-ring/draft.ts'
import {
  makePlan,
  loadPlan,
  readPlan,
  type StoredDraft,
  type Plan as FilePlan,
  type JourneySettings,
} from '../storage/plans.ts'
import { emptyIntent, requestOf, upsert, type Intent } from './goals.ts'
import { project, type Plan, type Journey } from './model.ts'

export function fileSettings(plan: Plan, j: Journey): JourneySettings {
  const { targets, priority, avoid, avoidKeys, fightPreferences } = requestOf(plan)
  return {
    targets,
    priority,
    ...(avoid && { avoid }),
    ...(avoidKeys?.length && { avoidKeys }),
    ...(fightPreferences?.length && { fightPreferences }),
    via: plan.via ?? (!plan.intent && plan.cliff ? legacyCliff : undefined),
    optional: plan.optional.filter((k) => j.seq.includes(k)),
  }
}

// Reconstruct from the file alone. A different open run must never contribute
// its wishes, manual picks or checked visits to the incoming plan.
export function openJourney(file: FilePlan): Plan {
  if (file.start === 'current') throw Error('此文件需要实玩进度，无法按零进度载入。')
  const data = loadPlan(file, freshStart)
  if (keys.some((k) => data.base[k] !== freshStart[k]) || data.blade)
    throw Error('周目规划只支持零进度开局，暂不支持旧版弯刀偏好。')
  const d = setup({ ...data, goals: file.goals })
  let intent: Intent = { ...emptyIntent(), avoid: file.avoid, outfit: d.outfit }
  if (file.journey) {
    const { targets, priority, avoid = file.avoid, avoidKeys, fightPreferences } = file.journey
    intent = {
      ...intent,
      targets,
      priority,
      avoid,
      ...(avoidKeys && { avoidKeys }),
      ...(fightPreferences && { fightPreferences }),
    }
  } else {
    for (const k of file.goals) intent = upsert(intent, k, 'must')
    for (const k of file.excluded) intent = upsert(intent, k, 'exclude')
  }
  const plan: Plan = {
    name: file.name,
    intent,
    order: d.route,
    optional: file.journey?.optional ?? [],
    via: file.journey?.via,
    cliff: d.route.includes(legacyCliff),
    checked: [],
    workspace: forStorage(d, data.workspace?.stars ?? []).workspace!,
  }
  const { v } = project(plan)
  if (
    file.journey &&
    (v.d.goals.length !== file.goals.length || file.goals.some((k) => !v.d.goals.includes(k)))
  )
    throw Error('周目目标与配装前置不一致。')
  return plan
}

// Compare exactly the payload we can reopen. In particular, the order of pins
// can encode battle order. Navigation, execution ticks and file IDs are not edits.
export function planSignature({ id: _id, ...content }: FilePlan) {
  return JSON.stringify(content)
}
export function createJourneyFile(
  draft: StoredDraft,
  goals: Key[],
  name: string,
  settings: JourneySettings,
) {
  const error = checkRoute(draft, goals)
  if (error) throw Error(error.message)
  const file = { ...makePlan(draft, goals, name, true), journey: settings }
  openJourney(readPlan(JSON.stringify(file)))
  return file
}
export function currentSignature(p: Plan, j: Journey) {
  return planSignature({
    ...makePlan(forStorage(j.v.d, p.workspace.stars), j.v.d.goals, p.name, true, 'current'),
    journey: fileSettings(p, j),
  })
}
