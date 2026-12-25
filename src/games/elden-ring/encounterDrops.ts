import type { Row } from './field.ts'
import type { Site } from './sources.ts'

// See docs/p3/encounters.md for sources and the limits of each route.
// Descriptions distinguish guaranteed loot from a follow-up pickup or quest flag.
type Drop = Pick<
  Site,
  | 'kind'
  | 'goldenSeeds'
  | 'rewards'
  | 'closes'
  | 'beforeBoss'
  | 'alsoRequires'
  | 'otherGates'
  | 'incompatible'
>
export const knownDrops = new Map<string, Drop>([
  ['troll', { rewards: ['咆哮链坠'] }],
  ['death-cat', { rewards: ['染红凶刀', '宝箱取死根'] }],
  ['black-cat', { rewards: ['双贤魔法师的骨灰', '宝箱取死根'] }],
  ['black-assassin', { rewards: ['染蓝凶刀', '黑刀烙印'] }],
  ['altus-tunnel', { rewards: ['失色石矿工的铃珠【2】'] }],
  ['old-altus', { rewards: ['巨型棍棒'] }],
  ['onyx', { rewards: ['黑王大剑'] }],
  ['auriza-knights', { rewards: ['奥陶琵斯大剑', '熔炉斧形套装'] }],
  ['auriza-cat', { rewards: ['特攻先锋群的骨灰'] }],
  ['sainted', { rewards: ['古龙骑士克里斯托福'] }],
  ['gelmir-wolf', { rewards: ['猎犬骑士弗罗', '宝箱取死根'] }],
  ['leyndell-cat', { rewards: ['鲜血君王的欢愉'] }],
  ['yelough', { rewards: ['艾丝缇陨石'] }],
  ['snow-cat', { rewards: ['腐败守墓斗篷', '大朵墓地铃兰'] }],
  ['murkwater', { rewards: ['失乡骑士英格威尔的骨灰'] }],
  ['storm-cat', { rewards: ['权贵魔法师的骨灰'] }],
  ['morne-tunnel', { rewards: ['锈蚀船锚'] }],
  ['impaler', { rewards: ['亚人集团的骨灰'] }],
  ['tombsward', { rewards: ['无头骑士露缇尔'] }],
  ['road-cat', { rewards: ['辉石魔法师的骨灰'] }],
  ['academy-cat', { rewards: ['凯丹佣兵的骨灰'] }],
  ['caelid-cat', { rewards: ['腐败眷属的骨灰'] }],
  ['minor-cat', { rewards: ['南瓜头士兵的骨灰'] }],
  ['okina', { kind: '入侵', rewards: ['尸山血海', '老翁面具'] }],
  ['fringefolk', { kind: '树灵', goldenSeeds: 1, rewards: ['黄金种子', '失乡骑士奥雷格'] }],
  ['radahn-cat', { kind: '树灵', goldenSeeds: 1, rewards: ['黄金种子', '红狮子骑士奥加'] }],
  [
    'giant-cat',
    { kind: '树灵', goldenSeeds: 1, rewards: ['黄金种子', '铃兰采摘工的铃珠【2】', '宝箱取死根'] },
  ],
  ['oneil', { kind: '野外', rewards: ['纯净金针', '老将的军旗'] }],
])
export const encountersWithDrops: Row[] = []
function add(
  kind: NonNullable<Site['kind']>,
  row: Row,
  rewards: string[],
  window: Omit<Drop, 'kind' | 'rewards'> = {},
) {
  encountersWithDrops.push(row)
  knownDrops.set(row[0], { kind, rewards, ...window })
}

