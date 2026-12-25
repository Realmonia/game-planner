import { validOutfit, type Outfit } from '../games/elden-ring/equipment.ts'
import { keys, type Key } from '../games/elden-ring/progress.ts'

export const modes = { must: '必达', wish: '尽量达成', avoid: '尽量避开' }
export type GoalMode = keyof typeof modes
// Only graph actions write 'exclude'. Existing saves also used it for goal-page bans.
export type Mode = 'must' | 'wish' | 'exclude'
// Retained for round trips with existing plan files. These values no longer rank routes.
const legacyPriorities = ['boss', 'steps', 'travel'] as const
type Priority = (typeof legacyPriorities)[number]
export type Target = { key: Key; mode: Mode }
export const fightOptions = {
  solo: '优先单体战',
  variety: '少打重复或换皮 Boss',
}
export type FightOption = keyof typeof fightOptions
export function setFightOption(intent: Intent, option: FightOption, on: boolean): Intent {
  const { fightPreferences = [], ...rest } = intent
  const next = (Object.keys(fightOptions) as FightOption[]).filter((key) =>
    key === option ? on : fightPreferences.includes(key),
  )
  return next.length ? { ...rest, fightPreferences: next } : rest
}
export type Intent = {
  outfit?: Outfit
  targets: Target[]
  priority: Priority
  avoid: boolean
  avoidKeys?: Key[]
  fightPreferences?: FightOption[]
}

export function validIntent(value: Intent) {
  return (
    value &&
    typeof value.avoid === 'boolean' &&
    (value.fightPreferences === undefined ||
      (Array.isArray(value.fightPreferences) &&
        value.fightPreferences.length <= Object.keys(fightOptions).length &&
        value.fightPreferences.every((k) => typeof k === 'string' && Object.hasOwn(fightOptions, k)) &&
        new Set(value.fightPreferences).size === value.fightPreferences.length)) &&
    (value.avoidKeys === undefined ||
      (Array.isArray(value.avoidKeys) &&
        value.avoidKeys.length <= keys.length &&
        value.avoidKeys.every((k) => keys.includes(k)) &&
        new Set(value.avoidKeys).size === value.avoidKeys.length)) &&
    (value.outfit === undefined || validOutfit(value.outfit)) &&
    typeof value.priority === 'string' &&
    legacyPriorities.includes(value.priority) &&
    Array.isArray(value.targets) &&
    value.targets.length <= keys.length &&
    value.targets.every(
      (t) => t && keys.includes(t.key) && ['must', 'wish', 'exclude'].includes(t.mode),
    ) &&
    new Set(value.targets.map((t) => t.key)).size === value.targets.length
  )
}
