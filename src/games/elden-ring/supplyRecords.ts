import type { Id, Source } from './world.ts'
import type { Rule } from '../../core/progression.ts'

// Each entry is a physical lock. All rewards behind it share one payment.
function door(place: Id, name: string, needs: string[], hint: string) {
  return [place, name, { needs }, hint, false, 'stonesword'] as const
}
const locks = {
  aurizaSeal: door(
    'altus',
    '开启亚雷萨英雄墓地侧室',
    ['altus'],
    '入口赐福附近使用一把石剑钥匙，取得黄金墓碑。',
  ),
  saintedSeedSeal: door(
    'altus',
    '开启尊贵者英雄墓地入口侧室',
    ['altus'],
    '下电梯后在入口附近用一把石剑钥匙取得红种子护符。',
  ),
  saintedShieldSeal: door(
    'altus',
    '开启尊贵者英雄墓地高处侧室',
    ['altus'],
    '借助升降的铡刀跳到上层，另用一把石剑钥匙取得龙徽盾护符＋1。',
  ),
  wyndhamRuinSeal: door(
    'altus',
    '开启威达姆废墟地下室',
    ['altus'],
    '到废墟高处，用一把石剑钥匙开启珍珠龙徽护符＋1所在的地下室。',
  ),
  wyndhamCatSeal: door(
    'altus',
    '开启威达姆地下墓地侧室',
    ['altus'],
    '在墓地内使用一把石剑钥匙，取得雷对蝎。此处与废墟地下室分开。',
  ),
  townAmberSeal: door(
    'manor',
    '开启牢镇旋梯房间',
    ['prisonTown'],
    '从牢镇教堂出发，到有掳人少女人偶的旋梯建筑，用一把石剑钥匙。',
  ),
  manorCages: door(
    'manor',
    '打开火山官邸吊笼厅',
    ['noble'],
    '通往谒见之路的传送门前折返上楼，用两把石剑钥匙开门。取短剑护符和下到底层取温床诅咒共用此门。',
  ),
  giantPrayerSeal: door(
    'peak',
    '开启巨人战争英雄墓地侧室',
    ['rold'],
    '进入地牢，在雾门前使用一把石剑钥匙，取得火焰的庇佑啊。',
  ),
  ringsSeal: door(
    'halig',
    '打开祈祷室下方的雾门',
    ['tree-knight'],
    '从祈祷室沿台阶下行，使用一把石剑钥匙取得化三光环。与糜烂烙印的雾门不同。',
  ),
}
export const supplyRecords = {
  ...locks,
  moonDrakeA: [
    'moon',
    '月光祭坛西侧辉石龙（一）',
    { needs: ['moon'] },
    '从祭坛赐福向西走，在三头辉石龙中单独引出第一头。每头掉落一颗龙心脏。',
    true,
    'ranni',
  ],
  moonDrakeB: [
    'moon',
    '月光祭坛西侧辉石龙（二）',
    { needs: ['moon'] },
    '同一区域的另一头无名辉石龙，掉落一颗龙心脏。',
    true,
    'ranni',
  ],
  moonDrakeC: [
    'moon',
    '月光祭坛西侧辉石龙（三）',
    { needs: ['moon'] },
    '同一区域的另一头无名辉石龙，掉落一颗龙心脏。',
    true,
    'ranni',
  ],
  glintWhetblade: [
    'academy',
    '取得辉石砥石刀',
    { needs: ['wolf'] },
    '从讨论室走到庭院，沿左侧废墟上楼进房间。可选魔力、寒冷。',
    false,
    'academy',
  ],
  hotWhetblade: [
    'red',
    '取得炽热砥石刀',
    { needs: ['festivalRoom'] },
    '红狮子城庭院旁有铁处女的侧室。祭典中门关闭，打完碎星重置城堡后再来。可选火焰、焰术。',
    false,
    'festival',
  ],
  blackWhetblade: [
    'nokron',
    '取得漆黑砥石刀',
    { needs: ['mimic'] },
    '祖灵森林沿屋顶进入黑夜神域，在教堂内的祭坛前拾取。可选毒、血、神秘。',
    false,
    'nokron',
  ],
  sacredWhetblade: [
    'city',
    '取得神圣砥石刀',
    { needs: ['fortManor'], before: ['maliketh'] },
    '从王城城寨侧面登上屋顶，进入二层铁砧旁拾取。王城变灰前取得，可选雷电、神圣。',
    false,
    'city',
  ],
} as const satisfies Record<string, readonly [Id, string, Rule<string>, string, boolean, Source]>
export const supplyAdditions = Object.keys(supplyRecords) as (keyof typeof supplyRecords)[]
export const extraLocks = Object.keys(locks) as (keyof typeof locks)[]
