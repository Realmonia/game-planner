import { Undo2, LocateFixed } from 'lucide-react'
import { steps, type Key } from './games/elden-ring/progress.ts'
import { names } from './games/elden-ring/draft.ts'
import type { recoveryPoint } from './games/elden-ring/conflicts.ts'
import './loss.css'

type Props = {
  point: ReturnType<typeof recoveryPoint>
  actual?: boolean
  extra?: Key
  previous?: Key
  onInspect?: (goal: Key) => void
  onRecover: (keep: number) => void
  onLocate?: (key: Key) => void
}
export function LossNotice({
  point,
  actual = false,
  extra,
  previous,
  onInspect,
  onRecover,
  onLocate,
}: Props) {
  if (!point) return null
  const { affected, first, keep, count } = point
  const position = (n: number) =>
    n === 0 ? (actual ? '记录起点' : '草稿起点') : actual ? '第 ' + n + ' 条记录' : '第 ' + n + ' 步'
  const effect =
    keep === null
      ? ''
      : actual
        ? '仅更正手札，回退 ' + (count - keep) + ' 条记录。不会还原游戏存档。'
        : '保留前 ' +
          keep +
          ' 步，移出冲突及后续共 ' +
          (count - keep) +
          ' 步。' +
          (previous ? '最后保留「' + steps[previous].name + '」。' : '') +
          (extra ? '同时追踪「' + steps[extra].name + '」。' : '')
  return (
    <div className="lossNotice" aria-live="polite">
      <strong>{first.index === 0 ? '起点已错过' : '首个冲突 · ' + position(first.index)}</strong>
      {affected.map(({ index, goal, causes }) => (
        <div key={goal}>
          {index !== first.index && position(index) + ' · '}
          {names(causes)} → 已错过「{steps[goal].name}」
        </div>
      ))}
      <p>
        {keep !== null
          ? effect
          : first.index === 0
            ? actual
              ? '起点已包含冲突，缺少更早记录。请核对实际进度。'
              : '起点已包含冲突，无法在草稿内回退。请核对实玩记录或从零开始。'
            : '没有可确认无冲突的更早记录，请核对起点。'}
      </p>
      <div className="lossActions">
        {first.index === 0 && onInspect && (
          <button onClick={() => onInspect(first.goal)}>查看实玩记录</button>
        )}
        {keep !== null && (
          <button
            onClick={() => {
              if (window.confirm('回到' + position(keep) + '？' + effect)) onRecover(keep)
            }}
          >
            <Undo2 />
            回到{position(keep)}
          </button>
        )}
        {onLocate && (
          <button onClick={() => onLocate(first.causes[0])}>
            <LocateFixed />
            定位冲突节点
          </button>
        )}
      </div>
    </div>
  )
}
