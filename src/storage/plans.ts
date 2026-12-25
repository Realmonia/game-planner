import { validWorkspace, type WorkspaceData } from './workspace.ts'
export type StoredDraft = RouteData & { workspace?: WorkspaceData }
import {
  engine,
  originalSteps,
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

const version = { game: 'elden-ring', pack: 'base-4', patch: 'unverified' } as const
const prefix = 'game-planner:elden-ring:plan:'
export type Plan = typeof version & {
  format: 1 | 2 | 3 | 4 | 5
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
export function makePlan(draft: StoredDraft, goals: Key[], name: string, includeBase: boolean): Plan {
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
    id: crypto.randomUUID(),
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
  if (obj.format === 5) {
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
  for (const [k, v] of Object.entries(version)) {
    if (obj[k] !== v) throw new Error('不兼容的方案或数据版本（' + k + '）。')
  }
  const fields = [
    'format',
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
  return p as Plan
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
}
export function forgetPlan(storage: Storage, plan: Plan) {
  storage.removeItem(prefix + plan.id)
}
