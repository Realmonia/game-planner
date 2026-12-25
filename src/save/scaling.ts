import { equipment, type Item } from '../games/elden-ring/equipment.ts'
import { coefficients } from './scalingData.ts'

export const scalingWeapons = equipment.filter((item) => item.kind === 'weapon' && coefficients[item.id])
export const damageNames = ['物理', '魔力', '火', '雷', '圣', '魔法加成', '祷告加成']
const codes = ['STR', 'DEX', 'INT', 'FAI', 'ARC']
export const bonusFor = (item?: Item) => codes.map((key) => item?.bonus?.[key] ?? 0)

// 加成曲线的分段端点。每组为属性值和在该点生效的加成比例。
// 0 和 7 的前两段使用非线性插值，其余均为直线。
const curves: Record<number, [number, number][]> = {
  0: [
    [1, 0],
    [18, 0.25],
    [60, 0.75],
    [80, 0.9],
    [150, 1.1],
  ],
  4: [
    [1, 0],
    [20, 0.4],
    [50, 0.8],
    [80, 0.95],
    [99, 1],
  ],
  7: [
    [1, 0],
    [20, 0.35],
    [60, 0.75],
    [80, 0.9],
    [150, 1.1],
  ],
  12: [
    [1, 0],
    [15, 0.1],
    [30, 0.55],
    [43, 0.75],
    [99, 1],
  ],
  14: [
    [1, 0],
    [20, 0.4],
    [40, 0.6],
    [80, 0.85],
    [99, 1],
  ],
  15: [
    [1, 0],
    [25, 0.25],
    [60, 0.65],
    [80, 0.95],
    [99, 1],
  ],
  16: [
    [1, 0],
    [18, 0.2],
    [60, 0.75],
    [80, 0.9],
    [99, 1],
  ],
}
function fraction(curve: number, value: number) {
  const points = curves[curve]
  const i = points.findIndex(([end], i) => i > 0 && end >= value)
  const [low, a] = points[i - 1]
  const [high, b] = points[i]
  let t = (value - low) / (high - low)
  if (curve === 0 || curve === 7) {
    if (i === 1) t = t ** 1.2
    if (i === 2) t = 1 - (1 - t) ** 1.2
  }
  return a + (b - a) * t
}

function growth(level: number, special: boolean, casting: boolean, stat: number) {
  if (casting) return 1 + level * (special ? 0.2 : 0.08)
  if (special) return 1 + 0.08 * level
  if (stat < 2) return 1 + 0.02 * level
  return 1 + 0.02 * level + 0.01 * Math.min(level, 20) + 0.01 * Math.min(level, 10)
}
function valid(stats: number[]) {
  return stats.length === 5 && stats.every((n) => Number.isInteger(n) && n >= 1 && n <= 99)
}

// stats 顺序为力气、灵巧、智力、信仰、感应。未满足要求时不猜测受罚数值。
export function rating(item: Item, level: number, stats: number[]) {
  const parts = coefficients[item.id]
  if (
    !parts ||
    !item.req ||
    !valid(stats) ||
    item.req.some((n, i) => stats[i] < n) ||
    !Number.isInteger(level) ||
    level < 0 ||
    item.mat == null ||
    level > item.mat
  )
    return
  const special = item.mat === 10
  const components = parts.map(([type, curve, base, ...rates]) => {
    const casting = type >= 5
    const power = casting ? base : base * (1 + level * (special ? 0.145 : 0.058))
    const bonus = rates.reduce(
      (total, rate, i) =>
        total + (rate / 100) * growth(level, special, casting, i) * fraction(curve, stats[i]),
      0,
    )
    return { label: damageNames[type], value: power * (1 + bonus) }
  })
  const exact = components.reduce((sum, part) => sum + part.value, 0)
  return { components, exact, total: Math.floor(exact + 1e-9) }
}

export function scalingProfile(item: Item, level: number, stats: number[], bonusItem?: Item) {
  if (!item.req || !valid(stats)) return
  const bonus = bonusFor(bonusItem)
  const current = stats.map((n, i) => Math.min(99, n + bonus[i]))
  const start = current.map((n, i) => Math.max(n, item.req![i]))
  const base = rating(item, level, start)
  if (!base) return
  const options = start.map((value, i) => {
    const related = coefficients[item.id].filter((part) => part[3 + i] > 0)
    const min = Math.max(1 + bonus[i], item.req![i])
    const stops = [
      ...new Set(related.flatMap(([, curve]) => curves[curve].slice(1, -1).map(([n]) => n))),
    ].sort((a, b) => a - b)
    const at = (n: number) =>
      rating(
        item,
        level,
        start.map((v, j) => (i === j ? n : v)),
      )!
    const mean = (a: number, b: number) => (at(b).exact - at(a).exact) / (b - a)
    const points = stops
      .filter((x) => x > min)
      .map((x) => ({
        value: x,
        before: mean(Math.max(x - 5, min), x),
        after: mean(x, Math.min(x + 5, 99)),
      }))
    const next = points.find((p) => p.value > value && p.after < p.before - 1e-6)
    const gain = value < 99 ? mean(value, Math.min(value + 5, 99)) : 0
    return { i, value, min, at, points, next, gain, affects: related.map(([t]) => damageNames[t]) }
  })
  const best = options.reduce((a, b) => (a.gain > b.gain ? a : b))
  return { current, start, base, options, best }
}
