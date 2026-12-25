import { validOutfit, itemsById, armId, choices, type Outfit } from '../games/elden-ring/equipment.ts'
import { validKit, charmById } from '../planning/attributes.ts'
import { flames, runeKeys, type EndingInput } from '../games/elden-ring/endings.ts'
import type { Rack } from '../planning/arsenal.ts'
import type { Profile } from '../planning/readiness.ts'
import type { Settings } from '../planning/supplyReplay.ts'
import { routeBattles, type Key } from '../games/elden-ring/progress.ts'
import { validCampaign, weapons } from '../games/elden-ring/campaign.ts'
import { validPrep } from '../games/elden-ring/preparation.ts'
import { byId } from '../games/elden-ring/sources.ts'

// Store inputs only. The main weapon's checkpoints, and stock are derived from the rack.
export type WorkspaceData = {
  outfit?: Outfit
  autoGear?: Record<string, Key>
  rack: Omit<Rack, 'preference'> & { preference: Omit<Rack['preference'], 'checks' | 'stock' | 'runes'> }
  hero?: Profile
  support?: Settings
  ending?: EndingInput
  stars: Key[]
}
function object(v: unknown): v is Record<string, unknown> {
  return !!v && typeof v === 'object' && !Array.isArray(v)
}
const only = (v: unknown, fields: string[]) =>
  object(v) && Object.keys(v).every((k) => fields.includes(k))
const count = (v: unknown, max: number, min = 0) =>
  typeof v === 'number' && Number.isSafeInteger(v) && v >= min && v <= max
const stock = (v: number[], size: number) =>
  Array.isArray(v) && v.length === size && v.every((n) => count(n, 999))
const unique = (v: unknown[]) => Array.isArray(v) && v.length === new Set(v).size
const named = (s: string, max: number) => typeof s === 'string' && s.trim() !== '' && s.length <= max
const battle = (k: string) => routeBattles.includes(k as Key)
const site = (id: string) => typeof id === 'string' && !!byId.get(id)?.boss
const fight = (id: string) =>
  typeof id === 'string' && (battle(id) || (id.startsWith('site/') && site(id.slice(5))))
const date = (at: unknown) =>
  typeof at === 'string' && (!at || at === 'start' || (/^[<>]/.test(at) && fight(at.slice(1))))
const panel = (v: unknown) =>
  Array.isArray(v) && v.length === 9 && v.every((x, i) => x === null || count(x, i ? 99 : 713, 1))
