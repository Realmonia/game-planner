import { enemy } from './supplyReplay.ts'
import { approach } from './approach.ts'
import { sites, yieldCount, type Site } from '../games/elden-ring/sources.ts'
import { engine } from '../games/elden-ring/progress.ts'
import { atFight, type Shortage } from './ledger.ts'
import { inspectPlan } from './plan.ts'
import { label, type Sheet, type View } from './model.ts'
import { encounters, battleParents, configure, place, rack, routeGates } from './arsenal.ts'
import type { Fight } from './readiness.ts'

type Option = { site: Site; reason: string; action?: string; next?: Sheet; effect?: string }
// Check actual replay before advertising a fix. An earlier weapon can consume the
// proposed pickup, and a boss must never fund its own encounter.
export function stoneOptions(v: View, a: Fight, weapon: string, gap: Shortage): Option[] {
  const d = v.d,
    r = rack(d),
    p = d.prep ?? r.preference
  const now = atFight(v, a.id)!
  const state = v.history[d.route.indexOf(a.host)]
  function offer(site: Site): Option {
    const id = site.id
    const blocked = (reason: string) => ({ site, reason })
    let host = a.host
    if (site.closes && state[site.closes] === true) {
      if (!d.route.includes(site.closes)) return blocked('已错过 · 需在' + label(site.closes) + '前拾取')
      host = site.closes
    }
    if (id === 'iji' && now.ijiRemaining[gap.tier - 1] === 0) return blocked('伊吉本档已售罄')
    if (site.tier) {
      const qty = yieldCount(
        site,
        p.excluded.filter((key) => key !== id),
      )
      if (!qty) return blocked('矿点已全部排除，请在材料来源中恢复')
      site =
        gap.somber && site.somberDrop
          ? { ...site, tier: site.somberDrop, somber: true, qty: 1 }
          : { ...site, qty }
    }
    if (id === a.source?.id) return blocked('本场战后才掉落')
    if (id !== 'iji' && now.collected.has(id))
      return blocked(site.trade != null ? '已经解锁' : '本场前已计入，不能重复拾取')
    const parents = battleParents(id).filter((p) => !now.collected.has(p))
    const gates = encounters(id).flatMap(routeGates)
    for (const parent of parents) {
      if (d.avoid || p.excluded.includes(parent) || a.source?.id === parent)
        return blocked('需先击败' + enemy[parent] + '，请检查排除或战斗顺序')
    }
    const gate = gates.find((k) => engine.value(state, k) !== true)
    const extra = gate ? approach(d, host, gates) : undefined
    if (gate && !extra)
      return blocked(
        (d.excluded?.includes(gate) ? '已排除前置 · ' : '先完成 ') + label(gate) + '，再安排本场',
      )
    if (site.boss && d.avoid) return blocked('取材需要战斗，当前禁止额外战斗')
    if (site.mine && p.excluded.includes('trap') && p.excluded.includes('road'))
      return blocked('先在材料来源中恢复坑道入口')
    if (site.boss && v.supply?.used.has(id)) return blocked('安排在后面，可在试排中提前这场取材战')
    const excluded = p.excluded.includes(id)
    const extend = !!site.extended && !p.extended
    const preference = {
      ...p,
      excluded: p.excluded.filter((x) => x !== id),
      extended: p.extended || extend,
    }
    const sources = [...r.sources]
    // A pickup can supplement a sold-out shop without cancelling earlier purchases.
    if (id === 'iji') sources[gap.tier - 1] = 'shop'
    else if (gap.somber && !site.boss && sources[gap.tier - 1] === 'stock')
      sources[gap.tier - 1] = 'field'
    const gather = site.boss || id === 'iji' ? r.gather : { ...r.gather, [id]: host }
    let next = configure(extra?.next ?? d, { preference, sources, gather })
    if (site.boss) next = place(next, id, a.host)
    for (const parent of parents) if (!r.pins[parent]) next = place(next, parent, host)
    const trial = inspectPlan(next)
    const frame = atFight(trial, a.id)
    const entry = frame?.weapons[weapon]
    const improved =
      entry &&
      (entry.actual > now.weapons[weapon].actual ||
        (entry.gap?.tier === gap.tier && entry.gap.need < gap.need))
    if (!improved) return blocked(excluded ? '已排除' : '单独加入无法补足本场，检查取材顺序与武器优先级')
    const action =
      (site.conditional ? '确认条件并' : '') +
      (extra ? '补前置并' : '') +
      (host === a.host ? '' : label(host) + '前') +
      (excluded ? '恢复并' : '') +
      (extend ? '允许绕行并' : '') +
      (id === 'iji' ? '改向伊吉购买' : site.boss ? '加入取材战' : site.trade ? '安排交铃珠' : '安排拾取')
    const effect =
      entry.actual > now.weapons[weapon].actual
        ? '可至 +' + entry.actual
        : '还缺 ' + entry.gap!.need + ' 块'
    const reason = [
      site.conditional ? '仅在确认满足说明中的额外条件后安排' : '',
      parents.length ? '先安排战斗 · ' + parents.map((p) => enemy[p]).join('、') : '',
      excluded ? '已排除' : '',
      extend ? '需允许绕行' : '',
      extra ? '先完成或提前 · ' + extra.path.map(label).join(' → ') : '',
    ]
      .filter(Boolean)
      .join(' · ')
    return { site, reason, action, next, effect }
  }
  const vendor = gap.somber ? (gap.tier <= 4 ? 'iji' : '') : 'bell' + Math.ceil(gap.tier / 2)
  return sites
    .filter(
      (s) =>
        s.id === vendor ||
        (gap.somber && gap.tier <= 9 && s.id === 'somber-bell-' + Math.ceil(gap.tier / 2)) ||
        (gap.somber && s.somberDrop === gap.tier) ||
        (!!s.somber === gap.somber && s.tier === gap.tier),
    )
    .map(offer)
    .sort((a, b) => Number(!!b.next) - Number(!!a.next))
}
