// Reviewed facts and locators, not copied guide text. No upstream assets are shipped.
import {
  weapons,
  talismans,
  flaskIds,
  tearIds,
  ancientIds,
  sourceFiles,
} from '../../scripts/web-sources.mjs'
const wiki = (name) => 'https://eldenring.wiki.gg/wiki/' + name
const guide = (path) =>
  'https://video-game-guide-walkthrough.supersoluce.com/solution/elden-ring-guide-walkthrough/er-optional-areas/' +
  path +
  '/'
const eip = (place) => 'https://eip.gg/elden-ring/guides/' + place + '-walkthrough/'
const tracker = (n) => 'https://tarnished.app/other/smithing-stone--' + n + '-'
const eso = (n) => 'https://wiki.eso-ui.com/index.php/Elden_Ring%3ASmithing_Stone_' + n
const github = (key) => 'https://github.com/' + sourceFiles[key].replace(/^(.*?\/.*?)\//, '$1/blob/')
const power = 'https://www.powerpyx.com/elden-ring-all-'
const ordinary = power + 'smithing-stone-locations/'
const rare = power + 'somber-smithing-stone-locations/'
const seed = power + 'golden-seed-locations/'
const tear = power + 'sacred-tear-locations/'
const beast = [
  wiki('Fallingstar_Beast'),
  'https://www.neoseeker.com/elden-ring/Bosses/Fallingstar_Beast',
]
const ij = [wiki('Iji'), 'https://www.neoseeker.com/elden-ring/NPCs/War_Counselor_Iji']
const recipe = [
  'https://www.oneringcalculator.com/en/tools/elden-ring-smithing-stone-calculator',
  'https://tarnishedsaga.com/guides/upgrading-weapons/',
]
const sellia = guide('caelid/sellia-crystal-tunnel')
const rlc = guide('liurnia-of-the-lakes/raya-lucaria-crystal-tunnel')
const ancient = github('ancient_dragon_smithing_stones')
const dragon = 'https://thenerdstash.com/elden-ring-all-smithing-stone-locations/'
const finalStone =
  'https://www.gameskinny.com/tips/elden-ring-where-to-find-somber-ancient-dragon-smithing-stone-locations/'

export function evidence() {
  const rows = {}
  const add = (key, value, refs, note = '', tier = '') => {
    if (Object.hasOwn(rows, key)) throw Error('重复证据 ' + key)
    rows[key] = { key, value, refs, note, tier }
  }
  for (const [id, [name, ...stats]] of Object.entries(weapons)) {
    stats.forEach((value, i) =>
      add(
        id + '.' + ['str', 'dex', 'int'][i],
        value,
        [github('weapons'), wiki(name.replaceAll(' ', '_'))],
        name,
      ),
    )
  }
  const pages = {
    starscourge: 'Strength',
    prosthesis: 'Dexterity',
    stargazer: 'Intelligence',
    radagon: 'Strength',
    'radagon-sore': 'Strength',
    marika: 'Arcane',
    'marika-sore': 'Arcane',
  }
  for (const [id, [k, , bonus]] of Object.entries(talismans))
    add('talisman.' + id + '.bonus', bonus, [github('talismans'), wiki(pages[id])], k)
  add(
    'talisman.20000442.bonus',
    5,
    ['https://www.gamerguides.com/elden-ring/database/items//talismans/two-fingers-heirloom'],
    '净化废墟地下室，信仰',
  )
  add(
    'talisman.200004E2.bonus',
    5,
    ['https://eldenring.wiki.gg/wiki/Millicent%27s_Prosthesis'],
    '风车村或挑战分支，灵巧',
  )
  for (const [id, ids] of Object.entries(flaskIds)) {
    const other = ['eternal', 'temple-lift', 'temple-roof', 'minor-altus'].includes(id)
      ? wiki('Golden_Seed')
      : seed
    add(
      'site.' + id + '.seeds',
      ids.length,
      [github('flasks'), other],
      ids.map((k) => '1_' + k).join('、'),
    )
  }
  for (const [id, k] of Object.entries(tearIds))
    add('site.' + id + '.tears', 1, [github('flasks'), tear], '2_' + k)
  for (let i = 1; i <= 25; i++)
    add('uchi.' + i + '.count', i === 25 ? 1 : [2, 4, 6][(i - 1) % 3], recipe)
  for (let i = 1; i <= 9; i++) add('normal.' + i + '.total', i === 9 ? 1 : 12, recipe)
  for (const n of [3, 4]) add('iji.' + n + '.stock', 3, ij, '每档全程共享')
  add('site.sellia-beast.somber6', 1, beast, '仅战后')
  add('site.altus-beast.somber5', 1, beast, '仅战后')
  const stone = (id, tier, n, refs, note = '') => add('site.' + id + '.count', n, refs, note, tier)
  for (const [id, tier] of Object.entries({
    'artist-body': 1,
    'marika-pond': 2,
    'storm-kegs': 2,
    'storm-hawks': 3,
    'precipice-post': 3,
    'precipice-wall': 4,
    'caria-fountain': 2,
    'caria-altar': 4,
    'academy-arch': 5,
    'coffin-cart': 5,
    'capital-church': 6,
    'capital-fire': 4,
  }))
    stone(id, tier, 1, [ordinary], '仅按可定位的单点取一块，不推算周边总数')
  const stormWalk = 'https://www.powerpyx.com/elden-ring-stormveil-castle-walkthrough/'
  const statue = [
    'https://video-game-guide-walkthrough.supersoluce.com/solution/elden-ring-guide-walkthrough/er-main-areas/stormveil-castle/stormveil-castle-part-2/',
    'https://www.neoseeker.com/elden-ring/walkthrough/Stormveil_Castle',
  ]
  stone('storm-statue-one', 1, 5, statue, '两份图解均列五块普通一，采用图示数量，另有二级石')
  stone('storm-statue-two', 2, 1, statue, '中庭雕像的另一档材料')
  stone(
    'stormhill-statue-two',
    2,
    1,
    [wiki('Smithing_Stone_%282%29'), tracker(1)],
    '破屋南雕像的另一档材料',
  )
  stone('storm-nepheli', 1, 4, [ordinary, stormWalk], '屋内角落，无需对话')
  stone('storm-lower', 1, 1, [ordinary, stormWalk], '仅按可定位的下层平台计一块')
  for (const id of ['storm-upper', 'storm-breach', 'storm-stairs', 'storm-lane'])
    stone(
      id,
      2,
      1,
      id === 'storm-breach' ? [ordinary] : [ordinary, stormWalk],
      '分开计算上层、断墙和两条岔路',
    )
  stone(
    'caria-upper',
    3,
    1,
    [ordinary, 'https://www.neoseeker.com/elden-ring/walkthrough/Caria_Manor'],
    '上层平台活壶附近',
  )
  stone(
    'yura-thanks',
    5,
    1,
    [wiki('Yura'), 'https://www.dualshockers.com/elden-ring-complete-yuras-questline/'],
    '协战结束后在桥上对话领取',
  )
  stone('siofra-right', 4, 1, [ordinary, eip('siofra-river-dungeon')], '与门内左阶和瀑布拾取分开')
  stone('highroad-bats', 1, 3, [ordinary, eip('highroad-cave-dungeon')], '蝙蝠旁一组拾取')
  stone('crystal-deep', 4, 1, [ordinary, eip('lakeside-crystal-cave-dungeon')])
  stone('lucaria-white', -3, 4, [eip('raya-lucaria-crystal-tunnel-dungeon')], '雕像、横梁和两段升降井')
  stone('lucaria-shaft', -2, 1, [eip('raya-lucaria-crystal-tunnel-dungeon')], '中段井壁支路，不是入口箱')
  stone('gael-shaft', -2, 1, [eip('gael-tunnel-dungeon'), guide('caelid/gael-tunnel')])
  stone('gael-octopus', -4, 1, [eip('gael-tunnel-dungeon'), rare])
  stone('sealed-white', -5, 1, [eip('sealed-tunnel-dungeon')])
  stone('sealed-statue', 6, 1, [eip('sealed-tunnel-dungeon')], '铁少女击碎裂像后拾取')
  const old = [eip('old-altus-tunnel-dungeon')]
  stone('old-wall', 5, 6, old, '召唤池、爆桶、木屋两侧、犬室两块，仅计流程正文')
  stone('old-white', -6, 2, old, '两间木屋各一块')
  stone('old-shack', -4, 1, old)
  stone('old-dog', -5, 1, old)
  const yelough = [eip('yelough-anix-tunnel')]
  stone('yelough-wall', 8, 9, yelough, '下层四处、篝火和梯子两处、冰室两处、捷径一处')
  stone('yelough-white', -8, 1, yelough)
  stone('yelough-north', -9, 1, yelough)
  stone('stormhill-chairs', 1, 3, [wiki('Smithing_Stone_%281%29')])
  stone('saintsbridge-body', 1, 2, [wiki('Smithing_Stone_%281%29')])
  stone('stormhill-statue', 1, 5, [wiki('Smithing_Stone_%281%29')])
  stone('sacrifice-bridge', 1, 3, [wiki('Smithing_Stone_%281%29')])
  stone('sacrifice-road', 2, 1, [wiki('Smithing_Stone_%282%29')])
  stone('morne-yard', 1, 3, [wiki('Smithing_Stone_%281%29')])
  stone('morne-stairs', 2, 1, [wiki('Smithing_Stone_%282%29')])
  stone('morne-beam', 2, 1, [wiki('Smithing_Stone_%282%29')])
  stone('morne-tunnel-wall', 1, 9, [wiki('Smithing_Stone_%281%29')])
  stone('storm-courtyard', 1, 3, [wiki('Smithing_Stone_%281%29')])
  stone('storm-secluded', 2, 3, [wiki('Smithing_Stone_%282%29')])
  const limgrave =
    'https://www.gamepur.com/guides/elden-ring-all-smithing-stone-locations-in-limgrave-tunnels'
  stone(
    'limgrave-tunnels',
    1,
    8,
    [limgrave, ordinary],
    'PowerPyx 概述 7。采用 Gamepur 可逐点定位的第 1 至 6、8、9 处，另列第 7 处失色矿。',
  )
  stone('limgrave-white', -1, 1, [limgrave], '第 7 处，升降井石台')
  stone(
    'lucaria-yellow',
    3,
    9,
    [
      'https://steamcommunity.com/sharedfiles/filedetails/?id=3067080786',
      ordinary,
      rlc,
      eip('raya-lucaria-crystal-tunnel-dungeon'),
    ],
    '分歧 · 总数有 8、10、11 等说法。按图 5、9、10、19、27、28 的固定拾取点分六组，1 + 1 + 1 + 2 + 3 + 1 = 9。不含失色、其他档位和刷怪。',
  )
  stone(
    'sellia-yellow',
    5,
    8,
    [sellia, 'https://www.gamesradar.com/elden-ring-smithing-stones/'],
    '后者约计 8',
  )
  stone(
    'sellia.upper-wall.somber4',
    -4,
    1,
    [sellia, wiki('Sellia_Crystal_Tunnel')],
    '只取其中一块，不按整洞总量',
  )
  stone('altus-yellow', 5, 6, [guide('altus-plateau/altus-tunnel'), eso(5)])
  stone(
    'sealed-yellow',
    5,
    4,
    [guide('capital-outskirts/sealed-tunnel'), eso(5), eip('sealed-tunnel-dungeon')],
    '分歧 · 总数 4 或 5。正文定位首间矿室、升降井、爆炸房西壁和末段树根。EIP 留言提出爆炸房第二段楼梯下东壁，未独立确认，不计入。',
  )
  stone('shaded', 5, 5, [guide('altus-plateau/the-shaded-castle')])
  stone('auriza', 6, 2, [eso(6), tracker(6)])
  stone('altus-beast', 6, 5, beast)
  stone('gelmir-statue', 6, 3, [eso(6)])
  stone('guest', 6, 4, [tracker(6)], '屋顶与小岛各 2')
  stone('nokstella-stones', 6, 3, [tracker(6)], '三处各取一块')
  stone('skull', 7, 2, [eso(7)])
  stone('sellia-beast', 7, 5, beast)
  stone('guest-cave', 7, 1, [eip('volcano-manor')])
  stone('cloister', 7, 1, [tracker(7), 'https://gamesatlas.io/elden-ring/locations/smithing-stone-7/'])
  stone('roots', 7, 1, [tracker(7)])
  stone('gazebos', 7, 6, [eip('moonlight-altar'), tracker(7)], '左右各 3')
  stone('marika', 7, 3, [eso(7)])
  stone('dynasty', 7, 2, [eip('mohgwyn-palace')], '血池与陵庙台阶各一块，梵雷路线另查')
  stone(
    'south-gate',
    2,
    3,
    [
      'https://whatifgaming.com/elden-ring-smithing-stone-2-locations/',
      'https://www.neoseeker.com/elden-ring/walkthrough/Liurnia_of_the_Lakes_North',
    ],
    '学院门前镇，巨蟹旁尸体',
  )
  stone('mistwood', 2, 1, [ordinary], '单箱保守计入一块')
  stone(
    'west-prawn',
    2,
    3,
    [
      wiki('Smithing_Stone_2'),
      'https://www.neoseeker.com/elden-ring/walkthrough/Liurnia_of_the_Lakes_North',
    ],
    '破屋西北方向，按亭子辨认',
  )
  stone('temple-quarter', 2, 3, [wiki('Smithing_Stone_2')])
  stone('testu', 2, 3, [wiki('Smithing_Stone_2')])
  stone('gate-town', 3, 3, [tracker(3)])
  stone('east-bank', 3, 3, [tracker(3), eso(3)], '东岸赐福西南的椅子')
  stone(
    'gael-yellow',
    4,
    7,
    [
      guide('caelid/gael-tunnel'),
      eip('gael-tunnel-dungeon'),
      ordinary,
      'https://gamefaqs.gamespot.com/ps5/398082-elden-ring-shadow-of-the-erdtree/faqs/79824/caelid-dragonbarrow',
      'https://note.com/amizay/n/nd599cd8c0357',
    ],
    '分歧 · 总数 7 或 8。按正门大洞 1、水洞 2、木台下 2、下层和雾门各 1 计算 7 处。PowerPyx 另列后门，未能排除与雾门附近重复。',
  )
  stone('aeonia', 4, 3, [eso(4), tracker(4)])
  stone('shaded-timber', 4, 2, [tracker(4)], '外院木棚与内院马厩各一块')
  stone('skull-eight', 8, 1, [tracker(8)])
  stone('altar-eight', 8, 3, [eip('moonlight-altar')])
  stone('altus-somber-five', -5, 1, [
    'https://www.pushsquare.com/guides/elden-ring-how-to-complete-altus-tunnel',
  ])
  for (const [id, t] of Object.entries({
    'elleh-anvil': 1,
    'siofra-entry': 2,
    'crystal-floor': 2,
    'siofra-waterfall': 4,
    'ravine-hut': 5,
    'capital-east': 6,
    'farum-start': 8,
  }))
    stone(id, t, 1, [ordinary], '单点计划取一块')
  stone('sewer-scarab', -6, 1, [rare])
  stone('dragon-tower', -8, 1, [
    'https://tarnished.app/other/somber-smithing-stone--8-',
    'https://upcomer.com/how-to-find-a-somber-smithing-stone-8-in-elden-ring/',
  ])
  stone('dragon-chairs', -9, 1, [dragon, wiki('Somber_Smithing_Stone_9')])
  stone('sewer-pipe', -7, 1, [
    'https://www.gamerguides.com/elden-ring/guide/leyndell-royal-capital/locations/how-to-complete-the-subterranean-shunning-grounds/',
  ])
  for (const [id, k] of Object.entries(ancientIds)) {
    const other = {
      'yelough-ancient': 'https://eip.gg/elden-ring/guides/yelough-anix-tunnel-walkthrough/',
      'mohg-ancient': finalStone,
      'halig-ancient': finalStone,
      'farum-gazebo': finalStone,
    }[id]
    stone(id, k < 14 ? 9 : -10, 1, other ? [ancient, other] : [ancient], '古龙岩清单 ' + k)
  }
  stone('lucaria-entrance-ore', -1, 1, [rare, rlc])
  stone('lucaria-chest', -2, 1, [rare, rlc])
  stone('manor-wall', -3, 1, [rare])
  stone(
    'lucaria-vein',
    -4,
    1,
    [wiki('Somber_Smithing_Stone_4'), eip('liurnia-of-the-lakes')],
    '改用谷底赐福西侧。原矿洞资料有分歧，保留存档键。',
  )
  stone('nokron-bridge', -5, 1, [guide('nokron-eternal-city/nokron-eternal-city-part-1')])
  stone('nokstella-scarab', -6, 1, [
    'https://www.gamerguides.com/elden-ring/database/items/upgrade-materials/somber-smithing-stone-6',
  ])
  stone('rot-west', -7, 1, [wiki('Somber_Smithing_Stone_7')])
  stone('rot-east', -8, 1, ['https://vgkami.com/elden-ring-where-to-find-somber-smithing-stones/'])
  stone('rot-platform', -9, 1, [wiki('Somber_Smithing_Stone_9')])
  return rows
}
