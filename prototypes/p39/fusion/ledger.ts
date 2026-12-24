import { byId, steps, label, type View, type Key } from '../model'
import {
  normalRecipe,
  normalName,
  veilFees,
  schedule,
  rewards,
  stats,
} from '../../../src/games/elden-ring/campaign'
import { glaiveFees, type Stage, type StopEvent } from '../../../src/games/elden-ring/preparation'
import { tiers, fmt } from '../../../src/games/elden-ring/build'
import { sites, prices } from '../../../src/games/elden-ring/sources'
import { engine } from '../../../src/games/elden-ring/progress'
import { enemy, sequence, settings, projections, type Encounter } from './supplyReplay'
import { rack, requires, somber, allowedAt, type Arm } from './arsenal'

type Result = { owned: boolean; actual: number; issues: string[]; fee: number; before: number }
type Frame = {
  cash: number
  trained: boolean
  heavy: boolean
  weapons: Record<string, Result>
  events: StopEvent[]
  stones: number[]
  rare: number[]
  flask: ReturnType<typeof schedule>[number]['flask']
}
type Replay = {
  frames: Map<string, Frame>
  groups: Map<Key, Stage>
  seen: Set<string>
  invalid: string[]
  spent: number
  balance: number
  income: number
}
const books = new WeakMap<View, Replay>()
export const book = (v: View) => books.get(v)!
export const atFight = (v: View, id: string) => book(v).frames.get(id)
export const group = (v: View, k: Key) => book(v).groups.get(k)

