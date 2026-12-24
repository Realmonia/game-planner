import {
  ArrowRight,
  Ban,
  Check,
  ChevronRight,
  Flag,
  GitFork,
  MapPin,
  Plus,
  RotateCcw,
  TriangleAlert,
} from 'lucide-react'
import { atlas, sources } from '../../src/games/elden-ring/world'
import { fmt } from '../../src/games/elden-ring/build'
import { Battle } from './Battle'
import {
  inspect,
  journal,
  keys,
  label,
  links,
  rules,
  sibling,
  steps,
  toggle,
  track,
  unique,
  type Key,
  type Sheet,
  type View,
} from './model'
import type { Select } from './Graph'

export type Edit = (sheet: Sheet, message: string, focus?: Key) => void
type Props = {
  v: View
  original: View
  k: Key
  select: Select
  apply: Edit
  tryEdit: Edit
  undo: () => void
  restore: () => void
  changed: boolean
}
export function Inspector({ v, original, k, select, apply, tryEdit, undo, restore, changed }: Props) {
  const { d } = v,
    s = steps[k],
    family = sibling(k)
  const stage = v.supply?.report.get(k)
  const alt = family ? rules[family].oneOf!.filter((x) => x !== k) : []
  const point = v.losses(k)
  const plan = v.propose(k)
  const edit = v.exclude(k)
  const removed = d.route.length - edit.route.length
  const risks = keys.filter(
    (other) => rules[other].before?.includes(k) && !v.done(other) && !v.losses(other),
  )
  const position = d.route.indexOf(k)
  const list = (items: readonly Key[]) =>
    items.map((n) => (
      <button key={n} className="row" onClick={() => select(n)}>
        {label(n)}
        <small>{v.note(n)}</small>
        <ChevronRight />
      </button>
    ))
  const recover = (keep: number) => {
    const prefix = { ...d, route: d.route.slice(0, keep), goals: unique([...d.goals, k]) }
    if (journal) {
      const result = inspect(prefix).propose()
      if (!result.warning) {
        tryEdit(
          { ...prefix, route: [...prefix.route, ...result.plan] },
          '保留前 ' + keep + ' 步，改走' + label(k),
          k,
        )
        return
      }
    }
    tryEdit(prefix, '保留前 ' + keep + ' 步，已将' + label(k) + '加入目标', k)
  }
  return (
    <div className="inspector" key={k}>
      <div className="eyebrow">
        <MapPin />
        {atlas[s.place].name}
        <span className={point ? 'warn' : v.done(k) ? 'good' : ''}>{v.note(k)}</span>
      </div>
      <h2>{s.name}</h2>
      {!stage && <p>{s.detail}</p>}
      {stage && <Battle v={v} k={k} original={original} change={tryEdit} />}
      {point && (
        <div className="risk">
          <h4>
            <TriangleAlert />
            最早冲突 · 第 {point.first.index} 步
          </h4>
          {point.first.causes.map((n) => (
            <button key={n} className="row" onClick={() => select(n)}>
              {steps[n].name}
              <ChevronRight />
            </button>
          ))}
          <p>
            想走这条路，得赶在这一步之前。
            {point.keep !== null &&
              '回退会移出 ' + (point.count - point.keep) + ' 步，并把这条路加入目标。'}
          </p>
          {point.keep !== null && (
            <button className="primary" onClick={() => recover(point.keep!)}>
              <RotateCcw />
              {journal ? '预演回退并续排' : '回到第 ' + point.keep + ' 步'}
            </button>
          )}
        </div>
      )}
      {alt.length > 0 && (
        <>
          <h4>
            <GitFork />
            另一条路 · 同样通往{label(family!)}
          </h4>
          {list(alt)}
        </>
      )}
      {risks.length > 0 && (
        <p className="warn">在这之前留意{risks.map(label).join('、')}，错过后需要回退。</p>
      )}
      {!v.done(k) && !point && !v.excluded(k) && (
        <>
          {plan.warning ? (
            <p className="warn">{plan.warning}</p>
          ) : (
            plan.plan.length > 0 && (
              <>
                {plan.plan.length > 1 && <p className="plan">{track(plan.plan)}</p>}
                <button
                  className="primary"
                  onClick={() =>
                    (!v.ready(k) ? tryEdit : apply)(
                      { ...d, route: [...d.route, ...plan.plan] },
                      '加入 ' + plan.plan.length + ' 步 · ' + label(k),
                      v.pending.find((x) => x !== k) ?? k,
                    )
                  }
                >
                  <Plus />
                  {v.ready(k)
                    ? '加入下一步'
                    : (journal ? '预演补齐' : '补齐到这里') + ' · ' + plan.plan.length + ' 步'}
                </button>
              </>
            )
          )}
        </>
      )}
      {changed && (!!stage || k === 'intel' || k === 'grace') && (
        <button className="row restore" onClick={stage ? undo : restore}>
          <RotateCcw />
          {stage ? '撤销上次改动' : '恢复原草稿'}
        </button>
      )}
      {v.parents(k).length > 0 && (
        <>
          <h4>{rules[k].oneOf ? '任选一种入口' : '需要先完成'}</h4>
          {list(v.parents(k))}
        </>
      )}
      {links(k).length > 0 && (
        <>
          <h4>后续可通往</h4>
          {list(links(k))}
        </>
      )}
      {v.build && (
        <details>
          <summary>装备进度与预算</summary>
          <p>
            {v.build.summary} · 余 {fmt(v.build.remaining.runes)} 卢恩
          </p>
          {position >= 0 && <p>{v.build.events[position + 1]?.join('、') || '本步没有取材或强化'}</p>}
        </details>
      )}
      <details>
        <summary>节点资料与版本</summary>
        <p>{stage && s.detail}本体数据包 base-3 · 版本待验证</p>
        <a href={sources[s.source]} target="_blank" rel="noreferrer">
          {new URL(sources[s.source]).hostname} · 联网查阅 <ArrowRight />
        </a>
      </details>
      <details open={v.excluded(k)}>
        <summary>调整目标与路线</summary>
        {!point && (
          <button
            className="row"
            onClick={() => apply({ ...d, goals: toggle(d.goals, k) }, '更新追踪目标')}
          >
            <Flag />
            {d.goals.includes(k) ? '取消追踪' : '加入目标'}
          </button>
        )}
        <button
          className="row"
          onClick={() =>
            tryEdit(
              edit,
              v.excluded(k) ? '解除排除 · ' + label(k) : '排除' + label(k) + '，移出 ' + removed + ' 步',
            )
          }
        >
          <Ban />
          {v.excluded(k) ? '解除排除' : '排除此节点' + (removed ? ' · 移出 ' + removed + ' 步' : '')}
        </button>
        {rules[k].oneOf && <small>排除会同时禁用所有入口。</small>}
        {position >= 0 && position < d.route.length - 1 && (
          <button
            className="row"
            onClick={() =>
              tryEdit(
                { ...d, route: d.route.slice(0, position + 1) },
                '保留前 ' + (position + 1) + ' 步',
              )
            }
          >
            <Check />
            只保留前 {position + 1} 步
          </button>
        )}
      </details>
    </div>
  )
}
