import { keyNodeIds, milestones } from './graphScope'
import { capitalRunes } from '../games/elden-ring/greatRunes'
import { GraphKey, NodeMenu, portals, planeNames } from './GraphHints'
import { graphChange, isExcluded, type Command } from './graphActions'
import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react'
import { Focus, ZoomIn, ZoomOut, LocateFixed } from 'lucide-react'
import { atlas, type Layer } from '../games/elden-ring/world'
import { rules, type Key } from '../games/elden-ring/progress'
import { by, hint, type Journey, type Node, type Plan } from './model'
import {
  edgeBends,
  areas,
  mapScale,
  connections,
  geography,
  layers,
  localPositions,
  planeOf,
  regionOf,
  type Point,
} from './geography'

type Props = {
  p: Plan
  j: Journey
  selected: Node
  open: boolean
  focusRequest: number
  choose: (id: string) => void
  commit: (node: Node, next: Plan) => void
  close: () => void
}
type Box = Point & { w: number; h: number }
const fit = { x: 0, y: 0, z: 1 }
function placeLabels(width: number, height: number, boxes: Box[]) {
  function reserve(text: string, point: Point, size: number, force = false, heading = false) {
    const maxWidth = heading ? width : Math.min(width * 0.28, 192)
    const w = Math.min(text.length * size, maxWidth) + (heading ? 10 : 5),
      h = size + 5
    const { x, y } = point
    const tries = heading
      ? [
          [0, 0],
          [0, 22],
          [-26, 0],
          [26, 0],
          [0, 42],
          [-32, 18],
          [32, 18],
          [0, -17],
        ]
      : [
          [0, 22],
          [0, -22],
          [w / 2 + 13, 0],
          [-w / 2 - 13, 0],
          [w / 2 + 8, 18],
          [-w / 2 - 8, 18],
          [w / 2 + 8, -18],
          [-w / 2 - 8, -18],
          [16, 20],
          [-16, 20],
          [16, -20],
          [-16, -20],
          [w / 2 - 4, -24],
          [4 - w / 2, -24],
          [w / 2 - 4, 24],
          [4 - w / 2, 24],
        ]
    for (const [dx, dy] of tries) {
      const a = x + dx,
        b = y + dy
      if (a - w / 2 < 0 || b - h / 2 < 0 || a + w / 2 > width || b + h / 2 > height) continue
      if (boxes.some((r) => Math.abs(a - r.x) * 2 < w + r.w && Math.abs(b - r.y) * 2 < h + r.h)) continue
      boxes.push({ x: a, y: b, w, h })
      return { left: a, top: b, fontSize: size, maxWidth }
    }
    if (force && x >= 0 && x <= width && y >= 0 && y <= height)
      return {
        left: Math.max(w / 2, Math.min(width - w / 2, x)),
        top: y < 34 ? y + 23 : y - 23,
        fontSize: size,
        maxWidth,
        forced: true,
      }
  }
  return reserve
}

function zoomAt(view: typeof fit, delta: number, origin: Point) {
  const z = Math.min(6, Math.max(1, view.z * delta))
  if (z === 1) return fit
  return {
    z,
    x: origin.x - ((origin.x - view.x) * z) / view.z,
    y: origin.y - ((origin.y - view.y) * z) / view.z,
  }
}

