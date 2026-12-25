import { useEffect, useMemo, useRef, useState, type PointerEvent, type ReactNode } from 'react'
import { GripVertical } from 'lucide-react'
import type { View } from './model'
import type { Fight } from './readiness'
import { visits, moveFights, linkedFights, type Move, type Side } from './trialOrder'

type Props<T extends Fight> = {
  v: View
  rows: T[]
  visible: (row: T) => boolean
  active: string
  children: (
    row: T,
    picked: boolean,
    previous: (() => void) | undefined,
    next: (() => void) | undefined,
  ) => ReactNode
  commit: (from: string, move: Move) => void
}
type Drag = {
  ids: string[]
  marked: HTMLElement[]
  side?: Side
  pointer: number
  start: HTMLElement
  rows: HTMLElement[]
  scroll: HTMLElement
  x: number
  y: number
  originX: number
  originY: number
  frame: number
  active: boolean
  target?: HTMLElement
  move?: Move
}
const idOf = (row: HTMLElement) => row.dataset.fight ?? 'site/' + row.dataset.encounter
const rowSelector = '[data-fight],[data-encounter]'
const controls = '.orderGrip,.fightName,.inspectEncounter,.visitHandle'
export function OrderGrip({ name }: { name: string }) {
  return (
    <button className="orderGrip" aria-label={'拖动排序 · ' + name} title="拖动排序，也可用上下键">
      <GripVertical />
    </button>
  )
}

