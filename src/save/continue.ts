import { acquisitions, type Outfit, type Item } from '../games/elden-ring/equipment.ts'
import { closingAt } from '../games/elden-ring/itinerary.ts'
import { engine, keys, rules, steps, snapshot, type Key } from '../games/elden-ring/progress.ts'
import { heartDates, planSupplies } from '../games/elden-ring/routeSupplies.ts'
import { atlas } from '../games/elden-ring/world.ts'
import { derive, listFor, requestOf, targetName } from '../journey/goals.ts'
import { by, type Plan } from '../journey/model.ts'
import { armPickups, encounters, routeGates } from '../planning/arsenal.ts'
import { battleChecks, type Inventory } from './inventory.ts'
import type { SaveSlot } from './reader.ts'

export type Facts = { done: Key[]; pending: Key[]; ended: boolean; encounters?: string[] }
export function pickupGates(source: { gate?: Key; boss?: string }) {
  const gates = source.gate ? [source.gate] : []
  for (const id of source.boss ? encounters(source.boss) : []) {
    if (Object.hasOwn(steps, id)) gates.push(id as Key)
    else gates.push(...routeGates(id))
  }
  return gates
}

export type Action = {
  id: string
  name: string
  place: string
  detail: string
  confirm?: Key
  collectionId?: string
  itemId?: string
  warnings: string[]
}
export function sameCharacter(prev: SaveSlot, next?: SaveSlot) {
  return (
    !!next &&
    next.slot === prev.slot &&
    prev.name === next.name &&
    next.version === prev.version &&
    prev.cycle === next.cycle &&
    prev.seconds <= next.seconds &&
    prev.level <= next.level &&
    prev.deaths <= next.deaths
  )
}

