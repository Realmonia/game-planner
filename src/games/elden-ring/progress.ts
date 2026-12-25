import { supplyAdditions } from './supplyRecords.ts'
import { npcAdditions } from './npcReview.ts'
import { extraSteps, extraRules } from './supplement.ts'
import { storySteps, storyRules } from './story.ts'
import { runeSources, requiredRunes } from './greatRunes.ts'
import { createEngine, type Rule, type Snapshot } from '../../core/progression.ts'
import type { Id, Source } from './world.ts'

function step(name: string, place: Id, source: Source, detail: string, boss = false) {
  return { name, place, source, detail, boss }
}
export const originalSteps = {
  left: step('取得左符节', 'start', 'altus', '海德要塞塔顶开箱，不要求完成肯尼斯支线。'),
  right: step('取得右符节', 'dragon', 'altus', '法洛斯要塞内爬梯，在上层开箱。'),
  veil: step(
    '击败盖尔坑道熔岩土龙取得名刀月隐',
    'caelid',
    'veil',
    '从盖利德一侧进入盖尔坑道，击败深处的熔岩土龙取得名刀月隐。与古遗迹断崖的马卡尔是两场战斗。',
    true,
  ),
  lift: step('乘迪可达斯大升降机', 'lake', 'altus', '在升降机前高举完整符节。'),
  killed: step('击败马卡尔', 'lake', 'cliff', '从谷底秘村穿过古遗迹断崖，可先走支路拿蛇神弯刀。', true),
  cliff: step('从古遗迹断崖登顶', 'lake', 'cliff', '越过马卡尔的战场，搭乘升降梯上行。'),
  altus: step('抵达亚坛高原', 'altus', 'altus', '升降机或古遗迹断崖任一入口即可。'),
  loretta: step('击败禁卫骑士罗蕾塔', 'caria', 'caria', '从卡利亚城寨后方进入三姊妹塔。', true),
  joined: step(
    '加入菈妮阵营',
    'caria',
    'tower',
    '在菈妮魔法师塔宣誓效忠并完成塔内对话。祭典已经开始时先击败碎星。',
  ),
  scheme: step(
    '听取塞尔维斯的计划',
    'caria',
    'seluvis',
    '刷新后再用星光碎片购买傀儡，继续交谈直到他索要琥珀星光。',
  ),
  amber: step('取得琥珀星光', 'altus', 'seluvis', '从亚坛大道的三叉口前往附近山谷，在雕像下拾取。'),
  charm: step(
    '领取魔力对蝎',
    'caria',
    'charm',
    '把琥珀星光交给塞尔维斯，拿到护符即可。无需继续给菈妮用药。',
  ),
  grace: step('在亚坛高原赐福休息', 'altus', 'festival', '在高原露天赐福休息，触发红狮子城祭典。'),
  intel: step(
    '通过布莱泽推进祭典',
    'siofra',
    'blaidd',
    '推进希芙拉河的布莱泽、塞尔维斯与瑟濂的调查对话，回报拉塔恩的线索并确认祭典开启。',
  ),
  festival: step('开启碎星祭典', 'red', 'festival', '已在亚坛高原触发，或通过布莱泽的调查线触发。'),
  radahn: step(
    '击败碎星拉塔恩',
    'red',
    'festival',
    '参加红狮子城祭典，击败碎星后雾林南侧出现陨石坑。',
    true,
  ),
  nokron: step('进入诺克隆恩', 'nokron', 'nokron', '从宁姆格福的陨石坑逐层下行。'),
  mimic: step('击败仿身泪滴', 'nokron', 'nokron', '经永恒之城的常规路线开通通往祖灵森林的大桥。', true),
  knife: step(
    '取得猎杀指头刀',
    'nokron',
    'blade',
    '从祖灵森林跳到黑夜神域，在巨像下开宝箱。拾取本身不会关闭护符窗口。',
  ),
  delivered: step(
    '向菈妮交刀',
    'caria',
    'ranni',
    '交付猎杀指头刀，获得卡利亚颠倒像。塞尔维斯的任务到此结束。',
  ),
  doll: step(
    '与娇小菈妮对话',
    'main',
    'ranni',
    '刷新区域，从蕾娜魔法师塔传送。拾取娇小菈妮，在河流赐福反复对话直到她回应。',
  ),
  shadow: step(
    '击败灾厄影子',
    'nokstella',
    'ranni',
    '经过诺克史黛拉水潭，击败入侵者，取得被丢弃的王室钥匙。',
  ),
  academyKey: step('取得学院辉石钥匙', 'lake', 'academy', '学院西侧辉石龙附近可拾取。'),
  wolf: step('击败拉达冈的红狼', 'academy', 'academy', '持钥匙进入学院，穿过校舍至讨论室。', true),
  queen: step('击败满月女王蕾娜菈', 'academy', 'academy', '推进至雷亚卢卡利亚大书库。', true),
  ring: step('取得暗月戒指', 'academy', 'ring', '用被丢弃的王室钥匙打开大书库的宝箱。'),
  lakeRot: step(
    '抵达腐败湖',
    'rot',
    'ainsel',
    '通过蕾娜魔法师塔或从深根底层乘棺材抵达安瑟尔河主流，经诺克史黛拉水潭下行。',
  ),
  astel: step('击败黑暗弃子艾丝缇', 'rot', 'ainsel', '穿过腐败湖，在大回廊乘棺材。', true),
  moon: step('抵达月光祭坛', 'moon', 'ring', '持有暗月戒指，通过艾丝缇后的封印，乘升降梯。'),
  sword: step(
    '取得暗月大剑',
    'moon',
    'ranni',
    '到玛努斯·瑟利斯大教堂下方为菈妮戴上戒指，完成对话后拾取大剑。领取大剑后仍可选择修复法环。',
  ),
  sentinel: step('击败龙装大树守卫', 'altus', 'gate', '本例从王城东北侧进入，击败城门前的守卫。', true),
  capital: step(
    '双卢恩进入王城',
    'city',
    'gate',
    '取得任意两枚大卢恩，接受梅琳娜的邀请，去圆桌厅堂与恩雅对话，再经龙装大树守卫把守的入口或深根底层的传送门进城。',
  ),
  shade: step('击败葛孚雷的黄金幻影', 'city', 'city', '沿树根上行至黄金树大教堂。', true),
  bolt: step(
    '取得古兰桑克斯的雷电',
    'city',
    'forge',
    '从黄金树大教堂搭升降梯下行，跳到巨型长枪上拾取。在击败黑剑前完成。',
  ),
  morgott: step('击败恶兆王蒙葛特', 'city', 'city', '从大教堂上行至女王闺阁与艾尔登宝座。', true),
  rold: step(
    '取得洛德符节并前往雪山',
    'peak',
    'city',
    '检查黄金树的荆棘，在艾尔登宝座赐福与梅琳娜交谈。由禁域前往洛德大升降机。',
  ),
  giant: step('击败火焰巨人', 'peak', 'peak', '穿过巨人山顶，前往火焰大锅。', true),
  forge: step(
    '点燃大锅前往天空城',
    'farum',
    'forge',
    '未继承癫火时，在火焰大锅赐福与梅琳娜交谈。传送后触碰赐福。',
  ),
  duo: step('击败神皮双人组', 'farum', 'mainPath', '在龙教堂击败两名神皮敌人，继续前往大桥。', true),
  maliketh: step(
    '击败黑剑玛利喀斯',
    'farum',
    'forge',
    '在大桥尽头击败黑剑，王城变为灰城。确认已取得想要的王城物品。',
    true,
  ),
  gideon: step('击败百智爵士基甸', 'ash', 'ash', '由灰城进入原黄金树大教堂。', true),
  loux: step('击败葛孚雷与荷莱·露', 'ash', 'ash', '在艾尔登宝座完成同一场战斗的两个阶段。', true),
  beast: step('击败拉达冈与艾尔登之兽', 'end', 'ash', '进入黄金树并完成连续的最终战。', true),
  mend: step(
    '修复法环通关',
    'end',
    'mainPath',
    '本体常规结局样例。假定没有癫火锁定，在濒毁玛莉卡处选择修复艾尔登法环。',
  ),
}
export const steps = { ...originalSteps, ...storySteps, ...extraSteps }
export type Key = keyof typeof steps
export type RecordState = Snapshot<Key>
export const rules: Record<Key, Rule<Key>> = {
  left: {},
  right: {},
  veil: {},
  lift: { needs: ['left', 'right'] },
  killed: {},
  cliff: { needs: ['killed'] },
  altus: { oneOf: ['lift', 'cliff'] },
  loretta: {},
  joined: { needs: ['loretta'], pause: { from: 'festival', until: 'radahn' } },
  scheme: { needs: ['puppets'], before: ['delivered'] },
  amber: { needs: ['altus'] },
  charm: { needs: ['scheme', 'amber'], before: ['delivered'] },
  grace: { needs: ['altus'] },
  intel: { needs: ['sellenLetter'], before: ['grace', 'delivered'] },
  festival: { oneOf: ['grace', 'intel'] },
  radahn: { needs: ['festival'] },
  nokron: { needs: ['radahn'] },
  mimic: { needs: ['nokron'] },
  knife: { needs: ['joined', 'mimic'] },
  delivered: { needs: ['knife', 'joined'], pause: { from: 'amberBetrayal', until: 'ranniAbsolve' } },
  doll: { needs: ['ranniPortal'] },
  shadow: { needs: ['doll'] },
  academyKey: {},
  wolf: { needs: ['academyKey'] },
  queen: { needs: ['wolf'] },
  ring: { needs: ['shadow', 'queen'] },
  lakeRot: { via: ['doll', 'deepAccess'] },
  astel: { needs: ['waterfall'] },
  moon: { needs: ['ring', 'astel'] },
  sword: { needs: ['moon'] },
  sentinel: { needs: ['altus'] },
  capital: {
    needs: ['audience'],
    via: ['sentinel', 'champions'],
    count: { of: runeSources, min: requiredRunes },
  },
  shade: { needs: ['capital'] },
  bolt: { needs: ['shade'], before: ['maliketh'] },
  morgott: { needs: ['shade'] },
  rold: { needs: ['morgott'] },
  giant: { needs: ['rold'] },
  forge: { needs: ['giant'], defer: true },
  duo: { needs: ['forge'] },
  maliketh: { needs: ['duo'] },
  gideon: { needs: ['maliketh'] },
  loux: { needs: ['gideon'] },
  beast: { needs: ['loux'], defer: true },
  mend: { needs: ['beast'], defer: true, terminal: true, pause: { from: 'frenzy', until: 'cure' } },
  ...storyRules,
  ...extraRules,
}
export const preferredOpening: Key[] = ['hold']
export const nightGate: Key = 'nightAccess'
export const engine = createEngine<Key>(rules)
export const keys = engine.keys
// A separate entry can require a loadout without granting a Boss reward.
export const routeBattles = keys.filter((k) => steps[k].boss || k === 'shadow')
export const isBattle = (k: Key) => routeBattles.includes(k)
export const defaults: Key[] = ['altus', 'charm', 'sword']
export const presets = {
  lake: ['left', 'loretta', 'joined'],
  empty: [],
  window: [
    'left',
    'right',
    'lift',
    'loretta',
    'joined',
    'hold',
    'blaidPotion',
    'discardPotion',
    'selShop',
    'potionCellar',
    'puppets',
    'scheme',
    'amber',
    'grace',
    'radahn',
    'nokron',
    'mimic',
    'knife',
  ],
} satisfies Record<string, Key[]>
export function snapshot(done: Key[]): RecordState {
  const set = new Set(done)
  return Object.fromEntries(keys.map((k) => [k, set.has(k)])) as RecordState
}
export const initial = snapshot(presets.lake)
export const freshStart = snapshot(presets.empty)
export function preferences(s: RecordState, avoid: boolean, blade: boolean, goals: Key[]) {
  const prefer: Key[] = blade || engine.gate(s, 'lift') !== true ? ['killed', 'cliff'] : ['lift']
  prefer.push('grace')
  // If the festival is the only reason to travel north, take the investigation shortcut.
  if (
    !blade &&
    !goals.some((k) => ['altus', 'grace', 'amber', 'charm', 'lift', 'cliff'].includes(k)) &&
    !engine.analyze(s).dependencies(goals).has('sentinel') &&
    engine.value(s, 'altus') !== true
  )
    prefer.unshift('loretta', 'joined', 'siofraWell', 'blaiddStudy', 'pumpkin', 'sellenLetter', 'intel')
  prefer.unshift(...preferredOpening)
  return { blocked: new Set(keys.filter((k) => avoid && steps[k].boss)), prefer }
}
export function analyze(s: RecordState, goals: Key[], avoid: boolean, blade: boolean) {
  const { blocked, prefer } = preferences(s, avoid, blade, goals)
  const a = engine.analyze(s, blocked, prefer)
  const doable = goals.filter((k) => ['ready', 'later'].includes(a.status(k)))
  const plan = a.plan(doable)
  const dependencies = goals.map((g) => ({ g, chain: a.dependencies([g]) }))
  const useful = a.available.filter((k) =>
    dependencies.some((x) => doable.includes(x.g) && x.chain.has(k)),
  )
  const active = plan ?? []
  const next = active[0]
  return {
    ...a,
    blocked,
    dependencies,
    plan,
    active,
    next,
    useful,
    partial: goals.some((k) => !doable.includes(k) && a.status(k) !== 'done'),
  }
}
export type Analysis = ReturnType<typeof analyze>