// Keep the live plan and DOM order stable until the pointer is released.
// Only the grip consumes touch gestures, leaving the names available for scrolling.
export function FightOrder<T extends Fight>({ v, rows, visible, active, children, commit }: Props<T>) {
  const [picked, pick] = useState<string[]>([])
  const anchor = useRef(active)
  const ids = rows.filter(visible).map((x) => x.id)
  const selected = ids.filter((id) => picked.includes(id))
  // Filtering must not merge two visits on either side of a hidden region.
  const groups = visits(rows)
    .map((g) => ({ ...g, rows: g.rows.filter(visible) }))
    .filter((g) => g.rows.length)
  const movingRows = useMemo(() => linkedFights(v), [v])
  const linked = (chosen: string[]) => movingRows(chosen).map((x) => x.id)
  function selectionFor(id: string) {
    return selected.includes(id) ? selected : [id]
  }
  function members(button: HTMLElement) {
    const header = button.closest<HTMLElement>('[data-visit]')
    if (header) return groups[Number(header.dataset.visit)].rows.map((row) => row.id)
    return selectionFor(idOf(button.closest<HTMLElement>(rowSelector)!))
  }
  function nudge(chosen: string[], up: boolean, edge = false) {
    const moving = new Set(linked(chosen))
    const order = up ? ids : [...ids].reverse()
    const available = order
      .slice(
        0,
        order.findIndex((id) => chosen.includes(id)),
      )
      .filter((id) => !moving.has(id))
    const to = edge ? available[0] : available.at(-1)
    if (!to) return
    return () => {
      commit(chosen[0], moveFights(v, chosen, to, up ? 'before' : 'after'))
      pick(chosen)
    }
  }
  const ref = useRef<Drag | null>(null)
  const hint = useRef<HTMLDivElement>(null)
  const suppress = useRef(false)
  const [message, setMessage] = useState('')
  function clear(drag: Drag) {
    cancelAnimationFrame(drag.frame)
    for (const row of drag.marked) delete row.dataset.dragging
    if (drag.target) delete drag.target.dataset.drop
    ref.current = null
  }
  function end() {
    if (ref.current) clear(ref.current)
    setMessage('')
  }
  useEffect(() => {
    function key(e: KeyboardEvent) {
      if (!ref.current) return
      if (e.key === 'Escape') {
        e.preventDefault()
        e.stopImmediatePropagation()
        end()
      } else if (e.ctrlKey || e.metaKey) end()
    }
    window.addEventListener('keydown', key, true)
    window.addEventListener('blur', end)
    return () => {
      window.removeEventListener('keydown', key, true)
      window.removeEventListener('blur', end)
      if (ref.current) clear(ref.current)
    }
  }, [])
  function locate(drag: Drag) {
    const { x, y, start, rows, scroll } = drag
    const bounds = scroll.getBoundingClientRect()
    const rect = start.getBoundingClientRect()
    const group = start.closest('.orderList')!.getBoundingClientRect()
    const inside =
      x >= rect.left - 20 &&
      x <= rect.right + 20 &&
      y >= Math.max(bounds.top, group.top) &&
      y <= Math.min(bounds.bottom, group.bottom)
    let target: HTMLElement | undefined
    if (inside) {
      target = rows.find((row, i) => {
        const r = row.getBoundingClientRect()
        const next = rows[i + 1]
        return !next || y < (r.bottom + next.getBoundingClientRect().top) / 2
      })
    }
    if (hint.current) {
      const w = Math.min(320, window.innerWidth - 24)
      const box = target?.getBoundingClientRect()
      const above = (box?.bottom ?? y) > bounds.bottom - Math.min(280, window.innerHeight * 0.4)
      hint.current.style.width = w + 'px'
      hint.current.style.left = Math.max(12, Math.min(window.innerWidth - w - 12, x + 14)) + 'px'
      hint.current.style.top = (above ? (box?.top ?? y) - 8 : (box?.bottom ?? y) + 8) + 'px'
      hint.current.style.transform = above ? 'translateY(-100%)' : ''
    }
    const box = target?.getBoundingClientRect()
    const ratio = box ? (y - box.top) / box.height : 0
    const down = !!box && box.top > rect.top
    const side = ratio < 0.25 ? 'before' : ratio > 0.75 || down ? 'after' : 'before'
    if (drag.target === target && drag.side === side) return
    drag.side = side
    if (drag.target) delete drag.target.dataset.drop
    drag.target = target
    if (target && drag.marked.includes(target)) {
      drag.move = undefined
      setMessage('拖到要调整的位置')
      return
    }
    const move = target
      ? moveFights(v, drag.ids, idOf(target), side)
      : { error: '拖回战斗列表可继续排序' }
    drag.move = move
    if (target) target.dataset.drop = 'error' in move ? 'blocked' : side
    setMessage('error' in move ? move.error : move.message)
  }
  function tick() {
    const drag = ref.current
    if (!drag || !drag.active) return
    const { top, bottom } = drag.scroll.getBoundingClientRect()
    const dy = drag.y - top < 54 ? drag.y - top - 54 : bottom - drag.y < 54 ? drag.y - bottom + 54 : 0
    if (dy) drag.scroll.scrollTop += Math.max(-18, Math.min(18, dy * 0.32))
    locate(drag)
    drag.frame = requestAnimationFrame(tick)
  }
  function start(e: PointerEvent<HTMLDivElement>) {
    if (e.button !== 0 || !e.isPrimary || ref.current) return
    suppress.current = false
    const button = (e.target as Element).closest<HTMLElement>(controls)
    if (!button || (e.pointerType !== 'mouse' && !button.matches('.orderGrip'))) return
    const rows = Array.from(e.currentTarget.querySelectorAll<HTMLElement>(rowSelector))
    const row = button.closest<HTMLElement>(rowSelector) ?? button
    const chosen = members(button)
    const moving = linked(chosen)
    if (rows.length < 2) return
    button.setPointerCapture(e.pointerId)
    ref.current = {
      ids: chosen,
      marked: rows.filter((x) => moving.includes(idOf(x))),
      pointer: e.pointerId,
      start: row,
      rows,
      scroll: row.closest<HTMLElement>('.trialScroll')!,
      x: e.clientX,
      y: e.clientY,
      originX: e.clientX,
      originY: e.clientY,
      frame: 0,
      active: false,
    }
  }
  function move(e: PointerEvent<HTMLDivElement>) {
    const drag = ref.current
    if (!drag || e.pointerId !== drag.pointer) return
    drag.x = e.clientX
    drag.y = e.clientY
    if (!drag.active && Math.hypot(drag.x - drag.originX, drag.y - drag.originY) > 5) {
      drag.active = true
      suppress.current = true
      for (const row of drag.marked) row.dataset.dragging = 'true'
      tick()
    }
  }
  function finish(e: PointerEvent<HTMLDivElement>) {
    const drag = ref.current
    if (!drag || e.pointerId !== drag.pointer) return
    if (drag.active) {
      drag.x = e.clientX
      drag.y = e.clientY
      locate(drag)
    }
    end()
    if (drag.target && drag.move) {
      pick(drag.ids)
      anchor.current = drag.ids[0]
      commit(drag.ids[0], drag.move)
    }
  }
  return (
    <div
      className="orderList"
      onPointerDown={start}
      onPointerMove={move}
      onPointerUp={finish}
      onLostPointerCapture={(e) => {
        if (ref.current?.pointer === e.pointerId) end()
      }}
      onPointerCancel={(e) => {
        if (ref.current?.pointer === e.pointerId) end()
      }}
      onClickCapture={(e) => {
        if (suppress.current && e.detail) {
          e.preventDefault()
          e.stopPropagation()
          suppress.current = false
          return
        }
        const button = (e.target as Element).closest<HTMLElement>(controls)
        if (!button) return
        const row = button.closest<HTMLElement>(rowSelector)
        const chosen = row ? [idOf(row)] : members(button)
        const add = e.ctrlKey || e.metaKey
        if (e.shiftKey && row && ids.includes(anchor.current)) {
          const i = ids.indexOf(anchor.current),
            j = ids.indexOf(chosen[0])
          pick([...(add ? selected : []), ...ids.slice(Math.min(i, j), Math.max(i, j) + 1)])
        } else {
          anchor.current = chosen[0]
          pick(
            add
              ? chosen.every((id) => selected.includes(id))
                ? selected.filter((id) => !chosen.includes(id))
                : [...selected, ...chosen]
              : chosen,
          )
        }
        if (add || e.shiftKey) e.stopPropagation()
      }}
      onKeyDown={(e) => {
        const button = e.target as HTMLElement
        if (
          !button.matches('.orderGrip,.visitHandle') ||
          !['ArrowUp', 'ArrowDown', 'Home', 'End'].includes(e.key)
        )
          return
        e.preventDefault()
        const chosen = members(button)
        nudge(chosen, e.key === 'Home' || e.key === 'ArrowUp', e.key === 'Home' || e.key === 'End')?.()
        const list = e.currentTarget
        requestAnimationFrame(() => {
          const row = Array.from(list.querySelectorAll<HTMLElement>(rowSelector)).find(
            (r) => idOf(r) === chosen[0],
          )
          row?.querySelector<HTMLElement>('.orderGrip')?.focus({ preventScroll: true })
          row?.scrollIntoView({ block: 'nearest' })
        })
      }}
    >
      <div className="orderGuide">
        <span>Shift 连选 · Ctrl / ⌘ 加选 · 拖动地区名整组移动</span>
        {selected.length > 1 && (
          <button onClick={() => pick([])}>已选 {selected.length} 场 · 清除</button>
        )}
      </div>
      {groups.map((g, i) => (
        <section
          className="trialVisit"
          key={g.rows[0].id}
          aria-label={g.name + ' · 第 ' + g.visit + ' 次到访'}
        >
          <button
            className="visitHandle"
            data-visit={i}
            aria-pressed={g.rows.every((row) => selected.includes(row.id))}
            title="点击选中整组，拖动或用上下键移动"
          >
            <GripVertical />
            <b>{g.name}</b>
            {g.visit > 1 && <span>回访 · 第 {g.visit} 次</span>}
            <small>{g.rows.length} 场</small>
          </button>
          {g.rows.map((row) => {
            const chosen = selectionFor(row.id)
            return children(row, selected.includes(row.id), nudge(chosen, true), nudge(chosen, false))
          })}
        </section>
      ))}
      <div className="orderHint" role="status" ref={hint} hidden={!message}>
        {message}
      </div>
    </div>
  )
}
