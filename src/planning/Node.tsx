import { ArrowRight, Ban, ChevronRight, Flag, MapPin, Undo2 } from 'lucide-react'
import { atlas, sources } from '../games/elden-ring/world'
import { engine } from '../games/elden-ring/progress'
import { steps, rules, links, sibling, unique, toggle, label, track, type Key } from './model'
import type { Desk } from './logic'

export function Node({
  desk,
  exclude,
  append,
  renderForge,
}: {
  desk: Desk
  exclude: (k: Key) => void
  append: (k: Key) => void
  renderForge?: () => React.ReactNode
}) {
  const { selected: k, v, apply, locate } = desk
  const { d } = v
  const s = steps[k]
  const live = engine.value(d.base, k) === true
  const point = v.losses(k)
  const solution = v.propose(k)
  const i = d.route.indexOf(k)
  const family = sibling(k)
  const others = family ? rules[family].oneOf!.filter((x) => x !== k) : []
  const list = (items: readonly Key[]) =>
    items.map((n) => (
      <button className="jump" key={n} onClick={() => locate(n)}>
        {label(n)}
        <small>{v.note(n)}</small>
        <ChevronRight />
      </button>
    ))
  return (
    <>
      <div className="caption">
        <MapPin />
        {atlas[s.place].name} · {v.note(k)}
      </div>
      <h2>{s.name}</h2>
      <p>{s.detail}</p>
      {point && (
        <div className="problem">
          <b>{point.first.index ? '最早冲突 · 第 ' + point.first.index + ' 步' : '试排起点已经错过'}</b>
          {point.first.causes.map((n) => (
            <button className="jump" key={n} onClick={() => locate(n)}>
              {steps[n].name}
              <ArrowRight />
            </button>
          ))}
          {point.keep !== null && (
            <>
              <p>
                移出冲突和后续共 {point.count - point.keep} 步，把{label(k)}
                加入目标。可以自己重排，也可以自动续排。
              </p>
              <button
                className="primary"
                onClick={() =>
                  apply(
                    { ...d, goals: unique([...d.goals, k]), route: d.route.slice(0, point.keep!) },
                    '已回到第 ' + point.keep + ' 步，可自动续排或手选下一步',
                  )
                }
              >
                <Undo2 />
                回到第 {point.keep} 步
              </button>
            </>
          )}
        </div>
      )}
      {sibling(k) && (
        <>
          <h4>另一条路 · 同样通往{label(family!)}</h4>
          {list(others)}
        </>
      )}
      {!v.done(k) &&
        !point &&
        !v.excluded(k) &&
        (solution.warning ? (
          <p className="bad">{solution.warning}</p>
        ) : (
          solution.plan.length > 0 && (
            <>
              <p className="plan">{track(solution.plan)}</p>
              <button className="primary" onClick={() => append(k)}>
                {v.ready(k) ? '加入下一步' : '补齐到这里 · ' + solution.plan.length + ' 步'}
                <ArrowRight />
              </button>
            </>
          )
        ))}
      {renderForge?.()}
      {v.parents(k).length > 0 && (
        <>
          <h4>{rules[k].oneOf ? '任选一个入口' : '需要先完成'}</h4>
          {list(v.parents(k))}
        </>
      )}
      {links(k).length > 0 && (
        <>
          <h4>后续通往</h4>
          {list(links(k))}
        </>
      )}
      {rules[k].before && <p className="bad">需要赶在{rules[k].before!.map(label).join('、')}前。</p>}
      <div className="nodeActions">
        {!point && (
          <button onClick={() => apply({ ...d, goals: toggle(d.goals, k) }, '已更新手选目标')}>
            <Flag />
            {d.goals.includes(k) ? '取消追踪' : '追踪目标'}
          </button>
        )}
        {!live && (
          <button onClick={() => exclude(k)}>
            <Ban />
            {v.excluded(k) ? '解除排除' : '排除节点'}
          </button>
        )}
        {i >= 0 && i < d.route.length - 1 && (
          <button
            onClick={() =>
              apply({ ...d, route: d.route.slice(0, i + 1) }, '已截取前 ' + (i + 1) + ' 步')
            }
          >
            回到此步
          </button>
        )}
      </div>
      <details>
        <summary>资料与版本</summary>
        <p>{s.detail}</p>
        <a href={sources[s.source]} target="_blank" rel="noreferrer">
          查阅资料（需联网）
        </a>
        <p>本体 · 首周目估算 · 版本待实测</p>
      </details>
    </>
  )
}
