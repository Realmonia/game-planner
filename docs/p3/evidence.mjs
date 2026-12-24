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
  stone('limgrave-tunnels', 1, 8, [
    'https://www.gamepur.com/guides/elden-ring-all-smithing-stone-locations-in-limgrave-tunnels',
  ])
  stone(
    'lucaria-yellow',
    3,
    8,
    ['https://steamcommunity.com/sharedfiles/filedetails/?id=3067080786', ordinary, rlc],
    '分歧 · 三份清单分别列 8、10 和 11。采集范围可能不同，矿壁路线取 8。',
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
    [guide('capital-outskirts/sealed-tunnel'), eso(5)],
    '分歧 · 4 与 5，暂取 4',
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
      'https://gamefaqs.gamespot.com/ps5/398082-elden-ring-shadow-of-the-erdtree/faqs/79824/caelid-dragonbarrow',
      'https://note.com/amizay/n/nd599cd8c0357',
    ],
    '分歧 · 7 与 8，暂取 7',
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
