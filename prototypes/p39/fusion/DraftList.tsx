import { book } from './ledger'
import { enemy } from './supplyReplay'
import { results } from './readiness'
import { useEffect, useRef, useState, type PointerEvent } from 'react'
import { GripVertical, ChevronRight, Swords } from 'lucide-react'
import { check, label, steps, type Key, type Sheet } from '../model'
import type { Desk } from '../net/logic'
import { inspectPlan, title } from './plan'

function previewMove(d: Sheet, from: number, to: number) {
  const route = [...d.route]
  const [moved] = route.splice(from, 1)
  route.splice(to, 0, moved)
  const next = { ...d, route }
  const problem = check(next)
  const hint = label(moved) + ' → 第 ' + (to + 1) + ' 步'
  if (problem) return { from, to, hint: problem.message, kind: 'blocked' }
  const test = inspectPlan(next)
  const invalid = book(test).invalid.find((id) => !book(inspectPlan(d)).invalid.includes(id))
  if (invalid) return { from, to, hint: enemy[invalid] + '需要先满足取材前置', kind: 'blocked' }
  const gap = test.supply?.first
  const missing = results(test).find((x) => x.issues.length)
  const warning = missing
    ? missing.name + ' · ' + missing.issues[0]
    : gap
      ? title(gap.boss) + ' · ' + gap.issues[0]
      : test.build && !test.build.fulfilled
        ? '装备要求未齐'
        : ''
  return {
    from,
    to,
    next,
    hint: warning ? hint + ' · ' + warning : hint + ' · 可放置',
    kind: warning ? 'caution' : 'legal',
  }
}
type Move = ReturnType<typeof previewMove>
export function DraftList({ desk, stars }: { desk: Desk; stars: Key[] }) {
  const { v, select, apply } = desk,
    { d } = v
  const planned = new Map(
    results(v)
      .filter((x) => !x.source && x.planned)
      .map((x) => [x.host, x]),
  )
  const fightStatus = (k: Key) => {
    const entry = planned.get(k)
    if (!entry) return ''
    if (entry.issues.length) return '有缺口'
    const arms = entry.slots.filter((w) => w.chosen)
    return arms.length > 1 ? arms.length + ' 把武器' : arms.length ? '+' + arms[0].actual : '人物与物品'
  }
  const holder = useRef<HTMLDivElement>(null)
  const [candidate, show] = useState<Move>()
  const [status, say] = useState('')
  const ref = useRef<{ from: number; x: number; y: number; preview?: Move; frame: number } | undefined>(
    undefined,
  )
  const end = () => {
    const drag = ref.current
    if (!drag) return
    cancelAnimationFrame(drag.frame)
    ref.current = undefined
    show(undefined)
  }
  useEffect(() => {
    function key(e: KeyboardEvent) {
      if (!ref.current) return
      if (e.key === 'Escape') {
        e.stopImmediatePropagation()
        end()
        say('已取消排序')
      }
    }
    const list = holder.current!
    // Prevent a fast drag ending on the handle from suppressing the next tap.
    const grab = (e: TouchEvent) => {
      if (e.cancelable && (e.target as HTMLElement).closest('.grip')) e.preventDefault()
    }
    list.addEventListener('touchstart', grab, { passive: false })
    window.addEventListener('keydown', key, true)
    return () => {
      list.removeEventListener('touchstart', grab)
      window.removeEventListener('keydown', key, true)
      if (ref.current) cancelAnimationFrame(ref.current.frame)
      ref.current = undefined
    }
  }, [d])
  const save = (p: Move) => {
    if (p.from === p.to) return
    if (!p.next) {
      say('未移动 · ' + p.hint)
      return
    }
    apply(p.next, '已移动' + label(d.route[p.from]) + '到第 ' + (p.to + 1) + ' 步')
    say(p.kind === 'caution' ? p.hint : '')
  }
  const refresh = () => {
    const drag = ref.current
    if (!drag) return
    const el = holder.current!,
      box = el.getBoundingClientRect(),
      size = el.children[0].getBoundingClientRect().height
    const to = Math.max(0, Math.min(d.route.length - 1, Math.floor((drag.y - box.top) / size)))
    if (drag.preview?.to === to) return
    drag.preview = previewMove(d, drag.from, to)
    show(drag.preview)
  }
  const tick = () => {
    const drag = ref.current
    if (!drag) return
    const pane = holder.current!.closest('aside')!,
      bound = pane.getBoundingClientRect()
    const edge = Math.min(112, bound.height / 3)
    const delta = drag.y < bound.top + edge ? -10 : drag.y > bound.bottom - 45 ? 10 : 0
    if (delta) {
      pane.scrollTop += delta
      refresh()
    }
    drag.frame = requestAnimationFrame(tick)
  }
  const start = (event: PointerEvent<HTMLButtonElement>, from: number) => {
    if (event.button !== 0 || ref.current) return
    event.preventDefault()
    event.currentTarget.setPointerCapture(event.pointerId)
    ref.current = { from, x: event.clientX, y: event.clientY, frame: requestAnimationFrame(tick) }
    say('')
    refresh()
  }
  return (
    <>
      <div className={'moveStatus ' + (candidate?.kind ?? (status ? 'blocked' : ''))} role="status">
        {candidate?.hint || status || '拖动左侧手柄排序，或聚焦手柄按 ↑ ↓'}
      </div>
      <div className="steps" ref={holder}>
        {d.route.map((k, i) => {
          const hit = candidate?.to === i && candidate.from !== i
          const marker = hit
            ? ' ' + candidate.kind + (candidate.from < i ? ' insertAfter' : ' insertBefore')
            : ''
          return (
            <div
              data-step={k}
              key={k}
              className={'draftLine' + marker + (candidate?.from === i ? ' moving' : '')}
            >
              <button
                className="grip"
                title="拖动排序"
                aria-label={'移动' + label(k)}
                onPointerDown={(e) => start(e, i)}
                onPointerMove={(e) => {
                  if (ref.current) {
                    ref.current.y = e.clientY
                    ref.current.x = e.clientX
                    refresh()
                  }
                }}
                onPointerUp={(e) => {
                  const drag = ref.current
                  if (!drag) return
                  const rect = e.currentTarget.closest('aside')!.getBoundingClientRect()
                  drag.y = e.clientY
                  refresh()
                  end()
                  if (
                    e.clientX < rect.left ||
                    e.clientX > rect.right ||
                    e.clientY < rect.top ||
                    e.clientY > rect.bottom
                  ) {
                    say('已取消排序')
                    return
                  }
                  if (drag.preview) save(drag.preview)
                }}
                onPointerCancel={end}
                onLostPointerCapture={end}
                onKeyDown={(e) => {
                  if (e.key !== 'ArrowUp' && e.key !== 'ArrowDown') return
                  e.preventDefault()
                  const dest = i + (e.key === 'ArrowUp' ? -1 : 1)
                  if (dest >= 0 && dest < d.route.length) {
                    save(previewMove(d, i, dest))
                    const button = e.currentTarget
                    requestAnimationFrame(() => {
                      button.focus()
                      button.scrollIntoView({ block: 'nearest' })
                    })
                  }
                }}
              >
                <GripVertical />
              </button>
              <button className="jump" onClick={() => select(k)}>
                <i>{i + 1}</i>
                {label(k)}
                {steps[k].boss && <Swords className={stars.includes(k) ? 'gold' : ''} />}
                <small>{fightStatus(k)}</small>
                <ChevronRight />
              </button>
            </div>
          )
        })}
      </div>
    </>
  )
}
