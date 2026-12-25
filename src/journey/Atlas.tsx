import React, { useState, useRef } from 'react'
import { Expand, X, MapPin, ArrowRight, Compass } from 'lucide-react'
import { Terrain, Mark } from '../art'
import { atlas, layouts, visible, type Id, type Layer } from '../games/elden-ring/world'
import { num, type Journey, type Visit } from './model'

type Props = {
  journey: Journey
  current: Visit
  select: (id: string) => void
  edit: (id: string) => void
}
const frames: Record<number, number[][]> = {
  1: [[330, 165]],
  2: [
    [159, 225],
    [500, 105],
  ],
  3: [
    [104, 228],
    [327, 88],
    [555, 220],
  ],
  4: [
    [87, 210],
    [245, 75],
    [435, 247],
    [586, 116],
  ],
  5: [
    [93, 257],
    [296, 269],
    [182, 124],
    [377, 62],
    [551, 198],
  ],
  6: [
    [81, 236],
    [249, 266],
    [168, 80],
    [354, 93],
    [429, 249],
    [575, 144],
  ],
  7: [
    [84, 86],
    [237, 70],
    [405, 70],
    [569, 92],
    [520, 258],
    [318, 232],
    [125, 263],
  ],
}
function Atlas({ journey, current, select, edit }: Props) {
  const [mode, view] = useState<'section' | Layer>('section')
  const [peek, look] = useState<Id>()
  const popup = useRef<HTMLDialogElement>(null)
  const groups = journey.groups.filter((g) => g.phase === current.phase)
  const here = peek ?? current.place
  const travel = journey.items.filter((v) => v.place === here)
  const item =
    travel.find((v) => v.id === current.id) ?? travel.find((v) => v.phase === current.phase) ?? travel[0]
  const entry = journey.entry(here)
  const currentVisit = groups.findIndex((g) => g.visits.some((t) => t.id === current.id))
  const start = groups.length > 7 ? Math.min(groups.length - 5, Math.max(0, currentVisit - 2)) : 0
  const segment = groups.length > 7 ? groups.slice(start, start + 5) : groups
  const setMode = (m: typeof mode) => {
    view(m)
    look(undefined)
  }
  function go(id: Id, key?: string) {
    const next =
      key ??
      (
        journey.items.find((v) => v.place === id && v.phase === current.phase) ??
        journey.items.find((v) => v.place === id)
      )?.id
    if (next) {
      look(undefined)
      select(next)
    } else look(id)
  }
  function panel(big: boolean) {
    const section = mode === 'section'
    const w = section ? 660 : 960,
      h = section ? 358 : 740
    const points = frames[segment.length]
    const areas = section
      ? segment.map((g, i) => ({
          pos: points[i],
          id: g.place,
          key: g.visits[0].id,
          chosen: i + start === currentVisit,
          part: true,
        }))
      : (Object.keys(layouts[mode]) as Id[]).map((id) => ({
          pos: layouts[mode][id]!,
          id,
          key: '',
          chosen: id === here,
          part: groups.some((g) => g.place === id),
        }))
    const lines = section
      ? segment
          .slice(1)
          .map((g, i) => ({ a: points[i], b: points[i + 1], bend: i % 2 ? 28 : -25, bright: true }))
      : visible(mode).map((l) => ({
          a: layouts[mode][l.from]!,
          b: layouts[mode][l.to]!,
          bend: l.bend,
          bright: here === l.from || here === l.to,
        }))
    return (
      <>
        <div className="mapbar">
          <span>
            <Compass />{' '}
            <strong>{section ? (groups.length > 7 ? '附近行程' : '本段行程') : '世界关系图'}</strong>
          </span>
          <div className="mode">
            {(['section', 'surface', 'underground'] as const).map((m, i) => (
              <button key={m} onClick={() => setMode(m)} aria-pressed={mode === m}>
                {['本段', '地表', '地下'][i]}
              </button>
            ))}
          </div>
          <button
            aria-label={big ? '收起地图' : '放大地图'}
            className="icon"
            onClick={() => (big ? popup.current?.close() : popup.current?.showModal())}
          >
            {big ? <X /> : <Expand />}
          </button>
        </div>
        <div className={'mapCanvas ' + (section ? 'sectionMap' : 'worldMap')}>
          <Terrain />
          <svg
            viewBox={'0 0 ' + w + ' ' + h}
            role="group"
            aria-label={section ? '按到访顺序查看地图' : '查看区域关系'}
          >
            {lines.map(({ a: [x, y], b: [u, v], bend, bright }, i) => {
              const l = Math.hypot(u - x, v - y)
              const cx = (x + u) / 2 + (bend * (y - v)) / l,
                cy = (y + v) / 2 + (bend * (u - x)) / l
              return (
                <path
                  key={i}
                  fill="none"
                  stroke={bright ? '#cab279' : '#496661'}
                  strokeWidth={section ? 2.2 : 1.7}
                  strokeDasharray={section ? '5 5' : ''}
                  d={'M' + x + ' ' + y + ' Q' + cx + ' ' + cy + ' ' + u + ' ' + v}
                />
              )
            })}
            {areas.map(({ pos: [x, y], id, key, chosen, part }, i) => {
              const r = section ? 33 : 29
              const name = atlas[id].name
              const color = chosen ? '#ffda8c' : part ? '#d7e6d9' : '#a4bbb6'
              const pick = () => go(id, key || undefined)
              return (
                <g
                  key={i}
                  transform={'translate(' + x + ',' + y + ')'}
                  role="button"
                  tabIndex={0}
                  aria-label={'地图定位' + name + (section ? ' 第' + (i + 1 + start) + '站' : '')}
                  className="symbol"
                  data-stop={section ? i + 1 + start : undefined}
                  color={color}
                  onClick={pick}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' || e.key === ' ') {
                      e.preventDefault()
                      pick()
                    }
                  }}
                >
                  {chosen && <circle r={r + 8} stroke={color} fill="#ecca7b1c" strokeWidth={1.5} />}
                  <circle
                    r={r}
                    stroke="currentColor"
                    strokeWidth={chosen ? 3 : 1.5}
                    fill={chosen ? '#4a3a22' : '#172a28'}
                  />
                  <svg x="-23" y="-22" width="46" height="44">
                    <Mark art={atlas[id].art} />
                  </svg>
                  {section && (
                    <>
                      <circle cx={25} cy={-23} r={13} fill={chosen ? '#ffda8c' : '#bccec3'} />
                      <text
                        x={25}
                        y={-17}
                        fill="#1b2923"
                        fontSize="17"
                        fontWeight="bold"
                        textAnchor="middle"
                      >
                        {i + 1 + start}
                      </text>
                    </>
                  )}
                  <text
                    y={r + (section ? 32 : 30)}
                    textAnchor="middle"
                    fontSize={section ? 22 : 21}
                    fontWeight={chosen ? 700 : 500}
                    stroke="#122221"
                    strokeWidth={6}
                    paintOrder="stroke"
                    fill="currentColor"
                  >
                    {name}
                  </text>
                </g>
              )
            })}
          </svg>
        </div>
        <div className="caption">
          {section
            ? '虚线表示本段到访顺序，点地名定位清单。'
            : '亮线表示相邻关系。位置为示意，未按距离绘制。'}
        </div>
        <div className="regionInfo">
          <div className="spread">
            <h3>
              <MapPin />
              {atlas[here].name}
            </h3>
            <small>
              {item
                ? '第 ' + item.step + ' 步' + (item.pickup ? '后' : item.id !== item.focus ? '前' : '')
                : '未安排行动'}
            </small>
          </div>
          <p>
            {item?.pickup
              ? item.label
              : entry
                ? (entry.when ? '第 ' + entry.when + ' 步后 · ' : '开局可安排 · ') + entry.detail + '。'
                : (item?.label ?? atlas[here].summary)}
          </p>
          {item && (
            <div className="placeLinks">
              <span>
                {num(item.phase + 1)} · {journey.phases[item.phase]}
              </span>
              <button
                onClick={() => {
                  popup.current?.close()
                  select(item.id)
                  edit(item.focus)
                }}
              >
                {item.pickup ? '调整圣杯补给' : '在网中调整'}
                <ArrowRight />
              </button>
            </div>
          )}
        </div>
      </>
    )
  }
  return (
    <aside className="atlas">
      <div className="atlasInner">{panel(false)}</div>
      <dialog ref={popup} className="bigMap" aria-label="放大关系图">
        {panel(true)}
      </dialog>
    </aside>
  )
}
export default Atlas
