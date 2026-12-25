import { equipment, weaponStats, type Item } from '../games/elden-ring/equipment.ts'
import { gripNeeds, itemArm } from '../planning/arsenal.ts'
import type { Inventory } from './inventory.ts'

// 玩法只限定核心装备。属性门槛、战灰适配和持有情况沿用原目录，护符仅从已有物品中推荐。
const groups = (...names: string[]) => equipment.filter((t) => names.includes(t.group))
const named = (...names: string[]) => names.flatMap((name) => equipment.filter((t) => t.name === name))
const singles = (list: Item[]) => list.map((t) => [t])
function pairs(first: Item[], second: Item[], fits = (_a: Item, _b: Item) => true) {
  return first.flatMap((a) => second.filter((b) => fits(a, b)).map((b) => [a, b]))
}
const blades = groups('刀', '直剑', '大剑', '曲剑')
const katana = groups('刀')
const staff = groups('法杖')
const seals = groups('圣印记')
const spellCharms = named('魔法师块护符', '魔法师球护符')
const prayerCharms = named('群聚信徒的立誓布', '信徒的立誓布')
const skillCharms = named('卡利亚徽章')
const styles = [
  {
    title: '出血近战',
    tip: '找空隙连续命中，累积出血。遇到免疫出血的敌人时换其他武器。',
    kits: singles(named('尸山血海', '逆刺', '艾琉诺拉的双头刀', '打刀', '猎犬长牙', '钩爪', '晨星锤')),
    charms: named('鲜血君王的欢愉'),
  },
  {
    title: '双刀连击',
    tip: '左右手各持一把刀，用双刀连击。这里只搭配两种不同的刀。',
    kits: pairs(katana, katana, (a, b) => a.id < b.id),
    charms: named('腐败翼剑徽章', '带翼剑徽章'),
  },
  {
    title: '直剑与盾',
    tip: '右手持直剑，左手持中盾或大盾。挡下攻击后用重攻击反击。',
    kits: pairs(groups('直剑'), groups('中盾', '大盾')),
    charms: named('曲剑护符'),
  },
  {
    title: '双手重武器',
    tip: '双手共持一件重武器，抓住敌人收招的空隙蓄力重击。力气需求已按双手共持计算。',
    kits: singles(groups('特大剑', '大槌', '大斧', '特大武器').filter((t) => t.name !== '碎星大剑')),
    charms: named('斧护符'),
    twoHand: true,
  },
  {
    title: '寒冷战灰',
    tip: '在赐福处为这把武器装上对应战灰，选择战灰自带的寒冷质变。',
    kits: pairs(
      equipment.filter((t) => t.kind === 'weapon' && t.allow),
      groups('寒冷'),
      (a, b) => !!a.allow?.includes(b.id),
    ),
    charms: skillCharms,
  },
  {
    title: '智力近战',
    tip: '用有智力要求的刀剑近战。留些专注值施放武器战技。',
    kits: singles(blades.filter((t) => (t.req?.[2] ?? 0) > 0)),
    charms: skillCharms,
  },
  {
    title: '信仰近战',
    tip: '用有信仰要求的刀剑近战，配合武器战技。',
    kits: singles(blades.filter((t) => (t.req?.[3] ?? 0) > 0)),
    charms: skillCharms,
  },
  {
    title: '远程魔法',
    tip: '在赐福处记忆魔法，持法杖与敌人拉开距离施放。',
    kits: pairs(
      staff,
      named(
        '辉石魔砾',
        '辉石大魔砾',
        '辉石迅魔砾',
        '辉石彗星',
        '帚星',
        '岩石球',
        '黑夜彗星',
        '罗蕾塔的大弓',
        '辉石冰块',
      ),
    ),
    charms: spellCharms,
  },
  {
    title: '近战魔法',
    tip: '在赐福处记忆魔法。持法杖靠近敌人，施放近战魔法。',
    kits: pairs(staff, named('卡利亚迅剑', '卡利亚大剑', '卡利亚贯刺', '亚杜拉的月光剑', '海摩大槌')),
    charms: spellCharms,
  },
  {
    title: '雷电祷告',
    tip: '在赐福处记忆祷告，用圣印记施放。看准敌人的停顿再出手。',
    kits: pairs(seals, named('雷电枪', '古龙雷击', '雷击', '冰雷枪', '精准雷击', '古龙雷枪')),
    charms: prayerCharms,
  },
  {
    title: '火焰祷告',
    tip: '在赐福处记忆祷告，用圣印记施放。根据祷告范围调整距离。',
    kits: pairs(seals, named('燃火', '投火', '黑焰', '横扫黑焰', '火焰啊!')),
    charms: prayerCharms,
  },
  {
    title: '龙飨吐息',
    tip: '在赐福处记忆吐息祷告。用圣印记施放，注意起手时间和专注值消耗。',
    kits: pairs(
      seals,
      named(
        '龙焰',
        '龙冰',
        '辉石吐息',
        '腐败吐息',
        '亚基尔的火焰',
        '艾格基斯的腐败',
        '玻列琉斯的冰雾',
        '史玛拉格的辉石',
      ),
    ),
    charms: prayerCharms,
  },
]
export const buildStyles = styles.map((s) => s.title)

