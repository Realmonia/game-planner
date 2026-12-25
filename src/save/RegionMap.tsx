import { useId, useState } from 'react'
import { Mark } from '../art.tsx'
import { atlas, layouts, visible, type Id, type Layer } from '../games/elden-ring/world.ts'
import styles from './regionMap.css?inline'

type MapProps = {
  counts: Partial<Record<Id, number>>
  selected?: Id
  onSelect?: (id?: Id) => void
  next?: Id
  compact?: boolean
}

// 沿用路线页的位置，纵向压缩以便在收集清单上方阅读。轮廓只用于区分地区。
const land = {
  surface:
    'M13 61L34 39 39 21 88 15 109 24 137 17 177 37 196 35 211 53 250 48 302 73 273 96 329 103 370 83 401 96 450 75 476 93 529 85 549 99 596 85 639 90 666 83 696 96 733 71 785 63 831 28 867 21 882 32 911 27 944 59 913 85 887 78 859 92 803 86 754 112 730 109 699 138 716 154 677 165 694 186 726 190 745 210 706 238 653 227 620 244 574 204 621 180 575 147 520 153 482 178 447 167 421 208 354 218 386 247 438 236 460 265 501 255 511 290 550 318 593 293 606 267 654 243 696 250 754 268 728 297 755 309 740 325 779 348 763 373 718 365 687 387 627 381 596 369 573 382 543 376 517 389 458 388 429 373 375 375 351 356 385 342 357 321 363 302 303 283 289 258 249 263 221 294 188 285 156 302 107 293 59 302 22 281 40 254 27 241 62 228 75 203 30 199 17 164 51 129 110 122 150 139 170 110 127 93 99 115 60 101 53 81 21 79ZM181 340l32-15 19 4 28-5 25 15-21 28-39 19-47-9-29-18ZM840 147l23-13 15 5 16-3 28 21-11 19-28 13-37-4-31-14ZM818 346l14-20 34 1 13 9 25-3 21 16-22 35-23-9-26 10-34-9ZM395 33l27-16 33 4 20-11 48 8 14 16-27 18-20-3-25 14-37-15-31 1ZM582 39l30-16 31 1 33-14 46 6 19 17-32 21-40-4-34 10-24-11ZM800 249l43-23 26 3 17-11 26 12 12 20-27 14-7 12-35 6-32-15Z',
  underground:
    'M32 32l47-14 36 4 31 18 64-10 39 6 41-18 59 4 29 23-38 17-32 3-29-9-32 5-33-11-64 16-21 18 41 1 23 20 37-7 21 12 64-11 46 25 66-26 37-3 18-21 68-5 29 8 36-6 50 16 50-33 46 2 28-32 52 2 18-9 41 26-36 19-59 3-27 14-64 2-55 44-45-6-26 17-39-14-21 13-26-11-39 28-38-5-37 14-45-14-44 13-46-31-57 2-39-16-69 4 15-23-34-11-6-27-23-14ZM32 215l36-23 34 12 22-15 41 12 16 31-37 24 1 37 27 39-19 22-46 16-63-7-25-32 36-24 18-48-31-10ZM244 199l55-23 40 11 35-7 54 32 34-11 39-46 66 26 12 28 63 10 53 8 13 21 49 16 26 20 33-14 57 23-4 17-34 21-85 12-43-18-71 29-33 24-64-1-35-24 29-22 69-6 63-23-37-19-40-30-64-2-27-22-28 15-26-18-58 5-52-8-37 21-51-14ZM664 159l35-26 47 7 69-22 29 3 34-22 51 14-4 25-56 16-32-4-46 21-32 23-69-9Z',
}