export function validWorkspace(value: unknown): value is WorkspaceData {
  if (!only(value, ['stars', 'rack', 'hero', 'support', 'ending', 'outfit', 'autoGear'])) return false
  const { stars, rack: r, hero, support, ending, outfit } = value as WorkspaceData
  const auto = (value as WorkspaceData).autoGear
  if (
    auto !== undefined &&
    (!object(auto) || !Object.entries(auto).every(([id, k]) => site(id) && battle(k)))
  )
    return false
  if (outfit !== undefined && !validOutfit(outfit)) return false
  if (
    ending !== undefined &&
    (!only(ending, ['flame', 'runes']) ||
      typeof ending.flame !== 'string' ||
      !Object.hasOwn(flames, ending.flame) ||
      !unique(ending.runes) ||
      !ending.runes.every((x) => runeKeys.includes(x)))
  )
    return false
  if (
    !unique(stars) ||
    !stars.every(battle) ||
    !only(r, [
      'list',
      'goals',
      'stock',
      'normal',
      'sources',
      'cash',
      'flask',
      'pins',
      'gather',
      'next',
      'preference',
      'charm',
    ])
  )
    return false
  if (
    !stock(r.stock, 10) ||
    !stock(r.normal, 9) ||
    !count(r.cash, 999999999) ||
    !validCampaign(r.flask) ||
    !count(r.next, 999999999, 1)
  )
    return false
  if (
    !Array.isArray(r.sources) ||
    r.sources.length !== 10 ||
    !r.sources.every((s, i) => s === 'field' || s === 'stock' || (i < 4 && s === 'shop'))
  )
    return false
  if (
    !object(r.preference) ||
    ['stock', 'runes', 'checks'].some((k) => Object.hasOwn(r.preference, k)) ||
    !validPrep({
      ...r.preference,
      stock: r.preference.weapon === 'veil' ? r.stock : r.normal,
      runes: r.cash,
      checks: [{ boss: 'wolf', target: 1 }],
    })
  )
    return false
  if (
    r.gather !== undefined &&
    (!object(r.gather) ||
      !Object.entries(r.gather).every(([id, k]) => {
        const s = byId.get(id)
        return s && !s.boss && (s.tier || s.trade) && battle(k)
      }))
  )
    return false
  if (r.charm !== undefined && !battle(r.charm)) return false
  if (!Array.isArray(r.list)) return false
  const limits = new Map<string, number>()
  for (const w of r.list) {
    if (
      !only(w, [
        'id',
        'name',
        'recipe',
        'custom',
        'twoHand',
        'catalyst',
        'at',
        'fixed',
        'minimum',
        'pickup',
        'confirmed',
      ]) ||
      (w.twoHand !== undefined && ((w.custom && !w.minimum) || typeof w.twoHand !== 'boolean')) ||
      (w.minimum !== undefined &&
        (!w.custom ||
          w.fixed ||
          !Array.isArray(w.minimum) ||
          w.minimum.length !== 5 ||
          !w.minimum.every((v) => count(v, 99)))) ||
      (w.catalyst !== undefined
        ? !w.custom ||
          !['法杖', '圣印记'].includes(w.catalyst) ||
          !date(w.at) ||
          (w.fixed !== undefined && typeof w.fixed !== 'boolean')
        : w.at !== undefined || w.fixed !== undefined) ||
      typeof w.id !== 'string' ||
      limits.has(w.id) ||
      !named(w.name, 32)
    )
      return false
    if (w.pickup !== undefined || w.confirmed !== undefined) {
      if (typeof w.pickup !== 'string') return false
      const item = itemsById.get(w.pickup.split('/')[0])
      if (!item || armId(item.id) !== w.id || !['weapon', 'shield'].includes(item.kind)) return false
      const source = choices(item).find((c) => c.id === w.pickup)
      if (
        !source ||
        (w.confirmed !== undefined && (w.confirmed !== true || !(source.conditional || source.random)))
      )
        return false
    }
    if (w.id.startsWith('gear-')) {
      const item = itemsById.get(w.id.slice(5))
      if (
        !item ||
        !['weapon', 'shield'].includes(item.kind) ||
        !w.custom ||
        w.name !== item.name ||
        w.recipe !== (item.mat === 10 ? 'veil' : 'uchi') ||
        !!w.fixed !== (item.mat === 0) ||
        (!w.fixed && JSON.stringify(w.minimum) !== JSON.stringify(item.req))
      )
        return false
    } else if (w.custom === true) {
      if (
        !/^custom-[1-9]\d*$/.test(w.id) ||
        Number(w.id.slice(7)) >= r.next ||
        !['uchi', 'veil'].includes(w.recipe)
      )
        return false
    } else if (
      w.custom !== undefined ||
      w.id !== w.recipe ||
      (w.recipe === 'glaive'
        ? w.name !== '黑夜骑兵剑刃戟'
        : !Object.hasOwn(weapons, w.recipe) || weapons[w.recipe].name !== w.name)
    )
      return false
    limits.set(w.id, w.fixed ? -1 : ['sword', 'veil'].includes(w.recipe) ? 10 : 25)
  }
  if (
    !object(r.goals) ||
    !Object.entries(r.goals).every(
      ([id, row]) =>
        fight(id) &&
        object(row) &&
        Object.keys(row).length > 0 &&
        Object.entries(row).every(([w, n]) => limits.has(w) && count(n, limits.get(w)!)),
    )
  )
    return false
  if (!object(r.pins) || !Object.entries(r.pins).every(([id, k]) => site(id) && battle(k))) return false
  if (
    support !== undefined &&
    (!only(support, ['orders']) ||
      (support.orders !== undefined &&
        (!object(support.orders) ||
          !Object.entries(support.orders).every(
            ([k, ids]) => battle(k) && unique(ids) && ids.every(site),
          ))))
  )
    return false
  if (hero === undefined) return true
  if (!only(hero, ['values', 'goals', 'items', 'panels', 'accessories', 'obtained'])) return false
  if (hero.values !== undefined && !panel(hero.values)) return false
  if (
    hero.goals !== undefined &&
    (!object(hero.goals) || !Object.entries(hero.goals).every(([id, a]) => fight(id) && panel(a)))
  )
    return false
  if (
    hero.panels !== undefined &&
    (!object(hero.panels) || !Object.entries(hero.panels).every(([id, a]) => fight(id) && panel(a)))
  )
    return false
  if (
    hero.accessories !== undefined &&
    (!object(hero.accessories) ||
      !Object.entries(hero.accessories).every(
        ([id, k]) => fight(id) && only(k, ['slots', 'ids']) && count(k.slots, 4, 1) && validKit(k),
      ))
  )
    return false
  if (
    hero.obtained !== undefined &&
    (!object(hero.obtained) ||
      !Object.entries(hero.obtained).every(([id, at]) => charmById.has(id) && date(at)))
  )
    return false
  if (hero.items === undefined) return true
  return (
    Array.isArray(hero.items) &&
    hero.items.every(
      (x) =>
        only(x, ['kind', 'name', 'at', 'needed']) &&
        ['魔法', '祷告', '法杖', '圣印记'].includes(x.kind) &&
        named(x.name, 32) &&
        unique(x.needed) &&
        x.needed.every(fight) &&
        date(x.at),
    ) &&
    unique(hero.items.map((x) => x.kind + ' ' + x.name))
  )
}
