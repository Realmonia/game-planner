import { acquisitions } from '../games/elden-ring/equipment.ts'
import { prerequisites } from './kitPlan.ts'
import { access } from '../planning/charmAccess.ts'
import { charmById } from '../planning/attributes.ts'
import {
  engine,
  isBattle,
  freshStart,
  steps,
  keys,
  type Key,
  type RecordState,
} from '../games/elden-ring/progress.ts'
import { type Id } from '../games/elden-ring/world.ts'
import { sites } from '../games/elden-ring/sources.ts'
import { positions, center, point, rewardHint, link } from '../planning/layout.ts'
import {
  armPickups,
  type Session,
  encounters,
  siteParents,
  forStorage,
  setup,
  assign,
  place,
} from '../planning/arsenal.ts'
import { checkRoute } from '../games/elden-ring/draft.ts'
import { derive, emptyIntent, validIntent, listFor, type Intent } from './goals.ts'
import { start, byId } from '../planning/model.ts'
import { book } from '../planning/ledger.ts'
import { pickupName } from '../games/elden-ring/campaign.ts'
import { inspectPlan } from '../planning/plan.ts'
import { validWorkspace, type WorkspaceData } from '../storage/workspace.ts'
import { results } from '../planning/readiness.ts'
import { newPrep } from '../games/elden-ring/preparation.ts'
import { enemy } from '../planning/supplyReplay.ts'
export { steps, keys, engine, link }
const samplePhases = ['月隐开局', '亚坛与祭典', '永恒之城', '月光祭坛', '王城与终局']
export const phaseEnds: Key[] = ['joined', 'radahn', 'shadow', 'sword', 'mend']
const firstSheet = setup({ ...start('fresh'), prep: { ...newPrep('veil'), path: 'road' } })
export type Plan = {
  intent?: Intent
  via?: 'lift' | 'cliff'
  name: string
  cliff: boolean
  optional: Key[]
  workspace: WorkspaceData
  order?: Key[]
  checked: string[]
}
export const initial: Plan = {
  name: '月隐与菈妮',
  cliff: false,
  optional: [],
  checked: [],
  workspace: forStorage(firstSheet, []).workspace!,
}
export function blank(): Plan {
  const base = setup({ ...start('fresh'), prep: { ...newPrep('veil'), checks: [] } })
  const workspace = forStorage(base, []).workspace!
  return {
    name: '新周目',
    cliff: false,
    optional: [],
    checked: [],
    workspace: { ...workspace, rack: { ...workspace.rack, list: [] } },
    intent: emptyIntent(),
    order: [],
  }
}
export function prepared(plan: Plan, d: Session): Plan {
  // A trial may insert real detours as well as changing the order of existing fights.
  const additions = plan.intent && plan.order ? d.route.filter((k) => !plan.order!.includes(k)) : []
  return {
    ...plan,
    optional: [...new Set([...plan.optional, ...additions])],
    workspace: forStorage(d, plan.workspace.stars).workspace!,
    order: d.route,
    intent: plan.intent ? { ...plan.intent, outfit: d.outfit } : undefined,
  }
}

