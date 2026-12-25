import { type Outfit, type Item, armId, choices, itemsById } from '../games/elden-ring/equipment.ts'
import type { StoredDraft } from '../storage/plans.ts'
import type { Profile } from './readiness.ts'
import type { Settings } from './supplyReplay.ts'
import { newPrep } from '../games/elden-ring/preparation.ts'
import { defaultCampaign } from '../games/elden-ring/campaign.ts'
import { checkpoints, kit, isBattle, steps, byId, type Sheet, type View, type Key } from './model.ts'
import { weapons, type Campaign } from '../games/elden-ring/campaign.ts'
import { engine } from '../games/elden-ring/progress.ts'
import { type Build } from '../games/elden-ring/build.ts'
import { glaiveRequires, type Prep } from '../games/elden-ring/preparation.ts'

export type Arm = {
  id: string
  name: string
  recipe: 'glaive' | 'uchi' | 'sword' | 'veil'
  custom?: boolean
  minimum?: number[]
  pickup?: string
  confirmed?: true
  twoHand?: boolean
  catalyst?: '法杖' | '圣印记'
  at?: string
  fixed?: boolean
}
export const catalog: Arm[] = [
  { id: 'glaive', name: '黑夜骑兵剑刃戟', recipe: 'glaive' },
  ...(['veil', 'sword', 'uchi'] as const).map((id) => ({ id, name: weapons[id].name, recipe: id })),
]
// One identity for goal equipment, battle selections and legacy weapon presets.
export function itemArm(t: Item): Arm {
  const id = armId(t.id)
  const preset = catalog.find((w) => w.id === id)
  return (
    preset ?? {
      id,
      custom: true,
      name: t.name,
      minimum: t.mat ? t.req : undefined,
      recipe: t.mat === 10 ? 'veil' : 'uchi',
      ...(t.group === '法杖' || t.group === '圣印记'
        ? { catalyst: t.group, fixed: t.mat === 0, at: '' }
        : {}),
    }
  )
}
export function armPickups(list: Arm[], outfit?: Outfit) {
  const equipped = new Set(Object.values(outfit?.parts ?? {}))
  return list.flatMap((w) => {
    if (!w.pickup) return []
    const item = itemsById.get(w.pickup.split('/')[0])
    if (!item || equipped.has(item.id)) return []
    const source = choices(item).find((c) => c.id === w.pickup)
    return source ? [{ item, source, confirmed: !!w.confirmed, weaponId: w.id }] : []
  })
}
export const somber = (w: Arm) => w.recipe === 'sword' || w.recipe === 'veil'
export const limit = (w: Arm) => (somber(w) ? 10 : 25)
export const requires = (w: Arm) =>
  w.custom ? (w.minimum ?? []) : w.recipe === 'glaive' ? glaiveRequires : weapons[w.recipe].requires
export const usesBothHands = (w: Arm, p: Prep) => (w.id === p.weapon ? p.twoHand : !!w.twoHand)
export const gripNeeds = (w: Arm, both: boolean) =>
  requires(w).map((n, i) => (both && i === 0 ? Math.ceil((n * 2) / 3) : n))
