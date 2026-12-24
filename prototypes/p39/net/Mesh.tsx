import { useLayoutEffect, useRef, useState } from 'react'
import { Ban, Flag, Hammer, Info, Minus, Plus, Scan, Swords } from 'lucide-react'
import { Terrain } from '../../../src/art'
import { fmt } from '../../../src/games/elden-ring/build'
import { engine } from '../../../src/games/elden-ring/progress'
import { label, steps, keys, byId, type Key } from '../model'
import { positions, center, link } from './layout'
import { type Desk, site, stageTitle, setSource, delta } from './logic'
import { Level } from './Gear'

type Props = {
  desk: Desk
  activate: (k: Key) => void
  exclude: (k: Key) => void
  move: { k: Key } | null
  details: () => void
}
const y = (k: Key) => center(positions[k][1])
const x = (k: Key) => positions[k][0]
const selectedSites = ['greyoll', 'bridge', 'altus-beast', 'sellia-beast', 'iron', 'bellum', 'bell1']
function Layer({ desk, k, width }: { desk: Desk; k: Key; width: number }) {
  const p = desk.v.d.prep!,
    report = desk.v.supply!
  const old = desk.base.supply?.report.get(k)
  const s = report.report.get(k)
  const ids = selectedSites.filter((id) => {
    const used = report.stages.find((t) => t.events.some((e) => e.source === id))
    if (used) return used.boss === k
    return (id === 'sellia-beast' || id === 'altus-beast' ? 'wolf' : 'radahn') === k
  })
  return (
    <section
      className="layerCard"
      style={{ left: (1027 / width) * 100 + '%', top: ((y(k) - 110) / 1232) * 100 + '%' }}
    >
      <div className="spread">
        <button className="anchor" onClick={() => desk.select(k)}>
          <Swords />
          {stageTitle(k)}前
        </button>
        <Level desk={desk} boss={k} />
      </div>
      {!s ? (
        <p>战斗待排入</p>
      ) : (
        <>
          <div className="spread">
            <b className={s.issues.length ? 'bad' : 'good'}>实得 +{s.level}</b>
            <span>
              {old && old.closing !== s.closing ? fmt(old.closing) + ' → ' : ''}
              {fmt(s.closing)} 卢恩
            </span>
          </div>
          <div className="tiles">
            {ids.map((id) => {
              const src = byId.get(id)!
              const off = p.excluded.includes(id)
              const active = report.used.has(id)
              const prior = desk.base.supply?.stages.find((t) => t.events.some((e) => e.source === id))
              const moved = active && prior && prior.boss !== k
              const text = (off ? '恢复' : '排除') + site(id)
              return (
                <button
                  key={id}
                  title={src.detail}
                  aria-label={text}
                  onClick={() => desk.edit(setSource(p, id), text)}
                  className={off ? 'off' : active ? 'on' : 'unused'}
                >
                  {off && <Ban />}
                  {site(id)}
                  <small>
                    {off
                      ? '已排除'
                      : !active
                        ? '备选'
                        : moved
                          ? prior.index > s.index
                            ? '提前'
                            : '推后'
                          : !prior && desk.base.supply
                            ? '新增'
                            : '取用'}{' '}
                    · {delta(src.income ?? 0)}
                  </small>
                </button>
              )
            })}
          </div>
          {s.issues.length > 0 && <small className="bad">{s.issues[0]}</small>}
        </>
      )}
    </section>
  )
}