export default function RouteGraph({
  p,
  j,
  selected: n,
  open,
  focusRequest,
  choose,
  commit,
  close,
}: Props) {
  const field = useRef<HTMLDivElement>(null)
  const drag = useRef<Point | null>(null)
  const [size, resize] = useState({ w: 1000, h: 690 })
  const [view, move] = useState(fit)
  const [layer, setLayer] = useState(planeOf(n))
  const [all, showAll] = useState(() => {
    try {
      return localStorage.getItem('gp.graph.scope') === 'all'
    } catch {
      return false
    }
  })
  const [depth, setDepth] = useState<0 | 1 | 2>(0)
  const [hover, inspect] = useState('')
  const [menu, setMenu] = useState<{ point: Point; node: Node }>()
  const [guide, setGuide] = useState(false)
  const [message, notify] = useState('')
  const pending = useRef<number | undefined>(undefined)
  const clearPending = () => window.clearTimeout(pending.current)
  useEffect(() => {
    if (!message) return
    const timer = window.setTimeout(() => notify(''), 4800)
    return () => window.clearTimeout(timer)
  }, [message])
  useEffect(() => {
    setMenu(undefined)
    setGuide(false)
    return clearPending
  }, [n.id, j, open, layer, depth])
  function add(t: Node) {
    clearPending()
    const result = graphChange(p, j, t, 'add')
    if (result.plan) {
      notify('')
      commit(t, result.plan)
    } else {
      choose(t.id)
      notify(t.short + ' · ' + result.reason)
    }
  }
  const actions = useMemo(() => {
    if (!menu) return []
    const t = menu.node
    const commands: Command[] = isExcluded(p, t) ? ['restore'] : ['add', 'remove', 'exclude']
    return commands.map((id) => {
      const { plan, reason } = graphChange(p, j, t, id)
      return {
        id,
        reason,
        run: () => {
          if (plan) commit(t, plan)
        },
      }
    })
  }, [menu, p, j, commit])
  const { w, h } = size
  const { z } = view
  const center = { x: w / 2, y: h / 2 }
  const coords = useMemo(() => (depth ? localPositions(n.id, depth) : geography), [n.id, depth])
  const selected = open || depth ? n.id : ''
  const visible = useMemo(() => {
    if (all) return layers
    const ids = keyNodeIds(p, j, selected)
    return {
      surface: layers.surface.filter((t) => ids.has(t.id)),
      underground: layers.underground.filter((t) => ids.has(t.id)),
    }
  }, [p, j, selected, all])
  const listing = depth ? Object.keys(coords).map((id) => by[id]) : visible[layer]
  const compact = !depth && !all
  const scale = depth ? 1 : mapScale
  const sx = ((w - 28) / (1300 * scale)) * z,
    sy = ((h - 16) / (880 * scale)) * z
  const project = ({ x, y }: Point) => ({
    x: center.x + view.x + (x - 650 * scale) * sx,
    y: center.y + view.y + (y - 440 * scale) * sy,
  })
  const points = Object.fromEntries(listing.map((t) => [t.id, project(coords[t.id])]))
  useLayoutEffect(() => {
    const el = field.current!
    const ob = new ResizeObserver(() => resize({ w: el.clientWidth, h: el.clientHeight }))
    ob.observe(el)
    function onWheel(e: WheelEvent) {
      e.preventDefault()
      const rect = el.getBoundingClientRect()
      const origin = {
        x: e.clientX - rect.left - rect.width / 2,
        y: e.clientY - rect.top - rect.height / 2,
      }
      move((v) => zoomAt(v, Math.exp(-Math.max(-150, Math.min(150, e.deltaY)) * 0.002), origin))
    }
    el.addEventListener('wheel', onWheel, { passive: false })
    return () => {
      ob.disconnect()
      el.removeEventListener('wheel', onWheel)
    }
  }, [])
  useLayoutEffect(() => {
    if (!open) return
    setLayer(planeOf(n))
    inspect('')
    if (depth || planeOf(n) !== layer) move(fit)
    else if (points[n.id]) {
      const { x, y } = points[n.id]
      if (x < 18 || y < 18 || x > w - 18 || y > h - 18)
        move((v) => ({ ...v, x: v.x + center.x - x, y: v.y + center.y - y }))
    }
  }, [n.id, open, focusRequest, depth])
  function changeScope(full: boolean) {
    clearPending()
    setMenu(undefined)
    inspect('')
    showAll(full)
    try {
      localStorage.setItem('gp.graph.scope', full ? 'all' : 'key')
    } catch {
      /* view-only preference */
    }
  }
  function changeLayer(next: Layer) {
    setLayer(next)
    setDepth(0)
    inspect('')
    notify('')
    move(fit)
    if (planeOf(n) !== next) close()
  }
  const focus = points[hover] ? hover : selected
  const battleByNode = new Map(j.battles.map((b) => [b.source?.id ?? b.id, b]))
  const host = battleByNode.get(selected)?.host
  const sources = j.battles.filter((b) => b.host === host && b.source)
  const near = (id: string, key = focus) =>
    key && (by[key].parents.includes(id) || by[id].parents.includes(key))
  const steps = new Map(listing.map((t) => [t.id, j.position(t.id)]))
  const bends = useMemo(
    () =>
      edgeBends(depth ? coords : Object.fromEntries(layers[layer].map((t) => [t.id, geography[t.id]]))),
    [depth, coords, layer],
  )
  const runes = useMemo(() => capitalRunes(j.items), [j])
  const edges = connections
    .filter((e) => points[e.from] && points[e.to])
    .map((e) => ({
      ...e,
      priority:
        e.from === focus || e.to === focus
          ? 2
          : e.rune
            ? runes.status(e.from) === 'before'
              ? 1
              : 0
            : steps.get(e.from) && steps.get(e.to)
              ? 1
              : 0,
    }))
    .sort((a, b) => a.priority - b.priority)
  const dots = listing.map((t) => {
    const id = t.id
    const i = steps.get(id)
    const battle = battleByNode.get(id)
    const related = !!(battle && battle.host === host && sources.length)
    const order = battle?.source && related ? sources.indexOf(battle) + 1 : 0
    const gap = !!(
      battle?.issues.length ||
      (!t.site && j.battles.some((b) => b.host === id && b.issues.length))
    )
    const arms = battle?.slots.filter((w) => w.chosen) ?? []
    const summary = gap
      ? '战前有缺口'
      : arms.length > 1
        ? arms.length + ' 把武器'
        : arms.length
          ? '进场 +' + arms[0].actual
          : battle?.planned
            ? '人物与物品'
            : ''
    const excluded = isExcluded(p, t)
    const status = battle?.source
      ? (gap ? '⚠ ' : '') +
        by[battle.host].short +
        '前' +
        (order ? ' · 补给战 ' + order + '/' + sources.length : '')
      : i
        ? (rules[id as Key]?.oneOf ? '解锁 · ' : '') +
          '第 ' +
          i +
          ' 步' +
          (summary ? ' · ' + summary : '')
        : excluded
          ? '已排除'
          : t.site
            ? p.workspace.rack.pins[id]
              ? '安排需调整'
              : hint(t)
            : '未排入'
    const star = p.workspace.stars.includes(id as Key)
    const major = milestones.has(id)
    const priority =
      id === selected
        ? 9
        : related
          ? 8
          : near(id, selected)
            ? 7
            : gap || star
              ? 6
              : i && major
                ? 5
                : i
                  ? 4
                  : major
                    ? 3
                    : !t.site
                      ? 2
                      : 1
    const point = points[id]
    return {
      id,
      t,
      point,
      i,
      status,
      priority,
      major,
      star,
      order,
      related,
      gap,
      excluded,
      supply: battle?.source ? battle.host : undefined,
    }
  })
  const reserve = placeLabels(
    w,
    h,
    dots.map((d) => ({ ...d.point, w: d.major || d.i ? 18 : 12, h: d.major || d.i ? 18 : 12 })),
  )
  const labels = new Map<string, ReturnType<typeof reserve>>()
  const ranked = [...dots].sort((a, b) => b.priority - a.priority)
  function name(d: (typeof dots)[number]) {
    if (all && d.priority < 3 && !depth && layer === 'surface' && z < (d.priority === 2 ? 1.35 : 1.7))
      return
    labels.set(
      d.id,
      reserve(
        (depth && planeOf(d.t) !== planeOf(n) ? '跨层 · ' : '') + d.t.short,
        d.point,
        d.priority >= 7 ? 14 : 12,
        d.priority === 9,
      ),
    )
  }
  const labelFirst = compact ? 4 : 5
  ranked.filter((d) => d.priority >= labelFirst).forEach(name)
  const occupied = new Set(listing.map(regionOf))
  const regions = depth
    ? []
    : areas
        .filter((a) => a.layer === layer && (!compact || occupied.has(a.id)))
        .map((a) => {
          const pos = project(a)
          const label = listing.some((t) => t.short === a.name && labels.get(t.id))
            ? undefined
            : reserve(a.name, { x: pos.x, y: pos.y - a.ry * sy * 0.89 }, z > 1.4 ? 16 : 14, false, true)
          return { ...a, pos, label }
        })
  ranked.filter((d) => d.priority < labelFirst).forEach(name)
  if (hover && points[hover] && !labels.get(hover)) {
    labels.set(hover, reserve(by[hover].short, points[hover], 14, true))
  }
  for (const d of ranked) {
    if (hover && near(d.id) && !labels.get(d.id)) labels.set(d.id, reserve(d.t.short, d.point, 12))
  }
  const active = dots.find((d) => d.id === focus)
  const target = points[selected] ?? center
  const zoom = (delta: number) =>
    move((v) => zoomAt(v, delta, { x: target.x - center.x, y: target.y - center.y }))
  return (
    <>
      <div className="planeTools" role="group" aria-label="规划图层">
        {!depth && (
          <div className="graphScope" role="group" aria-label="节点范围">
            <button
              aria-pressed={!all}
              onClick={() => changeScope(false)}
              title="当前路线、目标、装备来源和直接前置。搜索可临时显示其他节点"
            >
              关键节点
            </button>
            <button
              aria-pressed={all}
              onClick={() => changeScope(true)}
              title="显示全部剧情、战斗和支线"
            >
              全部节点
            </button>
          </div>
        )}
        {(['surface', 'underground'] as const).map((key) => (
          <button key={key} aria-pressed={!depth && layer === key} onClick={() => changeLayer(key)}>
            {planeNames[key]}
            <span>{visible[key].length}</span>
          </button>
        ))}
        <button
          aria-pressed={!!depth}
          disabled={!open && !depth}
          title="选择节点后查看相邻前置和后续"
          onClick={() => {
            setDepth(depth ? 0 : 1)
            move(fit)
          }}
        >
          <Focus />
          局部
        </button>
        {!!depth && (
          <button onClick={() => setDepth(depth === 1 ? 2 : 1)}>
            {depth === 1 ? '展开两层' : '只看一层'}
          </button>
        )}
      </div>
      <div
        ref={field}
        className={'graph ' + (depth ? 'local' : layer)}
        data-scope={depth ? 'local' : all ? 'all' : 'key'}
        aria-label="路线关系图"
        onPointerDown={(e) => {
          if (e.button !== 0 || (e.target as HTMLElement).closest('button')) return
          e.currentTarget.setPointerCapture(e.pointerId)
          drag.current = { x: e.clientX - view.x, y: e.clientY - view.y }
          inspect('')
        }}
        onPointerMove={(e) => {
          if (drag.current) move({ x: e.clientX - drag.current.x, y: e.clientY - drag.current.y, z })
        }}
        onLostPointerCapture={() => {
          drag.current = null
        }}
      >
        <svg className="edges" width={w} height={h} aria-hidden>
          <defs>
            {['idle', 'path', 'hot'].map((c) => (
              <marker
                id={'net-' + c}
                key={c}
                markerWidth="7"
                markerHeight="7"
                refX="6"
                refY="3"
                orient="auto"
              >
                <path d="M0 0L6 3L0 6Z" className={c} />
              </marker>
            ))}
          </defs>
          {regions.map((a) => (
            <g
              key={a.id}
              transform={
                'translate(' + a.pos.x + ',' + a.pos.y + ') scale(' + a.rx * sx + ',' + a.ry * sy + ')'
              }
            >
              {[1.13, 1.04, 0.95].map((r, i) => (
                <path
                  key={r}
                  className={'island contour' + i}
                  vectorEffect="non-scaling-stroke"
                  transform={'rotate(' + (a.x % 53) + ') scale(' + r + ')'}
                  d="M-1 .04 C-1 -.61 -.65 -.88 -.22 -.96 C.09 -1.04 .42 -.9 .65 -.76 C1.03 -.56 1.14 -.03 .92 .35 C.65 .85 .48 1.1 -.13 .98 S-1 .5 -1 .04Z"
                />
              ))}
            </g>
          ))}
          {!!depth &&
            [1, 2]
              .slice(0, depth)
              .map((i) => (
                <ellipse
                  key={i}
                  className="hopRing"
                  cx={target.x}
                  cy={target.y}
                  rx={sx * (i === depth ? 510 : 289)}
                  ry={sy * (i === depth ? 331 : 178)}
                />
              ))}
          {edges.map(({ from, to, priority, rune }) => {
            const a = points[from],
              b = points[to]
            const dx = b.x - a.x,
              dy = b.y - a.y
            const length = Math.hypot(dx, dy) || 1
            const trim = Math.min(12, length * 0.29) / length
            const bend = bends[from + ':' + to] ?? 0
            const c = ['idle', 'path', 'hot'][priority]
            return (
              <path
                key={from + ':' + to}
                data-edge={from + '-' + to}
                data-rune={rune ? runes.status(from) : undefined}
                data-cross={planeOf(by[from]) !== planeOf(by[to]) || undefined}
                d={
                  'M' +
                  (a.x + dx * trim) +
                  ' ' +
                  (a.y + dy * trim) +
                  'Q' +
                  ((a.x + b.x) / 2 - dy * bend) +
                  ' ' +
                  ((a.y + b.y) / 2 + dx * bend) +
                  ' ' +
                  (b.x - dx * trim) +
                  ' ' +
                  (b.y - dy * trim)
                }
                className={c}
                markerEnd={'url(#net-' + c + ')'}
              />
            )
          })}
        </svg>
        {regions.map(
          (a) =>
            a.label && (
              <span key={a.id} className="regionName" style={a.label}>
                {a.name}
              </span>
            ),
        )}
        {dots.map(({ id, t, point, i, gap, order, related, star, major, status, excluded, supply }) => {
          const label = labels.get(id)
          const title = atlas[regionOf(t)].name + ' · ' + t.name + ' · ' + status
          return (
            <button
              key={id}
              data-node={id}
              data-supply={supply}
              aria-label={title}
              aria-pressed={id === selected}
              className={[
                'vertex',
                i && 'on',
                gap && 'broken',
                related && 'associated',
                major && 'major',
                excluded && 'excluded',
                near(id) && 'near',
                portals.has(id) && 'portal',
              ]
                .filter(Boolean)
                .join(' ')}
              style={{ left: point.x, top: point.y }}
              title={
                title +
                (portals.has(id) ? ' · 有跨层关系' : '') +
                ' · 单击查看，双击加入，右键管理 · ' +
                t.detail
              }
              onPointerEnter={() => inspect(id)}
              onPointerLeave={() => inspect('')}
              onFocus={(e) => {
                if (!e.currentTarget.matches(':focus-visible')) return
                inspect(id)
                if (point.x < 15 || point.y < 15 || point.x > w - 15 || point.y > h - 15) {
                  move({ ...view, x: view.x + center.x - point.x, y: view.y + center.y - point.y })
                }
              }}
              onBlur={() => inspect('')}
              onClick={(e) => {
                clearPending()
                notify('')
                if (e.detail > 1) return
                // In local view the first selection recenters the rings.
                // Let the second click land before moving the target.
                if (e.detail && (!open || depth || (e.target as HTMLElement).closest('.vertexName')))
                  pending.current = window.setTimeout(() => choose(id), 280)
                else choose(id)
              }}
              onDoubleClick={() => add(t)}
              onContextMenu={(e) => {
                e.preventDefault()
                clearPending()
                notify('')
                setGuide(false)
                const r = e.currentTarget.getBoundingClientRect()
                setMenu({ node: t, point: { x: e.clientX || r.right, y: e.clientY || r.bottom } })
              }}
            >
              <span className="orb" aria-hidden>
                {order || (star ? '★' : '')}
              </span>
              <span
                className={label ? (label.forced ? 'vertexName forced' : 'vertexName') : 'graphSr'}
                style={
                  label
                    ? {
                        left: label.left - point.x + 12,
                        top: label.top - point.y + 12,
                        fontSize: label.fontSize,
                        maxWidth: label.maxWidth,
                      }
                    : undefined
                }
              >
                {depth && planeOf(t) !== planeOf(n) ? <em>{planeNames[planeOf(t)]}</em> : null}
                {t.short}
              </span>
              <small className="graphSr">{status}</small>
            </button>
          )
        })}
        {compact && !dots.length && (
          <p className="lone">
            {planeNames[layer]}暂无关键节点。
            <button onClick={() => changeScope(true)}>查看全部节点</button>
          </p>
        )}
        {!!depth && dots.length === 1 && <p className="lone">该节点暂无已记录的直接前置或后续关系</p>}
      </div>
      <div className="control">
        <button aria-label="缩小" disabled={z <= 1} onClick={() => zoom(0.8)}>
          <ZoomOut />
        </button>
        <button aria-label="恢复比例" title="全图居中" onClick={() => move(fit)}>
          {Math.round(z * 100)}%
        </button>
        <button aria-label="放大" disabled={z >= 6} onClick={() => zoom(1.25)}>
          <ZoomIn />
        </button>
        {selected && (
          <button
            aria-label="定位选中节点"
            title="定位选中节点"
            onClick={() =>
              move({ ...view, x: view.x + center.x - target.x, y: view.y + center.y - target.y })
            }
          >
            <LocateFixed />
          </button>
        )}
      </div>
      <div className="graphFoot">
        {active ? (
          <div className="graphInfo">
            <small>
              {planeNames[planeOf(active.t)]} · {atlas[regionOf(active.t)].name}
            </small>
            <strong>{active.t.short}</strong>
            <small className={active.gap ? 'graphWarning' : ''}>{active.status}</small>
          </div>
        ) : (
          <small>单击查看 · 双击加入 · 右键管理</small>
        )}
        <GraphKey
          open={guide}
          toggle={() => {
            setMenu(undefined)
            setGuide((v) => !v)
          }}
          close={() => setGuide(false)}
        />
      </div>
      {menu && (
        <NodeMenu
          name={menu.node.short}
          actions={actions}
          point={menu.point}
          close={() => setMenu(undefined)}
        />
      )}
      {message && (
        <div role="status" className="graphMessage">
          {message}
        </div>
      )}
    </>
  )
}
