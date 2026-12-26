import type { SavePosition } from './savePosition.ts'

export const MAP_SIZE = 10496
export type MapLayer = 'M00' | 'M01' | 'M10'
export type MapPosition = { layer: MapLayer; x: number; y: number }

// 坐标依据和可用范围见 docs/project-position.md。每行是场景原点在原始尺寸底图上的位置。
type Origin = [layer: MapLayer, x: number, y: number]
const capital: Origin = ['M00', 4497, 3321]
const keep: Origin = ['M10', 5298, 4633]
const origins: Partial<Record<string, Origin>> = {
  m10_00: ['M00', 3331, 6810],
  m10_01: ['M00', 2817, 6610],
  m11_00: capital,
  m11_05: capital,
  m12_03: ['M01', 4831, 2916],
  m12_04: ['M01', 1664, 6016],
  m12_05: ['M01', 4016, 8034],
  m12_07: ['M01', 3840, 8192],
  m12_08: ['M01', 3842, 8195],
  m12_09: ['M01', 3842, 8195],
  m13_00: ['M00', 8489, 4836],
  m14_00: ['M00', 1808, 4798],
  m15_00: ['M00', 5614, 1369],
  m16_00: ['M00', 2188, 2834],
  m18_00: ['M00', 3859, 7398],
  m19_00: capital,
  m20_00: ['M10', 4332, 5595],
  m20_01: ['M10', 4352, 5070],
  m21_00: keep,
  m21_01: keep,
  m21_02: keep,
  m22_00: ['M10', 5504, 7440],
  m28_00: ['M10', 5472, 6128],
  m34_10: ['M00', 3331, 6810],
  m34_11: ['M00', 2917, 5210],
  m34_12: ['M00', 3968, 3712],
  m34_13: ['M00', 5504, 6016],
  m34_14: capital,
  m34_16: ['M00', 2917, 5210],
  m35_00: capital,
  m39_20: ['M00', 2481, 2295],
}

// 部分小型地下城的原点与地表小格中心重合，按地表格子的列、行计算。
const gridByDungeon: Partial<Record<string, [number, number]>> = {
  m30_00: [43, 33],
  m30_01: [45, 34],
  m30_02: [41, 37],
  m30_03: [33, 43],
  m30_04: [43, 38],
  m30_05: [39, 48],
  m30_06: [39, 41],
  m30_07: [38, 52],
  m30_08: [40, 52],
  m30_09: [37, 53],
  m30_10: [45, 51],
  m30_11: [43, 39],
  m30_12: [36, 51],
  m30_13: [45, 52],
  m30_14: [47, 40],
  m30_15: [48, 36],
  m30_16: [52, 41],
  m30_17: [50, 53],
  m30_18: [50, 53],
  m30_19: [50, 55],
  m30_20: [49, 54],
  m31_00: [43, 37],
  m31_01: [44, 34],
  m31_02: [42, 33],
  m31_03: [42, 37],
  m31_04: [39, 40],
  m31_05: [37, 41],
  m31_06: [34, 45],
  m31_07: [37, 53],
  m31_09: [37, 55],
  m31_10: [51, 40],
  m31_11: [50, 39],
  m31_12: [50, 56],
  m31_15: [41, 36],
  m31_17: [43, 39],
  m31_18: [41, 51],
  m31_19: [37, 52],
  m31_20: [48, 39],
  m31_21: [47, 38],
  m31_22: [53, 56],
  m32_00: [43, 33],
  m32_01: [42, 37],
  m32_02: [37, 47],
  m32_04: [39, 53],
  m32_05: [41, 52],
  m32_07: [46, 39],
  m32_08: [49, 39],
  m32_11: [47, 55],
  m40_00: [47, 46],
  m40_01: [44, 46],
  m40_02: [51, 43],
  m41_00: [45, 44],
  m41_01: [50, 43],
  m41_02: [46, 40],
  m42_00: [48, 42],
  m42_02: [48, 44],
  m42_03: [48, 48],
  m43_00: [46, 44],
  m43_01: [48, 41],
}

function gridOrigin(layer: MapLayer, column: number, row: number, size = 256): Origin {
  return [layer, (column + 0.5) * size - 7168, 16640 - (row + 0.5) * size]
}

function originFor({ mapId, x, z }: SavePosition): Origin | undefined {
  const field = /^m(60|61)_(\d{2})_(\d{2})_[01]([012])$/.exec(mapId)
  if (field) {
    const [, area, column, row, tier] = field
    return gridOrigin(
      area === '60' ? 'M00' : 'M10',
      Number(column),
      Number(row),
      256 * 2 ** Number(tier),
    )
  }
  const dungeon = /^(m\d{2}_\d{2})_00_00$/.exec(mapId)?.[1]
  if (!dungeon) return
  const grid = gridByDungeon[dungeon]
  if (grid) return gridOrigin(dungeon.startsWith('m4') ? 'M10' : 'M00', ...grid)

  // 同一场景的多个入口有少量偏差，用离角色最近的参照点。
  const distance = (a: number, b: number) => Math.hypot(x - a, z - b)
  if (dungeon === 'm12_01') {
    return distance(1693, 1246) < Math.min(distance(-800, -1586), distance(401, -123))
      ? ['M01', 2341, 4531]
      : ['M01', 2376, 4537]
  }
  if (dungeon === 'm12_02') {
    return distance(1550, 1911) < distance(929, 1188) ? ['M01', 3842, 8195] : ['M01', 3840, 8192]
  }
  if (dungeon === 'm34_15') {
    return distance(22, 82) < distance(5, 28) ? ['M00', 5994, 4818] : ['M00', 5995, 4819]
  }
  return origins[dungeon]
}

export function projectPosition(position?: SavePosition): MapPosition | undefined {
  if (!position || ![position.x, position.y, position.z].every(Number.isFinite)) return
  const origin = originFor(position)
  if (!origin) return
  const [layer, left, top] = origin
  const x = left + position.x
  const y = top - position.z
  if (x < 0 || x >= MAP_SIZE || y < 0 || y >= MAP_SIZE) return
  return { layer, x, y }
}
