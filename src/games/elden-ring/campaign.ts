import { presetItems } from './equipment.ts'
import type { Id } from './world.ts'
import { keys, steps, engine, type Key, type RecordState } from './progress.ts'

// NG, solo, no rune bonuses. Only apply the reward on the transition to done.
export const rewards: Partial<Record<Key, number>> = {
  veil: 7500,
  killed: 24000,
  loretta: 10000,
  wolf: 14000,
  queen: 40000,
  radahn: 70000,
  mimic: 10000,
  astel: 80000,
  sentinel: 50000,
  shade: 80000,
  morgott: 120000,
  giant: 180000,
  duo: 170000,
  maliketh: 220000,
  gideon: 150000,
  loux: 300000,
  beast: 500000,
}
export const bosses = keys.filter((k) => steps[k].boss && rewards[k] != null)
function legacyArm(code: string) {
  const t = presetItems.get(code)!
  return { name: t.name, requires: t.req!.slice(0, 3), id: parseInt(t.id, 16) }
}
export const weapons = {
  sword: legacyArm('sword'),
  veil: legacyArm('veil'),
  uchi: legacyArm('uchi'),
} as const
export const stats = ['力气', '灵巧', '智力']
export function statGaps(weapon: keyof typeof weapons, values: number[]) {
  return stats.flatMap((name, i) => {
    const diff = weapons[weapon].requires[i] - values[i]
    return diff > 0 ? [name + '缺 ' + diff] : []
  })
}
export const normalName = (i: number) => (i === 8 ? '古龙岩锻造石' : '锻造石 [' + (i + 1) + ']')
export const normalRecipe = Array.from({ length: 25 }, (_, i) => ({
  level: i + 1,
  material: normalName(Math.floor(i / 3)),
  amount: i === 24 ? 1 : 2 * ((i % 3) + 1),
  fee: 310 + 62 * i,
}))
export const veilFees = [360, 540, 720, 900, 1080, 1260, 1440, 1620, 1800, 2160]

// An anchor is when the detour is planned. No automatic credit for past detours.
export type Stop = {
  region?: Id
  id: string
  anchor: Key
  place: string
  kind: 'seeds' | 'tears'
  qty: number
}
function seed(id: string, anchor: Key, place: string, qty = 1): Stop {
  return { id, anchor, place, qty, kind: 'seeds' }
}
function tear(id: string, anchor: Key, place: string): Stop {
  return { id, anchor, place, qty: 1, kind: 'tears' }
}
export const pickupName = (s: Stop) => (s.kind === 'seeds' ? '黄金种子' : '圣杯露滴') + ' ×' + s.qty
export const stops: Stop[] = [
  seed('haight', 'left', '海德要塞外'),
  tear('third', 'left', '玛莉卡第三教堂'),
  seed('manor', 'loretta', '卡利亚城寨上部'),
  { ...tear('bellum', 'loretta', '彼鲁姆教堂'), region: 'lake' },
  seed('town', 'academyKey', '学院门前镇'),
  seed('gate', 'academyKey', '学院正门封印外'),
  seed('parlor', 'wolf', '讨论室外庭院'),
  tear('irith', 'academyKey', '伊利斯教堂'),
  seed('junction', 'altus', '亚坛大道三叉口'),
  tear('second', 'altus', '玛莉卡第二教堂'),
  seed('outer', 'altus', '城外幻影树旁的两棵小黄金树', 2),
  seed('rampart', 'capital', '王城西边城墙'),
  seed('forbidden', 'rold', '禁域'),
  tear('first', 'rold', '玛莉卡第一教堂'),
  tear('repose', 'rold', '安歇教堂'),
  seed('stormgate', 'left', '风暴关卡上坡主路'),
  { ...seed('morne-road', 'left', '摩恩城城墙前方 · 南侧道路'), region: 'weep' },
  { ...seed('woods', 'left', '信仰者森林 · 西北石桥尽头'), region: 'siofra' },
  seed('ravine', 'academyKey', '谷底 · 水道尽头小屋前'),
  { ...seed('sanctum', 'right', '野兽神殿 · 南侧道路'), region: 'dragon' },
  { ...seed('caelid-road', 'right', '盖利德大道南方'), region: 'caelid' },
  { ...seed('sellia-stairs', 'right', '瑟利亚镇 · 长阶平台'), region: 'caelid' },
  seed('hill', 'altus', '近黄金树的山丘'),
  { ...seed('seethewater', 'altus', '沸滚河 · 往格密尔山的河道'), region: 'gelmir' },
  seed('windmill', 'altus', '风车村南侧'),
  seed('minor-altus', 'altus', '亚坛小黄金树西北方'),
  seed('outer-north', 'altus', '城外幻影树东北方 · 第二棵树', 2),
  { ...seed('iniquity', 'altus', '移送罪人之路 · 从第九休息站绕过坠星兽'), region: 'gelmir' },
  { ...seed('shack', 'altus', '风暴山丘破屋 · 罗德莉卡离开后回访，已领过则跳过'), region: 'start' },
  seed('valley', 'rold', '古遗迹降雪谷东北方'),
  seed('forge-foot', 'rold', '火焰大锅下方北侧'),
  { ...seed('eternal', 'doll', '诺克史黛拉 · 西侧升降机下方'), region: 'nokstella' },
  seed('temple-lift', 'duo', '龙教堂升降机 · 需两把石剑钥匙'),
  seed('temple-roof', 'duo', '龙教堂屋顶 · 东南方向'),
  { ...tear('pilgrimage', 'left', '巡礼教堂'), region: 'weep' },
  { ...tear('fourth', 'left', '玛莉卡第四教堂'), region: 'weep' },
  { ...tear('callu', 'left', '卡尔洗礼教堂'), region: 'weep' },
  { ...tear('plague', 'right', '腐败病教堂 · 从龙墓沿山路下行'), region: 'caelid' },
  { ...tear('inhibition', 'academyKey', '镇静教堂'), region: 'lake' },
  tear('stormcaller', 'altus', '唤雷教堂'),
]
export type Campaign = {
  side: 'none' | 'veil' | 'uchi'
  sideTarget: number
  reserve: boolean
  regular: number[]
  tunnel: boolean
  stats: number[]
  boss: Key | null
  charm: boolean
  income: boolean
  farm: number
  farmAt: Key
  charges: number
  potency: number
  seeds: number
  tears: number
  pickups: string[]
}
export function defaultCampaign(): Campaign {
  return {
    side: 'none',
    sideTarget: 3,
    reserve: true,
    regular: Array(9).fill(0),
    tunnel: false,
    stats: [16, 18, 38],
    boss: null,
    charm: false,
    income: false,
    farm: 0,
    farmAt: 'loretta',
    charges: 4,
    potency: 0,
    seeds: 0,
    tears: 0,
    pickups: [],
  }
}
const count = (n: unknown, max: number, min = 0) =>
  typeof n === 'number' && Number.isInteger(n) && n >= min && n <= max
