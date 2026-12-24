// Keep the hand-routed geometry of src/Planner.tsx fixed for the second prototype comparison.
import type { Key } from '../model'
export const positions: Record<Key, [number, number, string]> = {
  left: [88, 0, '左符节'],
  right: [254, 0, '右符节'],
  killed: [420, 0, '马卡尔'],
  loretta: [586, 0, '罗蕾塔'],
  veil: [752, 0, '名刀月隐'],
  academyKey: [918, 0, '学院辉石钥匙'],
  lift: [171, 1, '迪可达斯升降机'],
  cliff: [420, 1, '古遗迹断崖'],
  joined: [586, 1, '加入菈妮'],
  wolf: [918, 1, '拉达冈的红狼'],
  altus: [275, 2, '亚坛高原'],
  scheme: [586, 2, '塞尔维斯的计划'],
  intel: [752, 2, '布莱泽的调查'],
  queen: [918, 2, '满月女王'],
  amber: [124, 3, '琥珀星光'],
  grace: [362, 3, '高原赐福休息'],
  festival: [752, 3, '开启碎星祭典'],
  charm: [124, 4, '魔力对蝎'],
  radahn: [752, 4, '碎星拉塔恩'],
  knife: [250, 5, '猎杀指头刀'],
  mimic: [492, 5, '仿身泪滴'],
  nokron: [752, 5, '进入诺克隆恩'],
  delivered: [250, 6, '向菈妮交刀'],
  doll: [492, 6, '娇小菈妮'],
  lakeRot: [285, 7, '腐败湖'],
  shadow: [654, 7, '灾厄影子'],
  astel: [285, 8, '黑暗弃子'],
  ring: [654, 8, '暗月戒指'],
  moon: [470, 9, '月光祭坛'],
  sword: [710, 9, '暗月大剑'],
  sentinel: [90, 10, '龙装大树守卫'],
  capital: [300, 10, '双卢恩进王城'],
  shade: [500, 10, '葛孚雷幻影'],
  morgott: [700, 10, '恶兆王'],
  rold: [900, 10, '洛德符节'],
  giant: [900, 11, '火焰巨人'],
  forge: [700, 11, '点燃大锅'],
  bolt: [500, 11, '古兰桑克斯雷电'],
  duo: [300, 11, '神皮双人组'],
  maliketh: [90, 11, '黑剑'],
  gideon: [90, 12, '百智爵士'],
  loux: [300, 12, '荷莱·露'],
  beast: [500, 12, '最终战'],
  mend: [700, 12, '修复法环通关'],
}
export const center = (row: number) => 46 + row * 94
const detours: Record<string, string> = {
  'scheme-charm': 'M586 262 V325 Q586 422 206 422',
  'grace-festival': 'M436 328 H672',
  'joined-knife': 'M586 168 V181 H500 V370 Q500 391 479 391 H274 Q250 391 250 413 V483',
  'joined-delivered': 'M656 140 H670 V550 Q670 563 657 563 H316 Q250 563 250 574 V577',
  'queen-ring': 'M918 262 V765 Q918 798 888 798 H734',
  'radahn-joined': 'M825 422 H834 V115 H664',
}
export function link(from: Key, to: Key, offset: number) {
  const [x, r] = positions[from],
    [u, t] = positions[to],
    y = center(r) - (r >= 10 ? offset : 0),
    v = center(t) - (t >= 10 ? offset : 0)
  if (from === 'altus' && to === 'sentinel')
    return 'M202 234 H32 Q10 234 10 256 V' + (v - 49) + ' H90 V' + (v - 34)
  if (from === 'queen' && to === 'capital') return 'M991 234 H999 V' + (v - 45) + ' H300 V' + (v - 34)
  if (from === 'radahn' && to === 'capital') return 'M825 422 H842 V' + (v - 56) + ' H250 V' + (v - 34)
  if (from === 'forge' && to === 'duo') return 'M700 ' + (y + 28) + ' v19 H300 v-13'
  if (detours[from + '-' + to]) return detours[from + '-' + to]
  if (r === t) {
    const d = Math.sign(u - x)
    return 'M' + (x + 73 * d) + ' ' + y + ' H' + (u - 80 * d)
  }
  const mid = (y + v) / 2
  return 'M' + x + ' ' + (y + 28) + ' C' + x + ' ' + mid + ' ' + u + ' ' + mid + ' ' + u + ' ' + (v - 34)
}