export const optKeys: Key[] = ['scheme', 'amber', 'charm', 'bolt', 'intel']
export const placeOf: Record<string, Id> = {
  ...Object.fromEntries(sites.flatMap((s) => (s.place ? [[s.id, s.place]] : []))),
  bellum: 'lake',
  iron: 'storm',
  greyoll: 'dragon',
  bridge: 'dragon',
  bell1: 'lake',
  'altus-beast': 'altus',
  'sellia-beast': 'caelid',
  dynasty: 'mohg',
  roots: 'nokron',
}
export type Node = {
  id: string
  short: string
  name: string
  place: Id
  detail: string
  fight: boolean
  parents: string[]
  night?: boolean
  site?: boolean
  x: number
  y: number
}
export const nodes: Node[] = [
  ...keys.map((k) => ({
    id: k,
    short: positions[k][2],
    ...steps[k],
    fight: isBattle(k),
    parents: engine.candidates(freshStart, k),
    x: positions[k][0],
    y: center(positions[k][1]),
  })),
  ...sites
    .filter((s) => s.boss && !Object.hasOwn(steps, s.id))
    .map((s) => ({
      id: s.id,
      short: enemy[s.id],
      name: enemy[s.id],
      place: placeOf[s.id],
      detail: [s.detail, s.kind, ...(s.rewards ?? [])].filter(Boolean).join(' · '),
      night: s.night,
      site: true,
      fight: true,
      parents: siteParents(s.id),
      x: point(s.id)[0],
      y: point(s.id)[1],
    })),
]
export const by = Object.fromEntries(nodes.map((n) => [n.id, n])) as Record<string, Node>
export const hint = (n: Node) => (n.site ? rewardHint(n.id) : '')
export type Visit = {
  gear?: boolean
  pickup?: string
  detail?: string
  id: string
  focus: string
  place: Id
  label: string
  phase: number
  step: number
  note?: string
}
export const num = (n: number) => String(n).padStart(2, '0')
export const fmt = (n: number) => n.toLocaleString('en-US')
// The first demo stored a single weapon and fixed supply placements. Import those choices once.
export function restore(
  raw:
    Plan | (Omit<Plan, 'workspace'> & { min: Record<string, number>; mine: boolean; fights: string[] }),
): Plan {
  if ('workspace' in raw) {
    if (!validWorkspace(raw.workspace)) throw Error('无效的战前配置')
    // Existing browser plans predate quest-aware pickups. Upgrade only if
    // acquisition rules added a missing milestone, preserving valid old orders.
    if (
      raw.intent &&
      raw.order &&
      raw.workspace.outfit &&
      validIntent(raw.intent) &&
      raw.order.every((k) => keys.includes(k)) &&
      !checkRoute({ ...start('fresh'), route: raw.order }, [])
    ) {
      const state = raw.order.reduce(engine.apply, freshStart)
      if (prerequisites(raw.workspace.outfit).some((k) => !engine.value(state, k))) {
        const upgrade = derive(raw, raw.intent, raw.order)
        if (upgrade.plan && !upgrade.dropped.length) return clean(upgrade.plan)
      }
    }
    return clean(raw)
  }
  const { min, mine, fights, ...plan } = raw
  const stop: Record<string, Key> = {
    bellum: 'radahn',
    iron: 'loretta',
    greyoll: 'radahn',
    bridge: 'radahn',
    bell1: 'radahn',
    'altus-beast': 'radahn',
    'sellia-beast': 'loretta',
    dynasty: 'sentinel',
    roots: 'astel',
  }
  let d = setup({
    ...start('fresh'),
    prep: { ...newPrep('veil'), path: mine ? 'road' : 'buy', checks: [] },
  })
  for (const [id, value] of Object.entries(min)) {
    if (value && by[id]?.fight) d = assign(d, by[id].site ? 'site/' + id : id, 'veil', value)
  }
  for (const id of fights) if (by[id]?.site) d = place(d, id, stop[id])
  return clean({ ...plan, workspace: forStorage(d, []).workspace! })
}

const region: Record<string, Id> = {
  湖区: 'lake',
  宁姆格福: 'start',
  龙墓: 'dragon',
  亚坛: 'altus',
  雪山: 'peak',
  天空城: 'farum',
  盖利德: 'caelid',
  格密尔: 'gelmir',
  地下: 'nokstella',
}
const specific: Record<string, Id> = {
  ...placeOf,
  ...Object.fromEntries(Object.entries(access).map(([id, t]) => ['charm/' + id, t.place])),
  road: 'caelid',
  trap: 'start',
  'manor-wall': 'caria',
  guest: 'manor',
  'guest-cave': 'manor',
  'altar-eight': 'moon',
  gazebos: 'moon',
  'nokron-bridge': 'nokron',
  cloister: 'rot',
  'rot-west': 'rot',
  'rot-east': 'rot',
  'rot-platform': 'rot',
}
export const locationOf = (site: { id: string; region: string }) =>
  specific[site.id] ?? region[site.region]
