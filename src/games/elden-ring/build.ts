import { post, type Ledger } from '../../core/resources.ts'
import {
  schedule,
  normalName,
  normalRecipe,
  statGaps,
  defaultCampaign,
  veilFees,
  validCampaign,
  weapons,
  type Campaign,
} from './campaign.ts'
import { engine, type Key, type RecordState } from './progress.ts'

export type Source = 'field' | 'shop' | 'stock'
export type Build = {
  weapon: 'dark-moon'
  target: number
  budget: number
  stock: number[]
  sources: Source[]
  campaign?: Campaign
}

// Anchors mark a convenient detour in this route, not mandatory game prerequisites.
const sites: [Key, string, string, number, number?][] = [
  ['loretta', 'lucaria-entrance-ore', '雷亚卢卡利亚结晶坑道 · 结晶人房前左侧', 570, 2000],
  ['loretta', 'lucaria-chest', '雷亚卢卡利亚结晶坑道 · 赐福右侧双敌宝箱', 855, 3000],
  ['loretta', 'manor-wall', '卡利亚城寨 · 下部城墙右侧跳下，走到尽头', 1140, 4000],
  // Keep the original field-route key for saved exclusions. The mine is disputed.
  ['loretta', 'lucaria-vein', '谷底赐福西侧 · 悬崖边椅子上的遗体', 1425, 6000],
  ['mimic', 'nokron-bridge', '诺克隆恩 · 仿身泪滴后的长桥', 1710],
  ['doll', 'nokstella-scarab', '诺克史黛拉 · 阶梯底部粪金龟', 1995],
  ['lakeRot', 'rot-west', '腐败湖畔 · 赐福西南小块陆地的尸体', 2280],
  ['lakeRot', 'rot-east', '腐败湖 · 东南角尸体', 2565],
  ['lakeRot', 'rot-platform', '腐败湖 · 踩机关升起平台，白王附近尸体', 2850],
  ['duo', 'farum-gazebo', '天空城 · 龙教堂屋顶向下，雷龙后方凉亭', 3420],
]
export const tiers = sites.map(([anchor, id, place, fee, price], i) => ({
  anchor,
  id,
  place,
  fee,
  price,
  level: i + 1,
  material: i === 9 ? '古龙岩失色锻造石' : '失色锻造石 [' + (i + 1) + ']',
}))
export function defaultBuild(): Build {
  return {
    weapon: 'dark-moon',
    target: 10,
    budget: 20000,
    stock: tiers.map(() => 0),
    sources: tiers.map(() => 'field'),
  }
}
const integer = (n: unknown, max: number) =>
  typeof n === 'number' && Number.isInteger(n) && n >= 0 && n <= max
export function validBuild(value: unknown): value is Build {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return false
  const b = value as Build
  return (
    (Object.hasOwn(b, 'campaign')
      ? Object.keys(value).length === 6 && validCampaign(b.campaign!)
      : Object.keys(value).length === 5) &&
    b.weapon === 'dark-moon' &&
    integer(b.target, 10) &&
    b.target > 0 &&
    integer(b.budget, 999999999) &&
    Array.isArray(b.stock) &&
    b.stock.length === 10 &&
    b.stock.every((n) => integer(n, 999)) &&
    Array.isArray(b.sources) &&
    b.sources.length === 10 &&
    b.sources.every(
      (s, i) => s === 'stock' || s === 'field' || (s === 'shop' && tiers[i].price !== undefined),
    )
  )
}
export const when = (n: number) => (n < 0 ? '未安排' : n === 0 ? '起点' : '第 ' + n + ' 步')
export const fmt = (n: number) => n.toLocaleString('en-US')