add('入侵', ['nerijus', 'start', '血指涅利乌斯', '从亚基尔湖沿河向北，到蒙流洞窟外。'], ['逆刺'])
add(
  '入侵',
  ['henricus', 'start', '判律者亨利克斯', '加入火山官邸前到宁姆格福斗技场门外。'],
  ['大槌护符'],
  { closes: 'guestKey' },
)
add('入侵', ['alberich', 'start', '发狂之舌阿尔佩利希', '解锁圆桌厅堂后，从露台跳下。'], ['嘲弄者舌头'])
add(
  '入侵',
  ['ensha', 'lake', '王骸恩夏', '在白金村取得圣树秘密符节右半后回圆桌厅堂，战后去原站位拾取套装。'],
  ['攀附手骨', '王骸套装'],
)
add(
  '入侵',
  [
    'edgar',
    'lake',
    '复仇者艾德格',
    '走摩恩城父女支线，交信、击败狮子混种并回访伊蕾娜，前往湖西复仇者的破屋。',
    undefined,
    undefined,
    'morne',
  ],
  ['失乡骑士戟 +8', '夏玻利利葡萄'],
)
add(
  '入侵',
  ['vyke', 'lake', '灼烧指痕维克', '湖东北癫火村上方，前往镇静教堂。'],
  ['维克的战矛', '指痕葡萄'],
)
add(
  '入侵',
  ['anastasia-church', 'caelid', '安娜塔西亚·教堂', '宁姆格福与盖利德交界，熏火教堂外。'],
  ['圣对蝎'],
)
add(
  '入侵',
  ['anastasia-shack', 'gelmir', '安娜塔西亚·破屋', '格密尔火山，飘尸臭的破屋附近。', 'altus'],
  ['肢解菜刀'],
)
add(
  '入侵',
  [
    'anastasia-snow',
    'snow',
    '安娜塔西亚·雪原',
    '取齐秘密符节，前往化圣雪原深处结冰河道。强化石在补给支线确认领取。',
    'rold',
    undefined,
    'niall',
  ],
  ['古龙岩失色锻造石'],
)
add('入侵', ['ghiza', 'manor', '拷问官基萨', '火山官邸大厅上楼，到餐厅尽头。', 'altus'], ['基萨的刺轮'])
add(
  '入侵',
  ['eleonora', 'altus', '纯紫血指艾琉诺拉', '玛莉卡第二教堂，若在推进尤拉支线先与他对话。', 'altus'],
  ['艾琉诺拉的双头刀', '净血结晶露滴'],
)
add(
  '入侵',
  [
    'dung-eater',
    'altus',
    '食粪者',
    '先向圆桌食粪者出示温床的诅咒，在王城地底放人，读留言后到城外水塘。',
    'capital',
  ],
  ['灭洛斯剑'],
)
add(
  '入侵',
  [
    'sanguine',
    'snow',
    '鲜血贵族',
    '化圣雪原西部，通往蒙格温王朝的传送门附近。',
    'rold',
    undefined,
    'niall',
  ],
  ['鲜血贵族套装'],
)
add(
  '入侵',
  [
    'white-mask',
    'mohg',
    '无名白面具',
    '按梵雷路线进入血池，找乌鸦附近掉套装的那名入侵者，须在击败鲜血君王蒙格前完成。',
    'altus',
    undefined,
    'dynasty',
  ],
  ['白面具', '战场医师套装'],
  { beforeBoss: 'blood-lord' },
)
add(
  '入侵',
  [
    'bernahl',
    'farum',
    '叛律者贝纳尔',
    '天空城大桥侧边，背向黑剑下楼过梯至宝箱前，需贝纳尔仍存活。',
    'duo',
  ],
  ['吞世权杖', '亵渎兽爪', '聚兽套装'],
)

