import { dragons } from './supplement.ts'
import { steps, type Key } from './progress.ts'
import { lockCost, type Purchase } from './resources.ts'

type Claim = { start?: boolean; source?: Purchase & { id: string }; slot?: string }
type Stock = [string, number, Key?]
// Stock is a planning suggestion. Use a gate only after the player has
// passed it. Each shop or fixed pickup is counted at most once in a run.
const stock: Record<string, Stock[]> = {
  石剑钥匙: [
    ['龙息废墟老鼠旁', 1],
    ['风暴山丘破屋木阶', 1],
    ['圆桌孪生老妪', 3, 'hold'],
    ['帕奇商店', 1, 'patchesShop'],
    ['献祭大桥弩车后', 1],
    ['啜泣半岛东侧商人', 1],
    ['啜泣半岛西侧隐居商人', 3],
    ['史东薇尔城城墙塔屋顶', 1, 'iron'],
    ['接肢贵族上方木台', 1, 'iron'],
    ['学院南门内的隐居商人', 3, 'academyKey'],
    ['讨论室外庭院', 1, 'wolf'],
    ['湖区癫火村西墙', 1],
    ['学院南门东面小岛', 1],
    ['盖利德南部商人', 1],
    ['瑟利亚屋顶拱门', 1],
    ['法洛斯要塞西侧', 1],
    ['亚坛高原商人', 3, 'altus'],
    ['贤者洞窟宝箱', 1, 'altus'],
    ['格密尔火山商人', 1, 'altus'],
    ['飘尸臭小屋西侧断桥', 1, 'altus'],
    ['雪山东侧离群商人', 3, 'rold'],
    ['监视者要塞外', 1, 'rold'],
    ['希芙拉河弃置商人', 3, 'siofraWell'],
    ['诺克隆恩导水桥旁断崖', 1, 'mimic'],
    ['圣树树冠南侧树枝', 1, 'ordina'],
    ['圣树树冠东侧树枝', 1, 'ordina'],
    ['龙教堂后方东侧平台', 1, 'duo'],
  ],
  魔石剑钥匙: [
    ['四钟楼最高处宝箱', 1],
    ['瑟利亚封印宝箱', 1, 'selliaSeal'],
    ['学院讨论室后屋顶', 1, 'wolf'],
  ],
  星光碎片: [
    ['风暴山丘破屋南侧星盘', 1],
    ['亚基尔湖南侧崖顶星盘', 1],
    ['奥利缇斯魔法师塔东侧星盘', 1],
    ['湖区大道监视塔东北星盘', 1],
    ['盖尔要塞和盖利德驿站之间的西侧悬崖', 1],
    ['腐败病教堂东北星盘', 1],
    ['野兽神殿东南星盘', 1],
    ['日荫城背后星盘', 1, 'altus'],
  ],
  星星泪滴: [
    ['学院正门向南的猎犬骑士身后', 1, 'academyKey'],
    ['卡利亚城寨毕迪商店', 1, 'pidiaShop'],
    ['安瑟尔河隐居商人', 1, 'ainselWell'],
  ],
}
export const imbuedSources = stock.魔石剑钥匙.flatMap(([, , gate]) => (gate ? [gate] : []))
export const imbuedDoor = (k: Key) => lockCost(k)?.type === '魔石剑钥匙'
// 无法确定每把钥匙来自哪个宝箱。先为已开的门和随身钥匙各预留一个来源，
// 只把其余可达宝箱列为待核对的建议，避免为同一把钥匙绕路两次。
export function imbuedSupply(done: ReadonlySet<string>, held: number) {
  const open = stock.魔石剑钥匙.filter(([, , gate]) => !gate || done.has(gate))
  const spent = [...done].filter((id) => imbuedDoor(id as Key)).length
  const reserved = open.slice(0, held + spent)
  return { count: held + open.length - reserved.length, reserved }
}
// Two bell-less sites take ordinary remembrances only. Reserve the bell
// sites for shardbearers whenever possible.
const mausoleums: { place: string; bell: boolean; gate?: Key }[] = [
  { place: '湖区灵庙群北侧', bell: false },
  { place: '湖区灵庙群南侧', bell: false },
  { place: '啜泣半岛第四教堂东南', bell: true },
  { place: '湖区雷亚卢卡利亚东门下方', bell: true },
  { place: '深根底层', bell: true, gate: 'deepAccess' },
  { place: '索尔城外', bell: true, gate: 'rold' },
  { place: '化圣雪原离教废屋附近', bell: true, gate: 'secret' },
]
const shardbearers = new Set<Key>([
  'enia-godrick',
  'enia-queen',
  'enia-radahn',
  'enia-rykard',
  'enia-morgott',
  'enia-malenia',
  'enia-blood-lord',
])
const multiple: Partial<Record<Key, number>> = { greyoll: 5, adula: 3, theodorix: 3 }
export const dragonIncome = new Map<Key, number>(dragons.map((k) => [k, multiple[k] ?? 1]))
export function heartsNeeded(claims: Claim[]) {
  return claims.reduce(
    (n, { source: s, start }) => n + (!start && s?.spend === 'heart' ? (s.amount ?? 0) : 0),
    0,
  )
}
export function heartsFrom(seq: Key[]) {
  return [...new Set(seq)].reduce((n, k) => n + (dragonIncome.get(k) ?? 0), 0)
}
// Calculate the earliest paid pickup for each prayer in route order.
// An earlier altar unlock never pays for a prayer with a later dragon.
type StartingSupplies = { done: ReadonlySet<string>; available: Record<string, number> }
export function heartDates(seq: Key[], claims: Claim[], by?: Key, initial?: StartingSupplies) {
  const deadline = by ? seq.indexOf(by) : -1
  const wants = claims
    .flatMap(({ start, source: s, slot }) => {
      if (start || s?.spend !== 'heart' || !s.gate) return []
      const gate = seq.indexOf(s.gate)
      return gate < 0 && !initial?.done.has(s.gate)
        ? []
        : [{ id: s.id, gate, amount: s.amount, deadline: slot ? deadline : -1 }]
    })
    .sort((a, b) => Number(b.deadline >= 0) - Number(a.deadline >= 0) || a.gate - b.gate)
  let used = 0
  const dates = new Map<string, number>()
  for (const w of wants) {
    if (!w.amount) continue
    used += w.amount
    let income = initial?.available.龙心脏 ?? 0
    if (income >= used) {
      dates.set(w.id, w.gate + 1)
      continue
    }
    const paid = seq.findIndex((k) => (income += dragonIncome.get(k) ?? 0) >= used)
    dates.set(w.id, paid < 0 ? -1 : Math.max(w.gate, paid) + 1)
  }
  return dates
}
export function planSupplies(claims: Claim[], visits: readonly string[], initial?: StartingSupplies) {
  const advice = new Map<string, string>(),
    problems = new Map<string, string>()
  const seen = new Set<string>(initial?.done),
    paid = new Set<string>(),
    used = new Map<string, number>()
  const paths = new Map<string, Purchase>(
    claims.flatMap(({ start, source: s }) => (s && !start ? [['gear-' + s.id, s] as const] : [])),
  )
  const memories = new Set<Key>(),
    assigned = new Set<string>()
  const left = { ...initial?.available }
  if (initial) {
    const { reserved } = imbuedSupply(initial.done, left.魔石剑钥匙 ?? 0)
    for (const [place, qty] of reserved) used.set(place, qty)
  }
  let hearts = left.龙心脏 ?? 0
  for (const key of initial?.done ?? []) {
    const lock = lockCost(key as Key)
    if (lock) paid.add(lock.id)
  }
  const note = (id: string, message: string) =>
    advice.set(id, [advice.get(id), message].filter(Boolean).join(' · '))
  function allocate(id: string, type: string, amount: number) {
    const held = Math.min(amount, left[type] ?? 0)
    if (held) {
      note(id, '从背包使用' + type + ' ×' + held)
      amount -= held
      left[type] -= held
      if (!amount) return
    }
    const suggestions = []
    for (const [place, max, gate] of stock[type]) {
      if (gate && !seen.has(gate)) continue
      const count = used.get(place) ?? 0
      if (count >= max) continue
      const qty = Math.min(amount, max - count)
      suggestions.push(place + ' ×' + qty)
      used.set(place, count + qty)
      amount -= qty
      if (!amount) break
    }
    if (suggestions.length)
      note(
        id,
        (initial ? '缺' + type + '，请核对此前是否取过' : '事先取' + type) +
          ' · ' +
          suggestions.join('、'),
      )
    if (amount) {
      const missing = stock[type].find(([, max, g]) => g && !seen.has(g) && max > 0)
      problems.set(
        id,
        type +
          '还有 ' +
          amount +
          ' 未安排来源' +
          (missing?.[2] ? '，先完成「' + steps[missing[2]].name + '」再去' + missing[0] : ''),
      )
    }
  }
  for (const id of visits) {
    if (seen.has(id)) continue
    const key = id as Key
    const source = paths.get(id)
    const lock = lockCost(key)
    if (lock && !paid.has(lock.id)) {
      paid.add(lock.id)
      allocate(id, lock.type, lock.amount!)
    }
    if (source?.spend === 'seal') allocate(id, '石剑钥匙', 1)
    if (key === 'dungPuppet') allocate(id, '星光碎片', 5)
    if (key === 'scheme' && !seen.has('dungPuppet')) {
      note(id, '先免费选壶男，再用 2 个星光碎片买指头女巫。反选需 3 个')
      allocate(id, '星光碎片', 2)
    }
    if (key === 'miriel' || key === 'sellenAbsolve' || key === 'ranniAbsolve')
      allocate(id, '星星泪滴', 1)
    if (source?.spend === 'remembrance' && source.gate) {
      const gate = source.gate
      if (!seen.has(gate)) problems.set(id, '追忆兑换早于' + steps[gate].name)
      else if (memories.has(gate)) {
        const bell = shardbearers.has(gate)
        const usable = mausoleums.filter((m) => !assigned.has(m.place) && (!bell || m.bell))
        const copy = usable.find((m) => !m.gate || seen.has(m.gate))
        if (copy) {
          assigned.add(copy.place)
          note(id, '兑换前去' + copy.place + '的' + (copy.bell ? '有钟' : '无钟') + '灵庙复制')
        } else {
          const later = usable[0]?.gate
          problems.set(
            id,
            later
              ? '复制缺口 · 先' + steps[later].name + '，再去' + usable[0].place + '的灵庙'
              : '本周目可用的' + (bell ? '有钟' : '') + '灵庙次数已用完',
          )
        }
      } else memories.add(gate)
    }
    if (source?.spend === 'heart') {
      if (!source.amount) problems.set(id, '龙心脏数量待核对')
      else {
        hearts -= source.amount
        if (hearts < 0) problems.set(id, '兑换前缺 ' + -hearts + ' 颗龙心脏，先补排产出龙心脏的战斗')
        else note(id, '按已排战斗计算，兑换后余 ' + hearts + ' 颗')
      }
    }
    const income = dragonIncome.get(key)
    if (income && claims.some((a) => !a.start && a.source?.spend === 'heart')) {
      hearts += income
      note(id, '战后取得龙心脏 ×' + income)
    }
    seen.add(id)
  }
  return { advice, problems }
}
