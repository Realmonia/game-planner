import { useEffect, useRef, useState, type PointerEvent, type ReactNode } from 'react'
import { GripVertical } from 'lucide-react'
import type { Sheet } from './model'

export type Move = { next: Sheet; message: string } | { error: string }
type Props = {
  children: ReactNode
  preview: (from: string, to: string) => Move
  commit: (from: string, move: Move) => void
}
type Drag = {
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
function groupOf(button: HTMLElement) {
  const row = button.closest<HTMLElement>('[data-fight],[data-encounter]')!
  const selector = row.dataset.fight ? '[data-fight]' : '[data-encounter]'
  const rows = Array.from(row.parentElement!.querySelectorAll<HTMLElement>(selector))
  return { row, rows }
}

export function OrderGrip({ name }: { name: string }) {
  return (
    <button className="orderGrip" aria-label={'拖动排序 · ' + name} title="拖动排序，也可用上下键">
      <GripVertical />
    </button>
  )
}

// Keep the live plan and DOM order stable until the pointer is released.
// Only the grip consumes touch gestures, leaving the names available for scrolling.
export function FightOrder({ children, preview, commit }: Props) {
  const ref = useRef<Drag | null>(null)
  const hint = useRef<HTMLDivElement>(null)
  const suppress = useRef(false)
  const [message, setMessage] = useState('')
  function clear(drag: Drag) {
    cancelAnimationFrame(drag.frame)
    delete drag.start.dataset.dragging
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
    const side = start.hasAttribute('data-encounter')
    const group = start.parentElement!.getBoundingClientRect()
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
      const above = (box?.bottom ?? y) > bounds.bottom - 95
      hint.current.style.width = w + 'px'
      hint.current.style.left = Math.max(12, Math.min(window.innerWidth - w - 12, x + 14)) + 'px'
      hint.current.style.top = (above ? (box?.top ?? y) - 8 : (box?.bottom ?? y) + 8) + 'px'
      hint.current.style.transform = above ? 'translateY(-100%)' : ''
    }
    if (drag.target === target && drag.move) return
    if (drag.target) delete drag.target.dataset.drop
    drag.target = target
    if (target === start) {
      drag.move = undefined
      setMessage('拖到要调整的位置')
      return
    }
    const move = target
      ? preview(idOf(start), idOf(target))
      : { error: side ? '补给战只能在同一组内排序' : '拖回战斗列表可继续排序' }
    drag.move = move
    if (target)
      target.dataset.drop =
        'error' in move ? 'blocked' : rows.indexOf(target) > rows.indexOf(start) ? 'after' : 'before'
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
    const button = (e.target as Element).closest<HTMLElement>('.orderGrip,.fightName,.inspectEncounter')
    if (!button || (e.pointerType !== 'mouse' && !button.matches('.orderGrip'))) return
    const { row, rows } = groupOf(button)
    if (rows.length < 2) return
    button.setPointerCapture(e.pointerId)
    ref.current = {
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
      drag.start.dataset.dragging = 'true'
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
    if (drag.target && drag.move) commit(idOf(drag.start), drag.move)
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
        }
      }}
      onKeyDown={(e) => {
        if (
          !(e.target as HTMLElement).matches('.orderGrip') ||
          !['ArrowUp', 'ArrowDown', 'Home', 'End'].includes(e.key)
        )
          return
        e.preventDefault()
        const { row, rows } = groupOf(e.target as HTMLElement)
        const index =
          e.key === 'Home'
            ? 0
            : e.key === 'End'
              ? rows.length - 1
              : rows.indexOf(row) + (e.key === 'ArrowUp' ? -1 : 1)
        if (!rows[index] || rows[index] === row) return
        commit(idOf(row), preview(idOf(row), idOf(rows[index])))
        requestAnimationFrame(() => row.scrollIntoView({ block: 'nearest' }))
      }}
    >
      {children}
      <div className="orderHint" role="status" ref={hint} hidden={!message}>
        {message}
      </div>
    </div>
  )
}