export function setGrip(d: Sheet, id: string, both: boolean) {
  const r = rack(d),
    p = d.prep ?? r.preference
  const list = r.list.map((w) => (w.id === id ? { ...w, twoHand: both } : w))
  return configure(d, { list, preference: id === p.weapon ? { ...p, twoHand: both } : p })
}
export type Rack = {
  list: Arm[]
  goals: Record<string, Record<string, number>>
  stock: number[]
  normal: number[]
  sources: Build['sources']
  cash: number
  flask: Campaign
  gather?: Record<string, Key>
  pins: Record<string, Key>
  next: number
  preference: Prep
  charm?: Key
}
export type Session = Sheet & {
  outfit?: Outfit
  autoGear?: Record<string, Key>
  rack?: Rack
  hero?: Profile
  support?: Settings
}
export function rack(d: Session): Rack {
  if (!d.rack) throw Error('缺少周目武器清单')
  return d.rack
}
export const empty = (obj: object) => Object.keys(obj).length === 0
export function configure(d: Session, patch: Partial<Rack>): Session {
  const r = { ...rack(d), ...patch }
  // Keep neutral values for legacy format 5 readers only.
  r.cash = 0
  r.flask = { ...r.flask, income: false, farm: 0 }
  const current = patch.preference ?? d.prep ?? r.preference
  const hasGlaive = Object.values(r.goals).some((row) => row.glaive != null)
  const weapon = hasGlaive
    ? 'glaive'
    : Object.values(rack(d).goals).some((row) => row.glaive != null) &&
        Object.values(r.goals).some((row) => row.veil != null)
      ? 'veil'
      : current.weapon
  if (weapon !== current.weapon) {
    r.list = r.list.map((w) => (w.id === current.weapon ? { ...w, twoHand: current.twoHand } : w))
  }
  const checks = Object.entries(r.goals).flatMap(([id, goals]) =>
    Object.hasOwn(steps, id) && goals[weapon] != null
      ? [{ boss: id as Key, target: goals[weapon] }]
      : [],
  )
  const pref: Prep = {
    ...current,
    weapon,
    twoHand:
      weapon === current.weapon ? current.twoHand : !!r.list.find((w) => w.id === weapon)?.twoHand,
    affinity: weapon === 'veil' ? 'none' : current.affinity,
    path:
      weapon === 'veil' && current.path === 'thrift'
        ? 'gather'
        : weapon === 'glaive' && current.path === 'road'
          ? 'gather'
          : current.path,
    stock: weapon === 'veil' ? r.stock : r.normal,
    runes: 0,
    keep: 0,
    extra: 0,
    funding: false,
    checks,
  }
  return {
    ...d,
    build: undefined,
    prep: checks.length ? pref : undefined,
    rack: { ...r, preference: pref },
  }
}
export function forStorage(d: Session, stars: Key[]): StoredDraft {
  const { base, route, excluded, avoid, blade, hero, support } = d
  const { preference, ...r } = rack(d)
  const { stock, checks, runes, ...settings } = d.prep ?? preference
  return {
    base,
    route,
    excluded,
    avoid,
    blade,
    workspace: {
      outfit: d.outfit,
      autoGear: d.autoGear,
      ending: d.ending,
      stars,
      rack: { ...r, preference: settings },
      hero,
      support,
    },
  }
}
// Legacy format 5 stored casting tools alongside spells. Only the spell is required per fight.
function importLoadout(d: Session) {
  const items = d.hero?.items ?? []
  const tools = items.filter((x) => x.kind === '法杖' || x.kind === '圣印记')
  if (!tools.length) return configure(d, {})
  const r = rack(d),
    list = [...r.list]
  let next = r.next
  for (const t of tools) {
    if (t.kind !== '法杖' && t.kind !== '圣印记') continue
    if (list.some((w) => w.catalyst === t.kind && w.name === t.name)) continue
    list.push({
      id: 'custom-' + next++,
      custom: true,
      recipe: 'uchi',
      name: t.name,
      at: t.at,
      catalyst: t.kind,
      fixed: true,
    })
  }
  return configure(
    { ...d, hero: { ...d.hero, items: items.filter((x) => !tools.includes(x)) } },
    { list, next },
  )
}
export function setup(input: Sheet & StoredDraft, example = ''): Session {
  const { workspace, ...d } = input
  if (workspace) {
    const { rack: r, hero, support } = workspace
    const preference = { ...newPrep(r.preference.weapon), ...r.preference }
    return importLoadout({
      ...d,
      outfit: workspace.outfit,
      autoGear: workspace.autoGear,
      ending: workspace.ending,
      hero,
      support,
      rack: { ...r, preference },
    })
  }
  const b = d.build,
    preset = b?.campaign,
    multi = example === 'arsenal'
  const p = d.prep ?? checkpoints
  const side = preset?.side ?? 'none'
  const names = multi
    ? ['veil', 'sword', 'glaive']
    : !b
      ? [p.weapon]
      : side === 'none'
        ? ['sword']
        : preset?.reserve
          ? ['sword', side]
          : [side, 'sword']
  const goals: Rack['goals'] = {}
  for (const c of d.prep?.checks ?? []) goals[c.boss] = { [p.weapon]: c.target }
  const checkpoint = preset?.boss ?? [...d.route].reverse().find((k) => steps[k].boss) ?? 'beast'
  if (b)
    goals[checkpoint] = {
      sword: b.target,
      ...(side === 'none' ? {} : { [side]: multi ? 5 : preset!.sideTarget }),
      ...(multi ? { glaive: 16 } : {}),
    }
  if (example === 'magic') goals.wolf = { veil: 3 }
  const r: Rack = {
    list: names.map((id) => catalog.find((x) => x.id === id)!),
    goals,
    stock: [...(p.weapon === 'veil' ? p.stock : (b ?? kit).stock)],
    normal: [...(preset?.regular ?? (p.weapon === 'veil' ? Array(9).fill(0) : p.stock))],
    sources: [...(b ?? kit).sources],
    cash: 0,
    flask: preset ?? { ...defaultCampaign(), income: false },
    pins: {},
    next: 1,
    preference: {
      ...p,
      level: preset ? 55 : p.level,
      stats: preset?.stats ?? (b ? [16, 11, 38] : p.stats),
    },
    ...(preset?.charm ? { charm: checkpoint } : {}),
  }
  return importLoadout({ ...d, rack: r })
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
export function addBattleArm(d: Session, fight: string, item: Item, path = 0) {
  const r = rack(d)
  const arm = itemArm(item)
  const existing = r.list.find((w) => w.id === arm.id)
  const pickup = existing?.pickup ?? choices(item)[path].id
  const use = {
    ...arm,
    ...existing,
    pickup,
    confirmed: existing?.pickup === pickup ? existing.confirmed : undefined,
  }
  const next = existing
    ? configure(d, { list: r.list.map((w) => (w.id === arm.id ? use : w)) })
    : enlist(d, use)
  return arm.fixed ? next : assign(next, fight, arm.id, r.goals[fight]?.[arm.id] ?? 1)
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
export function battleParents(id: string): string[] {
  const site = byId.get(id)
  return [...(site?.requires ? [site.requires] : []), ...(site?.alsoRequires ?? [])]
}
export function encounters(id: string): string[] {
  return [...new Set([...battleParents(id).flatMap(encounters), id])]
}
export function routeGates(id: string): Key[] {
  const site = byId.get(id)!
  return [...(site.gate ? [site.gate] : []), ...(site.otherGates ?? [])]
}
// Avoid drawing a second copy of a gate already enforced by a parent fight.
export function siteParents(id: string): string[] {
  const parents = battleParents(id)
  const inherited = new Set(parents.flatMap(encounters).flatMap(routeGates))
  return [...parents, ...routeGates(id).filter((k) => !inherited.has(k))]
}
export function quickPlace(v: View, id: string) {
  if (rack(v.d).pins[id] || v.supply?.used.has(id)) return
  const host = v.d.route.find((k) => allowedAt(v, id, k))
  if (host) return place(v.d, id, host)
}
export function allowedAt(v: View, id: string, k: Key): boolean {
  const i = v.d.route.indexOf(k)
  const site = byId.get(id)!
  const pref = v.d.prep ?? rack(v.d).preference
  const pins = rack(v.d).pins
  const canEnter = battleParents(id).every((parent) => {
    if (v.d.route.includes(parent as Key)) return v.d.route.indexOf(parent as Key) < i
    const prior = pins[parent]
    return prior ? v.d.route.indexOf(prior) <= i && allowedAt(v, parent, prior) : allowedAt(v, parent, k)
  })
  return (
    !!site.boss &&
    !v.d.route.includes(id as Key) &&
    (!site.beforeBoss || !v.history[i]?.[site.beforeBoss as Key]) &&
    (!site.incompatible || !v.d.route.includes(site.incompatible as Key)) &&
    i >= 0 &&
    isBattle(k) &&
    !v.d.avoid &&
    (!site.closes || !engine.value(v.history[i], site.closes)) &&
    (!site.beforeBoss || !pins[site.beforeBoss] || i <= v.d.route.indexOf(pins[site.beforeBoss])) &&
    (!site.incompatible || !pins[site.incompatible]) &&
    !Object.entries(pins).some(
      ([other, host]) => byId.get(other)?.beforeBoss === id && v.d.route.indexOf(host) > i,
    ) &&
    !(id === 'iron' && v.history[i].morgott === true) &&
    canEnter &&
    (!site.threshold || engine.count(v.history[i], site.threshold)?.met === true) &&
    (!site.night || pref.night) &&
    !pref.excluded.includes(id) &&
    routeGates(id).every((gate) => engine.value(v.history[i], gate) === true) &&
    (!site.mine || !pref.excluded.includes('trap') || !pref.excluded.includes('road'))
  )
}
export function place(d: Sheet, id: string, host?: Key) {
  const pins = { ...rack(d).pins }
  if (host) {
    const add = (key: string) => {
      for (const parent of battleParents(key))
        if (!pins[parent] && !d.route.includes(parent as Key)) add(parent)
      delete pins[key]
      pins[key] = host
    }
    add(id)
  } else delete pins[id]
  return configure(d, { pins })
}
export function needs(d: Sheet) {
  const goals: Key[] = []
  for (const [fight, req] of Object.entries(rack(d).goals)) {
    if (req.sword != null && rack(d).charm === fight) goals.push('charm')
    if (req.veil != null) goals.push('veil')
    if (req.sword != null) goals.push('sword')
    if (Object.hasOwn(steps, fight)) goals.push(fight as Key)
  }
  return [...new Set(goals)]
}
