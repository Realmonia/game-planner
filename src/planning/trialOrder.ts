import { presetItems } from '../games/elden-ring/equipment.ts'
import { acquisitions, armId } from '../games/elden-ring/equipment.ts'
import { engine } from '../games/elden-ring/progress.ts'
import { atlas, type Id } from '../games/elden-ring/world.ts'
import { regionOf } from '../journey/geography.ts'
import { by } from '../journey/model.ts'
import {
  allowedAt,
  armPickups,
  battleParents,
  encounters,
  rack,
  routeGates,
  type Session,
} from './arsenal.ts'
import { access } from './charmAccess.ts'
import { atFight, book } from './ledger.ts'
import { byId, check, isBattle, label, type Key, type Sheet, type View } from './model.ts'
import { inspectPlan, ordered, title } from './plan.ts'
import { line, results, type Fight } from './readiness.ts'
import { breakdown, enemy } from './supplyReplay.ts'

export type Move = { next: Session; message: string } | { error: string }
export type Side = 'before' | 'after'
const area = (row: Fight) => regionOf(by[row.source?.id ?? row.id])
export function visits<T extends Fight>(rows: T[]) {
  const groups: { id: Id; name: string; visit: number; rows: T[] }[] = []
  const counts = new Map<Id, number>()
  for (const row of rows) {
    const id = area(row)
    if (groups.at(-1)?.id !== id) {
      const visit = (counts.get(id) ?? 0) + 1
      counts.set(id, visit)
      groups.push({ id, name: atlas[id].name, visit, rows: [] })
    }
    groups.at(-1)!.rows.push(row)
  }
  return groups
}

// Keep non-combat steps in order wherever gates allow. A batch is validated
// at its final permutation, never against a half-moved prerequisite chain.
function routeFor(d: Sheet, rows: Fight[]) {
  let state = d.base
  const route: Key[] = []
  const pending = new Set(d.route.filter((k) => !isBattle(k)))
  function append(k: Key) {
    route.push(k)
    state = engine.apply(state, k)
  }
  for (const row of rows) {
    if (row.source) continue
    const end = d.route.indexOf(row.host)
    for (const k of pending) {
      if (d.route.indexOf(k) >= end) break
      if (engine.gate(state, k) !== true) continue
      pending.delete(k)
      append(k)
    }
    if (engine.gate(state, row.host) !== true) {
      const missing = engine.parents(state, row.host).filter((k) => engine.value(state, k) !== true)
      return { error: title(row.host) + '需先完成' + (missing.map(label).join('、') || '路线前置') }
    }
    append(row.host)
  }
  route.push(...pending)
  const error = check({ ...d, route })
  return error ? { error: error.message } : { route }
}

function automatic(d: Session, row: Fight) {
  if (!row.source) return false
  const id = row.source.id
  const pin = rack(d).pins[id]
  return pin ? d.autoGear?.[id] === pin : !d.support?.orders?.[row.host]?.includes(id)
}

// The next main battle is a storage window, not necessarily the consumer.
function consumers(v: View, rows: Fight[]) {
  const d: Session = v.d
  const r = rack(d)
  const owners = new Map<string, Set<string>>()
  function need(id: string | undefined, due: string | undefined) {
    if (!id || !due) return
    for (const key of encounters(id)) {
      if (!owners.has(key)) owners.set(key, new Set())
      owners.get(key)!.add(due)
    }
  }
  const weapons = new Map<string, string>()
  for (const w of r.list) {
    const boss = presetItems.get(w.id)?.paths[0].boss
    if (boss) weapons.set(w.id, boss)
  }
  for (const { weaponId, source } of armPickups(r.list, d.outfit)) {
    if (source.boss) weapons.set(weaponId, source.boss)
  }
  for (const a of d.outfit ? acquisitions(d.outfit) : []) {
    if (a.start || !a.source?.boss) continue
    need(a.source.boss, a.slot ? d.outfit?.by : undefined)
    weapons.set(armId(a.item.id), a.source.boss)
  }
  for (const [fight, goals] of Object.entries(r.goals)) {
    for (const weapon of Object.keys(goals)) need(weapons.get(weapon), fight)
  }
  for (const [fight, kit] of Object.entries(d.hero?.accessories ?? {})) {
    for (const charm of kit.ids)
      if (d.hero?.obtained?.[charm] !== 'start') need(access[charm]?.battle, fight)
  }
  for (const [id, host] of Object.entries(r.gather ?? {})) {
    for (const parent of battleParents(id)) need(parent, host)
  }
  for (const row of rows) {
    if (!row.source) continue
    const id = row.source.id
    if (!automatic(d, row)) {
      for (const parent of battleParents(id)) need(parent, row.id)
    } else if (v.supply?.used.has(id)) {
      need(id, row.host)
      // Later checkpoints using this same permanent upgrade share its sources.
      for (const c of d.prep?.checks ?? []) {
        if (c.target && d.route.indexOf(c.boss) > d.route.indexOf(row.host)) need(id, c.boss)
      }
    }
  }
  return owners
}

