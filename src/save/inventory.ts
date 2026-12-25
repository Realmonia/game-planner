import { itemsById, armItem, weaponStats, type Item } from '../games/elden-ring/equipment.ts'
import { normalRecipe, normalName } from '../games/elden-ring/campaign.ts'
import { tiers } from '../games/elden-ring/build.ts'
import { gripNeeds, usesBothHands } from '../planning/arsenal.ts'
import type { WorkspaceData } from '../storage/workspace.ts'
import type { SaveSlot } from './reader.ts'

// 编号按游戏的物品种类分开，同一个数字在不同分类中可能代表不同的物品。
const categories = { weapon: 0, armor: 1, talisman: 2, goods: 4, ash: 8 }
const stones = [
  ...normalRecipe
    .filter((_, i) => i % 3 === 0)
    .map((_, i) => [i === 8 ? 10140 : 10100 + i, normalName(i)] as const),
  ...tiers.map(({ material }, i) => [i === 8 ? 10200 : i === 9 ? 10168 : 10160 + i, material] as const),
]
const materials = new Map<number, string>([
  ...stones,
  [8000, '石剑钥匙'],
  [8186, '魔石剑钥匙'],
  [10060, '龙心脏'],
  [1290, '星光碎片'],
  [2130, '星星泪滴'],
  [10010, '黄金种子'],
  [10020, '圣杯露滴'],
])

type Stock = { carried: number; stored: number }
type Equipment = Stock & { item: Item; level: number; carriedLevel: number }
const empty = () => ({ carried: 0, stored: 0 })
export function inventoryFor(slot: Pick<SaveSlot, 'items'>) {
  const gear = new Map<string, Equipment>()
  const stock = new Map<string, Stock>()
  for (const row of slot.items) {
    const field = row.stored ? 'stored' : 'carried'
    if (row.kind === 'goods' && materials.has(row.id)) {
      const name = materials.get(row.id)!
      const entry = stock.get(name) ?? empty()
      entry[field] += row.quantity
      stock.set(name, entry)
      continue
    }
    // 去掉武器质变的编号部分。强化等级由读取器单独提供。
    const id = row.kind === 'weapon' ? row.id - (row.id % 10000) : row.id
    const key = (categories[row.kind] * 0x10000000 + id).toString(16).toUpperCase().padStart(8, '0')
    const item = itemsById.get(key)
    if (!item || row.quantity < 1) continue
    const entry = gear.get(key) ?? { ...empty(), item, level: 0, carriedLevel: -1 }
    entry[field] += row.quantity
    entry.level = Math.max(entry.level, row.upgrade)
    if (!row.stored) entry.carriedLevel = Math.max(entry.carriedLevel, row.upgrade)
    gear.set(key, entry)
  }
  const available = Object.fromEntries(Array.from(stock, ([name, v]) => [name, v.carried]))
  return { gear, stock, available }
}
export type Inventory = ReturnType<typeof inventoryFor>

// 每次从这次读取的背包重新分配。假定玩家在战前补齐所列缺口，后续战斗只列新增需求。
export function battleChecks(
  inventory: Inventory,
  stats: number[],
  rack: WorkspaceData['rack'],
  fights: string[],
) {
  const left = { ...inventory.available }
  const levels = new Map<string, number>()
  const result = new Map<string, string[]>()
  for (const fight of fights) {
    const messages: string[] = []
    for (const arm of rack.list) {
      const goal = rack.goals[fight]?.[arm.id]
      if (goal == null) continue
      const item = armItem(arm.id)
      const held = item && inventory.gear.get(item.id)
      if (!item) {
        messages.push(arm.name + '为自定义武器，请核对强化等级。')
        continue
      }
      const start = levels.get(arm.id) ?? held?.level ?? 0
      const needs = new Map<string, number>()
      for (let n = start; n < goal; n++) {
        const cost = item.mat === 10 ? { material: tiers[n].material, amount: 1 } : normalRecipe[n]
        if (!cost) break
        const missing = Math.max(0, cost.amount - (left[cost.material] ?? 0))
        left[cost.material] = Math.max(0, (left[cost.material] ?? 0) - cost.amount)
        if (missing) needs.set(cost.material, (needs.get(cost.material) ?? 0) + missing)
      }
      if (!held) messages.push('战前需取得' + arm.name)
      else if (!levels.has(arm.id) && held.level > held.carriedLevel)
        messages.push('从仓库取出' + arm.name + ' +' + held.level)
      levels.set(arm.id, Math.max(goal, start))
      if (start < goal) {
        const gaps = [...needs].map(([name, count]) => name + ' ×' + count)
        messages.push(
          arm.name +
            ' +' +
            start +
            ' → +' +
            goal +
            (gaps.length ? '，还缺' + gaps.join('、') : '，背包材料够用'),
        )
      }
      const gaps = gripNeeds(arm, usesBothHands(arm, rack.preference)).flatMap((n, i) =>
        n > stats[i + 3] ? [weaponStats[i] + '差 ' + (n - stats[i + 3])] : [],
      )
      if (gaps.length) messages.push(arm.name + '按基础属性计算，' + gaps.join('、'))
    }
    if (messages.length) result.set(fight, messages)
  }
  return result
}
