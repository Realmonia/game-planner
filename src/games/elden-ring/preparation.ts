import { armItem, isSomber } from './equipment.ts'
import { post, type Ledger } from '../../core/resources.ts'
import { engine, routeBattles, steps, type Key, type RecordState } from './progress.ts'
import { bosses, normalRecipe, rewards, veilFees, stats } from './campaign.ts'
import { fmt, tiers } from './build.ts'
import { byId, prices, routes, sites, yieldCount, sourceIds, type Site } from './sources.ts'
import { sellia } from './early.ts'

export const origins = {
  vagabond: { name: '流浪骑士', level: 9, stats: [14, 13, 9] },
  samurai: { name: '武士', level: 9, stats: [12, 15, 9] },
  prisoner: { name: '囚犯', level: 9, stats: [11, 14, 14] },
  wretch: { name: '一贫如洗', level: 1, stats: [10, 10, 10] },
}
export const paths = {
  gather: '沿途采集',
  buy: '优先购买',
  trap: '陷阱入坑',
  road: '正门入坑',
  thrift: '多跑省钱',
}
export const affinities = { iron: '厚重 · 狩猎巨人', roar: '厚重 · 战吼', none: '标准' }
export type Check = { boss: Key; target: number }
export type Prep = {
  weapon: 'glaive' | 'veil'
  checks: Check[]
  level: number
  stats: number[]
  extra: number
  twoHand: boolean
  affinity: keyof typeof affinities
  runes: number
  keep: number
  stock: number[]
  path: keyof typeof paths
  excluded: string[]
  night: boolean
  extended: boolean
  funding: boolean
}
export function newPrep(weapon: Prep['weapon'] = 'glaive'): Prep {
  const moon = isSomber(weapon)
  return {
    weapon,
    checks: [],
    level: 9,
    stats: moon ? [...origins.prisoner.stats] : [...origins.vagabond.stats],
    extra: 0,
    twoHand: false,
    affinity: moon ? 'none' : 'iron',
    runes: 0,
    keep: 0,
    stock: Array(moon ? 10 : 9).fill(0),
    path: moon ? 'trap' : 'gather',
    excluded: [],
    night: true,
    extended: false,
    funding: true,
  }
}
const int = (n: unknown, max: number, min = 0) =>
  typeof n === 'number' && Number.isInteger(n) && n >= min && n <= max
export function validPrep(value: unknown): value is Prep {
  return validCheckpoints(value, bosses)
}
export function validPrepSettings(value: unknown): value is Omit<Prep, 'checks'> {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return false
  const c = value as Prep
  return (
    !Object.hasOwn(c, 'checks') &&
    Object.keys(c).length === Object.keys(newPrep()).length - 1 &&
    ['glaive', 'veil'].includes(c.weapon) &&
    typeof c.path === 'string' &&
    Object.hasOwn(paths, c.path) &&
    (isSomber(c.weapon) ? c.path !== 'thrift' : c.path !== 'road') &&
    typeof c.affinity === 'string' &&
    Object.hasOwn(affinities, c.affinity) &&
    (!isSomber(c.weapon) || c.affinity === 'none') &&
    [c.night, c.extended, c.twoHand, c.funding].every((v) => typeof v === 'boolean') &&
    int(c.runes, 999999999) &&
    int(c.keep, 999999999) &&
    int(c.level, 713, 1) &&
    int(c.extra, 99) &&
    Array.isArray(c.stats) &&
    c.stats.length === 3 &&
    c.stats.every((n) => int(n, 99, 1)) &&
    Array.isArray(c.stock) &&
    c.stock.length === (isSomber(c.weapon) ? 10 : 9) &&
    c.stock.every((n) => int(n, 999)) &&
    Array.isArray(c.excluded) &&
    c.excluded.length <= sourceIds.length &&
    new Set(c.excluded).size === c.excluded.length &&
    c.excluded.every((x) => sourceIds.includes(x))
  )
}
function validCheckpoints(value: unknown, allowed: readonly Key[]): value is Prep {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return false
  const c = value as Prep
  const { checks, ...settings } = c
  return (
    validPrepSettings(settings) &&
    Array.isArray(checks) &&
    int(c.checks.length, 4, 1) &&
    c.checks.every(
      (v, i) =>
        !!v &&
        typeof v === 'object' &&
        Object.keys(v).length === 2 &&
        allowed.includes(v.boss) &&
        int(v.target, isSomber(c.weapon) ? 10 : 25, 1) &&
        (i === 0 || v.target >= c.checks[i - 1].target),
    ) &&
    new Set(c.checks.map((v) => v.boss)).size === c.checks.length
  )
}
export const weaponTitle = (c: Prep) => armItem(c.weapon)!.name
export const material = (c: Prep, t: number) =>
  isSomber(c.weapon) ? tiers[t - 1].material : t === 9 ? '古龙岩锻造石' : '锻造石 [' + t + ']'