function Terrain({ layer }: { layer: Layer }) {
  const prefix = useId()
  const surface = layer === 'surface'
  const color = surface ? '#d9c887' : '#a5bdec'
  return (
    <g aria-hidden="true" strokeLinejoin="round">
      <defs>
        <linearGradient id={prefix + 'ink'} x2="100%" y2="50%">
          <stop stopColor={surface ? '#714435' : '#2f4d59'} />
          <stop offset=".38" stopColor={surface ? '#275655' : '#414567'} />
          <stop offset=".67" stopColor={surface ? '#63572f' : '#244953'} />
          <stop offset="1" stopColor={surface ? '#597278' : '#673d50'} />
        </linearGradient>
        <radialGradient id={prefix + 'red'}>
          <stop stopColor="#a14b33" />
          <stop offset="1" stopColor="#713b30" stopOpacity="0" />
        </radialGradient>
        <pattern id={prefix + 'inklines'} width="28" height="24" patternUnits="userSpaceOnUse">
          <path d="M0 8l7-5m8 7 4-3M6 24l9-7m5 7 7-5" stroke={color} strokeOpacity=".16" />
          <circle cx="4" cy="16" r=".85" fill={color} opacity=".45" />
        </pattern>
        <path id={prefix + 'coast'} d={land[layer]} />
        <clipPath id={prefix + 'border'}>
          <use href={'#' + prefix + 'coast'} />
        </clipPath>
      </defs>
      {[24, 13, 6].map((w) => (
        <use
          key={w}
          href={'#' + prefix + 'coast'}
          stroke={color}
          strokeWidth={w}
          opacity=".05"
          fill="none"
        />
      ))}
      <use
        href={'#' + prefix + 'coast'}
        fill={'url(#' + prefix + 'ink)'}
        stroke={color}
        strokeOpacity=".48"
      />
      <g clipPath={'url(#' + prefix + 'border)'}>
        {surface && <ellipse cx="719" cy="342" rx="208" ry="120" fill={'url(#' + prefix + 'red)'} />}
        <use href={'#' + prefix + 'coast'} fill={'url(#' + prefix + 'inklines)'} />
        <path
          d={
            surface
              ? 'M67 239q46-31 73-11t58-16l68-53-9 37 64-14-24 51-60 13-37 31-55-36z'
              : 'M12 28Q115 5 108 93T310 118T548 87M300 208Q507 175 639 251T857 306M103 204L86 355'
          }
          fill={surface ? '#133e49' : 'none'}
          stroke="#87d7db"
          opacity=".42"
          strokeWidth={surface ? 2 : 8}
        />
        {[17, 31, 46].map((w) => (
          <use
            key={w}
            href={'#' + prefix + 'coast'}
            stroke="#0a1719"
            strokeWidth={w}
            opacity=".13"
            fill="none"
          />
        ))}
        {surface && (
          <path
            stroke="#dfd0a2"
            strokeWidth="1.5"
            strokeOpacity=".48"
            fill="none"
            d="M135 88l31-27 22 23m-31-13 9-2 5 5 6-2m-3 17 30-41 21 36m-33-20 13-4 6 5m323 76 11-18 11 9 17-21 16 24m-32-5 8 6 12-18M752 86l42-35 21 30m-34-17 11-2 4 3 5-2m-12 21 34-48 28 37m-43-13 11-7 6 4 5-4M242 277l30-29 25 24m-32-18 6 4 4-3m4 4 18-22 23 14"
          />
        )}
      </g>
    </g>
  )
}