function reorder(s: Stage, order?: string[]) {
  const events = sequence(s, order)
  let balance = s.opening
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
    balance += e.delta
    if (balance < 0 && order) return { events: s.events, error: '不能提前花费尚未获得的卢恩。' }
  }
  return { events }
}
// prepare() proposes stops only. Reprice purchases and every weapon in one chronological account.
// An encounter receives a snapshot before crediting any of its own loot.
export function replay(v: View) {
  const { d, supply } = v,
    r = rack(d),
    pref = d.prep ?? r.preference
  const normal = [...r.normal],
    rare = [...r.stock]
  let cash = r.cash,
    income = 0,
    spent = 0,
    trained = !supply?.person.levels,
    heavy = false
  const seen = new Set<string>(),
    levels: Record<string, number> = {},
    frames = new Map<string, Frame>(),
    groups = new Map<Key, Stage>(),
    invalid: string[] = []
  const ledger: Replay = { frames, groups, seen, invalid, spent, income, balance: cash }
  books.set(v, ledger)
  const owner = new Map<string, { name: string; fight: string }[]>()
  const when = (fight: string) =>
    fight.startsWith('site/') ? enemy[fight.slice(5)] : label(fight as Key)
  const flask = schedule(v.history, r.flask)
  const somberDemand = Math.max(
    0,
    ...r.list
      .filter(somber)
      .map((w) => Math.max(0, ...Object.values(r.goals).map((row) => row[w.id] ?? 0))),
  )
  let log: StopEvent[] = []
  const pay = (label: string, delta = 0, source?: string, boss?: boolean) => {
    if (delta < 0 && cash + delta < pref.keep) return false
    cash += delta
    if (delta < 0) spent -= delta
    else income += delta
    log.push({ label, delta, balance: cash, source, boss })
    return true
  }
  const acquire = (e: StopEvent) => {
    if (e.source) {
      if (seen.has(e.source)) return
      seen.add(e.source)
      const site = byId.get(e.source)
      if (site?.tier && !site.somber) normal[site.tier - 1] += site.qty!
    }
    if (pay(e.label, e.delta, e.source, e.boss)) {
      if (e.label.startsWith('赐福 · 等级')) trained = true
      if (e.label.startsWith('关卡前废墟')) heavy = true
    }
  }
  const recipe = (w: Arm, n: number) =>
    somber(w)
      ? { tier: n, count: 1, fee: w.recipe === 'veil' ? veilFees[n] : tiers[n].fee }
      : {
          tier: Math.floor(n / 3),
          count: normalRecipe[n].amount,
          fee: w.recipe === 'glaive' ? glaiveFees[n] : normalRecipe[n].fee,
        }
  const pinMap = new Map<Key, string[]>()
  for (const [id, k] of Object.entries(r.pins)) {
    if (supply?.used.has(id)) continue
    if (!allowedAt(v, id, k)) {
      invalid.push(id)
      continue
    }
    pinMap.set(k, [...(pinMap.get(k) ?? []), id])
  }
  function resolve(index: number, id: string, source?: string) {
    const row = r.goals[id] ?? {}
    const weapons: Record<string, Result> = {}
    const state = v.history[index]
    for (const w of r.list) {
      const name = w.name,
        isRare = somber(w)
      const owned =
        w.custom ||
        w.id === 'uchi' ||
        (w.id === 'glaive' ? seen.has('bellum') : engine.value(state, w.id as Key) === true)
      let level = levels[w.id] ?? 0
      const before = level,
        target = row[w.id]
      let fee = 0
      const issues: string[] = []
      if (target != null) {
        if (!owned)
          issues.push(
            w.id === 'veil' && id === 'veil'
              ? '战后才取得名刀月隐'
              : w.id === 'glaive'
                ? '尚未取得剑刃戟，需先打湖区黑夜骑兵'
                : '未取得' + name,
          )
        const values = pref.stats.map((n, j) => n + (trained ? (supply?.person.add[j] ?? 0) : 0))
        requires(w).forEach((n, j) => {
          const need = !j && pref.twoHand && w.id === 'glaive' ? Math.ceil((n * 2) / 3) : n
          if (need > values[j]) issues.push(stats[j] + '缺 ' + (need - values[j]))
        })
        if (w.id === 'sword' && id === r.charm && !state.charm) issues.push('缺魔力对蝎')
        if (w.id === 'glaive' && !source && pref.affinity !== 'none' && !heavy && owned)
          issues.push('厚重尚未配置')
        const stock = isRare ? rare : normal
        while (owned && level < target) {
          const { tier, count, fee: charge } = recipe(w, level)
          const material = isRare ? tiers[tier].material : normalName(tier)
          // Extra ordinary weapons can use unclaimed, accessible, non-combat deposits.
          // A supply encounter may spend only resources already in hand.
          if (!source && !isRare && w.id !== 'glaive' && stock[tier] < count) {
            for (const site of sites) {
              if (
                site.tier !== tier + 1 ||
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
                label: site.name + ' · ' + material + ' ×' + site.qty,
                source: site.id,
                balance: cash,
                delta: 0,
              })
              if (stock[tier] >= count) break
            }
          }
          const short = Math.max(0, count - stock[tier])
          const price = isRare
            ? r.sources[tier] === 'shop' && !pref.excluded.includes('iji')
              ? tiers[tier].price
              : 0
            : !source && seen.has('bell' + (Math.floor(tier / 2) + 1))
              ? prices[tier]
              : 0
          if (short && !price) {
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
            if (others.length) message += ' · 已用于' + others.join('、')
            if (!isRare && tier === 6 && !state.duo && !source) message += ' · 商店需先击败神皮双人组'
            issues.push(message)
            break
          }
          const cost = short * (price || 0)
          if (cash - pref.keep < charge + cost) {
            issues.push(
              '升到 +' + (level + 1) + ' 还缺 ' + fmt(charge + cost + pref.keep - cash) + ' 卢恩',
            )
            break
          }
          if (short) {
            pay((isRare ? '伊吉' : '孪生老妪') + ' · 购入' + material + ' ×' + short, -cost)
            stock[tier] += short
          }
          stock[tier] -= count
          owner.set(material, [...(owner.get(material) ?? []), { name, fight: id }])
          pay('铁匠 · ' + name + ' +' + (level + 1) + ' · ' + material + ' ×' + count, -charge)
          fee += charge + cost
          level++
        }
      }
      levels[w.id] = level
      weapons[w.id] = { owned, actual: level, issues, fee, before }
    }
    const frame = {
      cash,
      trained,
      heavy,
      weapons,
      events: [...log],
      stones: [...normal],
      rare: [...rare],
      flask: flask[index].flask,
    }
    frames.set(id, frame)
    return frame
  }
  for (const [index, k] of d.route.entries()) {
    for (const t of tiers.slice(0, somberDemand)) {
      const i = t.level - 1
      if (r.sources[i] !== 'field' || seen.has(t.id) || pref.excluded.includes(t.id)) continue
      if (engine.value(v.history[index], t.anchor) === true && engine.value(d.base, t.anchor) !== true) {
        seen.add(t.id)
        rare[i]++
        pay(t.place + ' · ' + t.material + ' ×1', 0, t.id)
      }
    }
    if (steps[k].boss) {
      const s = supply?.report.get(k)
      const pins = pinMap.get(k) ?? []
      const extra = pins.map((id) => {
        const site = byId.get(id)!
        return { label: site.name, delta: site.income ?? 0, source: id, boss: true, balance: 0 }
      })
      const opening = cash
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
            const snap = resolve(index, 'site/' + id, id)
            const glaive = snap.weapons.glaive
            rows.push({
              id,
              host: k,
              level: glaive?.actual ?? 0,
              owned: glaive?.owned ?? false,
              balance: cash,
              trained,
              heavy,
              character: pref.level + (trained ? (supply?.person.levels ?? 0) : 0),
              target: r.goals['site/' + id]?.glaive ?? 0,
              shortfall: glaive?.issues.join('、') ?? '',
              stones: [...normal],
              before: glaive?.before ?? 0,
              fee: glaive?.fee ?? 0,
            })
          }
          acquire(e)
        }
        groups.set(k, temp)
        projections.set(temp, { rows, error })
      }
      const snap = resolve(index, k)
      if (s) {
        const g = snap.weapons.glaive
        s.opening = opening
        s.events = log.filter((e) => !e.source || !tiers.some((t) => t.id === e.source))
        s.cost = s.events.reduce((n, e) => n + Math.max(0, -e.delta), 0)
        s.income = cash - opening + s.cost
        s.closing = cash
        s.level = g.actual
        s.owned = g.owned
        s.equipped = trained && g.owned
        s.heavy = heavy
        s.available = [...normal]
        s.issues = [
          ...g.issues,
          ...rows.filter((x) => x.shortfall).map((x) => enemy[x.id] + '战前条件未齐 · ' + x.shortfall),
        ]
      }
      log = []
    }
    if (rewards[k]) {
      income += rewards[k]!
      cash += rewards[k]!
    }
    if (
      cash < 0 ||
      normal.some((x) => x < 0) ||
      rare.some((x) => x < 0) ||
      cash !== r.cash + income - spent
    )
      throw Error('共享库存或余额不守恒')
  }
  Object.assign(ledger, { spent, income, balance: cash })
  if (supply) {
    supply.first = supply.stages.find((s) => s.issues.length)
    supply.ready = !supply.first && !supply.pending.length
    supply.balance = cash
  }
  return v
}