export function levelFee(current: number) {
  return Math.floor(((10 + Math.max(0, current - 11) * 2) * (current + 81) ** 2) / 100) + 1
}
export const glaiveFees = normalRecipe.map((_, i) => 690 + i * 138)
function requirements(c: Prep) {
  const req = armItem(c.weapon)!.req!.slice(0, 3)
  if (c.twoHand) req[0] = Math.ceil((req[0] * 2) / 3)
  return req
}
export function levelPlan(c: Prep) {
  const req = requirements(c)
  const add = req.map((n, i) => Math.max(0, n - c.stats[i]))
  const levels = add.reduce((a, b) => a + b, 0) + c.extra
  const fee = Array.from({ length: levels }, (_, i) => levelFee(c.level + i)).reduce((a, b) => a + b, 0)
  const labels = add.flatMap((n, i) => (n ? [stats[i] + ' +' + n] : []))
  if (c.extra) labels.push('其他 +' + c.extra)
  return { req, add, levels, fee, labels }
}
export function preconditions(c: Prep, check: Check): Key[] {
  if (isSomber(c.weapon))
    return [
      armItem(c.weapon)!.paths[0].gate!,
      ...new Set(
        tiers
          .slice(0, check.target)
          .filter((t) => t.price == null)
          .filter((t) => !c.stock[t.level - 1] && !c.excluded.includes(t.id))
          .map((t) => t.anchor),
      ),
    ]
  const wanted: Key[] = []
  const needs = Array.from(
    { length: 8 },
    (_, i) =>
      normalRecipe
        .slice(0, check.target)
        .filter((x) => x.level > i * 3 && x.level <= i * 3 + 3)
        .reduce((a, x) => a + x.amount, 0) - c.stock[i],
  )
  if (
    needs[2] > (c.path === 'buy' ? 0 : yieldCount(byId.get('lucaria-yellow')!, c.excluded)) ||
    needs[3] > 0 ||
    needs[4] >
      (['road', 'trap'].every((k) => c.excluded.includes(k))
        ? 0
        : yieldCount(byId.get('sellia-yellow')!, c.excluded)) ||
    needs[5] > 0
  )
    wanted.push('altus')
  const earlySeven = sites
    .filter(
      (s) =>
        !s.somber &&
        s.tier === 7 &&
        (!s.gate || s.gate === 'altus') &&
        !c.excluded.includes(s.id) &&
        (!s.mine || !c.excluded.includes('trap') || !c.excluded.includes('road')),
    )
    .reduce((total, s) => total + s.qty!, 0)
  if (
    check.boss === 'wolf' &&
    c.extended &&
    needs[6] > earlySeven &&
    ['cloister', 'roots', 'dynasty'].some((id) => !c.excluded.includes(id))
  )
    wanted.push('lakeRot')
  return wanted
}
export type StopEvent = {
  label: string
  delta: number
  balance: number
  source?: string
  boss?: boolean
}
export type Stage = Check & {
  index: number
  events: StopEvent[]
  opening: number
  closing: number
  issues: string[]
  cost: number
  income: number
  level: number
  owned: boolean
  equipped: boolean
  heavy: boolean
  bills: string[]
  missing: number
  available: number[]
}
// Per-battle minima may decrease. Only legacy format 4 requires a rising sequence.
export function validMinima(p: Prep) {
  return (
    Array.isArray(p?.checks) &&
    p.checks.length > 0 &&
    p.checks.length <= routeBattles.length &&
    p.checks.every(
      (c) =>
        c &&
        validCheckpoints(
          { ...p, checks: [{ ...c, target: c.target === 0 ? 1 : c.target }] },
          routeBattles,
        ),
    ) &&
    new Set(p.checks.map((c) => c.boss)).size === p.checks.length
  )
}
export function prepare(
  c: Prep,
  base: RecordState,
  route: readonly Key[],
  avoid = false,
  sources?: readonly string[],
) {
  if (!validMinima(c)) throw new Error('战前路线设置无效。')
  const source = armItem(c.weapon)!.paths[0]
  const moon = isSomber(c.weapon),
    // Workspace plans supply a per-tier sourcing policy. Preserve the old
    // economics only for standalone legacy reports.
    materialsOnly = !!sources,
    person = materialsOnly
      ? { req: requirements(c), add: [0, 0, 0], levels: 0, fee: 0, labels: [] as string[] }
      : levelPlan(c)
  const recipe = moon
    ? veilFees.map((fee, i) => ({ tier: i + 1, amount: 1, fee }))
    : normalRecipe.map(({ amount }, i) => ({ tier: Math.floor(i / 3) + 1, amount, fee: glaiveFees[i] }))
  const stages: Stage[] = []
  const banned = new Set(c.excluded)
  const seen = new Set<string>()
  const used = new Set<string>()
  const report = new Map<Key, Stage>()
  let ledger: Ledger = {
    balances: {
      runes: materialsOnly ? 0 : c.runes,
      ...Object.fromEntries(c.stock.map((n, i) => ['t' + (i + 1), n])),
    },
    claimed: new Set(),
  }
  let state = base,
    level = 0,
    trained = person.levels === 0,
    affinity = c.affinity === 'none',
    prior = -1,
    bossIncome = 0
  function transact(changes: Record<string, number>, claim?: string) {
    if (materialsOnly) delete changes.runes
    const result = post(ledger, changes, claim)
    ledger = result.account
    return result.ok
  }
  const allowed = (s: Site) =>
    !banned.has(s.id) &&
    !s.manual &&
    (!s.tier || yieldCount(s, c.excluded) > 0) &&
    (!s.boss || !avoid) &&
    (!s.night || c.night) &&
    (!s.extended || c.extended) &&
    (!s.gate || engine.value(state, s.gate) === true) &&
    (!s.threshold || engine.count(state, s.threshold)?.met === true) &&
    (!s.mine || !banned.has('trap') || !banned.has('road'))
  function checkpoint(check: Check, index: number) {
    const events: StopEvent[] = [],
      issues: string[] = [],
      bills: string[] = []
    const opening = ledger.balances.runes
    const cash = () => ledger.balances.runes
    const log = (label: string, delta = 0, source?: string, boss = false) =>
      events.push({ label, delta: materialsOnly ? 0 : delta, balance: cash(), source, boss })
    const pick = (s: Site) => {
      if (seen.has(s.id)) return true
      if (!allowed(s)) return false
      const delta: Record<string, number> = { runes: s.income ?? 0 }
      if (s.tier) delta['t' + s.tier] = yieldCount(s, c.excluded)
      if (s.mine) {
        const access = (c.path === 'trap' && !banned.has('trap')) || banned.has('road') ? 'trap' : 'road'
        if (used.has('trap') || used.has('road')) log('传送回瑟利亚结晶坑道入口赐福')
        else {
          log(routes[access], 0, access)
          used.add(access)
        }
      }
      if (s.night) log('在附近赐福消磨时间至夜晚')
      if (!transact(delta, s.id)) throw new Error('来源重复')
      used.add(s.id)
      seen.add(s.id)
      const loot = s.tier ? ' · ' + material(c, s.tier) + ' ×' + yieldCount(s, c.excluded) : ''
      log(s.name + loot, s.income ?? 0, s.id, s.boss)
      if (s.mine) {
        log('回到入口赐福休息')
        log('离开结晶坑道，恢复传送')
      }
      if (s.trade) log('圆桌厅堂 · 交付矿工铃珠 ' + s.trade)
      return true
    }
    const visit = (id: string) => pick(byId.get(id)!)
    const canGet = source.gate
      ? state[source.gate] === true
      : !!source.boss && allowed(byId.get(source.boss)!)
    if (canGet && !trained) fundTraining()
    function fundTraining() {
      if (c.funding && deficitForTraining() && !avoid) visit('greyoll')
      if (!deficitForTraining() && person.levels + c.level <= 713 && transact({ runes: -person.fee })) {
        trained = true
        log(
          '赐福 · 等级 ' +
            c.level +
            ' → ' +
            (c.level + person.levels) +
            ' · ' +
            person.labels.join('、'),
          -person.fee,
        )
      }
    }
    function deficitForTraining() {
      return person.fee + c.keep > cash()
    }
    const owned = source.gate ? state[source.gate] === true : !!source.boss && visit(source.boss)
    if (!owned)
      issues.push(
        moon
          ? '请先取得' + weaponTitle(c)
          : !c.night
            ? '只走白天，' + byId.get(source.boss!)!.name + '不会出现'
            : '无法取得' + weaponTitle(c) + ' · 请检查' + byId.get(source.boss!)!.name + '与战斗限制',
      )
    const deficit = (n: number) => (materialsOnly ? 0 : Math.max(0, n + c.keep - cash()))
    let missing = 0
    const fund = (amount: number) => {
      if (materialsOnly || !c.funding) return
      for (const id of ['greyoll', 'bridge', ...(!moon ? ['altus-beast', 'sellia-beast'] : [])]) {
        if (!deficit(amount)) break
        visit(id)
      }
    }
    const stock = (t: number) => ledger.balances['t' + t] ?? 0
    if (owned) {
      const due = !materialsOnly && c.affinity === 'roar' && !affinity ? 800 : 0
      if (!affinity) {
        if (!visit(c.affinity)) issues.push('无法配置' + affinities[c.affinity] + '，请更换战灰方案')
      }
      const demand = c.stock.map((_, i) =>
        recipe
          .slice(level, check.target)
          .filter((r) => r.tier === i + 1)
          .reduce((a, r) => a + r.amount, 0),
      )
      const orders: { tier: number; qty: number; cost: number }[] = []
      for (const [i, amount] of demand.entries()) {
        const t = i + 1
        if (!amount || (moon && sources?.[i] === 'stock')) continue
        const vendor = moon
          ? t <= 4
            ? byId.get('iji')
            : undefined
          : byId.get('bell' + Math.ceil(t / 2))
        const shops = vendor && allowed(vendor) && (!moon || !sources || sources[i] === 'shop')
        const fields = sites.filter(
          (s) =>
            !!s.somber === moon &&
            !(moon && s.optional) &&
            s.tier === t &&
            allowed(s) &&
            !seen.has(s.id),
        )
        for (const s of fields) {
          if (stock(t) >= amount) break
          if (moon && sources?.[i] === 'shop' && shops) break
          if (shops && s.optional && c.path !== 'thrift') continue
          if (shops && (c.path === 'buy' || (moon && c.path !== 'gather' && s.id !== sellia.id))) break
          pick(s)
        }
        const need = Math.max(0, amount - stock(t))
        const label = material(c, t)
        if (need && shops) {
          visit(vendor.id)
          const cost = materialsOnly ? 0 : need * (moon ? tiers[i].price! : prices[i])
          orders.push({ tier: t, qty: need, cost })
          bills.push(
            label + ' ×' + amount + ' · 购 ' + need + ' 块' + (materialsOnly ? '' : ' / ' + fmt(cost)),
          )
        } else {
          bills.push(label + ' ×' + amount + (need ? ' · 缺 ' + need : ' · 库存与采集'))
          if (need)
            issues.push(
              label +
                ' 缺 ' +
                need +
                ' 块' +
                (vendor?.gate && engine.value(state, vendor.gate) !== true
                  ? ' · 商店需先' + steps[vendor.gate].name
                  : ''),
            )
        }
      }
      const train = trained ? 0 : person.fee
      const sum = materialsOnly
        ? 0
        : orders.reduce((n, o) => n + o.cost, 0) +
          train +
          due +
          recipe.slice(level, check.target).reduce((n, o) => n + o.fee, 0)
      fund(sum)
      missing = deficit(sum)
      if (missing) issues.push('还缺 ' + fmt(missing) + ' 卢恩（含保留款）')
      if (!trained) {
        if (person.levels + c.level > 713) issues.push('加点超过等级上限')
        else if (!deficit(train)) fundTraining()
      }
      if (!affinity && seen.has(c.affinity) && !deficit(due) && transact({ runes: -due })) {
        affinity = true
        log('关卡前废墟取砥石小刀 → ' + affinities[c.affinity], -due)
      }
      for (const o of orders) {
        if (deficit(o.cost) || !transact({ runes: -o.cost, ['t' + o.tier]: o.qty })) break
        log((moon ? '伊吉' : '孪生老妪') + ' · 购入' + material(c, o.tier) + ' ×' + o.qty, -o.cost)
      }
      const start = level,
        before = cash()
      while (level < check.target) {
        const r = recipe[level]
        if (deficit(r.fee) || !transact({ runes: -r.fee, ['t' + r.tier]: -r.amount })) break
        level++
      }
      if (start !== level)
        log('铁匠 · ' + weaponTitle(c) + ' +' + start + ' → +' + level, cash() - before)
    }
    if (index !== prior + 1) issues.unshift('战斗顺序与阶段设置不一致')
    prior = index
    const cost = events.reduce((n, e) => n + Math.max(0, -e.delta), 0)
    const stage = {
      ...check,
      index: route.indexOf(check.boss),
      events,
      opening,
      closing: cash(),
      issues,
      cost,
      income: cash() + cost - opening,
      level,
      owned,
      equipped: owned && trained,
      heavy: affinity && c.affinity !== 'none',
      missing,
      bills,
      available: c.stock.map((_, i) => stock(i + 1)),
    }
    report.set(check.boss, stage)
    stages.push(stage)
  }
  for (const key of route) {
    const i = c.checks.findIndex((x) => x.boss === key)
    if (i >= 0) checkpoint(c.checks[i], i)
    state = engine.apply(state, key)
    if (!materialsOnly && rewards[key] && transact({ runes: rewards[key]! }, 'progress-' + key))
      bossIncome += rewards[key]!
  }
  const pending = c.checks.filter((x) => !report.has(x.boss))
  const warnings = pending.map(
    (x) => steps[x.boss].name + (base[x.boss] === true ? ' · 起点已过' : ' · 尚未安排'),
  )
  const first = stages.find((s) => s.issues.length)
  return {
    stages,
    pending,
    report,
    used,
    person,
    first,
    warnings,
    bossIncome,
    balance: ledger.balances.runes,
    ready: !pending.length && !first,
    total: stages.reduce((n, s) => n + s.cost, 0),
    fights: stages.flatMap((s) => s.events.filter((e) => e.boss)),
    income: stages.reduce((n, s) => n + s.income, 0),
  }
}
export type PrepReport = ReturnType<typeof prepare>
