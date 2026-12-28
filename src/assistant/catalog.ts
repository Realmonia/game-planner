import { parseTargets } from '../games/elden-ring/draft.ts'
import { choices, describe, emptyOutfit, equipment, itemsById } from '../games/elden-ring/equipment.ts'
import {
  battleName,
  itemCategory,
  questItems,
  questOutcomes,
  shortcuts,
} from '../games/elden-ring/objectives.ts'
import { isBattle, keys, rules, steps, type Key } from '../games/elden-ring/progress.ts'
import { lockCost } from '../games/elden-ring/resources.ts'
import { atlas, sources } from '../games/elden-ring/world.ts'
import { prerequisites } from '../journey/kitPlan.ts'
import { encounters } from '../planning/arsenal.ts'
import { byId, label } from '../planning/model.ts'
import { walkthroughFor } from '../games/elden-ring/walkthroughs.ts'

type Summary = { name: string; category: string; area: string }
export type Entity = Summary & ({ kind: 'goal'; id: Key } | { kind: 'item'; id: string; en: string })
type Kind = Entity['kind']

const aliases: Partial<Record<Key, string[]>> = {
  sword: ['菈妮', '拉妮', '拉妮支线', 'Ranni'],
  endStars: ['群星结局', '菈妮结局', '群星', 'Age of Stars'],
  endFlame: ['癫火结局', 'Lord of Frenzied Flame'],
  capital: ['进入王城', '进王城', '王城', 'Leyndell'],
  godrick: ['Godrick the Grafted'],
  iron: ['Margit', 'Margit, the Fell Omen'],
  radahn: ['Starscourge Radahn'],
  queen: ['Rennala'],
  malenia: ['女武神', '玛莲妮亚', 'Malenia, Blade of Miquella'],
  'blood-lord': ['蒙格', 'Mohg', 'Mohg, Lord of Blood'],
  omen: ['蒙格', 'Mohg', 'Mohg, the Omen'],
}
const normalize = (text: string) =>
  text
    .normalize('NFKC')
    .toLowerCase()
    .replace(/[\s'’·:]/g, '')

function index(entity: Entity, aliases: (string | undefined)[], locations: string[], detail: string) {
  return {
    entity,
    id: entity.id.toLowerCase(),
    names: [entity.name, ...(entity.kind === 'item' ? [entity.en] : [])].map(normalize),
    aliases: aliases.flatMap((name) => (name ? [normalize(name)] : [])),
    locations: locations.map(normalize),
    detail: normalize(detail),
  }
}

const entries = [
  ...keys.map((id) => {
    const step = steps[id]
    const area = atlas[step.place]
    const quest = questOutcomes[id]?.split(' · ')[0]
    const category = rules[id].terminal
      ? '结局'
      : quest
        ? '剧情'
        : isBattle(id)
          ? '战斗'
          : questItems[id]
            ? '关键物品'
            : '进度'
    return index(
      { kind: 'goal', id, name: questOutcomes[id] ?? step.name, category, area: area.name },
      [
        step.name,
        label(id),
        shortcuts[id],
        quest,
        questItems[id],
        isBattle(id) ? battleName(id) : undefined,
        ...(aliases[id] ?? []),
      ],
      [area.name, area.en, category],
      step.detail,
    )
  }),
  ...equipment.map((item) => {
    const locations = [...new Set(item.paths.map((p) => atlas[p.place]))]
    const category = itemCategory(item)
    return index(
      {
        kind: 'item',
        id: item.id,
        name: item.name,
        en: item.en,
        category,
        area: locations.map((p) => p.name).join('、'),
      },
      [item.name.replace(/^战灰：/, ''), item.name === '名刀月隐' ? '月隐' : undefined],
      [...locations.flatMap((p) => [p.name, p.en]), category, item.group],
      item.note,
    )
  }),
]

// 编号和全名优先。地区、说明和模糊匹配只用于推荐候选，不能直接替玩家决定目标。
const exactAlias = 2
function ranked(query: string, kind?: Kind) {
  const text = query.trim()
  const id = text.toLowerCase()
  const term = normalize(text)
  if (!term) return []
  // 沿用网页已有别名，但不把多条指令或否定句解析成单个目标。
  const parsed =
    kind !== 'item' && !/[\s，,、。；;和并]|以及/.test(text) ? parseTargets(text) : undefined
  const alias =
    parsed && !parsed.unmatched.length && parsed.goals.length === 1 ? parsed.goals[0] : undefined
  const contains = (s: string) => s.includes(term)
  function score(row: (typeof entries)[number]) {
    if (row.id === id) return 0
    if (row.names.includes(term)) return 1
    if (row.entity.id === alias || row.aliases.includes(term)) return exactAlias
    if (contains(row.id) || row.names.some(contains) || row.aliases.some(contains)) return 3
    if (row.locations.some(contains)) return 4
    return contains(row.detail) ? 5 : -1
  }
  return entries
    .flatMap((row) => {
      if (kind && row.entity.kind !== kind) return []
      const rank = score(row)
      return rank < 0 ? [] : [{ rank, entity: row.entity }]
    })
    .sort((a, b) => a.rank - b.rank)
}

export function search(query: string, limit = 10, kind?: Kind) {
  const rows = ranked(query, kind)
  return { total: rows.length, matches: rows.slice(0, limit).map((row) => row.entity) }
}

export function resolve(query: string, kind?: Kind): Entity {
  const rows = ranked(query, kind)
  const exact = rows.filter((row) => row.rank <= exactAlias && row.rank === rows[0].rank)
  if (exact.length === 1) return exact[0].entity
  const ambiguous = exact.length > 1
  throw Object.assign(
    new Error(
      ambiguous ? '有多个同名条目，请指定类型或编号。' : '找不到匹配的完整名称或编号，请先搜索再选择。',
    ),
    {
      code: ambiguous ? 'AMBIGUOUS' : 'NOT_FOUND',
      candidates: (ambiguous ? exact : rows).slice(0, 10).map((row) => row.entity),
    },
  )
}

function directConflict(a: Key, b: Key) {
  return (
    a !== b &&
    !!(
      (rules[a].terminal && rules[b].terminal) ||
      (rules[a].before?.includes(b) && rules[b].before?.includes(a))
    )
  )
}

function allEntrancesConflict(a: Key, b: Key) {
  const entrances = rules[a].via ?? rules[a].oneOf
  return !!entrances?.every((entry) => directConflict(entry, b))
}

export function mutuallyExclusive(a: Key, b: Key) {
  return directConflict(a, b) || allEntrancesConflict(a, b) || allEntrancesConflict(b, a)
}

const goal = (id: Key) => ({ id, name: steps[id].name })
export function inspect(entity: Entity) {
  if (entity.kind === 'goal') {
    const id = entity.id
    const { needs, oneOf, via, count, before, pause, terminal } = rules[id]
    const closes = keys.filter((k) => rules[k].before?.includes(id))
    return {
      entity,
      detail: steps[id].detail,
      source: sources[steps[id].source],
      needs: (needs ?? []).map(goal),
      via: (via ?? []).map(goal),
      oneOf: (oneOf ?? []).map(goal),
      count: count && { min: count.min, of: count.of.map(goal) },
      before: (before ?? []).map(goal),
      closes: closes.map(goal),
      excludes: keys.filter((k) => mutuallyExclusive(id, k)).map(goal),
      pause: pause && { from: goal(pause.from), until: goal(pause.until) },
      cost: lockCost(id),
      terminal: !!terminal,
    }
  }
  const item = itemsById.get(entity.id)!
  const paths = choices(item)
  const route = walkthroughFor(item.id)
  return {
    entity,
    detail: describe(item),
    paths: paths.map((path) => ({
      ...path,
      area: atlas[path.place].name,
      needs: prerequisites({
        ...emptyOutfit(),
        obtain: [item.id],
        excluded: paths.filter((p) => p.id !== path.id).map((p) => p.id),
      }).map(goal),
      fights: path.boss ? encounters(path.boss).map((id) => ({ id, name: byId.get(id)!.name })) : [],
    })),
    walkthrough: route && { start: route.start, end: route.end, steps: route.steps },
  }
}
