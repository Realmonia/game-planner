import type { MapLayer, MapPosition } from './projectPosition.ts'

export type MapSource = 'online' | ReadonlyMap<string, File>
export const tileRoot =
  'https://raw.githubusercontent.com/EthanShoeDev/elden-ring-compass/43ea2265e0fc4afdbba4443eb3c21d2eec8c0556/packages/data/images/map-tiles/'

export const layers = {
  M00: '交界地',
  M01: '地下',
  M10: '幽影之地',
} as const

// 区域边界按原图最大比例下的 256 像素图块计数，右侧和底部不含在范围内。
const bounds = {
  M00: [0, 0, 38, 36],
  M01: [2, 6, 27, 33],
  M10: [11, 7, 31, 31],
} as const

export function overview(layer: keyof typeof layers, width: number, height: number) {
  const [left, top, right, bottom] = bounds[layer]
  return {
    layer,
    x: (left + right) * 128,
    y: (top + bottom) * 128,
    scale: Math.min(width / ((right - left) * 256), height / ((bottom - top) * 256)),
  }
}

// 地下只有部分区域绘有地图。每行从西往东用各位表示有图的位置，避免请求不存在的图片。
// 来源与检查方法见 docs/world-map.md。
const underground = [
  [1],
  [1, 1],
  [3, 3, 2],
  [6, 7, 15, 15, 4],
  [0, 60, 62, 63, 63, 127, 127, 120, 48],
  [0, 0, 0, 4064, 4064, 4088, 4094, 2046, 2046, 3070, 8062, 16254, 16286, 16268, 16256, 7936, 3584],
  [
    0, 0, 0, 0, 0, 0, 4186112, 8386560, 16775168, 16776192, 16776704, 8388544, 8388592, 8388600, 4194296,
    4194300, 2097148, 2097148, 1048572, 4718588, 33308668, 66994172, 134160380, 134153212, 67076604,
    134185464, 134185072, 134184960, 134184960, 134152192, 33488896, 16515072, 7864320,
  ],
]

export function hasTile(layer: MapLayer, zoom: number, x: number, y: number) {
  if (layer === 'M01') return x >= 0 && x < 27 && !!(underground[zoom][y] & (1 << x))
  const [left, top, right, bottom] = bounds[layer]
  const step = 2 ** (6 - zoom)
  return (x + 1) * step > left && x * step < right && (y + 1) * step > top && y * step < bottom
}

export function visibleTiles(center: MapPosition, scale: number, width: number, height: number) {
  const zoom = Math.max(0, Math.min(6, Math.ceil(6 + Math.log2(scale))))
  const span = 256 * 2 ** (6 - zoom)
  const halfWidth = width / (2 * scale),
    halfHeight = height / (2 * scale)
  const tiles = []
  for (let y = Math.floor((center.y - halfHeight) / span); y < (center.y + halfHeight) / span; y++) {
    for (let x = Math.floor((center.x - halfWidth) / span); x < (center.x + halfWidth) / span; x++) {
      if (!hasTile(center.layer, zoom, x, y)) continue
      const left = Math.round((x * span - center.x) * scale + width / 2)
      const top = Math.round((y * span - center.y) * scale + height / 2)
      tiles.push({
        path: center.layer + '/base/' + zoom + '/' + y + '/' + x + '.webp',
        style: {
          left,
          top,
          width: Math.round(((x + 1) * span - center.x) * scale + width / 2) - left,
          height: Math.round(((y + 1) * span - center.y) * scale + height / 2) - top,
        },
      })
    }
  }
  return tiles
}

export function localTiles(files: FileList) {
  const tiles = new Map<string, File>()
  for (const file of files) {
    const match = file.webkitRelativePath.match(
      /(?:^|\/)(M(?:00|01|10)\/base\/[0-6]\/\d{1,2}\/\d{1,2}\.webp)$/,
    )
    if (match && file.type === 'image/webp') tiles.set(match[1], file)
  }
  return tiles
}
