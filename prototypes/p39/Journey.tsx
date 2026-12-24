import { Fragment } from 'react'
import { ArrowRight, ChevronRight, GitFork, Swords } from 'lucide-react'
import { fmt } from '../../src/games/elden-ring/build'
import { label, sibling, rules, steps, type Key, type View } from './model'
import { Glyph, type Select } from './Graph'

export function Journey({ v, focus, select }: { v: View; focus: Key; select: Select }) {
  const { route } = v.d
  function entry(k: Key) {
    const stage = v.supply?.report.get(k)
    const branch = sibling(k)
    const options = branch ? rules[branch].oneOf!.filter((x) => x !== k) : []
    return (
      <div className="entry" key={k}>
        <button className="stop" aria-pressed={focus === k} onClick={() => select(k)}>
          <i>{String(route.indexOf(k) + 1).padStart(2, '0')}</i>
          <span>
            {steps[k].name}
            {stage ? (
              <small>
                剑刃戟 +{stage.level} · 进场 {fmt(stage.closing)} 卢恩
                {stage.issues.length ? ' · 有缺口' : ''}
              </small>
            ) : branch ? (
              <small>通往{label(branch)}</small>
            ) : null}
          </span>
          {stage ? <Swords /> : <ChevronRight />}
        </button>
        {!!options.length &&
          !stage &&
          options.map((other) => (
            <button key={other} className="detour" onClick={() => select(other)}>
              <GitFork />
              换成{label(other)}
              <ArrowRight />
            </button>
          ))}
      </div>
    )
  }
  const indices = route.flatMap((k, i) =>
    v.supply?.report.has(k) || v.goals.includes(k) || k === focus || (!v.supply && sibling(k))
      ? [i]
      : [],
  )
  let last = 0
  const stops = [...indices, route.length].map((i) => {
    const rest = route.slice(last, i),
      begin = last + 1
    last = i + 1
    return (
      <Fragment key={i}>
        {rest.length === 1 ? (
          entry(rest[0])
        ) : rest.length > 1 ? (
          <details className="fold">
            <summary>
              第 {begin} – {i} 步 · {label(rest[0])} 至 {label(rest[rest.length - 1])}
            </summary>
            {rest.map(entry)}
          </details>
        ) : null}
        {i < route.length && entry(route[i])}
      </Fragment>
    )
  })
  return (
    <>
      {v.pending.length > 0 && (
        <div className="choices">
          <h3>{route.length ? '接着走哪一步？' : '第一步，从哪里出发？'}</h3>
          {v.next.map((k) => (
            <button className="choice" aria-pressed={k === focus} key={k} onClick={() => select(k)}>
              <Glyph k={k} />
              <span>
                {steps[k].name}
                <small>
                  {k === 'killed'
                    ? '走断崖 · 需要战斗'
                    : k === 'left' || k === 'right'
                      ? '走升降机 · 需集齐两半符节'
                      : steps[k].detail}
                </small>
              </span>
              <ChevronRight />
            </button>
          ))}
          {!v.next.length && <p>当前限制下没有可直接推进的行动，点目标检查前置。</p>}
        </div>
      )}
      {!!route.length && (
        <>
          <div className="kicker">已排行程 · {route.length} 步</div>
          <div className="journey">{stops}</div>
        </>
      )}
    </>
  )
}
