import { type Key, keys, routeBattles, rules, steps } from './progress.ts'
import { equipment, clothing, type Item } from './equipment.ts'

// Presentation metadata only. Selecting an outcome always resolves its normal
// progress gates. A branch has one endpoint, never a prescribed list of steps.
export const questOutcomes: Partial<Record<Key, string>> = {
  sword: '菈妮支线 · 暗月大剑',
  alexDuel: '亚历山大支线 · 天空城决斗',
  'aid-millicent': '米莉森支线 · 协助米莉森',
  'duel-millicent': '米莉森支线 · 挑战米莉森',
  gowryEnd: '格威支线 · 遗物',
  runeDusk: '菲雅支线 · 死王子的修复卢恩',
  runeOrder: '柯林与金面具支线 · 完美律法',
  runeCurse: '食粪者支线 · 忌讳诅咒',
  varre: '白面具梵雷支线 · 王朝入侵',
  endBlaidd: '布莱泽支线 · 菈妮塔外决战',
  iji: '伊吉支线 · 回访铁匠',
  throne: '涅斐丽支线 · 王座交接',
  gostocThrone: '葛托克支线 · 王座商店',
  edgar: '伊蕾娜与艾德格支线 · 复仇者',
  seal: '海妲支线 · 癫火圣印记',
  beautiful: '柏克支线 · 接纳自己',
  rebirth: '柏克支线 · 重生',
  apostate: '勒缇娜支线 · 离教废屋',
  sellenFinal: '瑟濂与杰廉支线 · 协助瑟濂',
  'aid-jerren': '瑟濂与杰廉支线 · 协助杰廉',
  charm: '塞尔维斯支线 · 魔力对蝎',
  jarBairn: '小壶支线 · 继承遗物',
  jarFarewell: '狄亚罗斯支线 · 壶村遗物',
  ryaLeave: '菈雅支线 · 留信离开',
  ryaForget: '菈雅支线 · 遗忘',
  ryaKill: '菈雅支线 · 提前了结',
  juno: '火山官邸支线 · 完成三次委托',
  tanithKnight: '塔妮丝支线 · 骑士入侵',
  bernahlReward: '贝纳尔支线 · 王城委托',
  patchesReturn: '帕奇支线 · 重返蒙流洞窟',
  yuraLast: '尤拉支线 · 第二教堂',
  roderika: '罗德莉卡与修古支线 · 调灵',
  rogierDeath: '罗杰尔支线 · 圆桌回访',
  thopsReturn: '托普斯支线 · 学院重逢',
  dBrother: 'D 与弟弟支线 · 死王子宝座',
  gurranq: '古兰格支线 · 九个死根',
  blackguardEnd: '黑卫兵支线 · 遗物',
  'great-jar': '大壶支线 · 骑士挑战',
}

// Quest inventory outside the wearable/spell catalog.
export const questItems: Partial<Record<Key, string>> = {
  left: '迪可达斯符节（左）',
  right: '迪可达斯符节（右）',
  rold: '洛德符节',
  amber: '琥珀星光',
  knife: '猎杀指头刀',
  academyKey: '学院辉石钥匙',
  ring: '暗月戒指',
  cursemark: '死亡咒痕',
  runeDusk: '死王子的修复卢恩',
  runeOrder: '完美律法的修复卢恩',
  gaol: '下水道监牢钥匙',
  runeCurse: '忌讳诅咒的修复卢恩',
  needle: '米凯拉的针',
  albus: '圣树秘密符节（右）',
  solHalf: '圣树秘密符节（左）',
  secret: '圣树秘密符节',
  hawk: '风暴鹰古王',
  prattle: '唤声泥颅「你长得很好看」',
  blaidPotion: '塞尔维斯的药水',
  academyScroll: '学院卷轴',
  conspectus: '教室卷轴',
  royalScroll: '王室卷轴',
  monk: '火焰习武修士祷告书',
  giantBook: '巨人祷告书',
  godskin: '神皮祷告书',
  fingers: '双指祷告书',
  assassinBook: '刺客祷告书',
  law: '黄金律法原本',
  ancient: '古龙祷告书',
  cult: '龙信仰祷告书',
  medal: '纯血骑士勋章',
  grapesCastle: '夏玻利利葡萄 · 史东薇尔',
  grapesRuins: '夏玻利利葡萄 · 净化废墟',
  secondKey: '学院辉石钥匙 · 第二把',
  guestKey: '客房钥匙',
  ryaNecklace: '菈雅的项链',
  ryaAmnion: '蛇的羊膜',
}
const enemies: Partial<Record<Key, string>> = {
  veil: '盖尔坑道熔岩土龙',
  alexEarly: '亚历山大（提前击杀）',
  earlyProsthesis: '米莉森（风车村提前击杀）',
  cult: '王城骑士（画家的破屋以南）',
  capitalDuel: '王城竞技场斗士',
  tragoth: '大角忒拉格斯（入侵）',
  patchesMercy: '帕奇（战至求饶）',
  ryaKill: '菈雅（提前击杀）',
}
export const battleName = (k: Key) => enemies[k] ?? steps[k].name.replace(/^击败/, '')
// Reviewed against the base game trophy checklist. Group membership is game data.
export const achievementBosses: Key[] = [
  'iron',
  'godrick',
  'wolf',
  'queen',
  'morne',
  'loretta',
  'radahn',
  'mimic',
  'shade',
  'morgott',
  'killed',
  'giant',
  'niall',
  'rykard',
  'astel',
  'duo',
  'noble',
  'ancestor',
  'maliketh',
  'blood-lord',
  'loux',
  'roots',
  'tree-knight',
  'elemer',
  'nok-dragon',
  'regal',
  'malenia',
  'omen',
  'placidusax',
  'lichdragon',
]
export const objectives = {
  剧情: Object.keys(questOutcomes) as Key[],
  结局: keys.filter((k) => rules[k].terminal),
  战斗: routeBattles,
  关键物品: Object.keys(questItems) as Key[],
}
export const itemCategory = (i: Item) =>
  clothing.includes(i.kind)
    ? '防具'
    : ((
        { weapon: '武器', shield: '盾牌', charm: '护符', ash: '战灰', spell: '法术' } as Record<
          string,
          string
        >
      )[i.kind] ?? i.group)
export const itemCategories = [...new Set(equipment.map(itemCategory))]
export const shortcuts: Partial<Record<Key, string>> = {
  veil: '名刀月隐',
  sword: '菈妮支线',
  mend: '通关',
  charm: '魔力对蝎',
  radahn: '碎星',
  bolt: '古兰桑克斯的雷电',
}

export { nightGate } from './progress.ts'
export const defaultMilestones = new Set<string>([
  ...keys.filter((k) => rules[k].oneOf || rules[k].terminal || rules[k].defer),
  ...keys.flatMap((k) => (rules[k].terminal ? (rules[k].needs ?? []) : [])),
  ...keys.flatMap((k) => (rules[k].count && rules[k].via ? rules[k].count!.of : [])),
  ...Object.keys(shortcuts),
])
