import {
  acquisitions,
  armId,
  equipped,
  hands,
  gearGoals,
  type Outfit,
} from '../games/elden-ring/equipment.ts'
import { engine, steps, freshStart, isBattle, type Key } from '../games/elden-ring/progress.ts'
import { encounters, battleParents, itemArm, routeGates } from '../planning/arsenal.ts'
import { byId } from '../planning/model.ts'
import type { WorkspaceData } from '../storage/workspace.ts'

function needed(o: Outfit) {
  return [
    ...new Set(
      acquisitions(o).flatMap((a) => (!a.start && a.source?.boss ? encounters(a.source.boss) : [])),
    ),
  ]
}
export function prerequisites(o?: Outfit) {
  if (!o) return []
  const extra = acquisitions(o).flatMap((a) => {
    if (a.start || !a.source?.boss) return []
    const boss = a.source.boss
    if (Object.hasOwn(steps, boss)) return [boss as Key]
    return encounters(boss).flatMap((id) => (Object.hasOwn(steps, id) ? [id as Key] : routeGates(id)))
  })
  return [...new Set([...gearGoals(o), ...extra])]
}
export function equipWorkspace(
  previous: WorkspaceData,
  outfit: Outfit | undefined,
  route: Key[],
  initial = freshStart,
) {
  const rack = previous.rack
  if (!outfit && !previous.outfit && !route.some((k) => rack.pins[k] || rack.goals['site/' + k]))
    return previous
  const selected = outfit ? equipped(outfit).filter((a) => hands.includes(a.slot)) : []
  const list = rack.list.filter(
    (w) =>
      !w.id.startsWith('gear-') ||
      w.pickup ||
      selected.some(({ item }) => armId(item.id) === w.id) ||
      Object.values(rack.goals).some((r) => r[w.id] != null),
  )
  for (const { item: t } of selected) {
    const id = armId(t.id)
    if (list.some((w) => w.id === id)) continue
    list.push(itemArm(t))
  }
  const pins = { ...rack.pins }
  const goals = { ...rack.goals }
  for (const k of route) {
    delete pins[k]
    const previous = goals['site/' + k]
    if (previous) {
      goals[k] = { ...previous, ...goals[k] }
      delete goals['site/' + k]
    }
  }
  const owners: Record<string, Key> = {}
  const auto = previous.autoGear ?? {}
  for (const [key, k] of Object.entries(auto)) {
    if (pins[key] === k && !rack.goals['site/' + key]) delete pins[key]
  }
  const frames = [initial]
  for (const k of route) frames.push(engine.apply(frames.at(-1)!, k))
  for (const id of outfit ? needed(outfit).filter((id) => !Object.hasOwn(steps, id)) : []) {
    if (route.includes(id as Key) || pins[id] || rack.preference.excluded.includes(id)) continue
    const { incompatible, closes, beforeBoss } = byId.get(id)!
    const options = route.filter(
      (k, i) =>
        isBattle(k) &&
        battleParents(id).every(
          (parent) => frames[i][parent as Key] || (pins[parent] && route.indexOf(pins[parent]) <= i),
        ) &&
        (!incompatible || !pins[incompatible]) &&
        (!closes || !engine.value(frames[i], closes)) &&
        (!beforeBoss || !pins[beforeBoss] || route.indexOf(pins[beforeBoss]) >= i) &&
        routeGates(id).every((g) => engine.value(frames[i], g) === true),
    )
    const deadline =
      outfit?.by && needed({ ...outfit, obtain: undefined }).includes(id) ? outfit.by : undefined
    const host = deadline && options.includes(deadline) ? deadline : options[0]
    if (host) owners[id] = pins[id] = host
  }
  return {
    ...previous,
    outfit,
    autoGear: Object.keys(owners).length ? owners : undefined,
    rack: { ...rack, list, pins, goals },
  }
}
