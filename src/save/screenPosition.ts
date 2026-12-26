import { hasTile } from './mapTiles.ts'
import type { MapPosition, MapLayer } from './projectPosition.ts'

export type Pixel = { x: number; y: number }
export type Placement = { left: number; top: number; scale: number }
export type Reading = { placement?: Placement; icon?: Pixel; direction?: string }

export function toScreen({ x, y }: Pixel, m: Placement): Pixel {
  return { x: x * m.scale + m.left, y: y * m.scale + m.top }
}

export function fromScreen(p: Pixel, m: Placement, layer: MapLayer): MapPosition | undefined {
  if (!Number.isFinite(m.scale) || m.scale <= 0) return
  const x = (p.x - m.left) / m.scale,
    y = (p.y - m.top) / m.scale
  if (!hasTile(layer, 6, Math.floor(x / 256), Math.floor(y / 256))) return
  return { x, y, layer }
}

// 玩家手动点选两个相距较远的地标，用方向和比例检查两次点选是否一致。
export type Anchor = { map: MapPosition; screen: Pixel }
export function fitLandmarks(a: Anchor, b: Anchor): Placement | undefined {
  if (a.map.layer !== b.map.layer) return
  const dx = b.map.x - a.map.x,
    dy = b.map.y - a.map.y
  const u = b.screen.x - a.screen.x,
    v = b.screen.y - a.screen.y
  if (Math.hypot(u, v) < 90 || Math.hypot(dx, dy) < 35) return
  const scale = (dx * u + dy * v) / (dx * dx + dy * dy)
  if (scale < 0.02 || scale > 3 || Math.hypot(dx * scale - u, dy * scale - v) > 9) return
  return {
    scale,
    left: (a.screen.x + b.screen.x - scale * (a.map.x + b.map.x)) / 2,
    top: (a.screen.y + b.screen.y - scale * (a.map.y + b.map.y)) / 2,
  }
}

export function sameLocation(a: MapPosition | undefined, b: MapPosition) {
  return !!a && a.layer === b.layer && Math.hypot(a.x - b.x, a.y - b.y) <= 24
}
