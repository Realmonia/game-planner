import { pickupName, stops, type Stop } from '../games/elden-ring/campaign.ts'
import { describe, itemsById } from '../games/elden-ring/equipment.ts'
import { closingAt } from '../games/elden-ring/itinerary.ts'
import { battleName, objectives, questItems, questOutcomes } from '../games/elden-ring/objectives.ts'
import { engine, freshStart, rules, steps, type Key } from '../games/elden-ring/progress.ts'
import { atlas } from '../games/elden-ring/world.ts'
import { encounters } from '../planning/arsenal.ts'
import { pickupGates, type Action } from '../save/continue.ts'
import { by, nodes } from './model.ts'
import { offlineCollection } from './offlineCollection.ts'

export const guideGroups = ['支线', '结局', '战斗', '关键物品', '装备与法术', '赐福'] as const
type Group = (typeof guideGroups)[number]
type Guide = {
  group: Group
  name: string
  place: string
  search: string
} & (
  | { type: 'step'; id: Key }
  | { type: 'site' | 'collection'; id: string }
  | { type: 'supplies'; id: Stop['kind'] }
)

export function guideIndex() {
  const { catalog, route } = offlineCollection(new Set())
  const entries: Guide[] = []
  function add(group: Group, keys: Key[], label: (k: Key) => string | undefined) {
    for (const key of keys) {
      const step = steps[key]
      entries.push({
        type: 'step',
        id: key,
        group,
        name: label(key) ?? step.name,
        place: atlas[step.place].name,
        search: step.name + ' ' + step.detail,
      })
    }
  }
  add('支线', objectives.剧情, (k) => questOutcomes[k])
  add('结局', objectives.结局, (k) => steps[k].name)
  add('战斗', objectives.战斗, battleName)
  for (const site of nodes.filter((n) => n.site)) {
    entries.push({
      type: 'site',
      id: site.id,
      group: '战斗',
      name: site.name,
      place: atlas[site.place].name,
      search: site.short + ' ' + site.detail,
    })
  }
  add('关键物品', objectives.关键物品, (k) => questItems[k])
  for (const id of ['seeds', 'tears'] as const) {
    entries.push({
      type: 'supplies',
      id,
      group: '关键物品',
      name: id === 'seeds' ? '黄金种子' : '圣杯露滴',
      place: '各地区',
      search: stops
        .filter((s) => s.kind === id)
        .map((s) => s.place)
        .join(' '),
    })
  }
  for (const row of catalog.rows) {
    if (row.kind === 'battle') continue
    entries.push({
      type: 'collection',
      id: row.id,
      group: row.kind === 'grace' ? '赐福' : '装备与法术',
      name: row.name,
      place: atlas[row.region].name,
      search: row.search,
    })
  }
  const find = (text: string, group: string) => {
    const term = text.trim().toLowerCase()
    const matches = entries.filter(
      (e) =>
        (!group || e.group === group) &&
        (!term || [e.name, e.place, e.search].some((s) => s.toLowerCase().includes(term))),
    )
    if (!term) return matches
    const rank = (e: Guide) => (e.name === term ? 0 : e.name.includes(term) ? 1 : 2)
    return matches.sort((a, b) => rank(a) - rank(b))
  }
  function detail(entry: Guide) {
    if (entry.type === 'supplies') {
      const actions: Action[] = stops
        .filter((s) => s.kind === entry.id)
        .map((s) => ({
          id: s.id,
          place: atlas[s.region ?? steps[s.anchor].place].name,
          name: pickupName(s),
          detail: s.place,
          warnings: [],
        }))
      return { actions, notes: [], caption: '', sources: [] }
    }
    if (entry.type === 'collection') {
      const output = route([entry.id])
      const item = itemsById.get(entry.id)
      return {
        actions: output.actions,
        notes: output.skipped,
        caption: item ? describe(item) : '',
        sources: item && item.paths.length > 1 ? item.paths.map((path) => path.note) : [],
      }
    }
    const gates = entry.type === 'step' ? [entry.id] : pickupGates({ boss: entry.id })
    const path = engine.solve(freshStart, gates)
    if (!path) return { actions: [], notes: ['暂时找不到满足条件的路线。'], caption: '', sources: [] }
    const risks = closingAt(path, [])
    const actions: Action[] = path.map((key) => {
      const step = steps[key]
      const warnings = []
      const due = rules[key].before
      if (due?.length)
        warnings.push('请在以下行动前完成这一步　' + due.map((k) => steps[k].name).join('、'))
      const closes = risks.get(key)
      if (closes?.length) warnings.push('继续可能错过' + closes.map((k) => steps[k].name).join('、'))
      return { id: key, name: step.name, detail: step.detail, place: atlas[step.place].name, warnings }
    })
    if (entry.type === 'site') {
      for (const id of encounters(entry.id)) {
        const site = by[id]
        if (!site.site) continue
        actions.push({
          id,
          name: site.name,
          detail: site.detail,
          place: atlas[site.place].name,
          warnings: site.night ? ['夜间前往。'] : [],
        })
      }
    }
    return { actions, notes: [], caption: actions.length > 1 ? by[entry.id].detail : '', sources: [] }
  }
  return { find, detail }
}
