import { originalSteps } from '../games/elden-ring/progress'
import { sourceNodes as allSources } from './SourceNode'
import { enemy } from './supplyReplay'
import { book } from './ledger'
import { rack, siteParents, quickPlace } from './arsenal'
import { title } from './plan'
import { results } from './readiness'
import { useLayoutEffect, useMemo, useRef, useState } from 'react'
import { Flag, Info, Minus, Plus, Scan, Search, Swords, TriangleAlert, ArrowRight } from 'lucide-react'
import { Terrain } from '../art'
import { engine, isBattle } from '../games/elden-ring/progress'
import { label, steps, keys as allKeys, type Key } from './model'
import { boardHeight as height, positions, center, link, point, rewardHint, regions } from './layout'
import type { Desk } from './logic'
type Props = {
  desk: Desk
  source?: string
  inspectSource: (id: string) => void
  active: boolean
  stars: Key[]
  activate: (k: Key) => void
  exclude: (k: Key) => void
  move: { k: Key } | null
  search: () => void
}
const y = (k: Key) => center(positions[k][1])
const x = (k: Key) => positions[k][0]
export function Mesh({
  source,
  inspectSource,
  desk,
  active,
  stars,
  activate,
  exclude,
  move,
  search,
}: Props) {
  const { v, selected } = desk
  const [zoom, scale] = useState(1)
  const [overview, fit] = useState(false)
  const [size, resize] = useState({ w: 0, h: 0 })
  const drag = useRef<{ x: number; y: number } | undefined>(undefined)
  const width = 1190
  const scroller = useRef<HTMLDivElement>(null)
  useLayoutEffect(() => {
    const el = scroller.current!
    const observer = new ResizeObserver(() => {
      // Ignore the hidden tab so returning does not recenter a panned graph.
      const w = el.clientWidth,
        h = el.clientHeight
      if (w && h) resize({ w, h })
    })
    observer.observe(el)
    return () => observer.disconnect()
  }, [])

  const natural = Math.min(1390, Math.max(1110, size.w))
  const ratio = overview
    ? Math.min(size.w / natural, (size.h * width) / (height * natural)) * 0.985
    : zoom
  const boardWidth = natural * ratio
  const boardHeight = (boardWidth * height) / width

  const lastSource = useRef<string | undefined>(undefined)
  useLayoutEffect(() => {
    const el = scroller.current!
    const side = el.closest('.workspace')?.querySelector('aside')
    // Reserve the space covered by a floating detail pane, so a selected
    // fight near the bottom/right edge can still be scrolled into view.
    const floating = (active || source) && side && getComputedStyle(side).position === 'absolute'
    const bottom = floating && side.offsetWidth >= size.w - 1 ? side.offsetHeight : 0
    const right = floating && !bottom ? side.offsetWidth : 0
    el.style.paddingBottom = bottom ? bottom + 'px' : ''
    el.style.paddingRight = right ? right + 'px' : ''
    if (overview) return
    function show(px: number, py: number) {
      el.scrollTo(
        (px * boardWidth) / width - (size.w - right) / 2,
        (py * boardHeight) / height - (size.h - bottom) / 2,
      )
    }
    const retained = lastSource.current
    lastSource.current = source
    if (source) show(...point(source))
    else if (active) show(x(selected), y(selected))
    else if (retained) show(...point(retained))
    else if (move) show(x(move.k), y(move.k))
    else if (rack(v.d).list.some((w) => w.id === 'sword')) show(x('sword'), y('sword'))
    else if (v.d.route.length) {
      const el = scroller.current!
      el.scrollLeft = ((v.supply ? 835 : 752) * boardWidth) / width - el.clientWidth / 2
      el.scrollTop = Math.max(0, (500 * boardHeight) / height - el.clientHeight)
    } else scroller.current!.scrollTo(0, 0)
  }, [move, source, active, selected, overview, size.w, size.h, zoom])
  useLayoutEffect(() => {
    if (move || source) fit(false)
  }, [move, source])
  const origin = active ? (v.losses(selected)?.first.causes ?? []) : []
  // Preserve the compact legacy board. Include new objectives on demand
  // and render promoted encounters only once.
  const keys = allKeys.filter(
    (k) => Object.hasOwn(originalSteps, k) || v.d.route.includes(k) || v.goals.includes(k),
  )
  const sourceNodes = allSources.filter((site) => !keys.includes(site.id as Key))
  const rows = useMemo(() => results(v), [v])
  const [hover, highlight] = useState<string>()
  const focus = source ? 'site/' + source : active ? selected : hover
  const related = focus?.startsWith('site/') ? rows.find((row) => row.id === focus)?.host : focus
  const prepOrder = related ? rows.filter((x) => x.host === related && x.source) : []
  const warning = rows.find((x) => x.issues.length)?.host ?? v.supply?.first?.boss
  const risk =
    warning ??
    v.lost.find((item) => v.goals.includes(item.goal))?.goal ??
    (v.d.route.length && !v.supply && !rack(v.d).list.some((w) => w.id === 'sword')
      ? v.lost[0]?.goal
      : undefined)
  const next = risk ?? v.next[0]
  return (
    <section className="mesh">
      <div
        className="field"
        ref={scroller}
        onPointerDown={(e) => {
          if (
            e.pointerType !== 'mouse' ||
            e.button !== 0 ||
            (e.target as HTMLElement).closest('button,select')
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
              aspectRatio: width + '/' + height,
            }}
          >
            <Terrain />
            <svg className="links" viewBox={'0 0 ' + width + ' ' + height} aria-hidden>
              {['done', 'open'].map((id) => (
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
                      className={id + (active && (selected === from || selected === to) ? ' hot' : '')}
                      data-edge={from + '-' + to}
                      d={link(from, to)}
                      markerEnd={'url(#arrow-' + id + ')'}
                    />
                  )
                }),
              )}
              {sourceNodes.flatMap((site) =>
                siteParents(site.id).map((from) => {
                  const id = (
                    keys.includes(from as Key)
                      ? v.done(from as Key)
                      : rows.some((r) => r.source?.id === from)
                  )
                    ? 'done'
                    : 'open'
                  const key = from + '-' + site.id
                  return (
                    <path
                      key={key}
                      data-edge={key}
                      data-gate={site.id}
                      d={link(from, site)}
                      className={
                        id +
                        (focus === 'site/' + site.id || focus === 'site/' + from || focus === from
                          ? ' hot'
                          : '')
                      }
                      markerEnd={'url(#arrow-' + id + ')'}
                    />
                  )
                }),
              )}
            </svg>
            {regions.map(({ name, from, to }) => (
              <div
                key={name}
                className="regionCaption"
                style={{ left: (100 * from) / width + '%', width: ((to - from) * 100) / width + '%' }}
              >
                {name}
              </div>
            ))}
            {sourceNodes.map((site) => {
              const id = site.id,
                [px, py] = point(id)
              const entry = rows.find((x) => x.source?.id === id)
              const off = (v.d.prep ?? rack(v.d).preference).excluded.includes(id)
              const note = entry
                ? (entry.issues.length ? '⚠ ' : '') +
                  title(entry.host) +
                  '前' +
                  (entry.host === related && prepOrder.length > 1
                    ? ' · ' + (prepOrder.indexOf(entry) + 1) + '/' + prepOrder.length
                    : '')
                : off
                  ? '已排除'
                  : book(v).invalid.includes(id)
                    ? '安排需调整'
                    : rewardHint(id)
              return (
                <div
                  key={id}
                  data-site={id}
                  onPointerEnter={(event) => event.pointerType === 'mouse' && highlight('site/' + id)}
                  onPointerLeave={() => highlight(undefined)}
                  className={
                    'orb siteNode ' +
                    (entry ? 'done ' : '') +
                    (entry && related === entry.host ? 'associated ' : '') +
                    (source === id ? 'picked ' : '') +
                    (entry?.issues.length || book(v).invalid.includes(id) ? 'insufficient' : '')
                  }
                  style={{
                    left: (px / width) * 100 + '%',
                    top: (py / height) * 100 + '%',
                    width: (146 / width) * 100 + '%',
                    height: (56 / height) * 100 + '%',
                  }}
                >
                  <button
                    className="mainNode"
                    aria-label={'取材战 · ' + enemy[id]}
                    title={site.detail}
                    onClick={() => {
                      const next = !entry && quickPlace(v, id)
                      if (next) desk.apply(next, '已加入战斗')
                      inspectSource(id)
                    }}
                  >
                    <span>
                      <Swords />
                      {enemy[id]}
                    </span>
                    <small>{note}</small>
                  </button>
                </div>
              )
            })}
            {keys.map((k) => {
              const [px, row, name] = positions[k]
              const stage = v.supply?.report.get(k)
              const live = engine.value(v.d.base, k) === true
              const rank = v.d.route.indexOf(k)
              const involved =
                rank >= 0 &&
                k === 'lakeRot' &&
                rack(v.d).list.some((w) => w.recipe === 'sword' || w.recipe === 'veil')
                  ? '失色石取材'
                  : undefined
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

              const boss = isBattle(k)
              const closes =
                v.ready(k) && boss
                  ? v.analysis.impact(
                      k,
                      keys.filter((n) => !v.done(n)),
                    ).closes
                  : []
              const star = stars.includes(k)
              const req = v.d.prep?.checks.find((c) => c.boss === k)
              const entry = rows.find((x) => x.id === k && x.planned)
              const gap = rows.find((x) => x.host === k && x.issues.length)
              const bad = !!gap || !!stage?.issues.length
              const selectedWeapons = entry?.slots.filter((w) => w.chosen) ?? []
              const summary =
                selectedWeapons.length > 2
                  ? selectedWeapons.length + ' 把武器'
                  : selectedWeapons.map((w) => (w.owned ? '+' + w.actual : '未得')).join(' / ')
              const note = gap?.source
                ? '补给战有缺口'
                : entry
                  ? (bad
                      ? '有缺口 · '
                      : stage && stage.level > stage.target
                        ? '沿用 '
                        : stage
                          ? '进场 '
                          : '战前 ') + (summary || '人物与物品')
                  : involved ||
                    (req
                      ? '待排 · 目标 +' + req.target
                      : live
                        ? '实玩已达成'
                        : v.ready(k)
                          ? boss
                            ? closes.length
                              ? '加入会错过支线'
                              : '＋ 加入草稿'
                            : '＋ 加入草稿'
                          : warning
                            ? '已错过 · 查冲突'
                            : v.done(k) && rank >= 0
                              ? '已排入'
                              : v.note(k))
              return (
                <div
                  key={k}
                  data-node={k}
                  onPointerEnter={(event) => event.pointerType === 'mouse' && highlight(k)}
                  onPointerLeave={() => highlight(undefined)}
                  className={[
                    'orb',
                    kind,
                    active && selected === k && 'picked',
                    origin.includes(k) && 'origin',
                    related === k && focus?.startsWith('site/') && 'associated',
                    (entry || stage || req || involved) && 'atGate',
                    (bad || closes.length > 0) && 'insufficient',
                    star && 'featured',
                    boss && 'combat',
                  ]
                    .filter(Boolean)
                    .join(' ')}
                  style={{
                    left: (px / width) * 100 + '%',
                    top: (center(row) / height) * 100 + '%',
                    width: (146 / width) * 100 + '%',
                    height: (56 / height) * 100 + '%',
                  }}
                >
                  <button
                    className="mainNode"
                    aria-label={steps[k].name}
                    title={
                      (closes.length ? '会错过' + closes.map(label).join('、') + ' · ' : '') +
                      (star ? '重点战斗 · ' : '') +
                      steps[k].detail
                    }
                    onClick={() => activate(k)}
                    onContextMenu={(e) => {
                      e.preventDefault()
                      exclude(k)
                    }}
                    onKeyDown={(e) => {
                      if (e.key === 'Delete' && !e.repeat) exclude(k)
                    }}
                  >
                    <span>
                      {boss && <Swords aria-label={star ? '重点战斗' : '战斗'} />}
                      {name}
                    </span>
                    <small>
                      {bad && <TriangleAlert />}
                      {note.length > 17
                        ? bad
                          ? '战前有缺口'
                          : '已设 ' + selectedWeapons.length + ' 把武器'
                        : note}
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
          </div>
        </div>
      </div>
      <div className="dock">
        <div className="mapControls">
          <button title="查找节点" aria-label="查找节点" onClick={search}>
            <Search />
          </button>
          <button
            aria-label="缩小"
            onClick={() => {
              fit(false)
              scale(Math.max(0.65, zoom - 0.12))
            }}
          >
            <Minus />
          </button>
          <button
            aria-label={overview ? '返回原比例' : '全网总览'}
            aria-pressed={overview}
            title="全网总览"
            onClick={() => fit(!overview)}
          >
            <Scan />
          </button>
          <button
            aria-label="放大"
            onClick={() => {
              fit(false)
              scale(Math.min(1.6, zoom + 0.12))
            }}
          >
            <Plus />
          </button>
        </div>
        {next ? (
          <button className={'next ' + (risk ? 'risk' : '')} onClick={() => desk.locate(next)}>
            {risk ? <TriangleAlert /> : null}
            <small>{risk ? (warning ? '有缺口' : '已错过') : '下一步'}</small>
            <b>{label(next)}</b>
            <ArrowRight />
          </button>
        ) : (
          <span className="hint">
            {v.goals.length === 0 ? '点绿色节点加入，或先选目标' : '点交叉双剑，规划战前能力'}
          </span>
        )}
      </div>
    </section>
  )
}