export function linkedFights(v: View) {
  const rows = line(v)
  const owners = consumers(v, rows)
  const links = new Map<string, string>()
  for (const row of rows) {
    if (!row.source || !automatic(v.d, row)) continue
    const due = owners.get(row.source.id)
    if (due?.size === 1) links.set(row.id, [...due][0])
  }
  return (ids: string[]) => {
    const selected = new Set(ids)
    return rows.filter((row) => selected.has(row.id) || selected.has(links.get(row.id) ?? ''))
  }
}

export function missedDeadline(before: View, after: View, rows: Fight[]) {
  const d: Session = before.d
  const gathered = Object.keys(rack(d).gather ?? {})
  for (const row of rows) {
    const old = atFight(before, row.id)!
    const now = atFight(after, row.id)!
    if (d.outfit?.by === row.id) {
      for (const item of now.outfit?.entries ?? []) {
        const prior = old.outfit?.entries.find((x) => x.item.id === item.item.id)
        const boss = item.source?.boss
        if (boss && old.collected.has(boss) && !now.collected.has(boss))
          return (
            row.name + '前需先击败' + (enemy[boss] ?? label(boss as Key)) + '，取得' + item.item.name
          )
        if (prior && !prior.missing && item.missing)
          return row.name + '前需取得' + item.item.name + '，' + item.missing
      }
    }
    for (const id of Object.keys(rack(d).goals[row.id] ?? {})) {
      const first = old.weapons[id],
        last = now.weapons[id]
      if (!first || !last) continue
      const weapon = rack(d).list.find((w) => w.id === id)!
      if (
        first.owned &&
        !last.owned &&
        (first.pickup || presetItems.get(id)?.paths[0].boss || weapon.id.startsWith('gear-'))
      )
        return row.name + '前需取得' + weapon.name
      const target = rack(d).goals[row.id][id]
      if (last.gap && last.actual < Math.min(target, first.actual)) {
        const lost = [...old.collected].find((key) => {
          const site = byId.get(key)
          return (
            !now.collected.has(key) &&
            site?.boss &&
            (site.tier === last.gap!.tier ||
              site.somberDrop === last.gap!.tier ||
              site.trade === Math.ceil(last.gap!.tier / 2))
          )
        })
        if (lost) return row.name + '前需先完成' + enemy[lost] + '，否则缺少' + last.gap.name
      }
    }
    for (const id of gathered) {
      if (rack(d).gather?.[id] === row.id && old.collected.has(id) && !now.collected.has(id))
        return row.name + '前无法取得' + byId.get(id)!.name
    }
    for (const id of old.kit.ids) {
      if (!old.blocks[id] && now.blocks[id] && access[id]?.battle)
        return row.name + '前需先完成' + enemy[access[id].battle!]
    }
  }
}

function arrange(
  v: View,
  original: Fight[],
  rows: Fight[],
  manual: Set<string>,
): { view: View; error?: never } | { error: string; view?: never } {
  const d: Session = v.d
  const path = routeFor(d, rows)
  if (!path.route) return { error: path.error! }
  const r = rack(d)
  const pins = { ...r.pins }
  const auto = { ...d.autoGear }
  const orders = { ...d.support?.orders }
  const windows = new Map<Key, string[]>()
  let waiting: string[] = []
  for (const row of rows) {
    if (row.source) waiting.push(row.source.id)
    else {
      windows.set(row.host, waiting)
      waiting = []
    }
  }
  if (waiting.length) return { error: enemy[waiting[0]] + '是补给战，需放在一场路线战之前' }
  for (const [host, ids] of windows) {
    const old = original.filter((x) => x.host === host && x.source).map((x) => x.source!.id)
    for (const id of ids) {
      if (manual.has('site/' + id) || auto[id] !== pins[id]) delete auto[id]
      if (auto[id] && auto[id] === pins[id]) auto[id] = host
      if (pins[id] || manual.has('site/' + id) || !old.includes(id)) pins[id] = host
    }
    if (old.join() === ids.join()) continue
    if (ids.length) orders[host] = ids
    else delete orders[host]
    // Keep manual pins stable if adding another source later invalidates a saved permutation.
    for (const id of ids)
      if (pins[id]) {
        delete pins[id]
        pins[id] = host
      }
  }
  const next: Session = {
    ...ordered({ ...d, route: path.route }),
    rack: { ...r, pins },
    autoGear: Object.keys(auto).length ? auto : undefined,
    support: Object.keys(orders).length ? { ...d.support, orders } : undefined,
  }
  const view = inspectPlan(next)
  for (const [host, ids] of windows) {
    const stage = book(view).groups.get(host)
    const error = stage && breakdown(stage).error
    if (error) return { error }
    for (const id of ids) {
      if (allowedAt(view, id, host)) continue
      const site = byId.get(id)!
      const state = view.history[next.route.indexOf(host)]
      const gate = routeGates(id).find((k) => engine.value(state, k) !== true)
      const parent = battleParents(id).find((p) => !atFight(view, 'site/' + id)?.collected.has(p))
      const cutoff = site.closes
      const reason = gate
        ? '需先完成' + label(gate)
        : parent
          ? '需先击败' + enemy[parent]
          : cutoff
            ? '须早于' + label(cutoff)
            : site.beforeBoss
              ? '须早于' + enemy[site.beforeBoss]
              : '取材前置或时限不满足'
      return { error: enemy[id] + ' · ' + reason }
    }
  }
  const replay = line(view)
  const mismatch = rows.find((row, i) => replay[i]?.id !== row.id)
  if (mismatch || replay.length !== rows.length) {
    const lost = rows.find((row) => !replay.some((x) => x.id === row.id))
    const shifted = replay.find((row, i) => row.source && row.id !== rows[i]?.id)
    const conflict = lost ?? shifted ?? mismatch ?? replay[rows.length]
    return { error: conflict.name + '与取材时限冲突，无法保持此顺序' }
  }
  const error = missedDeadline(v, view, rows)
  return error ? { error } : { view }
}

