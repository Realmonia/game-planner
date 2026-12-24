import { fieldBattles } from '../games/elden-ring/field.ts'
import { byId, keys, type Key } from './model.ts'
import { positions as original } from './positions.ts'

// All cards use one coordinate system. The first three rows mix independent
// fights with regional progression. Proximity does not imply a prerequisite.
const moved: Partial<Record<Key, [number, number]>> = {
  left: [90, 1],
  right: [254, 1],
  veil: [420, 0],
  killed: [586, 0],
  cliff: [586, 1],
  loretta: [752, 0],
  joined: [752, 1],
  academyKey: [1084, 0],
  wolf: [1084, 1],
  queen: [1084, 2],
  lift: [172, 2],
  altus: [334, 3],
  scheme: [660, 3],
  amber: [198, 4],
  charm: [198, 5],
  grace: [423, 4],
  intel: [837, 3],
}
export const center = (row: number) => 72 + row * 86
export const positions = Object.fromEntries(
  keys.map((k) => {
    const [x, r, name] = original[k]
    const [px, row] = moved[k] ?? [x + 85, r + 1]
    return [k, [px, row, name]]
  }),
) as Record<Key, [number, number, string]>
export const regions = [
  { name: '宁姆格福', from: 17, to: 163 },
  { name: '龙墓与盖利德', from: 181, to: 493 },
  { name: '湖之利耶尼亚', from: 513, to: 1157 },
]
const local: Record<string, [number, number, string?]> = {
  iron: [90, 0, '铁砥石刀'],
  greyoll: [254, 0],
  bridge: [420, 1],
  'sellia-beast': [420, 2],
  bellum: [918, 0, '剑刃戟'],
  bell1: [918, 1],
  'altus-beast': [110, 3],
  dynasty: [440, 5],
  roots: [837, 7, '深根底层 · 可选'],
}
fieldBattles.forEach((site, i) => {
  local[site.id] = [92 + 166 * (i % 7), 14 + Math.floor(i / 7), site.region]
})
export const boardHeight = 1232 + 86 * Math.ceil(fieldBattles.length / 7)
export const point = (id: string): [number, number] => [local[id][0], center(local[id][1])]
export function rewardHint(id: string) {
  const site = byId.get(id)!
  const reward =
    local[id][2] ??
    (site.tier
      ? '锻造石 [' + site.tier + '] ×' + site.qty
      : site.trade
        ? '矿工铃珠 [' + site.trade + ']'
        : '可选')
  return (site.night ? '夜间 · ' : '') + reward
}

const bends: Record<string, string> = {
  'cliff-altus':
    'M586 186 V208 Q586 227 564 227 H531 Q509 227 509 249 V266 Q509 285 488 285 H351 Q334 285 334 296',
  'scheme-charm': 'M660 358 V431 Q660 451 640 451 H316 Q296 451 296 471 V485 Q296 502 278 502',
  'joined-knife': 'M697 186 C697 231 550 240 550 300 V524 Q550 545 530 545 H350 Q335 545 335 554',
  'joined-delivered': 'M752 186 V607 Q752 622 735 622 H350 Q335 622 335 640',
  'radahn-joined': 'M910 502 H951 V220 Q951 202 933 202 H856 Q840 202 840 186 V158 H832',
  'altus-sentinel': 'M279 358 Q279 369 266 369 H55 Q29 369 29 394 V950 Q29 973 52 973 H175 V984',
  'queen-ring': 'M1084 272 V825 Q1084 846 1063 846 H819',
  'queen-capital': 'M1157 244 H1174 V976 H385 V984',
  'radahn-capital': 'M910 502 H951 V964 H335 V984',
  'forge-duo': 'M785 1132 V1147 H385 V1138',
  'mimic-roots': 'M610 616 C610 651 837 617 837 640',
  'altus-dynasty': 'M407 330 H498 Q518 330 518 350 V429 C518 449 460 444 460 468',
}
export function link(from: Key, to: Key | { id: string }) {
  const bend = bends[from + '-' + (typeof to === 'string' ? to : to.id)]
  if (bend) return bend
  const [x, r] = positions[from],
    y = center(r)
  const [u, v] = typeof to === 'string' ? [positions[to][0], center(positions[to][1])] : point(to.id)
  if (y === v) {
    const d = Math.sign(u - x)
    return 'M' + (x + 73 * d) + ' ' + y + ' H' + (u - 80 * d)
  }
  const mid = (y + v) / 2
  return 'M' + x + ' ' + (y + 28) + ' C' + x + ' ' + mid + ' ' + u + ' ' + mid + ' ' + u + ' ' + (v - 34)
}
