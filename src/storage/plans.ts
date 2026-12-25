import { prerequisites } from '../journey/kitPlan.ts'
import { validIntent, type Intent } from '../journey/intent.ts'
import { gearGoals } from '../games/elden-ring/equipment.ts'
import { packVersion, targetPatch } from '../games/elden-ring/version.ts'
import { migrateBattleFields, validWorkspace, type WorkspaceData } from './workspace.ts'
export type StoredDraft = RouteData & { workspace?: WorkspaceData }
import {
  engine,
  originalSteps,
  legacyKeys,
  priorPackKeys,
  base6Keys,
  packAdditions,
  expandLegacy,
  keys,
  presets,
  rules,
  snapshot,
  type Key,
  type RecordState,
} from '../games/elden-ring/progress.ts'
import { checkRoute, type RouteData } from '../games/elden-ring/draft.ts'
import { validBuild, type Build } from '../games/elden-ring/build.ts'
import { validPrep, type Prep } from '../games/elden-ring/preparation.ts'

const version = { game: 'elden-ring', pack: packVersion, patch: targetPatch } as const
const prefix = 'game-planner:elden-ring:plan:'
export type JourneySettings = Pick<Intent, 'targets' | 'priority' | 'avoidKeys' | 'fightPreferences'> & {
  avoid?: boolean
  optional: Key[]
  via?: 'lift' | 'cliff'
}
export type Plan = typeof version & {
  format: 1 | 2 | 3 | 4 | 5
  journey?: JourneySettings
  workspace?: WorkspaceData
  prep?: Prep
  build?: Build
  id: string
  name: string
  goals: Key[]
  route: Key[]
  excluded: Key[]
  avoid: boolean
  blade: boolean
  start: keyof typeof presets | 'current' | RecordState
}
const has = (obj: object, k: string) => Object.prototype.hasOwnProperty.call(obj, k)
export function makePlan(
  draft: StoredDraft,
  goals: Key[],
  name: string,
  includeBase: boolean,
  id: string = crypto.randomUUID(),
): Plan {
  const { base, route, excluded = [], avoid, blade } = draft
  const preset = (Object.keys(presets) as (keyof typeof presets)[]).find((p) => {
    const matching = snapshot(presets[p])
    return keys.every((k) => base[k] === matching[k])
  })
  return {
    ...version,
    ...(draft.workspace ? { workspace: draft.workspace } : {}),
    format: draft.workspace ? 5 : draft.prep ? 4 : draft.build?.campaign ? 3 : draft.build ? 2 : 1,
    ...(draft.prep ? { prep: draft.prep } : {}),
    ...(draft.build ? { build: draft.build } : {}),
    id,
    name: name.trim().slice(0, 64) || '未命名周目',
    goals,
    route,
    excluded,
    avoid,
    blade,
    start: preset ?? (includeBase ? base : 'current'),
  }
}
export function readPlan(text: string): Plan {
  if (new TextEncoder().encode(text).length > 64000) throw new Error('方案文件过大。')
  const p: unknown = JSON.parse(text)
  if (!p || typeof p !== 'object' || Array.isArray(p)) throw new Error('需要方案 JSON 对象。')
  const obj = p as Record<string, unknown>
  const legacy = ['base-2', 'base-3', 'base-4', 'base-5', 'base-6'].includes(obj.pack as string)
  if (obj.pack === 'base-2' && (obj.format === 1 || obj.format === 2)) {
    // Old custom snapshots had no Gael Tunnel fact. Do not invent a completion.
    if (
      obj.start &&
      typeof obj.start === 'object' &&
      !Array.isArray(obj.start) &&
      !has(obj.start, 'veil')
    )
      obj.start = { ...obj.start, veil: null }
    obj.pack = 'base-3'
  }
  if (obj.pack === 'base-3') {
    const prior = obj.start
    if (
      prior &&
      typeof prior === 'object' &&
      !Array.isArray(prior) &&
      Object.keys(prior).length === Object.keys(originalSteps).length &&
      Object.keys(originalSteps).every((k) => has(prior, k))
    ) {
      // Legacy snapshots could never encode any of these plan actions.
      // Preserve the old plan's assumptions without inventing victories.
      obj.start = { ...snapshot([]), ...prior }
    }
    obj.pack = version.pack
  }
  if (obj.pack === 'base-5' || obj.pack === 'base-6') {
    // The desktop preview promoted two encounters into progress actions.
    // Accept either known shape and reject snapshots missing arbitrary keys.
    const prior = obj.start
    const variants =
      obj.pack === 'base-6'
        ? [base6Keys, base6Keys.filter((k) => k !== 'henricus' && k !== 'weep-zamor')]
        : [priorPackKeys]
    if (
      prior &&
      typeof prior === 'object' &&
      !Array.isArray(prior) &&
      variants.some(
        (shape) => Object.keys(prior).length === shape.length && shape.every((k) => has(prior, k)),
      )
    )
      obj.start = { ...snapshot([]), ...prior }
    obj.pack = version.pack
  }
  if (obj.pack === 'base-4') {
    const prior = obj.start
    if (
      prior &&
      typeof prior === 'object' &&
      !Array.isArray(prior) &&
      Object.keys(prior).length === legacyKeys.length &&
      legacyKeys.every((k) => has(prior, k))
    )
      obj.start = { ...snapshot([]), ...prior }
    obj.pack = version.pack
  }
  if (obj.format === 5) {
    if (!validWorkspace(obj.workspace)) {
      const prior = (obj.workspace as WorkspaceData | undefined)?.outfit?.by
      obj.workspace = migrateBattleFields(obj.workspace)
      const next = (obj.workspace as WorkspaceData | undefined)?.outfit?.by
      if (
        prior &&
        next &&
        prior !== next &&
        Array.isArray(obj.goals) &&
        Array.isArray((obj.journey as JourneySettings | undefined)?.targets)
      ) {
        const targets = (obj.journey as JourneySettings).targets
        const keep = targets.some((t) => t?.key === prior && t.mode === 'must')
        obj.goals = [...new Set([...obj.goals.filter((k) => keep || k !== prior), next])]
      }
    }
    if (has(obj, 'prep') || has(obj, 'build') || !validWorkspace(obj.workspace))
      throw Error('周目装备、人物或战斗顺序无效。')
  } else if (has(obj, 'workspace')) throw Error('方案版本不支持周目装备。')
  else if (obj.format === 4) {
    if (has(obj, 'build') || !validPrep(obj.prep)) throw new Error('战前路线设置无效。')
  } else if (
    has(obj, 'prep') ||
    (!(obj.format === 1 && !has(obj, 'build')) &&
      !(validBuild(obj.build) && obj.format === (obj.build.campaign ? 3 : 2)))
  )
    throw new Error('不兼容的方案版本或强化配置无效。')
  // Existing files do not claim a specific patch. Replay them under the
  // current target, without modifying the original file or granting any facts.
  if (obj.patch === 'unverified') obj.patch = targetPatch
  for (const [k, v] of Object.entries(version)) {
    if (obj[k] !== v) throw new Error('不兼容的方案或数据版本（' + k + '）。')
  }
  const fields = [
    'format',
    'journey',
    'workspace',
    'build',
    'prep',
    ...Object.keys(version),
    'id',
    'name',
    'goals',
    'route',
    'excluded',
    'avoid',
    'blade',
    'start',
  ]
  if (Object.keys(obj).some((k) => !fields.includes(k))) throw new Error('方案包含未知字段。')
  if (
    typeof obj.id !== 'string' ||
    !/^[-a-zA-Z0-9_]{1,64}$/.test(obj.id) ||
    typeof obj.name !== 'string' ||
    !obj.name.trim() ||
    obj.name.length > 64
  )
    throw new Error('方案标识或名称无效。')
  for (const list of [obj.goals, obj.route, obj.excluded]) {
    if (!Array.isArray(list) || list.length > keys.length || list.some((k) => !keys.includes(k)))
      throw new Error('存在未知节点 ID 或列表无效。')
    if (new Set(list).size !== list.length) throw new Error('方案含重复节点。')
  }
  if (typeof obj.avoid !== 'boolean' || typeof obj.blade !== 'boolean') throw new Error('路线偏好无效。')
  const start = obj.start
  if (typeof start === 'string') {
    if (start !== 'current' && !has(presets, start)) throw new Error('未知的起点。')
  } else {
    if (
      !start ||
      typeof start !== 'object' ||
      Array.isArray(start) ||
      Object.keys(start).length !== keys.length
    )
      throw new Error('起点快照不完整。')
    for (const k of keys) {
      const value = (start as RecordState)[k]
      if (
        !has(start, k) ||
        !(value === true || value === false || value === null) ||
        (rules[k].oneOf && value !== false)
      )
        throw new Error('起点状态无效。')
    }
  }
  const parsed = p as Plan
  if (has(obj, 'journey')) {
    const j = parsed.journey
    if (
      parsed.format !== 5 ||
      !j ||
      typeof j !== 'object' ||
      Object.keys(j).some(
        (k) =>
          !['priority', 'targets', 'optional', 'via', 'avoid', 'avoidKeys', 'fightPreferences'].includes(
            k,
          ),
      ) ||
      !validIntent({
        targets: j.targets,
        priority: j.priority,
        avoid: j.avoid === undefined ? parsed.avoid : j.avoid,
        avoidKeys: j.avoidKeys,
        fightPreferences: j.fightPreferences,
      }) ||
      j.targets.some(
        (t) =>
          Object.keys(t).some((k) => k !== 'mode' && k !== 'key') ||
          (t.mode === 'must' && !parsed.goals.includes(t.key)) ||
          (t.mode === 'exclude') !== parsed.excluded.includes(t.key),
      ) ||
      parsed.excluded.some((k) => !j.targets.some((t) => t.key === k && t.mode === 'exclude')) ||
      !Array.isArray(j.optional) ||
      j.optional.some((k) => !parsed.route.includes(k)) ||
      new Set(j.optional).size !== j.optional.length ||
      (j.via !== undefined && j.via !== 'lift' && j.via !== 'cliff')
    )
      throw Error('周目目标、偏好或手动步骤无效。')
  }
  if (legacy && parsed.start !== 'current') {
    const origin = typeof parsed.start === 'string' ? snapshot(presets[parsed.start]) : parsed.start
    parsed.route = expandLegacy(origin, parsed.route, parsed.excluded, parsed.avoid)
    // The list of derived equipment goals is not a player selection.
    // Preserve explicit goals and restore missing mandatory milestones at a
    // legal boundary without reordering the user's existing visits.
    if (parsed.journey && parsed.workspace?.outfit) {
      const outfit = parsed.workspace.outfit
      const needed = prerequisites(outfit)
      parsed.goals = [
        ...new Set([
          ...parsed.journey.targets.filter((t) => t.mode === 'must').map((t) => t.key),
          ...needed,
        ]),
      ]
      for (const gate of needed) {
        if (
          parsed.excluded.includes(gate) ||
          parsed.route.includes(gate) ||
          engine.value(origin, gate) === true
        )
          continue
        let state = origin
        for (let i = 0; i <= parsed.route.length; i++) {
          if (engine.gate(state, gate) === true) {
            const next = [...parsed.route.slice(0, i), gate, ...parsed.route.slice(i)]
            if (!checkRoute({ ...parsed, base: origin, route: next }, [])) {
              parsed.route = next
              break
            }
          }
          const step = parsed.route[i]
          if (!step || engine.gate(state, step) !== true) break
          state = engine.apply(state, step)
        }
      }
    }
    // Only mandatory new actions may be inserted. Keep exclusions, relative order and each existing choice.
    for (const gate of gearGoals(parsed.workspace?.outfit)) {
      if (!packAdditions.includes(gate) || parsed.excluded.includes(gate)) continue
      if (!parsed.goals.includes(gate)) parsed.goals.push(gate)
      if (!parsed.route.includes(gate) && engine.gate(origin, gate) === true) parsed.route.unshift(gate)
    }
  }
  return parsed
}
export function loadPlan(p: Plan, current: RecordState): StoredDraft {
  const base =
    typeof p.start !== 'string' ? p.start : p.start === 'current' ? current : snapshot(presets[p.start])
  if (p.excluded.some((k) => engine.value(base, k) === true)) throw new Error('排除列表与已有起点冲突。')
  const draft = {
    base,
    route: p.route,
    excluded: p.excluded,
    avoid: p.avoid,
    blade: p.blade,
    ...(p.workspace ? { workspace: p.workspace } : {}),
    ...(p.build ? { build: p.build } : {}),
    ...(p.prep ? { prep: p.prep } : {}),
  }
  const error = checkRoute(draft, p.goals)
  if (error) throw new Error(error.message)
  return draft
}

export function listPlans(storage: Storage) {
  const plans: Plan[] = []
  let skipped = 0
  for (let i = 0; i < storage.length; i++) {
    const k = storage.key(i)
    if (!k?.startsWith(prefix)) continue
    const text = storage.getItem(k)
    try {
      const plan = readPlan(text ?? '')
      if (k !== prefix + plan.id) throw new Error()
      plans.push(plan)
    } catch {
      skipped++
    }
  }
  return { plans, skipped }
}
export function storePlan(storage: Storage, plan: Plan) {
  const key = prefix + plan.id
  if (storage.getItem(key) !== null) throw new Error('同名标识已存在，请另存为副本。')
  const json = JSON.stringify(plan)
  readPlan(json)
  storage.setItem(key, json)
  if (storage.getItem(key) !== json) throw Error('写入后未能读回方案。')
}
export function forgetPlan(storage: Storage, plan: Plan) {
  storage.removeItem(prefix + plan.id)
  if (storage.getItem(prefix + plan.id) !== null) throw Error('方案仍存在。')
}