export function moveFights(v: View, ids: string[], target: string, side: Side): Move {
  const rows = line(v)
  const moving = linkedFights(v)(ids)
  const moved = new Set(moving.map((row) => row.id))
  const rest = rows.filter((x) => !moved.has(x.id))
  const index = rest.findIndex((x) => x.id === target)
  if (!ids.length || ids.some((id) => !rows.some((x) => x.id === id))) return { error: '未找到所选战斗' }
  if (index < 0) return { error: '请选择所选战斗和联动补给之外的落点' }
  const order = [...rest]
  order.splice(index + Number(side === 'after'), 0, ...moving)
  if (order.every((row, i) => row === rows[i])) return { error: '战斗顺序未改变' }
  const linked = moving.filter((x) => !ids.includes(x.id))
  const held = rest.filter((x) => x.source && ids.includes(x.host))
  const notes = [
    linked.length ? '联动 ' + linked.map((x) => x.name).join('、') : '',
    held.length ? '留在原位 ' + held.map((x) => x.name).join('、') : '',
  ].filter(Boolean)
  const change = arrange(v, rows, order, new Set(ids))
  if (!change.view) return { error: [change.error, ...notes].join(' · ') }
  const prior = new Map(results(v).map((x) => [x.id, x]))
  for (const row of results(change.view)) {
    const old = prior.get(row.id)!
    const added = row.issues.filter((issue) => !old.issues.includes(issue))
    if (added.length) notes.push(row.name + '新增缺口 · ' + added[0])
    else if (old.issues.length && !row.issues.length) notes.push(row.name + '已达标')
  }
  const subject = ids.length === 1 ? moving.find((x) => x.id === ids[0])!.name : ids.length + ' 场'
  const message = subject + ' → ' + rest[index].name + (side === 'before' ? '之前' : '之后')
  return { next: change.view.d, message: [message, ...notes].join(' · ') }
}

// A default may move automatic encounters only. Keep revisits if no legal
// same-area stop exists before the deadline or a manual order would be lost.
export function regionalDefault(seed: Sheet) {
  let view = inspectPlan(seed)
  const d: Session = seed
  const manual = new Set(Object.values(d.support?.orders ?? {}).flat())
  const moved: string[] = []
  for (const source of line(view)) {
    if (!source.source || manual.has(source.source.id) || !automatic(d, source)) continue
    const rows = line(view)
    const current = rows.find((x) => x.id === source.id)!
    const i = rows.indexOf(current)
    const following = rows.slice(i + 1).find((x) => !x.source || area(x) !== area(current))
    if (following && area(following) === area(current)) continue
    const matches = rows
      .filter((x) => !x.source && area(x) === area(current))
      .sort((a, b) => Math.abs(rows.indexOf(a) - i) - Math.abs(rows.indexOf(b) - i))
    for (const main of matches) {
      const order = rows.filter((x) => x !== current)
      order.splice(order.indexOf(main), 0, current)
      if (visits(order).length > visits(rows).length || order.every((x, j) => x === rows[j])) continue
      const change = arrange(view, rows, order, new Set())
      if (!change.view) continue
      const prior = new Map(results(view).map((x) => [x.id, x.issues]))
      if (results(change.view).some((x) => x.issues.some((issue) => !prior.get(x.id)?.includes(issue))))
        continue
      view = change.view
      moved.push(source.name)
      break
    }
  }
  return moved.length ? { d: view.d, msg: '已将' + moved.join('、') + '排到同区路线战前' } : undefined
}