export function Mesh({ desk, activate, exclude, move, details }: Props) {
  const { v, mode, selected } = desk
  const layer = mode === 'D' && !!v.supply
  const [zoom, scale] = useState(1)
  const [overview, fit] = useState(false)
  const [size, resize] = useState({ w: 0, h: 0 })
  const drag = useRef<{ x: number; y: number } | undefined>(undefined)
  const width = layer ? 1406 : 1006
  const board = useRef<HTMLDivElement>(null)
  const scroller = useRef<HTMLDivElement>(null)
  useLayoutEffect(() => {
    const el = scroller.current!
    const observer = new ResizeObserver(() => resize({ w: el.clientWidth, h: el.clientHeight }))
    observer.observe(el)
    return () => observer.disconnect()
  }, [])
  const natural = Math.min(width * 1.17, Math.max(layer ? 1280 : 900, size.w))
  const ratio = overview
    ? Math.min(size.w / natural, (size.h * width) / (1232 * natural)) * 0.99
    : layer && size.w < 350
      ? zoom * 0.89
      : zoom
  const boardWidth = natural * ratio
  const boardHeight = (boardWidth * 1232) / width
  const focus = (k: Key, withLayer = false) => {
    const view = scroller.current!,
      b = board.current!
    const rect = b.getBoundingClientRect()
    const cx = (x(k) * rect.width) / width
    view.scrollTo({
      left: withLayer ? rect.width : cx - view.clientWidth / 2,
      top: (y(k) * rect.height) / 1232 - view.clientHeight / 2,
    })
  }
  useLayoutEffect(() => {
    if (overview) return
    if (move) focus(move.k)
    else if (layer) focus('wolf', true)
    else if (v.supply) {
      focus('radahn')
      const field = scroller.current!
      field.scrollLeft = (((x('radahn') + x('wolf')) / 2) * boardWidth) / width - field.clientWidth / 2
      field.scrollTop = Math.max(0, (470 * boardWidth) / width - field.clientHeight)
    } else if (v.build) focus('sword')
    else if (v.d.route.length) focus('intel')
    else scroller.current!.scrollTo(0, 0)
  }, [move, layer, mode, overview, size.w, zoom])
  useLayoutEffect(() => {
    if (move) fit(false)
  }, [move])
  const lost = v.losses(selected)
  const origin = lost?.first.causes ?? []
  return (
    <section className="mesh">
      <div className="chartBar">
        <div className="legend">
          <span>可加入</span>
          <span>已排</span>
          <span>错过 / 排除</span>
          {layer && <b>虚线 · 战前补给</b>}
        </div>
        <div className="zoom">
          {layer && <button onClick={() => focus('wolf', true)}>补给支线</button>}
          <select aria-label="定位节点" value="" onChange={(e) => desk.locate(e.target.value as Key)}>
            <option disabled value="">
              定位节点
            </option>
            {keys.map((k) => (
              <option key={k} value={k}>
                {steps[k].name}
              </option>
            ))}
          </select>
          <button aria-pressed={overview} onClick={() => fit(!overview)}>
            <Scan />
            {overview ? '返回' : '总览'}
          </button>
          <button
            aria-label="缩小"
            onClick={() => {
              fit(false)
              scale(Math.max(0.65, zoom - 0.1))
            }}
          >
            <Minus />
          </button>
          <button
            aria-label="还原比例"
            onClick={() => {
              fit(false)
              scale(1)
            }}
          >
            {Math.round(ratio * 100)}%
          </button>
          <button
            aria-label="放大"
            onClick={() => {
              fit(false)
              scale(Math.min(1.6, zoom + 0.1))
            }}
          >
            <Plus />
          </button>
        </div>
      </div>
      <div
        className="field"
        ref={scroller}
        onPointerDown={(e) => {
          if (
            e.pointerType !== 'mouse' ||
            e.button !== 0 ||
            (e.target as HTMLElement).closest('button,select,.layerCard')
          )
            return
          const el = e.currentTarget
          if (
            e.clientX - el.getBoundingClientRect().left >= el.clientWidth ||
            e.clientY - el.getBoundingClientRect().top >= el.clientHeight
          )
            return
          el.setPointerCapture(e.pointerId)
          drag.current = { x: e.clientX + el.scrollLeft, y: e.clientY + el.scrollTop }
        }}
        onPointerMove={(e) => {
          if (drag.current)
            e.currentTarget.scrollTo(drag.current.x - e.clientX, drag.current.y - e.clientY)
        }}
        onLostPointerCapture={() => {
          drag.current = undefined
        }}
      >
        <div style={{ width: boardWidth, height: boardHeight, margin: 'auto', overflow: 'clip' }}>
          <div
            className="paper"
            style={{
              width: natural,
              transform: 'scale(' + ratio + ')',
              transformOrigin: 'top left',
              aspectRatio: width + '/1232',
            }}
            ref={board}
          >
            <Terrain />
            <svg className="links" viewBox={'0 0 ' + width + ' 1232'} aria-hidden>
              {['done', 'open', 'support'].map((id) => (
                <marker
                  id={'arrow-' + id}
                  key={id}
                  markerWidth="8"
                  markerHeight="8"
                  refX="6"
                  refY="3"
                  orient="auto"
                >
                  <path className={id} d="M0 0L6 3L0 6Z" />
                </marker>
              ))}
              {keys.flatMap((to) =>
                v.parents(to).map((from) => {
                  const id = v.done(from) ? 'done' : 'open'
                  return (
                    <path
                      key={from + to}
                      className={id + (selected === from || selected === to ? ' hot' : '')}
                      d={link(from, to, 0)}
                      markerEnd={'url(#arrow-' + id + ')'}
                    />
                  )
                }),
              )}
              {layer &&
                ['wolf', 'radahn'].map((key, i) => (
                  <path
                    key={key}
                    className="support"
                    d={'M1027 ' + y(key as Key) + ' H' + (i ? 830 : 996)}
                    markerEnd="url(#arrow-support)"
                  />
                ))}
            </svg>
            {keys.map((k) => {
              const [px, row, name] = positions[k]
              const stage = v.supply?.report.get(k)
              const live = engine.value(v.d.base, k) === true
              const rank = v.d.route.indexOf(k)
              const build = v.build
              const camp = v.d.build?.campaign
              const forge =
                build && camp?.boss === k && build.battle.index > 0 ? build.battle.frame : undefined
              const events = build && rank >= 0 ? (build.events[rank + 1] ?? []) : []
              const level = events.find((t) => /^(暗月大剑|名刀月隐) \+/.test(t))
              const ore = events.filter((t) => t.startsWith('拾取失色')).map((t) => t.match(/\d+/)?.[0])
              const involved =
                level ||
                (ore.length
                  ? '失色 ' + ore.join(' / ')
                  : events.some((t) => t.includes('购入'))
                    ? '购买失色石'
                    : '')
              const warning = v.analysis.status(k) === 'lost'
              const kind = live
                ? 'real'
                : v.excluded(k)
                  ? 'excluded'
                  : warning
                    ? 'lost'
                    : v.done(k)
                      ? 'done'
                      : v.ready(k)
                        ? 'ready'
                        : 'wait'
              const note = stage
                ? '+' + stage.level + ' · ' + fmt(stage.closing)
                : forge
                  ? '战前 ' +
                    (build!.battle.main?.owned ? '+' + forge.level : '未得') +
                    ' / ' +
                    (build!.battle.side?.owned ? '+' + forge.sideLevel : '未得')
                  : involved
                    ? involved
                    : live
                      ? '实玩已达成'
                      : v.ready(k)
                        ? '＋ 加入草稿'
                        : warning
                          ? '已错过 · 查冲突'
                          : v.note(k)
              return (
                <div
                  key={k}
                  data-node={k}
                  className={
                    'orb ' +
                    kind +
                    (selected === k ? ' picked' : '') +
                    (origin.includes(k) ? ' origin' : '') +
                    (stage || forge || involved ? ' atGate' : '') +
                    (stage?.issues.length || (forge && !build?.fulfilled) ? ' insufficient' : '')
                  }
                  style={{
                    left: (px / width) * 100 + '%',
                    top: (center(row) / 1232) * 100 + '%',
                    width: (146 / width) * 100 + '%',
                    height: (56 / 1232) * 100 + '%',
                  }}
                >
                  <button
                    className="mainNode"
                    aria-label={steps[k].name}
                    title={steps[k].detail}
                    onClick={() => activate(k)}
                    onContextMenu={(e) => {
                      e.preventDefault()
                      exclude(k)
                    }}
                    onKeyDown={(e) => {
                      if (e.key === 'Delete' && !e.repeat) exclude(k)
                    }}
                  >
                    <span>{name}</span>
                    <small>
                      {(stage || forge || involved) && <Hammer />}
                      {note}
                    </small>
                  </button>
                  {rank >= 0 && <i>{rank + 1}</i>}
                  {v.goals.includes(k) && <Flag className="flag" />}
                  {v.ready(k) && (
                    <button
                      className="info"
                      aria-label={'查看' + steps[k].name}
                      onClick={() => desk.select(k)}
                    >
                      <Info />
                    </button>
                  )}
                </div>
              )
            })}
            {layer && (
              <>
                <Layer desk={desk} k="wolf" width={width} />
                <Layer desk={desk} k="radahn" width={width} />
                <div className="branchNote" style={{ left: (1027 / width) * 100 + '%' }}>
                  点击来源排除或恢复。灰色是备选，虚线只标示取材归属。节点序号表示草稿顺序。
                  <button onClick={() => desk.select('radahn')}>所有材料与收支</button>
                </div>
              </>
            )}
          </div>
        </div>
      </div>
      <div className="meshFoot">
        <span>点绿色节点加入 · 右键排除 · 拖动画布平移</span>
        <button onClick={details}>
          <Info />
          {label(selected)} · 详情
        </button>
      </div>
    </section>
  )
}
