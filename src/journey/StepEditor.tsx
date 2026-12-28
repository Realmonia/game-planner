import { useLayoutEffect, useMemo, useRef, useState } from 'react'
import { ArrowDown, ArrowUp, Check, GripVertical, Undo2, X } from 'lucide-react'
import { atlas } from '../games/elden-ring/world'
import { by, num, type Plan, type Journey } from './model'
import type { Key } from '../games/elden-ring/progress'
import { moveStep, reviewOrder } from './stepOrder'

export default function StepEditor({
  p,
  j,
  initial,
  apply,
  close,
}: {
  p: Plan
  j: Journey
  initial: string
  apply: (plan: Plan) => void
  close: () => void
}) {
  const modal = useRef<HTMLDialogElement>(null)
  const [history, setHistory] = useState([{ order: j.seq, focus: initial }])
  const { order, focus } = history.at(-1)!
  const [moving, drag] = useState<Key>()
  const [gap, target] = useState<number>()
  const changed = order.filter((k, i) => k !== j.seq[i]).length
  const review = useMemo(() => (changed ? reviewOrder(p, j, order) : null), [p, j, order, changed])
  useLayoutEffect(() => {
    const el = modal.current!
    el.showModal()
    return () => el.close()
  }, [])
  useLayoutEffect(() => {
    modal.current?.querySelector('.stepRow.active')?.scrollIntoView({ block: 'nearest' })
  }, [history])
  const move = (k: Key, index: number) => {
    const next = moveStep(order, k, index)
    if (next !== order) setHistory([...history, { order: next, focus: k }])
  }
  const endDrag = () => {
    drag(undefined)
    target(undefined)
  }
  return (
    <dialog className="stepDialog" ref={modal} aria-label="步骤排序" onCancel={close}>
      <div className="spread">
        <h2>
          步骤排序 <small>{order.length} 个进度步骤</small>
        </h2>
        <button aria-label="关闭步骤排序" onClick={close}>
          <X />
        </button>
      </div>
      <p>
        拖动整行或用箭头移位。补给和拾取随路线重算。
        {j.battles.length > 0 && '补给战可在「战斗试排」调整。'}
      </p>
      <ol className="stepList scroll">
        {order.map((k, i) => {
          const node = by[k]
          const error = review && 'index' in review && review.index === i
          const drop = gap === i ? 'before' : gap === order.length && i === gap - 1 ? 'after' : ''
          return (
            <li
              key={k}
              data-step={k}
              data-drop={drop}
              className={'stepRow' + (focus === k ? ' active' : '') + (error ? ' conflict' : '')}
              draggable
              onDragStart={(e) => {
                e.dataTransfer.setData('text/plain', node.name)
                e.dataTransfer.effectAllowed = 'move'
                drag(k)
              }}
              onDragEnd={endDrag}
              onDragOver={(e) => {
                if (!moving) return
                e.preventDefault()
                e.dataTransfer.dropEffect = 'move'
                const rect = e.currentTarget.getBoundingClientRect()
                target(i + Number(e.clientY >= rect.top + rect.height / 2))
              }}
              onDrop={(e) => {
                e.preventDefault()
                if (moving && gap != null) move(moving, gap - Number(order.indexOf(moving) < gap))
                endDrag()
              }}
            >
              <GripVertical />
              <span className="stepNumber">{num(i + 1)}</span>
              <span>
                {node.name}
                {p.checked.includes(k) && <Check className="good" aria-label="已勾选" />}
              </span>
              <small>{atlas[node.place].name}</small>
              <button aria-label={'上移' + node.name} disabled={!i} onClick={() => move(k, i - 1)}>
                <ArrowUp />
              </button>
              <button
                aria-label={'下移' + node.name}
                disabled={i === order.length - 1}
                onClick={() => move(k, i + 1)}
              >
                <ArrowDown />
              </button>
            </li>
          )
        })}
      </ol>
      <div role="status" className={review?.error ? 'warn' : 'good'}>
        {review?.error ??
          (changed
            ? by[focus].name + ' → 第 ' + (order.indexOf(focus as Key) + 1) + ' 步，未发现新增冲突。'
            : '顺序与当前路线一致。')}
      </div>
      <div className="buttons">
        <button
          className="undoMove"
          disabled={history.length === 1}
          onClick={() => setHistory(history.slice(0, -1))}
        >
          <Undo2 />
          撤销移位
        </button>
        <button onClick={close}>取消</button>
        <button
          className="primary"
          disabled={!review?.plan}
          onClick={() => {
            if (!review?.plan) return
            apply(review.plan)
            close()
          }}
        >
          应用排序
        </button>
      </div>
    </dialog>
  )
}