export function validCampaign(c: Campaign) {
  if (!c || typeof c !== 'object' || Array.isArray(c)) return false
  const fields = Object.keys(defaultCampaign())
  return (
    fields.length === Object.keys(c).length &&
    fields.every((k) => Object.hasOwn(c, k)) &&
    ['none', 'veil', 'uchi'].includes(c.side) &&
    count(c.sideTarget, c.side === 'uchi' ? 25 : 10, 1) &&
    [c.reserve, c.tunnel, c.charm, c.income].every((b) => typeof b === 'boolean') &&
    Array.isArray(c.regular) &&
    c.regular.length === 9 &&
    c.regular.every((n) => count(n, 999)) &&
    Array.isArray(c.stats) &&
    c.stats.length === 3 &&
    c.stats.every((n) => count(n, 99, 1)) &&
    (c.boss === null || bosses.includes(c.boss)) &&
    count(c.farm, 999999999) &&
    keys.includes(c.farmAt) &&
    count(c.charges, 14, 4) &&
    count(c.potency, 12) &&
    count(c.seeds, 99) &&
    count(c.tears, 99) &&
    Array.isArray(c.pickups) &&
    c.pickups.length <= stops.length &&
    new Set(c.pickups).size === c.pickups.length &&
    c.pickups.every((id) => stops.some((s) => s.id === id))
  )
}
export const seedCost = (charges: number) => (charges >= 14 ? 0 : Math.floor((charges - 4) / 2) + 1)
export function upgradeFlask(f: { seeds: number; tears: number; charges: number; potency: number }) {
  let { seeds, tears, charges, potency } = f
  while (charges < 14 && seeds >= seedCost(charges)) {
    seeds -= seedCost(charges)
    charges++
  }
  const upgrades = Math.min(12 - potency, tears)
  return { seeds, tears: tears - upgrades, charges, potency: potency + upgrades }
}
// Index 0 belongs to the starting snapshot. A later index marks the end of a route step.
export function flaskWindows(history: readonly RecordState[]) {
  return stops.map((s) => ({
    ...s,
    index: history.findIndex((state) => engine.value(state, s.anchor) === true),
  }))
}
export function schedule(history: readonly RecordState[], c: Campaign) {
  const at = (k: Key) => history.findIndex((s) => engine.value(s, k) === true)
  const pickups = flaskWindows(history).filter((s) => c.pickups.includes(s.id))
  const cash = Object.entries(rewards).map(([k, runes]) => ({
    index: at(k as Key),
    runes,
    name: steps[k as Key].name,
  }))
  let flask = upgradeFlask(c)
  return history.map((_, i) => {
    const boss = c.income && i > 0 ? cash.find((x) => x.index === i) : undefined
    const farm = i > 0 && at(c.farmAt) === i ? c.farm : 0
    const picked = pickups.filter((s) => i > 0 && s.index === i)
    for (const stop of picked)
      flask = upgradeFlask({ ...flask, [stop.kind]: flask[stop.kind] + stop.qty })
    return { boss, farm, flask, picked }
  })
}
