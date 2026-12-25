import { mapRegion } from '../games/elden-ring/itinerary.ts'
import { isRuneEdge } from '../games/elden-ring/greatRunes.ts'
import { atlas, type Id, type Layer } from '../games/elden-ring/world.ts'
import { nodes, type Node } from './model.ts'

export type Point = { x: number; y: number }
type Region = [Layer, number, number, number, number]
// Relative geography, with room for the encounters in each region. The capitals
// share the same location in game but have separate milestones here.
const regions: Record<Id, Region> = {
  halig: ['surface', 764, 68, 134, 54],
  snow: ['surface', 778, 193, 102, 70],
  peak: ['surface', 1057, 166, 173, 138],
  farum: ['surface', 1173, 447, 102, 103],
  gelmir: ['surface', 266, 166, 82, 78],
  manor: ['surface', 103, 117, 74, 61],
  altus: ['surface', 512, 182, 171, 141],
  city: ['surface', 737, 355, 146, 93],
  ash: ['surface', 943, 402, 71, 44],
  end: ['surface', 953, 314, 58, 41],
  caria: ['surface', 110, 284, 97, 81],
  lake: ['surface', 310, 414, 167, 145],
  academy: ['surface', 92, 487, 75, 100],
  moon: ['surface', 162, 671, 124, 65],
  storm: ['surface', 354, 610, 80, 57],
  start: ['surface', 579, 629, 161, 114],
  weep: ['surface', 611, 803, 134, 62],
  caelid: ['surface', 886, 662, 153, 109],
  red: ['surface', 1076, 773, 98, 71],
  dragon: ['surface', 920, 524, 138, 66],
  root: ['underground', 716, 156, 190, 105],
  main: ['underground', 365, 197, 86, 69],
  nokstella: ['underground', 184, 313, 96, 73],
  ainsel: ['underground', 383, 446, 100, 79],
  rot: ['underground', 180, 602, 139, 130],
  nokron: ['underground', 684, 432, 190, 147],
  siofra: ['underground', 790, 733, 155, 108],
  mohg: ['underground', 1110, 598, 144, 133],
}

// Some source records describe the reward destination. Locate the action itself.
export const regionOf = (n: Node): Id => mapRegion[n.id as keyof typeof mapRegion] ?? n.place

const anchors: Record<string, [number, number]> = {
  altus: [453, 199],
  sentinel: [642, 242],
  lift: [393, 302],
  killed: [264, 284],
  cliff: [312, 273],
  grace: [504, 269],
  rold: [946, 228],
  niall: [936, 138],
  giant: [1127, 237],
  forge: [1206, 199],
  'tree-knight': [814, 85],
  malenia: [703, 56],
  capital: [684, 305],
  morgott: [820, 324],
  left: [682, 689],
  right: [1028, 495],
  veil: [752, 617],
  radahn: [1129, 772],
  festival: [1040, 727],
  iron: [388, 626],
  godrick: [331, 597],
  academyKey: [202, 409],
  moon: [195, 635],
  nokron: [678, 543],
  roots: [655, 325],
  mimic: [689, 433],
  knife: [551, 401],
}
// Keep maps in geographic coordinates but make room for the denser graph.
export const mapScale = 1.75
export const areas = (Object.keys(regions) as Id[]).map((id) => {
  const [layer, x, y, rx, ry] = regions[id]
  return {
    id,
    name: atlas[id].name,
    layer,
    x: x * mapScale,
    y: y * mapScale,
    rx: rx * mapScale,
    ry: ry * mapScale,
  }
})
export const planeOf = (n: Node) => regions[regionOf(n)][0]
export const layers = {
  surface: nodes.filter((n) => planeOf(n) === 'surface'),
  underground: nodes.filter((n) => planeOf(n) === 'underground'),
}
export const connections = nodes.flatMap((t) =>
  t.parents.map((from) => ({ from, to: t.id, rune: isRuneEdge(from, t.id) })),
)

const adjacent = new Map(nodes.map((n) => [n.id, new Set<string>()]))
for (const { from, to } of connections) {
  adjacent.get(from)!.add(to)
  adjacent.get(to)!.add(from)
}
export function neighborhood(center: string, depth: 1 | 2) {
  const ids = new Set([center])
  for (let i = 0; i < depth; i++)
    for (const id of [...ids]) for (const next of adjacent.get(id)!) ids.add(next)
  return ids
}

