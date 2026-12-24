import { createEngine, type Rule, type Snapshot } from '../../core/progression.ts'
import { post, type Ledger } from '../../core/resources.ts'
import { tiers } from './build.ts'
import { veilFees } from './campaign.ts'

// Isolated pre-battle scenario. A mine visit and a pickup are different facts.
const rules = {
  trap: {},
  road: {},
  inside: { oneOf: ['trap', 'road'] },
  crystal: { needs: ['inside'] },
  rest: { needs: ['crystal'] },
  exit: { needs: ['rest'] },
  iji: {},
  purchase: { needs: ['iji'] },
  forge: { needs: ['purchase'] },
} as const
type Action = keyof typeof rules
const engine = createEngine<Action>(rules as Record<Action, Rule<Action>>)
export const sellia = {
  id: 'sellia.upper-wall.somber4',
  region: 'caelid',
  material: tiers[3].material,
  quantity: 1,
  source: 'https://www.pushsquare.com/guides/elden-ring-how-to-complete-sellia-crystal-tunnel',
  patch: 'unverified',
} as const
export type Access = 'shop' | 'trap' | 'road'
export type Inputs = { runes: number; reserved: number; allowTrap: boolean; depleted: boolean }
export const initialEarly: Inputs = { runes: 12000, reserved: 0, allowTrap: true, depleted: false }
const fees = veilFees.slice(0, 4).reduce((sum, n) => sum + n, 0)
export function trial(input: Inputs, access: Access) {
  const { runes, reserved, allowTrap, depleted } = input
  const budget = runes - reserved
  const shop = access === 'shop'
  const prices = tiers.slice(0, shop ? 4 : 3)
  const price = prices.reduce((sum, t) => sum + t.price!, 0)
  const cost = price + fees
  const missing = Math.max(0, cost - budget)
  const blocked =
    access === 'trap' && !allowTrap
      ? '未启用传送陷阱'
      : !shop && depleted
        ? '同一矿点已采过，无法再取'
        : ''
  const plan: Action[] = shop
    ? ['iji', 'purchase', 'forge']
    : [access, 'crystal', 'rest', 'exit', 'iji', 'purchase', 'forge']
  const labels: Record<Action, string> = {
    trap: '龙息废墟 · 传送陷阱入坑',
    road: '盖利德 · 从瑟利亚西北的矿口进入',
    inside: '抵达坑道',
    crystal: '坑道上层矿壁 · 失色 [4] ×1',
    rest: '回入口赐福休息',
    exit: '离开坑道，恢复自由移动',
    iji: '湖区 · 城寨前找伊吉',
    purchase: '购买失色 [1] 至 [' + prices.length + ']',
    forge: '在伊吉处将月隐强化到 +4',
  }
  let facts = Object.fromEntries(engine.keys.map((k) => [k, false])) as Snapshot<Action>
  let ledger: Ledger = {
    balances: { runes: Math.max(budget, 0) },
    claimed: new Set(depleted ? [sellia.id] : []),
  }
  const actions = []
  for (const k of plan) {
    if (k === 'trap' && !allowTrap) break
    const changes: Record<string, number> = {}
    if (k === 'crystal') changes[sellia.material] = sellia.quantity
    if (k === 'purchase') {
      changes.runes = -price
      for (const t of prices) changes[t.material] = 1
    }
    if (k === 'forge') {
      changes.runes = -fees
      for (const t of tiers.slice(0, 4)) changes[t.material] = -1
    }
    const step = engine.apply(facts, k)
    const tx = post(ledger, changes, k === 'crystal' ? sellia.id : undefined)
    actions.push({ key: k, name: labels[k], cost: -(changes.runes ?? 0), ok: tx.ok })
    if (!tx.ok) break
    ledger = tx.account
    facts = step
  }
  return {
    access,
    price,
    fees,
    cost,
    missing,
    blocked,
    actions,
    ready: facts.forge === true,
    remaining: ledger.balances.runes,
  }
}