// Frame 0 is the initial snapshot. A battle at n must use frame n-1.
export function simulateBuild(history: readonly RecordState[], build: Build) {
  if (!validBuild(build) || !history.length) throw new Error('强化配置或路线无效。')
  const c = build.campaign ?? defaultCampaign()
  const at = (key: Key) => history.findIndex((s) => engine.value(s, key) === true)
  const weaponAt = at('sword'),
    sideAt = c.side === 'veil' ? at('veil') : c.side === 'uchi' ? 0 : -1
  const sideName = c.side === 'none' ? '无' : weapons[c.side].name
  const veilUnknown = c.side === 'veil' && history[0].veil === null
  const sideTarget = c.side === 'none' ? 0 : c.sideTarget
  const somberCount = Math.max(build.target, c.side === 'veil' ? sideTarget : 0)
  const rows = tiers.slice(0, somberCount).map((tier, i) => {
    const demand = Number(i < build.target) + Number(c.side === 'veil' && i < sideTarget)
    const shortage = Math.max(0, demand - build.stock[i])
    const source = shortage === 0 ? 'stock' : build.sources[i]
    const units = source === 'field' ? 1 : source === 'shop' ? shortage : 0
    const price = source === 'shop' ? tier.price! * units : 0
    // Iji can be visited at the start. An unaffordable visit retries after each income event.
    const arrival =
      source === 'stock' ? (build.stock[i] > 0 ? 0 : -1) : source === 'shop' ? 0 : at(tier.anchor)
    return {
      ...tier,
      source,
      price,
      arrival,
      obtained: build.stock[i] > 0,
      spentAt: -1,
      sideSpentAt: -1,
      demand,
      units,
      taken: 0,
      deficit: Math.max(0, shortage - units),
    }
  })
  const needed = new Set<Key>()
  if (weaponAt < 0) needed.add('sword')
  if (c.side === 'veil' && sideAt < 0) needed.add('veil')
  if (c.charm && at('charm') < 0) needed.add('charm')
  for (const row of rows) if (row.arrival < 0 && row.source !== 'stock') needed.add(row.anchor)
  const beforeBattle = [...needed]
  if (c.boss && at(c.boss) < 0) needed.add(c.boss)
  const missing = rows.filter((r) => r.deficit > 0).map((r) => r.material + ' 缺 ' + r.deficit)
  const sideRecipe =
    c.side === 'uchi'
      ? normalRecipe.slice(0, sideTarget)
      : rows
          .slice(0, sideTarget)
          .map((r, i) => ({ material: r.material, amount: 1, fee: veilFees[i], level: i + 1 }))
  const regular = c.regular.map((n, i) => {
    const material = normalName(i)
    const demand =
      c.side === 'uchi'
        ? sideRecipe.filter((r) => r.material === material).reduce((s, r) => s + r.amount, 0)
        : 0
    const supply = n + (i === 0 && c.tunnel && c.side === 'uchi' ? 8 : 0)
    if (demand > supply) missing.push(material + ' 缺 ' + (demand - supply))
    return { material, demand, supply }
  })
  const purchases = rows.reduce((s, r) => s + r.price, 0)
  const cost =
    purchases +
    rows.slice(0, build.target).reduce((s, r) => s + r.fee, 0) +
    sideRecipe.reduce((s, r) => s + r.fee, 0)
  let ledger: Ledger = {
    balances: {
      runes: build.budget,
      ...Object.fromEntries(tiers.map((r, i) => [r.material, build.stock[i]])),
      ...Object.fromEntries(regular.map((r, i) => [r.material, c.regular[i]])),
    },
    claimed: new Set(),
  }
  const transact = (delta: Record<string, number>, once?: string) => {
    const tx = post(ledger, delta, once)
    ledger = tx.account
    return tx.ok
  }
  const events: Record<number, string[]> = {}
  const note = (step: number, text: string) => (events[step] ??= []).push(text)
  let level = 0,
    sideLevel = 0,
    sideCompleteAt = -1,
    income = 0,
    farmed = 0,
    spent = 0
  const timeline = schedule(history, c).map(({ boss, farm, flask, picked }, index) => {
    const opening = ledger.balances.runes
    if (boss && transact({ runes: boss.runes }, 'boss-' + index)) {
      income += boss.runes
      note(index, '战利品 +' + fmt(boss.runes))
    }
    if (farm && transact({ runes: farm }, 'farm')) {
      farmed += farm
      note(index, '可选刷取 +' + fmt(farm))
    }
    if (picked.length)
      note(
        index,
        picked.map((s) => s.place + (s.kind === 'seeds' ? '·种子' : '·露滴') + '×' + s.qty).join('、'),
      )
    if (
      index === 0 &&
      c.side === 'uchi' &&
      c.tunnel &&
      transact({ [normalName(0)]: 8 }, 'limgrave-tunnels')
    )
      note(index, '宁姆格福坑道 · 锻造石 [1] ×8')
    for (const row of rows) {
      if (row.arrival < 0 || index < row.arrival) continue
      // Retry an unaffordable shop purchase only after the route reaches the merchant.
      while (row.taken < row.units) {
        const unitPrice = row.source === 'shop' ? row.price / row.units : 0
        const id = unitPrice ? 'iji-' + row.level + '-' + row.taken : row.id
        if (!transact({ runes: -unitPrice, [row.material]: 1 }, id)) break
        row.taken++
        row.obtained = true
        note(
          index,
          (unitPrice ? '伊吉购入' : '拾取') +
            (row.level === 10 ? '古龙岩失色锻造石' : '失色 [' + row.level + ']'),
        )
      }
    }
    const main = () => {
      if (weaponAt < 0 || weaponAt > index) return
      const prev = level
      while (level < build.target) {
        const r = rows[level]
        if (!transact({ [r.material]: -1, runes: -r.fee })) break
        r.spentAt = index
        level++
      }
      if (prev !== level) note(index, '暗月大剑 +' + level)
    }
    const side = () => {
      if (sideAt < 0 || sideAt > index) return
      const prev = sideLevel
      while (sideLevel < sideTarget) {
        const r = sideRecipe[sideLevel]
        if (
          c.reserve &&
          c.side === 'veil' &&
          sideLevel < build.target &&
          sideLevel >= level &&
          ledger.balances[r.material] <= 1
        )
          break
        if (!transact({ [r.material]: -r.amount, runes: -r.fee })) break
        if (c.side === 'veil') rows[sideLevel].sideSpentAt = index
        sideLevel++
        if (sideLevel === sideTarget) sideCompleteAt = index
      }
      if (prev !== sideLevel) note(index, sideName + ' +' + sideLevel)
    }
    if (c.reserve) {
      main()
      side()
    } else {
      side()
      main()
    }
    const balance = ledger.balances.runes
    const out = opening + (boss?.runes ?? 0) + farm - balance
    spent += out
    return { index, boss, farm, flask, picked, level, sideLevel, balance, out }
  })
  const gap = Math.max(cost - build.budget - income - farmed, 0)
  const completeAt = rows[build.target - 1].spentAt
  const cause = (side: boolean) => {
    const i = side ? sideLevel : level
    if (i === (side ? sideTarget : build.target)) return ''
    if (side && veilUnknown) return '月隐起始记录待确认'
    if ((side ? sideAt : weaponAt) < 0) return '未取得武器'
    const item = side ? sideRecipe[i] : { ...rows[i], amount: 1 }
    const held = ledger.balances[item.material]
    if (side && c.reserve && c.side === 'veil' && i < build.target && level <= i && held === 1)
      return item.material + ' 已预留给暗月大剑'
    if (held < item.amount) {
      if (!side || c.side === 'veil') {
        const r = rows[i]
        if (r.source === 'shop' && r.taken < r.units && r.arrival >= 0)
          return item.material + ' 购买预算不足'
        const used = side ? r.spentAt : r.sideSpentAt
        if (used >= 0)
          return item.material + ' 缺 1 · ' + when(used) + '已用于' + (side ? '暗月大剑' : sideName)
      }
      return item.material + ' 缺 ' + (item.amount - held)
    }
    return '强化预算不足 · 缺 ' + fmt(item.fee - ledger.balances.runes) + ' 卢恩'
  }
  const summary =
    completeAt >= 0
      ? when(completeAt) + ' 可强化至 +' + level
      : weaponAt < 0
        ? '尚未安排取得暗月大剑'
        : '可达 +' + level + ' · ' + cause(false)
  const battleAt = c.boss ? at(c.boss) : -1
  const frame = battleAt > 0 ? timeline[battleAt - 1] : battleAt < 0 ? timeline.at(-1) : undefined
  const status = (side: boolean) => {
    const weapon = side ? c.side : 'sword'
    if (!frame || weapon === 'none') return null
    const acquiredAt = side ? sideAt : weaponAt
    const owned = acquiredAt >= 0 && acquiredAt <= frame.index
    const uncertain = weapon !== 'uchi' && engine.value(history[frame.index], weapon) === null
    const actual = side ? frame.sideLevel : frame.level
    const desired = side ? sideTarget : build.target
    const gaps = statGaps(weapon, c.stats)
    const usable = owned && !gaps.length
    const charm = side || !c.charm || engine.value(history[frame.index], 'charm') === true
    const ready = usable && actual >= desired && charm
    const reasons = [
      ...(!owned ? [uncertain ? '起始记录待确认' : acquiredAt < 0 ? '未取得' : '战后才取得'] : []),
      ...(owned && actual < desired ? ['强化还差 ' + (desired - actual) + ' 级'] : []),
      ...gaps,
      ...(!charm ? ['缺魔力对蝎'] : []),
    ]
    return {
      name: weapons[weapon].name,
      owned,
      uncertain,
      actual,
      desired,
      usable,
      charm,
      ready,
      reasons,
    }
  }
  const mainStatus = status(false)
  if (mainStatus && battleAt > 0 && mainStatus.owned && mainStatus.actual < build.target) {
    const next = rows[mainStatus.actual]
    mainStatus.reasons.push(
      next.spentAt >= battleAt
        ? '下一档 +' + next.level + ' 要到' + when(next.spentAt) + '之后'
        : cause(false),
    )
  }
  const battle = { index: battleAt, frame, main: mainStatus, side: status(true) }
  if (c.boss && battleAt > 0 && battle.main)
    note(battleAt, '战前 · ' + (battle.main.ready ? '主武器达标' : battle.main.reasons.join('、')))
  return {
    rows,
    weaponAt,
    level,
    completeAt,
    cost,
    purchases,
    gap,
    summary,
    events,
    missing,
    needed: [...needed],
    remaining: ledger.balances,
    regular,
    income,
    farmed,
    spent,
    timeline,
    sideAt,
    sideName,
    sideLevel,
    sideCompleteAt,
    sideIssue: cause(true),
    battle,
    beforeBattle,
    fulfilled:
      completeAt >= 0 &&
      sideLevel === sideTarget &&
      (!c.boss || battleAt > 0) &&
      battle.main?.ready === true &&
      (!sideTarget || battle.side?.ready === true) &&
      (!c.charm || at('charm') >= 0),
  }
}
export type BuildResult = ReturnType<typeof simulateBuild>
