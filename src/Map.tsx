import { useState, useRef, useEffect, type PointerEvent, type RefObject } from 'react'
import { Maximize, Minus, Plus, Layers, Focus, Mountain, Diamond } from 'lucide-react'
import { Mark, Terrain } from './art'
import { atlas, layouts, visible, type Layer, type Id, type Edge } from './games/elden-ring/world.ts'
import { routes, type Loadout } from './games/elden-ring/logic.ts'

const initial = { x: 0, y: 0, k: 1 }
export type Camera = { id: Id; layer: Layer; focus: boolean; view: typeof initial }
type Props = {
  camera: RefObject<Camera | null>
  id: Id
  layer: Layer
  facts: Loadout
  targets: Id[]
  next?: Id
  select: (id: Id, layer?: Layer, edge?: string) => void
  edge?: string
}
export function MapView({ camera, id, layer, facts, select, edge, targets, next }: Props) {
  const data = layouts[layer]
  const links = visible(layer)
  const [saved] = useState(() => camera.current)
  const [focus, setFocus] = useState(saved?.focus ?? false)
  const [view, setView] = useState(saved?.view ?? initial)
  const drag = useRef<{ x: number; y: number; scale: number; view: typeof initial } | null>(null)
  const svg = useRef<SVGSVGElement>(null)
  const cursor = routes(facts)
  const center = (k: number) => {
    const [x, y] = data[id]!
    setView(k === 1 ? initial : { x: (480 - x) * k, y: (367 - y) * k, k })
  }
  useEffect(() => {
    const prev = camera.current
    if (prev?.id === id && prev.layer === layer && prev.focus === focus) return
    if (focus) center(1.35)
    else if (view.k !== 1 || view.x || view.y) center(view.k)
  }, [id, layer, focus])
  useEffect(() => {
    camera.current = { id, layer, focus, view }
  }, [camera, id, layer, focus, view])
  function begin(e: PointerEvent<SVGSVGElement>) {
    if ((e.target as Element).closest('[role=button]') || e.button !== 0) return
    e.currentTarget.setPointerCapture(e.pointerId)
    drag.current = { x: e.clientX, y: e.clientY, scale: svg.current!.getScreenCTM()!.a, view }
  }
  function move(e: PointerEvent<SVGSVGElement>) {
    const d = drag.current
    if (!d) return
    const lim = 450 * d.view.k
    const clamp = (x: number) => Math.min(lim, Math.max(-lim, x))
    setView({
      k: d.view.k,
      x: clamp(d.view.x + (e.clientX - d.x) / d.scale),
      y: clamp(d.view.y + (e.clientY - d.y) / d.scale),
    })
  }
  function trace(e: Edge) {
    const [x, y] = data[e.from]!,
      [u, v] = data[e.to]!
    const length = Math.hypot(u - x, v - y)
    const cx = (x + u) / 2 + (e.bend * (y - v)) / length,
      cy = (y + v) / 2 + (e.bend * (u - x)) / length
    const short = (a: number, b: number, dist: number) => {
      const f = dist / Math.hypot(cx - a, cy - b)
      return [a + (cx - a) * f, b + (cy - b) * f]
    }
    const p = short(x, y, e.from === id ? 46 : 35),
      q = short(u, v, e.to === id ? 51 : 40)
    const d =
      e.id === 'varre'
        ? 'M137 410 C275 654 537 556 693 313'
        : e.id === 'sanctum'
          ? 'M500 618 Q542 503 628 496'
          : e.id === 'cliff'
            ? 'M330 360 C450 360 545 329 492 256'
            : e.id === 'lift'
              ? 'M295 325 Q298 212 405 225'
              : 'M' + p.join(' ') + ' Q' + [cx, cy, ...q].join(' ')
    const active = e.from === id || e.to === id
    const blocked = (e.id === 'lift' && !cursor.lift) || (e.id === 'cliff' && !cursor.cliff)
    const tone = blocked
      ? 'blocked'
      : e.id === edge
        ? 'bright'
        : active
          ? 'gold'
          : ['单向', '传送', '剧情'].includes(e.kind)
            ? 'blue'
            : 'base'
    const dotted =
      blocked || e.kind === '传送' || e.kind === '单向' || e.kind === '剧情' || e.id === 'bypass'
    return (
      <g key={e.id} className={'wire ' + tone} opacity={focus && !active ? 0.07 : 1}>
        <title>
          {e.name} · {e.note}
        </title>
        <path d={d} strokeDasharray={dotted ? '6 6' : undefined} markerEnd={'url(#arr-' + tone + ')'} />
        <path
          d={d}
          className="hit"
          role="button"
          aria-label={e.name}
          onClick={() => select(e.to, layer, e.id)}
        />
      </g>
    )
  }
  const list = Object.keys(data) as Id[]
  return (
    <section className={'map ' + layer} aria-label="区域推进图">
      <Terrain />
      <div className="toolbar">
        <div className="switch">
          <button
            aria-pressed={layer === 'surface'}
            onClick={() => {
              if (layer !== 'surface') {
                setFocus(false)
                setView(initial)
                select(layouts.surface[id] ? id : 'altus', 'surface')
              }
            }}
          >
            <Mountain />
            地表
          </button>
          <button
            aria-pressed={layer === 'underground'}
            onClick={() => {
              if (layer !== 'underground') {
                setFocus(false)
                setView(initial)
                select(layouts.underground[id] ? id : 'root', 'underground')
              }
            }}
          >
            <Layers />
            地下
          </button>
        </div>
        <button
          className="focus"
          onClick={() => {
            if (focus) setView(initial)
            setFocus(!focus)
          }}
          aria-pressed={focus}
        >
          <Focus />
          聚焦相邻
        </button>
      </div>
      <div className="drawing">
        <svg
          viewBox="0 0 960 733"
          className="network"
          aria-label="节点可用键盘选择，空白处可拖动"
          ref={svg}
          onPointerDown={begin}
          onPointerMove={move}
          onLostPointerCapture={() => (drag.current = null)}
          onPointerUp={() => (drag.current = null)}
          onPointerCancel={() => (drag.current = null)}
        >
          <defs>
            {['base', 'gold', 'blocked', 'blue', 'bright'].map((t) => (
              <marker
                key={t}
                id={'arr-' + t}
                viewBox="0 0 10 10"
                markerWidth="10"
                markerHeight="10"
                refX="8"
                refY="5"
                orient="auto"
                markerUnits="userSpaceOnUse"
              >
                <path className={t} d="M0 0L10 5 0 10 3 5Z" fill="currentColor" />
              </marker>
            ))}
            <radialGradient id="glow">
              <stop stopColor="#ecc17a" stopOpacity=".36" />
              <stop offset="1" stopColor="#eabb68" stopOpacity="0" />
            </radialGradient>
          </defs>
          <g
            transform={
              'translate(' +
              (480 + view.x) +
              ' ' +
              (366.5 + view.y) +
              ') scale(' +
              view.k +
              ') translate(-480 -366.5)'
            }
          >
            {links.map(trace)}
            {layer === 'surface' &&
              (id === 'altus' || id === 'lake') &&
              (['lift', 'cliff'] as const).map((name, i) => (
                <g
                  key={name}
                  role="button"
                  aria-label={i ? '查看断崖' : '查看升降机'}
                  tabIndex={0}
                  className={'tag ' + (cursor[name] ? 'gold' : 'blocked')}
                  transform={i ? 'translate(464 341)' : 'translate(321 256)'}
                  onClick={() => select('altus', layer, name)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' || e.key === ' ') {
                      e.preventDefault()
                      select('altus', layer, name)
                    }
                  }}
                >
                  <rect x="-37" y="-14" width="74" height="28" rx="6" />
                  <text y="5" textAnchor="middle">
                    {i ? '断崖' : '升降机'}
                  </text>
                </g>
              ))}
            {list.map((key) => {
              const [x, y] = data[key]!,
                node = atlas[key]
              const on = key === id,
                near = links.some(
                  (e) => (e.from === id && e.to === key) || (e.to === id && e.from === key),
                )
              const r = on ? 38 : 30
              const cross = layer === 'underground' && !!layouts.surface[key]
              return (
                <g
                  key={key}
                  className={'pin ' + (on ? 'chosen' : near ? 'near' : '') + (cross ? ' cross' : '')}
                  transform={'translate(' + x + ' ' + y + ')'}
                  opacity={focus && !near && !on ? 0.16 : 1}
                  role="button"
                  tabIndex={0}
                  aria-label={node.name}
                  aria-pressed={on}
                  onClick={() => select(key, layer)}
                  onKeyDown={(ev) => {
                    if (['Enter', ' '].includes(ev.key)) {
                      ev.preventDefault()
                      select(key, layer)
                    }
                  }}
                >
                  {on && <circle r="82" fill="url(#glow)" />}
                  <circle className="halo" r={r + 5} strokeDasharray={cross ? '4 4' : undefined} />
                  <circle className="disc" r={r} />
                  {[0, 90, 180, 270].map((angle) => (
                    <path
                      key={angle}
                      transform={'rotate(' + angle + ') translate(0 -' + (r + 5) + ')'}
                      fill="currentColor"
                      d={on ? 'M0 -8L3 0 0 6 -3 0Z' : 'M0 -4L2 0 0 4 -2 0Z'}
                    />
                  ))}
                  <g
                    transform={'translate(' + -r * 0.69 + ' ' + -r * 0.65 + ') scale(' + r * 0.029 + ')'}
                  >
                    <svg width="48" height="46">
                      <Mark art={node.art} />
                    </svg>
                  </g>
                  {(targets.includes(key) || next === key) && (
                    <g transform={'translate(' + r * 0.8 + ' ' + -r * 0.8 + ')'}>
                      <title>{next === key ? '建议下一步' : '追踪目标'}</title>
                      <path
                        d="M0 -10L9 0 0 10 -9 0Z"
                        fill={next === key ? 'var(--green)' : 'var(--gold)'}
                        stroke="#122020"
                        strokeWidth="2"
                      />
                    </g>
                  )}
                  <text y={r + 28} textAnchor="middle">
                    {node.name}
                  </text>
                </g>
              )
            })}
          </g>
        </svg>
      </div>
      <div className="mapFoot">
        <div className="legend">
          <span style={{ color: 'var(--gold)' }}>◆ 目标</span>
          <span style={{ color: 'var(--green)' }}>◆ 下一步</span>
          <span>
            <i />
            推进方向
          </span>
          <span>
            <i className="dash" />
            特殊通路
          </span>
          {layer === 'surface' ? (
            <span>
              <i className="lock" />
              条件受限
            </span>
          ) : (
            <span>
              <Diamond />
              地表入口
            </span>
          )}
        </div>
        <div className="zoom">
          <button
            aria-label="缩小"
            disabled={view.k <= 0.75}
            onClick={() => center(Math.max(0.75, view.k - 0.25))}
          >
            <Minus />
          </button>
          <span>{Math.round(view.k * 100)}%</span>
          <button
            aria-label="放大"
            disabled={view.k >= 2.5}
            onClick={() => center(Math.min(2.5, view.k + 0.25))}
          >
            <Plus />
          </button>
          <button
            aria-label="全图复位"
            title="全图复位"
            onClick={() => {
              setView(initial)
              setFocus(false)
            }}
          >
            <Maximize />
          </button>
        </div>
      </div>
    </section>
  )
}