function redistribute(current: number[], needs: number[], allow: boolean) {
  const target = current.map((n, i) => Math.max(n, needs[i]))
  const points = target.reduce((sum, n, i) => sum + n - current[i], 0)
  if (points && !allow) return
  if (points) {
    // 出身未知。保持生命力、集中力、耐力，只调动其余属性中超过 20 点和持握需求的部分。
    const donors = current
      .map((n, i) => ({ i, spare: n - Math.max(20, needs[i]) }))
      .filter((d) => d.spare > 0)
      .sort((a, b) => Number(!!needs[a.i]) - Number(!!needs[b.i]) || b.spare - a.spare)
    let rest = points
    for (const { i, spare } of donors) {
      const give = Math.min(spare, rest)
      rest -= give
      target[i] -= give
      if (!rest) break
    }
    if (rest) return
  }
  const changes = target.flatMap((n, i) =>
    n === current[i] ? [] : [{ name: weaponStats[i], from: current[i], to: n }],
  )
  return { changes, points }
}

type Options = { respec?: boolean; ownedOnly?: boolean; style?: string; query?: string }
export function suggestBuilds(
  inventory: Inventory,
  stats: number[],
  blocked: ReadonlySet<string>,
  options: Options = {},
) {
  const { gear } = inventory
  const current = stats.slice(3)
  const term = options.query?.trim().toLowerCase()
  function candidate(style: (typeof styles)[number], items: Item[]) {
    if (term && !items.some((t) => (t.name + ' ' + t.en).toLowerCase().includes(term))) return
    const missing = items.filter((t) => !gear.has(t.id)).map((t) => t.id)
    if ((options.ownedOnly && missing.length) || missing.some((id) => blocked.has(id))) return
    const needs = style.twoHand
      ? gripNeeds(itemArm(items[0]), true)
      : weaponStats.map((_, i) => Math.max(...items.map((t) => t.req?.[i] ?? 0)))
    const cost = redistribute(current, needs, !!options.respec)
    if (!cost) return
    const upgraded = items.reduce(
      (sum, t) => sum + (t.mat ? (gear.get(t.id)?.level ?? 0) / t.mat : 0),
      0,
    )
    return {
      title: style.title,
      tip: style.tip,
      items,
      missing,
      needs,
      ...cost,
      upgraded,
      charm: style.charms.find((t) => gear.has(t.id)),
    }
  }
  type Build = NonNullable<ReturnType<typeof candidate>>
  const compare = (a: Build, b: Build) =>
    a.missing.length - b.missing.length || a.points - b.points || b.upgraded - a.upgraded
  return styles
    .filter((s) => !options.style || options.style === s.title)
    .flatMap((style) => {
      const kits = style.kits.map((items) => candidate(style, items)).filter((b): b is Build => !!b)
      return kits.sort(compare).slice(0, options.style ? 8 : 1)
    })
    .sort(compare)
}
