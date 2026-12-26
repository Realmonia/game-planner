import { mapPoints, type MapPoint } from './mapPoints.ts'
import type { MapPosition } from './projectPosition.ts'

const directions = ['东', '东南', '南', '西南', '西', '西北', '北', '东北']

export function nearbyPoints(
  center: MapPosition | undefined,
  completed: ReadonlySet<string>,
  kind?: MapPoint['kind'],
) {
  if (!center || !Number.isFinite(center.x) || !Number.isFinite(center.y)) return []
  const candidates = mapPoints
    .filter(
      (p) =>
        p.layer === center.layer &&
        (!kind || p.kind === kind) &&
        !(p.collectionId && completed.has(p.collectionId)),
    )
    .map((point) => {
      const dx = point.x - center.x
      const dy = point.y - center.y
      const distance = Math.hypot(dx, dy)
      // 原图向右为东，向下为南。重合的标记可能位于不同楼层。
      const sector = Math.round((Math.atan2(dy, dx) * 4) / Math.PI)
      const direction = distance < 0.5 ? '图上重合' : directions[(sector + 8) % 8]
      return { point, distance, direction }
    })
    .sort((a, b) => a.distance - b.distance)

  const seen = new Set<string>()
  const result = []
  for (const row of candidates) {
    const { point } = row
    // 同名人物和材料只列最近一处。王城和灰城共用位置的赐福保留各自的点亮记录。
    const key = point.kind === 'grace' ? point.x + ',' + point.y : point.kind + '/' + point.name
    if (seen.has(key)) continue
    seen.add(key)
    result.push(row)
    if (result.length === 3) break
  }
  return result
}