type Battle = ReturnType<typeof results>[number]
function battleVisits(items: Visit[], battle: Battle, sub: Battle[], phase: number, step: number) {
  const { host } = battle
  const add = (row: Battle) => {
    const id = row.source?.id ?? row.id
    const n = by[id]
    const equipped = row.slots
      .filter((w) => w.chosen)
      .map((w) => w.name + (w.owned ? ' +' + w.actual : ' 未取得'))
    const accessories = row.sheet.frame?.kit.ids.map((k) => charmById.get(k)!.name) ?? []
    const drop = byId.get(id)?.somberDrop
    const note = [
      byId.get(id)?.kind,
      n.night ? '夜间出战' : '',
      ...equipped,
      ...accessories,
      row.issues[0],
      byId.get(id)?.rewards?.join('、') && '战后 · ' + byId.get(id)!.rewards!.join('、'),
      drop ? '战后另获失色石 [' + drop + '] ×1' : '',
    ]
      .filter(Boolean)
      .join(' · ')
    items.push({
      id,
      focus: id,
      phase,
      step,
      place: n.place,
      label: id === 'veil' ? '盖尔坑道 · 击败土龙取得月隐' : n.name,
      note,
    })
  }
  // Each main fight frame already includes its supply fights. Consume this log only once.
  const events = battle.sheet.frame!.events
  let location = items.at(-1)?.place ?? by[host].place
  for (let i = 0; i < events.length; i++) {
    const event = events[i],
      source = event.source
    if (event.boss && source) {
      const encounter = sub.find((x) => x.source?.id === source)!
      add(encounter)
      location = by[source].place
      continue
    }
    const focus = sub.find((x) => x.sheet.frame!.events.length > i)?.source?.id ?? host
    const site = source ? byId.get(source) : undefined
    if (source) location = specific[source] ?? region[site?.region ?? ''] ?? location
    if (site?.mine || event.label.includes('瑟利亚') || source === 'trap') location = 'caelid'
    if (event.label.startsWith('铁匠 ·') || event.label.includes(' · 购入')) {
      const batch = [event]
      while (
        events[i + 1] &&
        (events[i + 1].label.startsWith('铁匠 ·') || events[i + 1].label.includes(' · 购入'))
      )
        batch.push(events[++i])
      const arms = new Map<string, string>()
      for (const item of batch) {
        if (item.label.startsWith('铁匠 ·')) {
          const weapon = item.label.slice('铁匠 · '.length, item.label.lastIndexOf(' · '))
          arms.set(weapon.slice(0, weapon.lastIndexOf(' +')), weapon)
        }
      }
      const iji = batch.some((e) => e.label.startsWith('伊吉'))
      if (iji) location = 'lake'
      const label = (iji ? '伊吉' : '铁匠') + ' · ' + [...arms.values()].join('、')
      items.push({
        id: 'smith-' + focus + '-' + label,
        focus,
        phase,
        step,
        place: location,
        label,
        note:
          batch
            .filter((e) => e.label.includes(' · 购入'))
            .map((e) => e.label)
            .join('、') || undefined,
      })
      continue
    }
    const id =
      source === 'sellia.upper-wall.somber4'
        ? 'stone4'
        : source
          ? 'supply-' + source
          : 'prep-' + focus + '-' + i + '-' + event.label
    items.push({
      id,
      focus,
      phase,
      step,
      place: location,
      label: event.label,
    })
  }
  add(battle)
  for (const e of battle.sheet.frame!.after)
    items.push({
      id: 'supply-' + e.source,
      focus: host,
      phase,
      step,
      place: specific[e.source!],
      label: e.label,
    })
}
// Reconstruct old example-only saves before the first goal edit.
function sampleOrder(plan: Plan) {
  const goals: Key[] = ['veil', 'sword', 'mend']
  let seq = engine.solve(freshStart, goals, new Set<Key>([plan.cliff ? 'lift' : 'killed']), ['grace'])
  if (!seq) throw Error('当前组合没有可用路线')
  // Insert optional detours at their windows. Keep the player's main sequence intact.
  const wants = (k: Key) => plan.optional.includes(k)
  if (wants('intel')) seq.splice(seq.indexOf('grace'), 1, 'intel')
  if (wants('scheme') || wants('charm')) seq.splice(seq.indexOf('joined') + 1, 0, 'scheme')
  if (wants('amber') || wants('charm')) seq.splice(seq.indexOf('radahn'), 0, 'amber')
  if (wants('charm')) seq.splice(seq.indexOf('radahn'), 0, 'charm')
  if (wants('bolt')) seq.splice(seq.indexOf('shade') + 1, 0, 'bolt')

  // Keep an accepted trial order verbatim. When a detour changes, retain priorities within the new gates.
  if (plan.order?.length) {
    const order = plan.order
    const expected = seq
    const merged = order.filter((k) => expected.includes(k))
    for (const [i, k] of expected.entries()) {
      if (merged.includes(k)) continue
      const anchor = expected.slice(i + 1).find((x) => merged.includes(x))
      merged.splice(anchor ? merged.indexOf(anchor) : merged.length, 0, k)
    }
    let state = freshStart
    const legal = merged.every((k) => {
      if (engine.gate(state, k) !== true) return false
      state = engine.apply(state, k)
      return true
    })
    const blocked = new Set(keys.filter((k) => !expected.includes(k)))
    seq = legal ? merged : (engine.solve(freshStart, expected, blocked, merged) ?? expected)
  }
  return seq
}
export function project(plan: Plan) {
  const { intent } = plan
  if (intent && !validIntent(intent)) throw Error('无效的周目目标')
  const goals: Key[] = intent
    ? [...new Set([...listFor(intent, 'must'), ...prerequisites(plan.workspace.outfit)])]
    : ['veil', 'sword', 'mend']
  const seq = intent ? (plan.order ?? []) : sampleOrder(plan)
  const request = {
    ...start('fresh'),
    route: seq,
    goals,
    workspace: plan.workspace,
    avoid: !!intent?.avoid,
    excluded: intent ? listFor(intent, 'exclude') : [],
  }
  if (intent) {
    if (!seq.every((k) => keys.includes(k)) || seq.length > keys.length) throw Error('无效的步骤')
    const fail = checkRoute(request, goals)
    if (fail) throw Error(fail.message)
  }
  const idx = (k: Key) => seq.indexOf(k) + 1
  const frames: RecordState[] = [freshStart]
  for (const k of seq) {
    const prev = frames.at(-1)!
    if (engine.gate(prev, k) !== true) throw Error('前置未满足 ' + k)
    frames.push(engine.apply(prev, k))
  }
  const items: Visit[] = []
  if (goals.some((k) => engine.value(frames.at(-1)!, k) !== true)) throw Error('路线未覆盖全部必达目标')
  const v = inspectPlan(setup(request))
  const { timeline } = book(v)
  const battles = results(v)
  const main = battles.filter((x) => !x.source)
  // An early Radahn can precede joining Ranni. Always split at the actual milestones.
  const ends = seq.flatMap((k, i) => (phaseEnds.includes(k) || i === seq.length - 1 ? [i] : []))
  const phases = ends.map((i, index) =>
    !intent && ends.length === 5 ? samplePhases[index] : by[seq[i]].short,
  )

  let phase = 0
  for (const [i, k] of seq.entries()) {
    if (isBattle(k))
      battleVisits(
        items,
        main.find((x) => x.host === k)!,
        battles.filter((x) => x.host === k && x.source),
        phase,
        i + 1,
      )
    else
      items.push({
        id: k,
        focus: k,
        phase,
        step: i + 1,
        place: steps[k].place,
        label: steps[k].name,
        note:
          k === 'forge'
            ? frames[i].frenzy
              ? '梅琳娜已离开，亲自点火'
              : '与梅琳娜对话，由她点火'
            : k === 'capital'
              ? frames[i].sentinel
                ? '从城门进入'
                : '从深根底层传送'
              : undefined,
      })
    for (const stop of timeline[i + 1].picked) {
      // Open the supply plan at the next fight, keeping the actual pickup as the return visit.
      const { charges, potency } = timeline[i + 1].flask
      const next = seq.slice(i + 1).find(isBattle) ?? main.at(-1)?.host ?? k
      items.push({
        id: 'flask-' + stop.id,
        pickup: stop.id,
        focus: next,
        step: i + 1,
        phase,
        place: stop.region ?? (stop.id === 'bellum' ? 'lake' : steps[stop.anchor].place),
        label: stop.place + ' · ' + pickupName(stop),
        note: '第 ' + (i + 1) + ' 步后拾取',
        detail:
          '完成「' + steps[k].name + '」并收齐本步补给后，圣杯为 ' + charges + ' 瓶 +' + potency + '。',
      })
    }
    if (i === ends[phase]) phase++
  }
  const outfit = plan.workspace.outfit
  const extraPickups = armPickups(plan.workspace.rack.list, outfit).filter(
    (a) =>
      plan.workspace.rack.list.find((w) => w.id === a.weaponId)?.fixed ||
      battles.some((b) => plan.workspace.rack.goals[b.id]?.[a.weaponId] != null),
  )
  if (outfit || extraPickups.length) {
    if (!phases.length) phases.push('开局配装')
    const inserts = new Map<number, Visit[]>()
    const additional = new Set<string>()
    const goals = outfit ? acquisitions(outfit) : []
    for (const entry of [...goals, ...extraPickups.map((a) => ({ ...a, start: false }))]) {
      const { item, source: s, start } = entry
      const local = 'weaponId' in entry
      const confirmed = local ? entry.confirmed : outfit?.confirmed?.includes(s?.id ?? '')
      if (!s && !start) continue
      const gate = start ? undefined : s?.gate
      const boundary = gate ? frames.findIndex((f) => engine.value(f, gate) === true) : 0
      if (local && boundary < 0) continue
      let anchor = boundary > 0 ? items.findIndex((v) => v.id === seq[boundary - 1]) + 1 : 0
      const extra = start ? undefined : s?.boss
      const ids = extra ? (seq.includes(extra as Key) ? [extra] : encounters(extra)) : []
      // A fight-only source is a proposal until its real encounters have been scheduled.
      if (local && ids.some((id) => !items.some((v) => v.id === id))) continue
      for (const id of ids) anchor = Math.max(anchor, items.findIndex((v) => v.id === id) + 1)
      const request = local
        ? battles.find((b) => plan.workspace.rack.goals[b.id]?.[entry.weaponId] != null)
        : undefined
      const focus =
        (local ? (request?.source?.id ?? request?.id) : outfit?.by) ??
        seq[Math.max(0, boundary - 1)] ??
        'left'
      const rows = inserts.get(anchor) ?? []
      const phase = items[anchor]?.phase ?? items.at(-1)?.phase ?? 0
      const step = items[anchor]?.step ?? items.at(-1)?.step ?? 1
      for (const id of ids) {
        if (!items.some((v) => v.id === id) && !additional.has(id)) {
          const b = byId.get(id)!
          rows.push({
            id: 'gear-encounter-' + id,
            focus: id,
            place: by[id].place,
            label: '前置战 · ' + b.name,
            detail: b.detail,
            note: '需另行安排战斗',
            gear: !local,
            phase,
            step,
          })
          additional.add(id)
        }
      }
      rows.push({
        id: 'gear-' + (start ? 'owned-' + item.id : s!.id),
        focus,
        gear: !local,
        phase,
        step,
        place: start ? 'start' : s!.place,
        label: (start ? '已有 · ' : s!.random ? '刷取 · ' : '取得 · ') + item.name,
        note: start ? '起点持有' : s!.note,
        detail: start
          ? '已计入初始装备'
          : (s!.conditional || s!.random) && !confirmed
            ? local
              ? '满足条件后，在本场武器的获取路线中确认。'
              : '取得后在周目目标的「获取方式与排除」确认，按此步骤计入。'
            : s!.note,
      })
      inserts.set(anchor, rows)
    }
    for (const [i, rows] of [...inserts].sort(([a], [b]) => b - a)) items.splice(i, 0, ...rows)
  }
  const gates: Partial<Record<Id, [Key, string]>> = {
    altus: ['altus', plan.cliff ? '从古遗迹断崖登顶' : '集齐两半符节，乘大升降机'],
    nokron: ['nokron', '击败碎星后，从雾林陨石坑进入'],
    moon: ['moon', '取得暗月戒指并击败艾丝缇'],
    city: ['capital', '取得两枚大卢恩并与恩雅对话，从城门或深根底层传送门进城'],
    ash: ['gideon', '击败黑剑后进入灰城'],
    end: ['beast', '击败荷莱·露后进入最终战'],
    red: ['radahn', '祭典开启后可挑战碎星'],
    academy: ['wolf', '持辉石钥匙入学院，前往讨论室'],
    main: ['doll', '交刀后经蕾娜魔法师塔的传送门前往主流'],
  }
  function entry(place: Id) {
    const g = gates[place]
    if (!g) return null
    const when = frames.findIndex((f) =>
      g[0] === 'altus' ? engine.value(f, g[0]) === true : engine.gate(f, g[0]) === true,
    )
    return when < 0 ? null : { when, detail: g[1] }
  }
  const groups: { place: Id; phase: number; visits: Visit[]; repeat: boolean }[] = []
  for (const v of items) {
    const last = groups.at(-1)
    if (last && last.phase === v.phase && last.place === v.place) last.visits.push(v)
    else
      groups.push({
        place: v.place,
        phase: v.phase,
        visits: [v],
        repeat: groups.some((g) => g.place === v.place),
      })
  }
  const position = (id: string) =>
    items.find((v) => v.id === id)?.step ||
    (id === 'festival' || id === 'altus'
      ? Math.max(
          0,
          frames.findIndex((f) => engine.value(f, id) === true),
        )
      : 0)
  return {
    seq,
    phases,
    items,
    groups,
    entry,
    idx,
    position,
    v,
    battles,
    bosses: battles.filter((x) => x.source || steps[x.host].boss).length,
  }
}
export type Journey = ReturnType<typeof project>
export function clean(plan: Plan) {
  const valid = new Set(project(plan).items.map((x) => x.id))
  return { ...plan, checked: plan.checked.filter((k) => valid.has(k)) }
}