add(
  '红符',
  [
    'ravenmount',
    'academy',
    '鸦山的杀手',
    '学院正门口，从北面封印旁走上断桥，触摸尤拉的红符协战。需尤拉支线仍可推进。',
    'academyKey',
  ],
  ['战灰：潜雾猛禽'],
)
add(
  '红符',
  [
    'great-jar',
    'dragon',
    '大壶骑士三连战',
    '从希芙拉河下游用石剑钥匙乘升降机，到大壶前连续挑战三个红符，战后对话。',
  ],
  ['大壶众武护符'],
)
add(
  '红符',
  [
    'istvan',
    'start',
    '古老骑士伊修托邦',
    '加入火山官邸，按第一封信前往风暴山丘北侧。委托需在击败拉卡德前完成。',
    'altus',
  ],
  ['鳞片套装'],
  { beforeBoss: 'rykard' },
)
add(
  '红符',
  [
    'rileigh',
    'altus',
    '黄昏将尽莱利',
    '回火山官邸领取第二封信，在亚坛高原西部峡谷触摸红符。需拉卡德仍在。',
    'altus',
    undefined,
    'istvan',
  ],
  ['克雷普的小瓶子'],
  { beforeBoss: 'rykard' },
)
add(
  '红符',
  [
    'juno',
    'peak',
    '血言骑士尤诺',
    '回官邸领红色委托信，前往巨人山顶离群独行者的破屋。需拉卡德仍在。',
    'rold',
    undefined,
    'rileigh',
  ],
  ['霍斯劳花瓣鞭', '霍斯劳套装'],
  { beforeBoss: 'rykard' },
)
add(
  '红符',
  [
    'vargram',
    'city',
    '白狼战鬼与威廉',
    '接贝纳尔的委托，在王城城寨一楼协战，须早于灰城和击败拉卡德。',
    'capital',
    undefined,
    'rileigh',
  ],
  ['战鬼套装', '回访贝纳尔领取格密尔之怒'],
  { closes: 'maliketh', beforeBoss: 'rykard' },
)
add(
  '红符',
  [
    'tragoth',
    'altus',
    '大角忒拉格斯',
    '完成官邸第一封信，并从帕奇接委托。前往土龙马卡尔战场触摸红符，需拉卡德仍在。',
    'killed',
    undefined,
    'istvan',
  ],
  ['大山羊套装'],
  { beforeBoss: 'rykard' },
)
add(
  '红符',
  [
    'varre',
    'mohg',
    '白面具梵雷',
    '梵雷仍在时，于王朝灵庙中段附近触摸红符，胜利后回原处对话并搜身。',
    'altus',
    undefined,
    'dynasty',
  ],
  ['梵雷的花束'],
)

add(
  '化身',
  ['weep-avatar', 'weep', '半岛黄金树化身', '啜泣半岛西部小黄金树下。'],
  ['珍珠泡状露滴', '涌红结晶露滴'],
)
add(
  '化身',
  ['west-avatar', 'lake', '湖西黄金树化身', '湖西复仇者的破屋以北，小黄金树下。'],
  ['蓝结晶露滴', '爆裂结晶露滴'],
)
add(
  '化身',
  ['east-avatar', 'lake', '湖东黄金树化身', '湖东北小黄金树下，靠近黑刀地下墓地。'],
  ['带魔力破露滴', '带雷破露滴', '带圣破露滴'],
)
add(
  '化身',
  ['caelid-avatar', 'caelid', '盖利德腐败化身', '熏火教堂以东，盖利德西北小黄金树下。'],
  ['带火破露滴', '涌绿结晶露滴'],
)
add(
  '化身',
  ['dragon-avatar', 'dragon', '龙墓腐败化身', '法洛斯要塞东北方小黄金树下。'],
  ['珍珠硬露滴', '岩刺破露滴'],
)
add(
  '化身',
  ['peak-avatar', 'peak', '雪山黄金树化身', '巨人山顶，结冰湖西南侧小黄金树下。', 'rold'],
  ['蓝结晶露滴', '红泡状露滴'],
)
add(
  '化身',
  [
    'snow-avatar',
    'snow',
    '雪原腐败化身',
    '取齐秘密符节，仪典镇以东小黄金树下。',
    'rold',
    undefined,
    'niall',
  ],
  ['连刺破露滴', '爆裂结晶露滴'],
)
add(
  '化身',
  [
    'root-avatar',
    'root',
    '深根黄金树化身',
    '乘棺材到达深根底层，在大瀑布顶端附近。',
    'mimic',
    undefined,
    'roots',
  ],
  ['化身仪式杖'],
)
add(
  '野外',
  ['wormface', 'altus', '蚯蚓脸', '亚坛高原森林内，小黄金树下。', 'altus'],
  ['漫红结晶露滴', '斑斓硬露滴'],
)
add(
  '树灵',
  ['gelmir-spirit', 'gelmir', '格密尔溃烂树灵', '移送罪人之路旁，烧焦的小黄金树下。', 'altus'],
  ['蓝秘密露滴', '铅化硬露滴'],
)
add(
  '树灵',
  [
    'storm-spirit',
    'storm',
    '史东薇尔树灵',
    '从升降机旁房间一带下到城底，前往巨大面孔前。',
    undefined,
    undefined,
    'iron',
  ],
  ['黄金种子'],
  { goldenSeeds: 1 },
)
add(
  '树灵',
  ['outer-spirit', 'altus', '城外幻影树树灵', '从城外幻影树赐福沿西南方道路靠近营地。', 'altus'],
  ['黄金种子'],
  { goldenSeeds: 1 },
)
add(
  '树灵',
  ['capital-spirit', 'city', '王城溃烂树灵', '王城下层，通往下水道的空地，灰城前完成。', 'capital'],
  ['黄金种子'],
  { goldenSeeds: 1, closes: 'maliketh' },
)
add(
  '树灵',
  ['rot-spirit', 'rot', '腐败湖腐败树灵', '大回廊下层沿腐败河逆流到瀑布下。', 'lakeRot'],
  ['黄金种子'],
  { goldenSeeds: 1 },
)
add(
  '树灵',
  [
    'halig-spirit',
    'halig',
    '圣树腐败树灵',
    '排水通道旁腐败池。米莉森支线推进到此才会出现协助或敌对标记，金针需另选协助并回访。',
    'rold',
    undefined,
    'tree-knight',
  ],
  ['黄金种子', '米莉森支线分歧条件'],
  { goldenSeeds: 1 },
)

