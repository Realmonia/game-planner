import {
  acquisitions,
  armId,
  equipped,
  hands,
  gearGoals,
  type Outfit,
} from '../games/elden-ring/equipment.ts'
import { engine, freshStart, isBattle, type Key } from '../games/elden-ring/progress.ts'
import { byId } from '../games/elden-ring/sources.ts'
import { catalog, routeGates, type Arm } from '../planning/arsenal.ts'
import type { WorkspaceData } from '../storage/workspace.ts'

export function encounters(id: string): string[] {
  const parent = byId.get(id)?.requires
  return parent ? [...encounters(parent), id] : [id]
}
function needed(o: Outfit) {
  return [
    ...new Set(
      acquisitions(o).flatMap((a) => (!a.start && a.source?.boss ? encounters(a.source.boss) : [])),
    ),
  ]
}
export function prerequisites(o?: Outfit) {
  return o ? [...new Set([...gearGoals(o), ...needed(o).flatMap(routeGates)])] : []
}
export function equipWorkspace(previous: WorkspaceData, outfit: Outfit | undefined, route: Key[]) {
  if (!outfit && !previous.outfit) return previous
  const rack = previous.rack
  const selected = outfit ? equipped(outfit).filter((a) => hands.includes(a.slot)) : []
  const list = rack.list.filter(
    (w) =>
      !w.id.startsWith('gear-') ||
      selected.some(({ item }) => armId(item.id) === w.id) ||
      Object.values(rack.goals).some((r) => r[w.id] != null),
  )
  for (const { item: t } of selected) {
    const id = armId(t.id)
    if (list.some((w) => w.id === id)) continue
    const preset = catalog.find((w) => w.id === id)
    const arm: Arm = preset ?? {
      id,
      custom: true,
      name: t.name,
      minimum: t.mat ? t.req : undefined,
      recipe: t.mat === 10 ? 'veil' : 'uchi',
      ...(['法杖', '圣印记'].includes(t.group)
        ? { catalyst: t.group as '法杖' | '圣印记', fixed: t.mat === 0, at: '' }
        : {}),
    }
    list.push(arm)
  }
  const pins = { ...rack.pins }
  const owners: Record<string, Key> = {}
  const auto = previous.autoGear ?? {}
  for (const [key, k] of Object.entries(auto)) {
    if (pins[key] === k && !rack.goals['site/' + key]) delete pins[key]
  }
  const frames = [freshStart]
  for (const k of route) frames.push(engine.apply(frames.at(-1)!, k))
  for (const id of outfit ? needed(outfit) : []) {
    if (pins[id] || rack.preference.excluded.includes(id)) continue
    const options = route.filter(
      (k, i) => isBattle(k) && routeGates(id).every((g) => engine.value(frames[i], g) === true),
    )
    const host = options.includes(outfit!.by!) ? outfit!.by : options[0]
    if (host) owners[id] = pins[id] = host
  }
  return {
    ...previous,
    outfit,
    autoGear: Object.keys(owners).length ? owners : undefined,
    rack: { ...rack, list, pins },
  }
}
