import { keys } from '../games/elden-ring/progress.ts'
import { collectionFor } from '../save/collection.ts'
import { collectionRoute } from '../save/collectionRoute.ts'
import { bossFlags } from '../save/flagMilestones.ts'
import type { Inventory } from '../save/inventory.ts'

const storageKey = 'game-planner.offline.collection.v1'
const bosses = keys.filter((k) => Object.hasOwn(bossFlags, k))
const inventory: Inventory = { gear: new Map(), stock: new Map(), available: {} }

// 只把明确勾选的首领视为已击败。拿到装备或点亮赐福不能证明已经推进了支线。
export function offlineCollection(marked: ReadonlySet<string>) {
  const done = bosses.filter((k) => marked.has('battle-' + k))
  const progress = {
    done,
    pending: bosses.filter((k) => !marked.has('battle-' + k)),
    graces: [],
    notes: [],
    ended: false,
    encounters: [],
    incomplete: false,
  }
  const catalog = collectionFor(progress, inventory)
  for (const row of catalog.rows) {
    if (marked.has(row.id)) {
      row.status = 'done'
      row.reason = '已手动确认。'
    } else if (row.status === 'open' && !row.source?.random) {
      row.reason = ''
    } else if (row.status === 'check' && row.gates.some((key) => catalog.done.has(key))) {
      row.reason = '相关战斗已勾选，请核对是否已领取奖励。'
    }
  }
  const route = (ids: readonly string[]) => collectionRoute(catalog, ids, progress, inventory, marked)
  return { catalog, route }
}

// 浏览器禁止写入时，本页内切换地图和清单仍保留勾选。损坏的记录不覆盖。
let temporary: Set<string> | undefined
export function readOfflineMarks(): Set<string> {
  if (temporary) return new Set(temporary)
  try {
    const values: unknown = JSON.parse(window.localStorage.getItem(storageKey) ?? '[]')
    if (Array.isArray(values) && values.every((v) => typeof v === 'string')) return new Set(values)
  } catch {
    // 存储不可用或记录无法解析。
  }
  temporary = new Set()
  return new Set()
}
export function hasTemporaryMarks() {
  return !!temporary
}
export function saveOfflineMarks(marked: Set<string>) {
  if (!temporary) {
    try {
      window.localStorage.setItem(storageKey, JSON.stringify([...marked]))
      return
    } catch {
      // 保留旧记录，提示本页内的更新尚未保存。
    }
  }
  temporary = new Set(marked)
}
