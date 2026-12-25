// 存档将 1000 个事件放在连续的 125 字节里，组号在不同地区不连续。
// 本体的组号和位置核对依据见 docs/save-reader.md。没有对应位置时返回未知。
const areas = new Map<number, number>()

function area(first: number, index: number, count = 1) {
  for (let i = 0; i < count; i++) areas.set(first + i, index + 9 * i)
}

area(1000, 11067, 2)
area(1100, 11103)
area(1105, 11112)
area(1110, 11121)
area(1200, 11157, 10)
for (let i = 0; i <= 6; i++) area(1300 + 100 * i, 11247 + 27 * i)
area(3500, 11436)
area(3920, 11463)
area(3410, 11607, 6)
area(4000, 11697)
area(4500, 11706, 3)
area(3000, 11787, 21)
area(3100, 12057, 16)
area(3117, 12201, 6)
area(3200, 12327, 3)
area(3204, 12354)
area(3205, 12372)
area(3207, 12381, 2)
area(3211, 12399)
area(124138, 12867)
area(124238, 12876)
area(124336, 12885)
area(124435, 12894)
area(124233, 12903)
area(124431, 12912)
area(123647, 13137)
area(123847, 13146)
area(123747, 13155, 2)
area(123449, 13173)
area(123849, 13182)
area(124054, 13407)
area(124253, 13416)
area(124552, 13425)
area(125139, 13677)
area(125238, 13686)
area(115155, 13947)
area(125155, 13956)
area(115456, 13965)
area(125456, 13974)
area(125252, 13983, 2)
area(125352, 14001)
area(124758, 14010)
area(124855, 14019)
area(114856, 14028)
area(124856, 14037)
area(124954, 14046)
area(125157, 14055)

function block(group: number) {
  if (group < 10) return group
  if (group >= 60 && group < 100) return group - 50
  if (group >= 100 && group < 1000 && group % 10 === 0) return 40 + group / 10
  const map = Math.floor(group / 10)
  const part = group % 10
  const first = areas.get(map)
  if (first !== undefined && part !== 6) return first + (part < 6 ? part : part - 1)

  // 地表每个地图格只有 7 组，地图行之间留有空隙。
  const column = Math.floor(map / 100)
  const row = map % 100
  const within = [0, 2, 4, 5, 7, 8, 9].indexOf(part)
  if (within < 0) return null
  if (map === 109900) return 11060 + within
  if (column < 1030 || column > 1062 || row < 29 || row > 64) return null
  return 1848 + (column - 1030) * 280 + (row - 29) * 7 + within
}

export function readFlag(flags: Uint8Array, id: number) {
  if (!Number.isSafeInteger(id) || id < 0) return null
  const index = block(Math.floor(id / 1000))
  if (index === null) return null
  const offset = index * 125 + Math.floor((id % 1000) / 8)
  if (offset >= flags.length) return null
  return (flags[offset] & (128 >> (id % 8))) !== 0
}
