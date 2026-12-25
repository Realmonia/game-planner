import { bonusGoal } from '../storage/legacyArms.ts'
import {
  isSomber,
  presetItems,
  inspectOutfit,
  equipmentReady,
  armId,
  acquisitions,
  pickupIssue,
} from '../games/elden-ring/equipment.ts'
import { createPickupLog, pouchLimit } from './charmAccess.ts'
import { attributes, charms, weaponStats as stats, panelIndex } from './attributes.ts'
import { byId, isBattle, label, type View, type Key } from './model.ts'
import { normalRecipe, normalName, schedule, upgradeFlask } from '../games/elden-ring/campaign.ts'
import { type Stage, type StopEvent } from '../games/elden-ring/preparation.ts'
import { tiers } from '../games/elden-ring/build.ts'
import { sites, yieldCount, ijiStock } from '../games/elden-ring/sources.ts'
import { engine, rules } from '../games/elden-ring/progress.ts'
import {
  enemy,
  sequence,
  settings,
  projections,
  takeEarlierVisit,
  type Encounter,
} from './supplyReplay.ts'
import {
  rack,
  armPickups,
  battleParents,
  encounters,
  gripNeeds,
  usesBothHands,
  somber,
  allowedAt,
  type Session,
  type Arm,
} from './arsenal.ts'

const charmWeights = new Map(charms.map(({ id, item }) => [id, item.kg ?? 0]))

export type Shortage = { tier: number; somber: boolean; need: number; name: string }
type Result = {
  pickup?: ReturnType<typeof armPickups>[number] & { missing: string }
  owned: boolean
  actual: number
  issues: string[]
  gap?: Shortage
  before: number
}
type Frame = ReturnType<typeof attributes> & {
  after: StopEvent[]
  collected: Set<string>
  heavy: boolean
  weapons: Record<string, Result>
  events: StopEvent[]
  stones: number[]
  rare: number[]
  outfit?: ReturnType<typeof inspectOutfit>
  ijiRemaining: number[]
  flask: ReturnType<typeof schedule>[number]['flask']
}
type Replay = {
  timeline: ReturnType<typeof schedule>
  frames: Map<string, Frame>
  groups: Map<Key, Stage>
  seen: Set<string>
  invalid: string[]
}
const books = new WeakMap<View, Replay>()
export const book = (v: View) => books.get(v)!
export const atFight = (v: View, id: string) => book(v).frames.get(id)
export const group = (v: View, k: Key) => book(v).groups.get(k)