add(
  '野外',
  [
    'rykard',
    'manor',
    '亵渎君王拉卡德',
    '按牢镇路线，击败神皮贵族后乘升降梯，沿熔岩区经传送门到谒见之路。官邸委托需提前完成。',
    'altus',
    undefined,
    'noble',
  ],
  ['亵渎君王的追忆', '拉卡德的大卢恩'],
)
add(
  '野外',
  [
    'dominula',
    'altus',
    '风车村神皮使徒',
    '风车村多明努拉最高处，战后可在风车村高台回访已装义手的米莉森。',
    'altus',
  ],
  ['神皮剥制剑', '横扫黑焰'],
)
add(
  '协战',
  [
    'aid-millicent',
    'halig',
    '协助米莉森',
    '完成修针、交付女武神的义手和沿途对话后，在排水通道腐败池上方选金符击败四姐妹。战后与米莉森对话，刷新再取针。',
    'rold',
    undefined,
    'halig-spirit',
  ],
  ['腐败翼剑徽章', '回访取回纯净金针'],
  { alsoRequires: ['oneil', 'dominula'], incompatible: 'duel-millicent' },
)
add(
  '红符',
  [
    'duel-millicent',
    'halig',
    '挑战米莉森',
    '完成修针、交付女武神的义手和沿途对话后，在排水通道腐败池上方选红符。将失去协助分支及回收金针的机会。',
    'rold',
    undefined,
    'halig-spirit',
  ],
  ['米莉森的义手'],
  { alsoRequires: ['oneil', 'dominula'], incompatible: 'aid-millicent' },
)
add(
  '协战',
  [
    'aid-sellen',
    'academy',
    '协助瑟濂',
    '推进瑟濂转移身体、杰廉离开红狮子城等事件，到大书库门外选金符，击败杰廉后与瑟濂对话。',
    'queen',
  ],
  ['奇异骑士套装', '辉石克力士', '可购买旋飞魔砾'],
  { otherGates: ['radahn'], incompatible: 'aid-jerren' },
)
add(
  '红符',
  [
    'aid-jerren',
    'academy',
    '挑战瑟濂',
    '推进瑟濂转移身体、杰廉离开红狮子城等事件，到大书库门外选红符协助杰廉，战后回访。',
    'queen',
  ],
  ['瑟濂的铃珠', '回访领取古龙岩锻造石'],
  { otherGates: ['radahn'], incompatible: 'aid-sellen' },
)
