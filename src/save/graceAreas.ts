import type { Id } from '../games/elden-ring/world.ts'
import type { Key } from '../games/elden-ring/progress.ts'

// 地下墓地与洞窟按副本编号排列，不能按前缀推断所属大区。
const separate: Partial<Record<Id, number[]>> = {
  start: [71800, 71801, 71190, 73002, 73004, 73011, 73100, 73103, 73115, 73117, 73201],
  weep: [73000, 73001, 73101, 73102, 73200],
  storm: [73410, 73412],
  lake: [73003, 73005, 73006, 73104, 73105, 73106, 73202, 73420, 73421, 73422, 73900, 73901, 73902],
  caria: [76214, 76228, 76230, 76231, 76232, 76238, 76247],
  dragon: [73110, 73440, 73441],
  caelid: [73014, 73015, 73016, 73111, 73120, 73121, 73207, 73208, 73257],
  red: [76419, 76420, 76422],
  altus: [
    73007, 73008, 73010, 73012, 73013, 73118, 73119, 73204, 73205, 73430, 73431, 73432, 73450, 73451,
  ],
  gelmir: [73009, 73107, 73109],
  city: [73460],
  end: [71900],
  snow: [73019, 73020, 73112, 73211],
  peak: [73017, 73018, 73122],
  nokron: [71220, 71221, 71224, 71225, 71226, 71271],
  siofra: [71222, 71223, 71227, 71270],
  main: [71214],
  nokstella: [71215, 71219],
  rot: [71216, 71218, 71240],
}
const ranges: [number, number, Id][] = [
  [76100, 76149, 'start'],
  [76150, 76199, 'weep'],
  [71000, 71008, 'storm'],
  [76200, 76249, 'lake'],
  [76250, 76252, 'moon'],
  [71400, 71403, 'academy'],
  [76400, 76449, 'caelid'],
  [76450, 76456, 'dragon'],
  [76300, 76349, 'altus'],
  [76350, 76357, 'gelmir'],
  [71600, 71607, 'manor'],
  [71100, 71109, 'city'],
  [71120, 71125, 'ash'],
  [73500, 73504, 'city'],
  [76500, 76549, 'peak'],
  [76550, 76653, 'snow'],
  [71500, 71508, 'halig'],
  [71300, 71310, 'farum'],
  [71210, 71213, 'ainsel'],
  [71230, 71235, 'root'],
  [71250, 71253, 'mohg'],
]
export function graceRegion(id: number): Id {
  for (const [key, values] of Object.entries(separate)) if (values.includes(id)) return key as Id
  const range = ranges.find(([a, b]) => id >= a && id <= b)
  if (!range) throw Error('尚未核对赐福所属地区 ' + id)
  return range[2]
}

// 只安排核对过的前置。地点的点亮记录和抵达该地区是两件事。
const requirements: Partial<Record<number, Key>> = {
  71190: 'hold',
  71000: 'godrick',
  71001: 'iron',
  71400: 'queen',
  71401: 'wolf',
  73900: 'killed',
  76232: 'loretta',
  76228: 'loretta',
  76238: 'loretta',
  76247: 'delivered',
  76422: 'radahn',
  76313: 'dominula',
  76322: 'elemer',
  71600: 'rykard',
  71601: 'noble',
  71603: 'prisonTown',
  71604: 'prisonTown',
  71606: 'virgins',
  71100: 'morgott',
  71101: 'shade',
  71108: 'fortManor',
  73500: 'omen',
  73504: 'omen',
  71900: 'beast',
  76500: 'morgott',
  76509: 'giant',
  76510: 'giant',
  76524: 'niall',
  71500: 'malenia',
  71505: 'tree-knight',
  71300: 'maliketh',
  71301: 'placidusax',
  71302: 'duo',
  71210: 'nok-dragon',
  71220: 'roots',
  71221: 'mimic',
  71230: 'champions',
  71240: 'astel',
  71250: 'blood-lord',
  73016: 'radahn',
}
const areaGates: Partial<Record<Id, Key>> = {
  academy: 'academyKey',
  altus: 'altus',
  gelmir: 'altus',
  manor: 'manorGate',
  city: 'capital',
  peak: 'rold',
  snow: 'secret',
  farum: 'forge',
  ash: 'maliketh',
  end: 'beast',
  siofra: 'siofraWell',
  nokron: 'nokron',
  root: 'deepAccess',
  ainsel: 'ainselWell',
  main: 'necropolis',
  nokstella: 'necropolis',
  rot: 'lakeRot',
  moon: 'moon',
  mohg: 'mohgAccess',
}
export function graceGate(id: number) {
  if (id >= 73500 && id <= 73504 && !requirements[id]) return 'shunningGrounds'
  if (id === 71109 || id === 73460 || id === 71607) return
  if (id >= 71501 && id <= 71504) return 'tree-knight'
  if (id >= 71506 && id <= 71508) return 'ordina'
  if (id > 71002 && id <= 71008 && id !== 71008) return 'iron'
  return requirements[id] ?? areaGates[graceRegion(id)]
}