function reorder(s: Stage, order?: string[]) {
  const events = sequence(s, order)
  let entered = false
  for (const e of events) {
    if (e.source === 'road' || e.source === 'trap' || e.label.startsWith('传送回瑟利亚')) entered = true
    if (
      e.source &&
      byId.get(e.source)?.mine &&
      !entered &&
      s.events.some((ev) => ev.source === 'road' || ev.source === 'trap')
    )
      return { events: s.events, error: '需要先进入瑟利亚结晶坑道。' }
  }
  return { events }
}
// prepare() proposes stops only. Replay shared materials and each permanent stat change in order.
// An encounter receives a snapshot before crediting any of its own loot.
export function replay(v: View) {
  const { d, supply } = v,
    r = rack(d),
    pref = d.prep ?? r.preference
  const remaining: number[] = [...ijiStock]
  const normal = [...r.normal],
    rare = [...r.stock]
  const { hero, outfit } = d as Session
  const extras = new Map(armPickups(r.list, outfit).map((a) => [a.weaponId, a]))
  let base = [pref.level, ...pref.stats, ...(hero?.values?.slice(4) ?? Array(5).fill(null))]
  let extraSeeds = 0
  let heavy = false
  const seen = new Set<string>(),
    levels: Record<string, number> = {},
    frames = new Map<string, Frame>(),
    groups = new Map<Key, Stage>(),
    invalid: string[] = []
  const flask = schedule(v.history, r.flask)
  const withSeeds = (i: number) =>
    upgradeFlask({ ...flask[i].flask, seeds: flask[i].flask.seeds + extraSeeds })
  const ledger: Replay = { timeline: [...flask], frames, groups, seen, invalid }
  books.set(v, ledger)
  const owner = new Map<string, { name: string; fight: string }[]>()
  const when = (fight: string) =>
    fight.startsWith('site/') ? enemy[fight.slice(5)] : label(fight as Key)
  const somberDemand = Math.max(
    0,
    ...r.list
      .filter(somber)
      .map((w) => Math.max(0, ...Object.values(r.goals).map((row) => row[w.id] ?? 0))),
  )
  let log: StopEvent[] = []
  const record = (label: string, source?: string, boss?: boolean) =>
    log.push({ label, source, boss, delta: 0, balance: 0 })
  const acquire = (e: StopEvent) => {
    if (e.source) {
      if (seen.has(e.source)) return
      seen.add(e.source)
      const site = byId.get(e.source)
      extraSeeds += site?.goldenSeeds ?? 0
      if (site?.somberDrop) rare[site.somberDrop - 1]++
      if (site?.tier) (site.somber ? rare : normal)[site.tier - 1] += yieldCount(site, pref.excluded)
    }
    record(e.label, e.source, e.boss)
    if (e.label.startsWith('关卡前废墟')) heavy = true
  }
  function enterSellia() {
    if (seen.has('road') || seen.has('trap')) return
    const entry =
      pref.excluded.includes('road') || (pref.path === 'trap' && !pref.excluded.includes('trap'))
        ? 'trap'
        : 'road'
    acquire({
      source: entry,
      label: entry === 'trap' ? '龙息废墟 · 传送陷阱' : '瑟利亚西北 · 正门步入',
      delta: 0,
      balance: 0,
    })
  }
  const recipe = (w: Arm, n: number) =>
    somber(w) ? { tier: n, count: 1 } : { tier: Math.floor(n / 3), count: normalRecipe[n].amount }
  const pinMap = new Map<Key, string[]>()
  const early = new Map<string, StopEvent[]>()
  for (const [id, k] of Object.entries(r.pins)) {
    if (supply?.used.has(id)) {
      if (!settings(d).orders?.[k]?.includes(id) || !allowedAt(v, id, k)) continue
      const visit = takeEarlierVisit(supply.stages, id, d.route.indexOf(k))
      if (!visit) continue
      early.set(id, visit)
    }
    if (!allowedAt(v, id, k)) {
      invalid.push(id)
      continue
    }
    if (d.route.includes(id as Key)) continue
    pinMap.set(k, [...(pinMap.get(k) ?? []), id])
  }
  const conflicts = new Set<string>()
  for (const { start, source } of outfit ? acquisitions(outfit) : []) {
    if (start || !source?.gate) continue
    const gate = source.gate
    for (const other of rules[gate].before ?? [])
      if (rules[other].before?.includes(gate)) conflicts.add(other)
  }
  const pickup = createPickupLog(hero)
  let eniaVisited = false
  const completed = new Set<string>()
  function resolve(index: number, id: string, source?: string) {
    const state = v.history[index]
    const { limit, enia } = pouchLimit(state, seen)
    if (
      enia &&
      !eniaVisited &&
      (Object.values(hero?.accessories ?? {}).some((kit) => kit.ids.length >= 2) ||
        Object.keys(outfit?.parts ?? {}).filter((slot) => slot.startsWith('charm')).length >= 2)
    ) {
      record('圆桌厅堂 · 向恩雅领取护符皮袋', 'pouch/enia')
      eniaVisited = true
    }
    const panel = attributes(hero, id, base, completed, limit, pickup('<' + id, state, seen, record))
    base = panel.base
    const pickups = outfit?.obtain?.length
      ? equipmentReady(outfit, state, seen).filter((x) => !x.slot)
      : []
    const gear =
      outfit &&
      inspectOutfit(outfit, panel.values, {
        state,
        seen,
        limit,
        manual: hero?.accessories?.[id] != null,
        manualWeight: panel.kit.ids.reduce((weight, key) => weight + (charmWeights.get(key) ?? 0), 0),
        both: r.list
          .filter((w) => usesBothHands(w, pref))
          .map((w) => Object.values(outfit.parts).find((x) => armId(x) === w.id) ?? ''),
      })
    if (gear && outfit?.by === id) {
      panel.values = gear.values
      panel.unavailable.push(...gear.warnings)
    }

    const row = r.goals[id] ?? {}
    const weapons: Record<string, Result> = {}
    for (const w of r.list) {
      const name = w.name,
        isRare = somber(w)
      const extra = extras.get(w.id)
      const pickup = extra && {
        ...extra,
        missing: pickupIssue(extra.source, extra.confirmed, state, seen),
      }
      const path = presetItems.get(w.id)?.paths[0]
      const chosen =
        gear?.entries.find((e) => armId(e.item.id) === w.id) ??
        pickups.find((e) => armId(e.item.id) === w.id) ??
        pickup
      const owned = chosen
        ? !chosen.missing
        : w.id.startsWith('gear-')
          ? false
          : w.catalyst
            ? w.at === 'start' || w.at === '<' + id || (!!w.at && completed.has(w.at.slice(1)))
            : w.custom || (!!path && !pickupIssue(path, true, state, seen))
      let level = levels[w.id] ?? 0
      const before = level,
        target = row[w.id]
      let gap: Shortage | undefined
      const issues: string[] = []
      if (target != null) {
        if (!owned)
          issues.push(
            path?.gate === id
              ? '战后才取得' + name
              : path?.boss
                ? '尚未取得' + name + '，需先打' + byId.get(path.boss)!.name
                : '未取得' + name,
          )
        const values = panelIndex.map((i) => panel.values[i] ?? 0)
        gripNeeds(w, usesBothHands(w, pref)).forEach((need, j) => {
          if (need > values[j])
            issues.push(stats[j] + (values[j] ? '缺 ' + (need - values[j]) : '未填，需 ' + need))
        })
        const bonus = bonusGoal(r, id)
        if (bonus && !engine.value(state, bonus) && Object.keys(row)[0] === w.id)
          issues.push('缺' + label(bonus))
        if (w.id === pref.weapon && !isRare && !source && pref.affinity !== 'none' && !heavy && owned)
          issues.push('厚重尚未配置')
        const stock = isRare ? rare : normal
        while (owned && level < target) {
          const { tier, count } = recipe(w, level)
          const material = isRare ? tiers[tier].material : normalName(tier)
          // Extra ordinary weapons can use unclaimed, accessible, non-combat deposits.
          // A supply encounter may spend only resources already in hand.
          if (!source && !isRare && w.id !== pref.weapon && stock[tier] < count) {
            for (const site of sites) {
              if (
                site.tier !== tier + 1 ||
                !yieldCount(site, pref.excluded) ||
                site.boss ||
                site.somber ||
                site.mine ||
                site.optional ||
                site.extended ||
                seen.has(site.id) ||
                pref.excluded.includes(site.id)
              )
                continue
              if (site.gate && engine.value(state, site.gate) !== true) continue
              acquire({
                label: site.name + ' · ' + material + ' ×' + yieldCount(site, pref.excluded),
                source: site.id,
                balance: 0,
                delta: 0,
              })
              if (stock[tier] >= count) break
            }
          }
          const short = Math.max(0, count - stock[tier])
          const unlimited = isRare && tier < 9 && seen.has('somber-bell-' + (Math.floor(tier / 2) + 1))
          const canBuy = isRare
            ? unlimited ||
              (remaining[tier] >= short && r.sources[tier] === 'shop' && !pref.excluded.includes('iji'))
            : tier < 8 && seen.has('bell' + (Math.floor(tier / 2) + 1))
          if (short && !canBuy) {
            let need = short
            for (let n = level + 1; n < target && recipe(w, n).tier === tier; n++)
              need += recipe(w, n).count
            gap = { tier: tier + 1, somber: isRare, need, name: material }
            const others = [
              ...new Set(
                (owner.get(material) ?? [])
                  .filter((x) => x.name !== name)
                  .map((x) => x.name + (x.fight === id ? '' : '（' + when(x.fight) + '前）')),
              ),
            ]
            let message = source
              ? '升到 +' + (level + 1) + ' 还缺 ' + short + ' 块' + material
              : material + ' 缺 ' + short + ' 块'
            if (isRare && remaining[tier] === 0) message += ' · 伊吉本档已售罄'
            if (others.length) message += ' · 已用于' + others.join('、')
            if (!isRare && tier === 6 && !state.duo && !source) message += ' · 商店需先击败神皮双人组'
            issues.push(message)
            break
          }
          if (short) {
            if (isRare && !unlimited) remaining[tier] -= short
            if (isRare && !unlimited && !seen.has('iji'))
              acquire({ source: 'iji', label: byId.get('iji')!.name, delta: 0, balance: 0 })
            record((isRare && !unlimited ? '伊吉' : '孪生老妪') + ' · 购入' + material + ' ×' + short)
            stock[tier] += short
          }
          stock[tier] -= count
          owner.set(material, [...(owner.get(material) ?? []), { name, fight: id }])
          record('铁匠 · ' + name + ' +' + (level + 1) + ' · ' + material + ' ×' + count)
          level++
        }
      }
      levels[w.id] = level
      weapons[w.id] = { pickup, owned, actual: level, issues, gap, before }
    }
    const frame = {
      ...panel,
      outfit: gear,
      after: [] as StopEvent[],
      collected: new Set(seen),
      heavy,
      weapons,
      events: [...log],
      stones: [...normal],
      rare: [...rare],
      ijiRemaining: [...remaining],
      flask: withSeeds(index),
    }
    frames.set(id, frame)
    completed.add(id)
    return frame
  }
  for (const [index, k] of d.route.entries()) {
    for (const t of tiers.slice(0, somberDemand)) {
      const i = t.level - 1
      if (
        (isSomber(pref.weapon) && supply) ||
        r.sources[i] !== 'field' ||
        seen.has(t.id) ||
        pref.excluded.includes(t.id)
      )
        continue
      if (engine.value(v.history[index], t.anchor) === true) {
        seen.add(t.id)
        rare[i]++
        record(t.place + ' · ' + t.material + ' ×1', t.id)
      }
    }
    const tunnelCount = yieldCount(byId.get('limgrave-tunnels')!, pref.excluded)
    if (
      tunnelCount &&
      r.flask.tunnel &&
      !seen.has('limgrave-tunnels') &&
      !pref.excluded.includes('limgrave-tunnels')
    ) {
      acquire({
        source: 'limgrave-tunnels',
        label: '宁姆格福坑道 · 普通石 [1] ×' + tunnelCount,
        delta: 0,
        balance: 0,
      })
    }
    if (isBattle(k)) {
      const gather = (after?: string) => {
        for (const [id, host] of Object.entries(r.gather ?? {})) {
          if (host !== k || seen.has(id)) continue
          const site = byId.get(id)!
          if (
            battleParents(site.id).some((p) => !seen.has(p)) ||
            battleParents(id).some((parent) => conflicts.has(parent)) ||
            (after && !battleParents(site.id).includes(after)) ||
            pref.excluded.includes(id) ||
            (site.closes && v.history[index][site.closes] === true) ||
            (site.tier && !yieldCount(site, pref.excluded)) ||
            (site.somber && site.tier && r.sources[site.tier - 1] === 'stock') ||
            (site.gate && engine.value(v.history[index], site.gate) !== true) ||
            (site.extended && !pref.extended) ||
            (site.mine && ['road', 'trap'].every((x) => pref.excluded.includes(x)))
          )
            continue
          if (site.mine) enterSellia()
          const loot = site.tier
            ? ' · ' +
              (site.somber ? tiers[site.tier - 1].material : normalName(site.tier - 1)) +
              ' ×' +
              yieldCount(site, pref.excluded)
            : ' · 圆桌交付'
          acquire({ source: id, label: site.name + loot, delta: 0, balance: 0 })
        }
      }
      gather()
      const s = supply?.report.get(k)
      const pins = pinMap.get(k) ?? []
      // Stable insertion before a closing encounter when both share a host.
      // Explicit trial orders are still checked against the actual event log.
      for (const id of [...pins]) {
        const end = byId.get(id)?.beforeBoss
        if (!end || !pins.includes(end) || pins.indexOf(id) < pins.indexOf(end)) continue
        const move = new Set(encounters(id))
        const tail = pins.splice(pins.indexOf(end))
        pins.push(...tail.filter((p) => move.has(p)), ...tail.filter((p) => !move.has(p)))
      }
      const extra = pins.flatMap((id) => {
        const visit = early.get(id)
        if (visit) return visit
        const site = byId.get(id)!
        return { label: site.name, delta: 0, source: id, boss: true, balance: 0 }
      })
      const opening = 0
      const rows: Encounter[] = []
      let error: string | undefined
      if (s || pins.length) {
        const temp = s ?? {
          boss: k,
          events: [],
          opening,
          available: [],
          bills: [],
          index,
          issues: [],
          cost: 0,
          income: 0,
          closing: 0,
          level: 0,
          owned: false,
          equipped: false,
          heavy: false,
          target: 0,
          missing: 0,
        }
        const sorted = reorder({ ...temp, events: [...extra, ...temp.events] }, settings(d).orders?.[k])
        error = sorted.error
        for (const e of sorted.events) {
          if (e.label.startsWith('铁匠 ·') || e.label.includes(' · 购入')) continue
          if (e.boss && e.source && !seen.has(e.source)) {
            const id = e.source
            const cutoff = byId.get(id)?.beforeBoss
            if (cutoff && seen.has(cutoff)) {
              invalid.push(id)
              error = enemy[id] + '须早于' + enemy[cutoff]
              continue
            }
            const parent = battleParents(id).find((p) => !seen.has(p))
            if (parent) {
              invalid.push(id)
              error = '需先击败' + enemy[parent] + '再安排' + enemy[id]
              continue
            }
            if (byId.get(id)?.mine) enterSellia()
            const snap = resolve(index, 'site/' + id, id)
            const arm = snap.weapons[pref.weapon]
            rows.push({
              id,
              host: k,
              level: arm?.actual ?? 0,
              owned: arm?.owned ?? false,
              heavy,
              character: snap.values[0]!,
              target: r.goals['site/' + id]?.[pref.weapon] ?? 0,
              shortfall: arm?.issues.join('、') ?? '',
              stones: [...normal],
              before: arm?.before ?? 0,
            })
          }
          acquire(e)
          if (e.boss && e.source) gather(e.source)
          if (e.boss && e.source) pickup('>site/' + e.source, v.history[index], seen, record)
        }
        groups.set(k, temp)
        projections.set(temp, { rows, error })
      }
      const snap = resolve(index, k)
      if (byId.get(k)?.boss) seen.add(k)
      pickup('>' + k, v.history[index + 1], seen, (label, source) =>
        snap.after.push({ label, source, delta: 0, balance: 0 }),
      )
      if (s) {
        const g = snap.weapons[pref.weapon]
        s.opening = opening
        s.events = log.filter((e) => !e.source || !tiers.some((t) => t.id === e.source))
        s.level = g.actual
        s.owned = g.owned
        s.equipped = g.owned && !g.issues.some((x) => stats.some((key) => x.startsWith(key)))
        s.heavy = heavy
        s.available = [...normal]
        s.issues = [
          ...g.issues,
          ...s.issues.filter((x) => /只走白天|无法配置/.test(x)),
          ...rows.filter((x) => x.shortfall).map((x) => enemy[x.id] + '战前条件未齐 · ' + x.shortfall),
        ]
      }
      log = []
    }
    if (extraSeeds) ledger.timeline[index + 1] = { ...flask[index + 1], flask: withSeeds(index + 1) }
    if (normal.some((x) => x < 0) || rare.some((x) => x < 0)) throw Error('共享库存不足')
  }
  if (supply) {
    supply.first = supply.stages.find((s) => s.issues.length)
    supply.ready = !supply.first && !supply.pending.length
  }
  return v
}