// Relax once against fixed regional anchors, never against the selected route.
// This keeps the geography stable when adding, undoing or reordering battles.
function arrange(layer: Layer) {
  const group = layers[layer]
  const seeds = new Map<Id, number>()
  const counts = new Map<Id, number>()
  for (const t of group) counts.set(regionOf(t), (counts.get(regionOf(t)) ?? 0) + 1)
  const dots = group.map((n) => {
    const region = regionOf(n)
    const [, cx, cy, rx, ry] = regions[region]
    const index = seeds.get(region) ?? 0
    seeds.set(region, index + 1)
    const angle = index * 2.4 + cx,
      radius = counts.get(region) === 1 ? 0 : Math.sqrt((index + 0.25) / counts.get(region)!)
    const [x, y] = anchors[n.id] ?? [
      cx + rx * radius * Math.cos(angle),
      cy + ry * radius * Math.sin(angle),
    ]
    return {
      x: x * mapScale,
      y: y * mapScale,
      baseX: x * mapScale,
      baseY: y * mapScale,
      cx: cx * mapScale,
      cy: cy * mapScale,
      rx: rx * mapScale,
      ry: ry * mapScale,
      id: n.id,
      anchored: !!anchors[n.id] || counts.get(region) === 1,
    }
  })
  const points = Object.fromEntries(dots.map((d) => [d.id, d]))
  const links = connections.filter((l) => points[l.from] && points[l.to])
  for (let tick = 0; tick < 140; tick++) {
    const strength = Math.max(0, 1 - tick / 72)
    for (const d of dots) {
      const spring = (d.anchored ? 0.55 : 0.07) * strength
      d.x += (d.baseX - d.x) * spring
      d.y += (d.baseY - d.y) * spring
      const dist = Math.hypot((d.x - d.cx) / d.rx, (d.y - d.cy) / d.ry)
      if (dist > 1) {
        d.x += (d.cx - d.x) * (1 - 1 / dist) * strength
        d.y += (d.cy - d.y) * (1 - 1 / dist) * strength
      }
    }
    for (const edge of links) {
      const a = points[edge.from],
        b = points[edge.to]
      const dx = b.x - a.x,
        dy = b.y - a.y
      const force = Math.min(0.026, 3 / (Math.hypot(dx, dy) || 1)) * strength
      a.x += dx * force
      a.y += dy * force
      b.x -= dx * force
      b.y -= dy * force
    }
    for (let i = 0; i < dots.length; i++) {
      const a = dots[i]
      for (let j = 0; j < i; j++) {
        const b = dots[j]
        const dx = b.x - a.x,
          dy = b.y - a.y
        const clearance = layer === 'surface' ? 56 : 148
        if (Math.abs(dx) >= clearance || Math.abs(dy) >= clearance) continue
        const dist = Math.hypot(dx, dy) || 0.01
        if (dist >= clearance) continue
        const push = ((clearance - dist) / dist) * 0.51
        a.x -= dx * push
        a.y -= dy * push
        b.x += dx * push
        b.y += dy * push
      }
      a.x = Math.min(1263 * mapScale, Math.max(37 * mapScale, a.x))
      a.y = Math.min(850 * mapScale, Math.max(30 * mapScale, a.y))
    }
  }
  return points
}
export const geography: Record<string, Point> = { ...arrange('surface'), ...arrange('underground') }

// In local view distance denotes hops. Preserve compass order inside each ring.
export function localPositions(center: string, depth: 1 | 2) {
  const origin = geography[center]
  const points: Record<string, Point> = { [center]: { x: 650, y: 440 } }
  for (const i of [1, 2] as const) {
    if (i > depth) break
    const angle = (id: string) => Math.atan2(geography[id].y - origin.y, geography[id].x - origin.x)
    const ids = [...neighborhood(center, i)]
      .filter((id) => !points[id])
      .sort((a, b) => angle(a) - angle(b))
    const large = i === depth
    ids.forEach((id, k) => {
      const t = angle(ids[0]) + (k * Math.PI * 2) / ids.length
      points[id] = {
        x: 650 + Math.cos(t) * (large ? 510 : 289),
        y: 440 + Math.sin(t) * (large ? 331 : 178),
      }
    })
  }
  return points
}

// Keep long links away from unrelated nodes. Score the transverse distance
// to a few quadratic arcs in map space, so zoom and hover don't reroute them.
export function edgeBends(coords: Record<string, Point>) {
  const nodes = Object.values(coords)
  const bends: Record<string, number> = {}
  for (const { from, to } of connections) {
    const a = coords[from],
      b = coords[to]
    if (!a || !b) continue
    const dx = b.x - a.x,
      dy = b.y - a.y
    const length = Math.hypot(dx, dy)
    if (!length) continue
    const obstacles = nodes.flatMap((p) => {
      const x = p.x - a.x,
        y = p.y - a.y
      const t = (x * dx + y * dy) / (length * length)
      const offset = (y * dx - x * dy) / length
      return t > 0 && t < 1 && Math.abs(offset) < 100 ? [{ t, offset }] : []
    })
    let best = Infinity
    for (const fraction of [0.075, -0.075, 0, 0.14, -0.14, 0.22, -0.22]) {
      const bend = Math.max(-145, Math.min(145, length * fraction))
      let penalty = Math.abs(fraction - 0.075) * 18
      for (const { t, offset } of obstacles) {
        const distance = Math.abs(offset - 2 * t * (1 - t) * bend)
        penalty += Math.max(0, 18 - distance)
      }
      if (penalty < best) {
        best = penalty
        bends[from + ':' + to] = bend / length
      }
    }
  }
  return bends
}