// 小地图把目标与一处有通路相连的地区放进同一视野，不推测角色坐标。
const point = (layer: Layer, id: Id) => {
  const [x, y] = layouts[layer][id]!
  return { x, y: Math.round(y * 0.56) }
}
const layerName = { surface: '地表', underground: '地下通路' }
const layers: Layer[] = ['surface', 'underground']
export function RegionMap({ counts, selected, onSelect, next, compact }: MapProps) {
  const focus = compact ? (next ?? selected) : (selected ?? next)
  const defaultLayer = focus && !layouts.surface[focus] ? 'underground' : 'surface'
  const [page, setPage] = useState<Layer>(defaultLayer)
  const [hover, setHover] = useState<Id>()
  const layer = compact || (selected && !layouts[page][selected]) ? defaultLayer : page
  const points = layouts[layer]
  // 每对地点只画一条代表通路。四钟楼的传送只到孤立平台，不能用来表示可进入主区。
  const lines = visible(layer).filter(
    ({ from, to, kind, id }) =>
      !(layer === 'underground' && layouts.surface[from] && layouts.surface[to]) &&
      id !== 'bypass' &&
      id !== 'cliff' &&
      (kind !== '传送' || ['renna', 'ordina', 'portal'].includes(id)),
  )
  const active = hover ?? focus
  const pins = (Object.keys(points) as Id[]).map((id) => ({ id, ...point(layer, id) }))
  const [w, h] = compact ? [424, 192] : [960, 408]
  let left = 0,
    top = 0
  if (compact) {
    if (!focus) return null
    const { x, y } = point(layer, focus)
    const dist = (p: { x: number; y: number }) => Math.hypot(p.x - x, (p.y - y) * 1.5)
    const near = lines
      .filter((e) => e.from === focus || e.to === focus)
      .map((e) => point(layer, e.from === focus ? e.to : e.from))
      .sort((a, b) => dist(a) - dist(b))[0] ?? { x, y }
    left = Math.max(0, Math.min(960 - w, (x + near.x - w) / 2))
    top = Math.max(0, Math.min(408 - h, (y + near.y - h) / 2 + 8))
  }
  const displayed = pins.filter(
    ({ id, x, y }) =>
      !compact ||
      id === focus ||
      (x - left >= 55 &&
        x - left <= w - 55 &&
        y - top >= 24 &&
        y - top <= h - 45 &&
        lines.some((e) => (e.from === id && e.to === focus) || (e.to === id && e.from === focus))),
  )
  const choose = (id: Id) => {
    setPage(layer)
    onSelect?.(id === selected ? undefined : id)
  }
  return (
    <section
      className={'regionMap' + (compact ? ' miniRegions' : '')}
      data-layer={layer}
      aria-label={compact ? '下一步地区示意图' : '收集地区示意图'}
    >
      <style>{styles}</style>
      {!compact && (
        <div className="regionTools">
          {layers.map((l) => (
            <button
              key={l}
              type="button"
              aria-pressed={layer === l}
              onClick={() => {
                setPage(l)
                if (selected && !layouts[l][selected]) onSelect?.()
                setHover(undefined)
              }}
            >
              {layerName[l]}
            </button>
          ))}
          <span>数字为剩余项{next && points[next] && <i>◆ 下一步</i>}</span>
        </div>
      )}
      <div className="regionFrame">
        <svg
          viewBox={[left, top, w, h].join(' ')}
          role={compact ? 'img' : 'group'}
          aria-label={
            compact && focus ? layerName[layer] + ' · ' + atlas[focus].name : layerName[layer] + '地区'
          }
        >
          <Terrain layer={layer} />
          {lines.map(({ id, from, to }) => {
            if (
              compact &&
              (!displayed.some((p) => p.id === from) || !displayed.some((p) => p.id === to))
            )
              return null
            const a = point(layer, from),
              b = point(layer, to)
            const bright = active === from || active === to
            return (
              <path
                key={id}
                stroke={bright ? '#ffda8b' : '#ded3ac'}
                strokeOpacity={bright ? 0.96 : 0.62}
                strokeWidth={bright ? 2.5 : 1.8}
                strokeDasharray="5 4"
                d={'M' + a.x + ' ' + a.y + 'L' + b.x + ' ' + b.y}
              />
            )
          })}
          {displayed.map(({ id, x, y }) => {
            const total = counts[id] ?? 0
            const name = atlas[id].name
            const chosen = id === selected
            const gold = compact ? id === focus : id === next
            const target = compact && gold ? (next ? '下一步 · ' : '') + name : name
            const interactive = !compact && !!onSelect
            const width = name.length * 17 + 12
            return (
              <g
                key={id}
                transform={'translate(' + x + ' ' + y + ')'}
                data-region={id}
                className={'regionPin' + (gold ? ' destination' : '') + (total ? '' : ' empty')}
                aria-label={
                  name + (!compact ? '，剩余 ' + total + ' 项' : '') + (gold ? '，下一步' : '')
                }
                role={interactive ? 'button' : undefined}
                tabIndex={interactive ? 0 : undefined}
                aria-pressed={interactive ? chosen : undefined}
                onClick={interactive ? () => choose(id) : undefined}
                onMouseEnter={interactive ? () => setHover(id) : undefined}
                onMouseLeave={interactive ? () => setHover(undefined) : undefined}
                onFocus={interactive ? () => setHover(id) : undefined}
                onBlur={interactive ? () => setHover(undefined) : undefined}
                onKeyDown={
                  interactive
                    ? (e) => {
                        if (e.key === 'Enter' || e.key === ' ') {
                          e.preventDefault()
                          choose(id)
                        }
                      }
                    : undefined
                }
              >
                <rect fill="transparent" x={-width / 2} width={width} y="-20" height="57" />
                {gold && <path d="M0-23L23 0 0 23-23 0Z" stroke="#ffe3a0" fill="#d1963a" />}
                <circle className="regionRing" r="20" fill="none" strokeWidth="2.2" />
                {compact ? (
                  <>
                    <circle className="regionLandmark" r="18" />
                    <svg x="-14" y="-13" width="28" height="26">
                      <Mark art={atlas[id].art} />
                    </svg>
                  </>
                ) : (
                  <>
                    <circle className="regionBadge" r={total > 99 ? 17 : 15} />
                    <text textAnchor="middle" y="5.5" fontSize={total > 99 ? 14 : 16} fontWeight="bold">
                      {total}
                    </text>
                  </>
                )}
                <text
                  className="regionLabel"
                  fontSize="16.5"
                  y="35"
                  textAnchor="middle"
                  paintOrder="stroke"
                >
                  {target}
                </text>
              </g>
            )
          })}
        </svg>
      </div>
      {!compact && (
        <div className="regionNote">
          {selected
            ? atlas[selected].summary
            : '点地区查看清单，再点取消。连线示意主要通路，未按实际距离绘制。'}
        </div>
      )}
    </section>
  )
}