// 存档缺少记录时，只试算“如果还没做”的路线。实际完成情况由存档或玩家确认。
export function continueRoute(
  plan: Plan,
  events: Facts,
  inventory: Inventory,
  stats: number[],
  manual: Key[] = [],
) {
  const done = new Set([...events.done, ...manual.filter((k) => !events.pending.includes(k))])
  const base = snapshot([...done])
  const known = new Set([...done, ...events.pending])
  const notices: string[] = []
  const unresolved = new Set<Key>()
  const actions: Action[] = []
  const owned: string[] = []
  const { gear, available } = inventory
  const original = requestOf(plan)
  const old = plan.order ?? []
  const result = () => ({
    actions,
    notices: [...new Set(notices)],
    confirm: [...unresolved],
    owned,
    finished: old.filter((k) => engine.value(base, k) === true),
    added: actions.filter((a) => Object.hasOwn(steps, a.id) && !old.includes(a.id as Key)).length,
  })
  const closed = (key: Key) => {
    if (events.ended && rules[key].terminal) {
      notices.push('这轮游戏已选过结局，不能再次安排「' + targetName(key) + '」。仍可继续探索。')
      return true
    }
    if (engine.value(base, key)) return false
    const causes = engine.lossCauses(base, key)
    if (!causes.length) return false
    const why = causes.map((k) => steps[k].name).join('、')
    if (!known.has(key) && !rules[key].terminal) unresolved.add(key)
    notices.push(
      '「' +
        targetName(key) +
        '」' +
        (known.has(key) ? '已错过原途径' : '需核对是否已完成') +
        '，存档已记录「' +
        why +
        '」。',
    )
    return true
  }
  const targets = original.targets.filter((t) => t.mode === 'exclude' || !closed(t.key))
  const rack = plan.workspace.rack
  const saved = original.outfit ?? plan.workspace.outfit
  const excluded = new Set(listFor(original, 'exclude'))
  if (events.ended)
    for (const k of keys) {
      if (rules[k].terminal && !excluded.has(k)) targets.push({ key: k, mode: 'exclude' })
    }
  const held = new Set<string>()
  function have(item: Item) {
    const match = gear.get(item.id)
    if (match) {
      held.add(item.id)
      owned.push(
        item.name + (match.level ? ' +' + match.level : '') + (!match.carried ? '（仓库）' : ''),
      )
      if (!match.carried) notices.push('「' + item.name + '」在仓库里，使用前记得取出。')
    }
    return !!match
  }
  let outfit: Outfit | undefined
  if (saved) {
    const skip = new Set<string>()
    for (const { item, source, start } of acquisitions(saved)) {
      if (have(item)) continue
      if (start) notices.push('原方案标为已有的「' + item.name + '」未在当前库存识别，请核对。')
      if (source && pickupGates(source).some(closed)) {
        skip.add(item.id)
        notices.push('「' + item.name + '」的原获取途径无法继续，请核对其他来源。')
      }
    }
    const past = saved.by && engine.value(base, saved.by) === true
    if (past) notices.push('原定配装的战斗已经结束。仅补齐尚未取得的物品，无法追溯当时穿戴。')
    const parts = Object.fromEntries(Object.entries(saved.parts).filter(([, id]) => !skip.has(id)))
    outfit = {
      ...saved,
      parts,
      obtain: saved.obtain?.filter((id) => !skip.has(id)),
      owned: [...held],
      by: past ? undefined : saved.by,
    }
  }
  const { pins, goals } = rack
  const remaining = (id: string) => !done.has(id as Key) && !events.encounters?.includes(id)
  const futurePins = Object.fromEntries(
    Object.entries(pins).filter(([id, host]) => remaining(id) && remaining(host)),
  )
  const live = { ...plan, workspace: { ...plan.workspace, rack: { ...rack, pins: futurePins } } }
  const extras = armPickups(rack.list, saved).filter((a) => {
    if (
      !Object.entries(goals).some(
        ([id, row]) => remaining(id.replace(/^site\//, '')) && row[a.weaponId] != null,
      )
    )
      return false
    if (have(a.item)) return false
    return !pickupGates(a.source).some(closed)
  })
  const manualSteps = plan.optional.filter((k) => !closed(k))
  for (const { source } of extras) manualSteps.push(...pickupGates(source))
  if (
    !targets.some((t) => t.mode === 'must' || t.mode === 'wish') &&
    !outfit &&
    !manualSteps.length &&
    !extras.length
  )
    return result()
  const intent = { ...original, targets, outfit }
  const proposal = derive(live, intent, old, manualSteps, plan.via, {
    base,
    hearts: available.龙心脏 ?? 0,
    keys: available.魔石剑钥匙 ?? 0,
  })
  if (!proposal.plan) {
    notices.push(proposal.warning)
    return result()
  }
  const seq = proposal.plan.order ?? []
  for (const k of [...proposal.skipped, ...proposal.dropped])
    notices.push('当前未能保留「' + targetName(k) + '」。')
  const deadlines = closingAt(seq, [...excluded, ...done])
  const prior = { done, available }
  const claims = [
    ...(outfit ? acquisitions(outfit) : []),
    ...extras.map((e) => ({ ...e, slot: '', start: false })),
  ]
  const paid = heartDates(seq, claims, outfit?.by, prior)
  const after = new Map<number, Action[]>()
  const placed = new Set<string>()
  const addEncounter = (rows: Action[], id: string) => {
    if (!remaining(id) || placed.has(id) || Object.hasOwn(steps, id)) return
    if (rack.preference.excluded.includes(id)) {
      notices.push('已排除「' + by[id].name + '」，请核对相关装备来源。')
      return
    }
    placed.add(id)
    const node = by[id]
    rows.push({
      id,
      name: node.name,
      place: atlas[node.place].name,
      detail: node.detail,
      warnings: ['请核对这场战斗是否已完成。'],
    })
  }
  const state = [base]
  for (const k of seq) state.push(engine.apply(state.at(-1)!, k))
  // 先按实际触发条件安排物品，首领奖励绝不能倒算到这场战斗之前。
  for (const claim of claims) {
    const { item, source, start } = claim
    if (start || !source) continue
    const guards = pickupGates(source)
    const fights = source.boss ? encounters(source.boss) : []
    const at = state.findIndex((s) => guards.every((k) => engine.value(s, k) === true))
    const date = paid.get(source.id)
    if (at < 0 || date === -1) {
      notices.push('「' + item.name + '」仍缺前置或兑换材料，请检查来源。')
      continue
    }
    const when = Math.max(at, date ?? 0)
    if (claim.slot && outfit?.by && when > seq.indexOf(outfit.by))
      notices.push('「' + item.name + '」赶不上原定战斗。')
    const rows = after.get(when) ?? []
    for (const id of fights) addEncounter(rows, id)
    const warnings = []
    if (
      source.random ||
      source.conditional ||
      (source.boss && !remaining(source.boss)) ||
      (source.gate && done.has(source.gate))
    ) {
      warnings.push('当前库存未识别，请核对是否已领取、消耗或转交。')
    }
    rows.push({
      id: 'gear-' + source.id,
      itemId: item.id,
      name: '取得' + item.name,
      place: atlas[source.place].name,
      detail: source.note,
      warnings,
    })
    after.set(when, rows)
  }
  actions.push(...(after.get(0) ?? []))
  for (const [i, k] of seq.entries()) {
    for (const [id, host] of Object.entries(futurePins)) {
      if (host === k && !plan.workspace.autoGear?.[id]) addEncounter(actions, id)
    }
    const entry = steps[k]
    const risks = (deadlines.get(k) ?? []).filter((x) => !engine.lossCauses(base, x).length)
    const warnings = risks.length
      ? ['继续前核对，可能错过' + risks.map((x) => steps[x].name).join('、')]
      : []
    if (rules[k].terminal) warnings.push('选择结局前请确认其他目标都已完成。')
    actions.push({
      id: k,
      name: entry.name,
      place: atlas[entry.place].name,
      detail: entry.detail,
      confirm: known.has(k) || rules[k].terminal ? undefined : k,
      warnings,
    })
    actions.push(...(after.get(i + 1) ?? []))
  }
  const supplies = planSupplies(
    claims,
    actions.map((a) => a.id),
    prior,
  )
  const checks = battleChecks(
    inventory,
    stats,
    rack,
    actions.map((a) => (Object.hasOwn(steps, a.id) ? a.id : 'site/' + a.id)),
  )
  for (const action of actions) {
    const fight = Object.hasOwn(steps, action.id) ? action.id : 'site/' + action.id
    for (const message of [
      supplies.problems.get(action.id),
      supplies.advice.get(action.id),
      ...(checks.get(fight) ?? []),
    ]) {
      if (message) action.warnings.push(message)
    }
  }
  return result()
}