// Plans predating the expanded pack can only be extended, never reordered.
// No missing original steps, excluded steps, or existing later steps may be
// silently inserted as prerequisites. Check every prefix with today's gates.
export const legacyKeys = Object.keys({ ...originalSteps, ...storySteps }) as Key[]
export const packAdditions: Key[] = ['patchesChest', ...npcAdditions, ...supplyAdditions]
export const base6Keys = keys.filter(
  (k) =>
    !npcAdditions.includes(k as (typeof npcAdditions)[number]) &&
    !supplyAdditions.includes(k as (typeof supplyAdditions)[number]),
)
export const priorPackKeys = base6Keys.filter(
  (k) => !['patchesChest', 'henricus', 'weep-zamor'].includes(k),
)
export function expandLegacy(base: RecordState, order: Key[], excluded: Key[] = [], avoid = false) {
  const previous = order.every((k) => legacyKeys.includes(k))
    ? legacyKeys
    : order.every((k) => priorPackKeys.includes(k))
      ? priorPackKeys
      : base6Keys
  if (!order.every((k) => previous.includes(k))) return order
  const block = new Set([...previous, ...excluded, ...(avoid ? routeBattles : [])])
  const result: Key[] = []
  let s = base
  for (const key of order) {
    if (engine.gate(s, key) !== true) {
      const unlock = new Set(block)
      unlock.delete(key)
      const path = engine.solve(s, [key], unlock)
      if (!path?.length || path.at(-1) !== key) return order
      for (const k of path.slice(0, -1)) {
        s = engine.apply(s, k)
        result.push(k)
      }
    }
    s = engine.apply(s, key)
    result.push(key)
  }
  return result
}
