import { heartDates, planSupplies } from '../games/elden-ring/routeSupplies.ts'
import { checkRegression } from '../games/elden-ring/npcCasting.ts'
import { questOutcomes } from '../games/elden-ring/objectives.ts'
import {
  openingAction,
  entrances,
  witnesses,
  closingAt,
  stepNotes,
} from '../games/elden-ring/itinerary.ts'
import { spendingLog, lockCost, resourceNote, resourceReview } from '../games/elden-ring/resources.ts'
import {
  legacyGoals,
  legacyOrder,
  upgradeSingle,
  type SingleWeaponDraft,
} from '../storage/legacyJourney.ts'
import { acquisitions } from '../games/elden-ring/equipment.ts'
import { prerequisites } from './kitPlan.ts'
import { access } from '../planning/charmAccess.ts'
import { charmById } from '../planning/attributes.ts'
import {
  engine,
  rules,
  isBattle,
  freshStart,
  expandLegacy,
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
} from '../planning/arsenal.ts'
import { checkRoute } from '../games/elden-ring/draft.ts'
import { derive, emptyIntent, validIntent, listFor, legacyIntent, type Intent } from './goals.ts'
import { start, byId } from '../planning/model.ts'
import { book } from '../planning/ledger.ts'
import { pickupName } from '../games/elden-ring/campaign.ts'
import { inspectPlan } from '../planning/plan.ts'
import { migrateBattleFields, validWorkspace, type WorkspaceData } from '../storage/workspace.ts'
import { results } from '../planning/readiness.ts'
import { newPrep } from '../games/elden-ring/preparation.ts'
import { enemy } from '../planning/supplyReplay.ts'
export { steps, keys, engine, link }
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
// The example has implicit goals. Once a player accepts a detour it needs the
// same explicit route as a custom plan, including any new gate witnesses.
function acceptOrder(plan: Plan, route: Key[]) {
  const previous = plan.order ?? (plan.intent ? [] : legacyOrder(plan))
  const additions = route.filter((k) => !previous.includes(k))
  const explicit = !plan.intent && additions.length > 0
  return {
    ...plan,
    optional: [...new Set([...plan.optional, ...additions])],
    order: route,
    intent: explicit ? legacyIntent : plan.intent,
    via: explicit && plan.cliff ? ('cliff' as const) : plan.via,
  }
}
export function prepared(plan: Plan, d: Session): Plan {
  const accepted = acceptOrder(plan, d.route)
  return {
    ...accepted,
    workspace: forStorage(d, plan.workspace.stars).workspace!,
    intent: accepted.intent ? { ...accepted.intent, outfit: d.outfit } : undefined,
  }
}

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
      name: s.name,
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
  fight?: boolean
  pending?: boolean
  needsCasting?: boolean
  supplyAdvice?: string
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
export function restore(raw: Plan | SingleWeaponDraft): Plan {
  if ('workspace' in raw) {
    if (!validWorkspace(raw.workspace)) {
      const workspace = migrateBattleFields(raw.workspace)
      if (!validWorkspace(workspace)) throw Error('无效的战前配置')
      raw = {
        ...raw,
        workspace,
        intent: raw.intent ? { ...raw.intent, outfit: workspace.outfit } : undefined,
      }
    }
    // Older example saves can contain a valid accepted route even though the
    // previous renderer stripped every step outside the shortest example.
    if (
      !raw.intent &&
      Array.isArray(raw.order) &&
      raw.order.length &&
      raw.order.every((k) => keys.includes(k))
    ) {
      const order = expandLegacy(freshStart, raw.order)
      const goals = [...listFor(legacyIntent, 'must'), ...raw.optional]
      if (!checkRoute({ ...start('fresh'), route: order }, goals)) {
        const state = order.reduce(engine.apply, freshStart)
        if (goals.every((k) => engine.value(state, k) === true))
          raw = acceptOrder({ ...raw, order: undefined }, order)
      }
    }
    if (raw.intent && Array.isArray(raw.order) && validIntent(raw.intent)) {
      const order = expandLegacy(freshStart, raw.order, listFor(raw.intent, 'exclude'))
      if (order.length !== raw.order.length) raw = { ...raw, order }
    }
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
  return clean(upgradeSingle(raw, by))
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
      fight: true,
      label: n.name,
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
export function project(plan: Plan) {
  const { intent } = plan
  if (intent && !validIntent(intent)) throw Error('无效的周目目标')
  const goals: Key[] = intent
    ? [...new Set([...listFor(intent, 'must'), ...prerequisites(plan.workspace.outfit)])]
    : legacyGoals.slice()
  const seq = intent ? (plan.order ?? []) : legacyOrder(plan)
  const request = {
    ...start('fresh'),
    route: seq,
    goals,
    workspace: plan.workspace,
    // The engine's avoid flag is a hard ban. Journey preferences only rank candidates.
    avoid: false,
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
  const chapters = new Set([...goals, ...plan.workspace.stars, ...keys.filter((k) => questOutcomes[k])])
  const ends = seq.flatMap((k, i) => (chapters.has(k) || i === seq.length - 1 ? [i] : []))
  const phases = ends.map((i) => steps[seq[i]].name)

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
          stepNotes[k]?.(frames[i]) ??
          (lockCost(k)
            ? '需备' + lockCost(k)!.type + '，请核对数量'
            : rules[k].via || rules[k].count
              ? '已满足 · ' + witnesses(frames[i], k)
              : undefined),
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
        place: stop.region ?? steps[stop.anchor].place,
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
  const goalsGear = outfit
    ? acquisitions(outfit).map((a) => ({
        ...a,
        confirmed: !!a.source && !!outfit.confirmed?.includes(a.source.id),
      }))
    : []
  const claims = [
    ...goalsGear,
    ...extraPickups
      .filter((a) => !goalsGear.some((g) => g.item.id === a.item.id))
      .map((a) => ({ ...a, start: false })),
  ]
  const resources = resourceReview(seq, claims)
  const dates = heartDates(seq, claims, outfit?.by)
  if (outfit || extraPickups.length) {
    if (!phases.length) phases.push(outfit?.obtain?.length ? '物品获取' : '开局配装')
    const inserts = new Map<number, Visit[]>()
    const additional = new Set<string>()
    for (const entry of claims) {
      const { item, source: s, start, confirmed } = entry
      const local = 'weaponId' in entry
      if (!s && !start) continue
      const gate = start ? undefined : s?.gate
      const unlock = gate ? frames.findIndex((f) => engine.value(f, gate) === true) : 0
      const paid = !start && s ? dates.get(s.id) : undefined
      const boundary = Math.max(unlock, paid ?? -1)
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
        (local ? (request?.source?.id ?? request?.id) : entry.slot ? outfit?.by : undefined) ??
        seq[Math.max(0, boundary - 1)] ??
        openingAction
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
            note: '清单前置战 · 未计入战斗试排',
            fight: true,
            gear: !local,
            phase,
            step,
          })
          additional.add(id)
        }
      }
      const pending = !!(!start && (s?.conditional || s?.random) && !confirmed)
      const cost = s && !start ? resourceNote(s) : ''
      rows.push({
        pending,
        id: 'gear-' + (start ? 'owned-' + item.id : s!.id),
        focus,
        gear: !local,
        phase,
        step,
        place: start ? 'start' : s!.place,
        label:
          (start ? '已有 · ' : pending ? (s!.random ? '待刷取 · ' : '待确认 · ') : '取得 · ') +
          item.name,
        note: start ? '起点持有' : (cost ? (pending ? '核对' : '已确认') + cost + ' · ' : '') + s!.note,
        detail: start
          ? '已计入初始装备'
          : pending
            ? local
              ? '满足条件后，在本场武器的获取路线中确认。'
              : '取得后在周目目标的「获取方式与排除」确认，按此步骤计入。'
            : s!.note,
      })
      inserts.set(anchor, rows)
    }
    for (const [i, rows] of [...inserts].sort(([a], [b]) => b - a)) items.splice(i, 0, ...rows)
  }
  const casting = plan.workspace.regression && checkRegression(plan.workspace.regression)
  for (const visit of items) {
    if (visit.id !== 'smithRetort' && visit.id !== 'regression') continue
    visit.needsCasting = !casting?.ready
    const note = casting?.ready
      ? '施法准备已核对 · 智力 ' + casting.intelligence
      : '施法待核对 · ' + (casting?.missing.join('、') ?? '智力 37、FP 55、记忆法术及圣印记')
    visit.note = [note, visit.note].filter(Boolean).join(' · ')
  }
  const spending = spendingLog(
    seq,
    claims,
    items.map((v) => v.id),
  )
  const supplies = planSupplies(
    claims,
    items.map((v) => v.id),
  )
  for (const visit of items) {
    const note = spending.get(visit.id)
    if (note)
      visit.note = lockCost(visit.id as Key) ? note : [note, visit.note].filter(Boolean).join(' · ')
    const advice = supplies.advice.get(visit.id)
    const problem = supplies.problems.get(visit.id)
    if (problem) {
      resources.push(visit.label + ' · ' + problem)
      if (visit.id.startsWith('gear-')) {
        visit.pending = true
        visit.detail = problem
        visit.note = visit.note?.replace(/^已确认/, '核对')
        visit.label = visit.label.replace(/^取得 · /, '待确认 · ')
      }
    }
    if (advice || problem) {
      visit.supplyAdvice = [problem, advice].filter(Boolean).join(' · ')
      visit.note = [visit.supplyAdvice, visit.note].filter(Boolean).join(' · ')
    }
  }
  function entry(place: Id) {
    const gate = entrances[place] ?? seq.find((k) => steps[k].place === place)
    if (!gate) return null
    const when = frames.findIndex((s) =>
      rules[gate].oneOf ? engine.value(s, gate) === true : engine.gate(s, gate) === true,
    )
    if (when < 0) return null
    const detail = witnesses(frames[when], gate)
    return { when, detail: detail ? detail + ' → ' + steps[gate].name : steps[gate].name }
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
    (rules[id as Key]?.oneOf
      ? Math.max(
          0,
          frames.findIndex((f) => engine.value(f, id as Key) === true),
        )
      : 0)
  return {
    seq,
    deadlines: closingAt(seq, request.excluded),
    phases,
    items,
    groups,
    resources,
    supplyProblems: supplies.problems,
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
  const valid = new Set(
    project(plan)
      .items.filter((x) => !x.needsCasting)
      .map((x) => x.id),
  )
  return { ...plan, checked: [...new Set(plan.checked.filter((k) => valid.has(k)))] }
}
