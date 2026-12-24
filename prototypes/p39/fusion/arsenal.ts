import { checkpoints, kit, steps, byId, type Sheet, type View, type Key } from '../model'
import { weapons, type Campaign } from '../../../src/games/elden-ring/campaign'
import { engine } from '../../../src/games/elden-ring/progress'
import { type Build } from '../../../src/games/elden-ring/build'
import { glaiveRequires, type Prep } from '../../../src/games/elden-ring/preparation'

export type Arm = {
  id: string
  name: string
  recipe: 'glaive' | 'uchi' | 'sword' | 'veil'
  custom?: boolean
}
export const catalog: Arm[] = [
  { id: 'glaive', name: '黑夜骑兵剑刃戟', recipe: 'glaive' },
  ...(['veil', 'sword', 'uchi'] as const).map((id) => ({ id, name: weapons[id].name, recipe: id })),
]
export const somber = (w: Arm) => w.recipe === 'sword' || w.recipe === 'veil'
export const limit = (w: Arm) => (somber(w) ? 10 : 25)
export const requires = (w: Arm) =>
  w.custom ? [] : w.recipe === 'glaive' ? glaiveRequires : weapons[w.recipe].requires
export type Rack = {
  list: Arm[]
  goals: Record<string, Record<string, number>>
  stock: number[]
  normal: number[]
  sources: Build['sources']
  cash: number
  flask: Campaign
  pins: Record<string, Key>
  next: number
  preference: Prep
  charm?: Key
}
export type Session = Sheet & { rack?: Rack }
export function rack(d: Session): Rack {
  if (!d.rack) throw Error('缺少周目武器清单')
  return d.rack
}
export const empty = (obj: object) => Object.keys(obj).length === 0
export function configure(d: Session, patch: Partial<Rack>): Session {
  const r = { ...rack(d), ...patch }
  const checks = Object.entries(r.goals).flatMap(([id, goals]) =>
    Object.hasOwn(steps, id) && goals.glaive != null ? [{ boss: id as Key, target: goals.glaive }] : [],
  )
  const pref = { ...(d.prep ?? r.preference), stock: r.normal, runes: r.cash }
  return {
    ...d,
    build: undefined,
    prep: checks.length ? { ...pref, checks } : undefined,
    rack: { ...r, preference: pref },
  }
}
export function setup(d: Sheet, example: string): Session {
  const b = d.build
  const preset = b?.campaign
  const multi = example === 'arsenal'
  const p = d.prep ?? checkpoints
  const names = multi ? ['veil', 'sword', 'glaive'] : b ? ['veil', 'sword'] : ['glaive']
  const goals: Rack['goals'] = {}
  for (const c of d.prep?.checks ?? []) goals[c.boss] = { glaive: c.target }
  if (preset?.boss)
    goals[preset.boss] = {
      sword: b!.target,
      veil: multi ? 5 : preset.sideTarget,
      ...(multi ? { glaive: 16 } : {}),
    }
  if (example === 'magic') goals.wolf = { veil: 3 }
  const r: Rack = {
    list: names.map((id) => catalog.find((x) => x.id === id)!),
    goals,
    stock: [...(b ?? kit).stock],
    normal: [...p.stock],
    sources: [...(b ?? kit).sources],
    cash: b?.budget ?? p.runes,
    flask: preset ?? kit.campaign!,
    pins: {},
    next: 1,
    preference: { ...p, level: preset ? 55 : p.level, stats: preset?.stats ?? p.stats },
    charm: preset?.charm ? (preset.boss ?? undefined) : undefined,
  }
  return configure({ ...d, rack: r }, {})
}
export function assign(d: Sheet, id: string, weapon: string, n: number | undefined): Session {
  const r = rack(d)
  const row = { ...r.goals[id] }
  if (n == null) delete row[weapon]
  else row[weapon] = n
  const goals = { ...r.goals, [id]: row }
  if (empty(row)) delete goals[id]
  return configure(d, { goals })
}
export function enlist(d: Sheet, arm: Arm) {
  const r = rack(d)
  return configure(d, { list: [...r.list, arm], next: r.next + 1 })
}
export function discard(d: Sheet, id: string) {
  const r = rack(d)
  const goals: Rack['goals'] = {}
  for (const [k, row] of Object.entries(r.goals)) {
    const next = { ...row }
    delete next[id]
    if (!empty(next)) goals[k] = next
  }
  return configure(d, { list: r.list.filter((w) => w.id !== id), goals })
}
export function prioritize(d: Sheet, from: number, by: number) {
  const list = [...rack(d).list]
  const [w] = list.splice(from, 1)
  list.splice(from + by, 0, w)
  return configure(d, { list })
}
export function setPanel(d: Sheet, level: number, stats: number[]) {
  const preference = { ...(d.prep ?? rack(d).preference), level, stats }
  return configure({ ...d, prep: preference }, { preference })
}
// Graph, placement and validation share the same route gates. Night and
// mine access remain encounter conditions, not progression dependencies.
export function routeGates(id: string): Key[] {
  const gate = byId.get(id)!.gate
  const gates: Key[] = gate ? [gate] : []
  if (id === 'dynasty') gates.push('altus')
  return gates
}
export function allowedAt(v: View, id: string, k: Key) {
  const i = v.d.route.indexOf(k)
  const site = byId.get(id)!
  const pref = v.d.prep ?? rack(v.d).preference
  return (
    !!site.boss &&
    i >= 0 &&
    steps[k].boss &&
    !v.d.avoid &&
    (!site.night || pref.night) &&
    !pref.excluded.includes(id) &&
    routeGates(id).every((gate) => engine.value(v.history[i], gate) === true) &&
    (!site.mine || !pref.excluded.includes('trap') || !pref.excluded.includes('road'))
  )
}
export function place(d: Sheet, id: string, host?: Key) {
  const pins = { ...rack(d).pins }
  if (host) pins[id] = host
  else delete pins[id]
  return configure(d, { pins })
}
export function needs(d: Sheet) {
  const goals: Key[] = []
  for (const [fight, req] of Object.entries(rack(d).goals)) {
    if (req.veil != null) goals.push('veil')
    if (req.sword != null) goals.push('sword')
    if (Object.hasOwn(steps, fight)) goals.push(fight as Key)
  }
  return [...new Set(goals)]
}
