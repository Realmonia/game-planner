import { runeSources, requiredRunes } from '../games/elden-ring/greatRunes.ts'
import type { Id } from '../games/elden-ring/world.ts'
import type { RecordState } from '../games/elden-ring/progress.ts'
import type { Profile } from './readiness.ts'
import { charms } from './attributes.ts'

type Access = { place: Id; path: string; battle?: string; gate?: 'delivered' }
export const access: Record<string, Access> = {
  starscourge: { place: 'caelid', path: '盖尔要塞 · 绕到侧梯，上城墙开箱' },
  prosthesis: {
    place: 'caelid',
    battle: 'oneil',
    path: '老将欧尼尔 → 格威修针 → 腐败病教堂交针，休息后与米莉森交谈',
  },
  stargazer: {
    place: 'lake',
    gate: 'delivered',
    path: '交出猎杀指头刀 → 颠倒卡利亚书斋 → 利耶尼亚神授塔顶',
  },
  radagon: { place: 'weep', battle: 'weep-zamor', path: '啜泣的封印监牢 · 石剑钥匙，击败萨米尔古英雄' },
  'radagon-sore': { place: 'dragon', path: '法洛斯要塞 · 登梯后从屋顶落入内部' },
  marika: { place: 'siofra', path: '雾林下井 · 希芙拉河乘传送门到上层瀑布' },
  'marika-sore': {
    place: 'halig',
    battle: 'tree-knight',
    path: '索尔城击败老将尼奥 → 集齐白金村与索尔城的秘密符节 → 仪典镇 → 圣树骑士罗蕾塔 → 艾布雷菲尔，用石剑钥匙开雾门',
  },
}

export function pouchLimit(state: RecordState, seen: Set<string>) {
  const runes = runeSources.filter((id) => state[id] === true || seen.has(id)).length
  const enia = runes >= requiredRunes
  return {
    enia,
    limit:
      1 +
      Number(state.iron === true || seen.has('iron') || state.morgott === true) +
      Number(enia) +
      Number(state.shade === true),
  }
}

// A pickup is validated once, at the stated time. A later unlock cannot repair
// an impossible date. Replaying after edits starts with an empty record.
export function createPickupLog(hero?: Profile) {
  const recorded = new Map<string, string>()
  const equipped = new Set(Object.values(hero?.accessories ?? {}).flatMap((k) => k.ids))
  return (
    date: string,
    state: RecordState,
    seen: Set<string>,
    emit: (text: string, source: string) => void,
  ) => {
    const blocks: Record<string, string> = {}
    for (const { id, name } of charms) {
      const rule = access[id],
        at = hero?.obtained?.[id]
      const blocked =
        rule.gate && state[rule.gate] !== true
          ? '需先交出猎杀指头刀'
          : rule.battle && !seen.has(rule.battle)
            ? '缺前置战斗'
            : ''
      if (at === date) {
        recorded.set(id, blocked)
        if (!blocked && equipped.has(id)) emit(rule.path + ' · 取得' + name, 'charm/' + id)
      }
      blocks[id] = at === 'start' ? '' : (recorded.get(id) ?? (at === undefined ? blocked : '尚未取得'))
    }
    return blocks
  }
}
