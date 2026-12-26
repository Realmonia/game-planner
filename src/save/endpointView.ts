import type { MapPosition } from './projectPosition.ts'
import type { Walkthrough } from './walkthroughs.ts'

export function endpointView(
  { start, end }: Pick<Walkthrough, 'start' | 'end'>,
  width: number,
  height: number,
): { focus: MapPosition; scale: number } {
  const focus = { layer: start.layer, x: (start.x + end.x) / 2, y: (start.y + end.y) / 2 }
  // 上下为地名、指北针和地图按钮留空。小窗口里仍给两点之间留出距离。
  const marginX = Math.min(108, width * 0.4)
  const marginY = Math.min(104, Math.max(68, height * 0.39))
  const horizontal = (width - 2 * marginX) / Math.max(1, Math.abs(end.x - start.x))
  const vertical = (height - 2 * marginY) / Math.max(1, Math.abs(end.y - start.y))
  return { focus, scale: Math.max(0.03125, Math.min(2, horizontal, vertical)) }
}
