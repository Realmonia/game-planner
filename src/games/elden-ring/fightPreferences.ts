// Curated encounter tags, keyed by progress or supply ID. Unknowns are neutral.
// Only count overlapping enemies, never successive phases or friendly summons.
// Sources and grouping decisions are documented in docs/roadmap.md (P4.9).
export const formations = new Map<string, string>()
function tag(description: string, ids: string[]) {
  for (const id of ids) formations.set(id, description)
}
tag('多名敌人同场', [
  'duo',
  'roots',
  'coastChiefs',
  'crystalPair',
  'doublePumpkin',
  'noxPair',
  'rotPair',
  'putridCrystals',
  'dragonBeasts',
  'redLions',
  'redDuo',
  'perfumers',
  'treePair',
  'tricia',
  'seetheKin',
  'virgins',
  'fellTwins',
  'snow-night',
  'auriza-knights',
  'minor-cat',
  'altus-tunnel',
  'aid-millicent',
  'vargram',
  'fringeScions',
])
tag('最后一波三人同场', ['champions'])
tag('有随从或召唤援军', [
  'queen',
  'niall',
  'oneil',
  'boatEast',
  'boatLake',
  'boatWyndham',
  'boatSol',
  'black-cat',
  'impaler',
  'auriza-cat',
  'catPriest',
  'leyndell-cat',
  'greyoll',
  'maggie',
  'garris',
])

// Group recognizable variants, not entire enemy classes. Two members of the
// same family in one fight cost nothing extra. A mixed duo can match either.
export const families = new Map<string, string[]>()
function family(name: string, ...ids: string[]) {
  for (const id of ids) families.set(id, [...(families.get(id) ?? []), name])
}
family('唤声船', 'boatEast', 'boatLake', 'boatWyndham', 'boatSol')
family(
  '黑夜骑兵',
  'bellum',
  'bridge',
  'limgrave-night',
  'weep-night',
  'lake-night',
  'caelid-night',
  'altus-night',
  'forbidden-night',
  'snow-night',
)
family('铃珠猎人', 'warmaster', 'vows', 'isolated', 'hermit', 'elemer')
family(
  '黄金树化身',
  'weep-avatar',
  'west-avatar',
  'east-avatar',
  'caelid-avatar',
  'dragon-avatar',
  'peak-avatar',
  'snow-avatar',
  'root-avatar',
  'cityAvatar',
)
family(
  '树灵',
  'storm-spirit',
  'fringefolk',
  'radahn-cat',
  'giant-cat',
  'gelmir-spirit',
  'outer-spirit',
  'capital-spirit',
  'rot-spirit',
  'halig-spirit',
)
family('归树看门犬', 'storm-cat', 'impaler', 'academy-cat', 'minor-cat', 'wyndhamCat')
family('墓地影子', 'tombsward', 'black-cat', 'caelid-cat')
family('红狼', 'wolf', 'manorWolf', 'moonWolf', 'nokronWolf', 'gelmir-wolf')
family('仿身泪滴', 'mimic', 'strayMimic')
family('熔岩土龙', 'veil', 'killed', 'magma', 'prisonWyrm', 'theodorix')
family('飞龙', 'agheel', 'greyll', 'ekzykes', 'borealis')
family('辉石龙', 'smarag', 'adulaFirst', 'adula')
family('古龙', 'lansseaxFirst', 'lansseax', 'skyDragon', 'roofDragon')
family('龙人士兵', 'river-dragon', 'nok-dragon', 'rot-dragon')
family('黑暗弃子', 'astel', 'yelough')
family('坠星兽', 'sellia-beast', 'altus-beast', 'fullBull')
family('死之鸟', 'birdHill', 'birdCastle', 'birdLake', 'birdOuter')
family('死之仪式鸟', 'riteLake', 'riteCaelid', 'ritePeak', 'riteSnow')
family('结晶人', 'bell1', 'crystalPair', 'putridCrystals', 'altus-tunnel')
family('挖石山妖', 'troll', 'old-altus')
family('神皮使徒', 'dominula', 'towerApostle', 'duo', 'godskinSpirits')
family('神皮贵族', 'bridgeNoble', 'noble', 'duo', 'godskinSpirits')
family(
  '熔炉骑士',
  'crucibleGaol',
  'rampartKnight',
  'redDuo',
  'auriza-knights',
  'tanithKnight',
  'aqueductShield',
  'aqueductTree',
  'siluria',
)
family(
  '黑刀刺客',
  'death-cat',
  'black-assassin',
  'sageKnife',
  'saintKnife',
  'bedKnife',
  'ordinaBlade',
  'alecto',
)
family('石像鬼', 'roots', 'outerGargoyle', 'cityGargoyle', 'blackKindred', 'roldKindred')
family('野兽人', 'groveBeast', 'dragonBeasts')
family('南瓜头士兵', 'pumpkin', 'doublePumpkin')
family('接肢贵族', 'chapelScion', 'fringeScions', 'stormScion', 'lakeScion', 'gelmirScion')
family('狮子守卫', 'stormLion', 'gaelLion', 'swampLion', 'windLion', 'redLions')
family('亚人女王', 'demiQueen', 'gilika', 'margot', 'maggie')
family('猎犬骑士', 'darriwil', 'lakeHound', 'selliaHound', 'shadowHound')
family('尊腐骑士', 'waterKnight', 'rotPair')
family('墓地斗士', 'murkwater', 'auriza-cat', 'snow-cat', 'caveDuelist')
family('卢恩熊', 'caveBear', 'rootBear')
family('蚯蚓脸', 'wormface', 'skyWorm')
family('萨米尔古英雄', 'weep-zamor', 'sainted', 'zamorGiant')
family('大树守卫', 'treeSentinel', 'treePair')
family('龙装大树守卫', 'sentinel', 'skySentinel')
family('罗蕾塔', 'loretta', 'tree-knight')
family('祖灵', 'ancestor', 'regal')
family('接肢', 'godrick', 'godefroy')
family('恶兆妖鬼', 'iron', 'margitEcho')
family('蒙格', 'omen', 'blood-lord')
family('安娜塔西亚', 'anastasia-church', 'anastasia-shack', 'anastasia-snow')
family('米丽安', 'miriam', 'miriamInverted')
