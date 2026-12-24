import { useState, useLayoutEffect, useRef } from 'react'
import { ArrowRight, ExternalLink, GitCompare, Hammer } from 'lucide-react'
import { fmt } from '../../../src/games/elden-ring/build'
import { type Prep } from '../../../src/games/elden-ring/preparation'
import { type Key } from '../model'
import {
  calculate,
  limits,
  changes,
  delta,
  setSource,
  setTarget,
  site,
  stageTitle,
  type Desk,
} from './logic'
import { Source, Level, Compare } from './Gear'

// For each stop vary only that one threshold. The adjacent targets bound the interval.
export function Scale({ desk }: { desk: Desk }) {
  const { v, base } = desk
  const p = v.d.prep!
  const r = v.supply!
  const [hover, show] = useState<{ boss: Key; target: number }>()
  const ticks = useRef<HTMLDivElement>(null)
  useLayoutEffect(() => {
    const el = ticks.current!
    const target = el.querySelector<HTMLElement>('.scaleRow:last-child button[aria-pressed=true]')
    if (target)
      el.scrollLeft =
        target.getBoundingClientRect().left - el.getBoundingClientRect().left - el.clientWidth * 0.67
  }, [])
  const trial = hover && calculate(v, setTarget(p, hover.boss, hover.target))
  const alternates = trial ?? r
  const changed = base.supply && p !== base.d.prep
  const before = trial ? r : changed ? base.supply : undefined
  return (
    <section className="experiment scale">
      <div className="spread">
        <h3>
          <Hammer />
          剑刃戟能升到几级？
        </h3>
        <div className="quick">
          <Source desk={desk} id="greyoll" />
          <Source desk={desk} id="bridge" />
        </div>
      </div>
      <div className="scaleLayout">
        <div>
          <div className="levels" ref={ticks} onMouseLeave={() => show(undefined)}>
            {p.checks.map((c) => {
              const [lo, hi] = limits(p, c.boss)
              const s = alternates.report.get(c.boss)
              return (
                <div key={c.boss} className="scaleRow">
                  <button className="anchor" onClick={() => desk.locate(c.boss)}>
                    {stageTitle(c.boss)}前<small>{s ? '实得 +' + s.level : '待排入'}</small>
                  </button>
                  {Array.from({ length: 25 }, (_, i) => {
                    const n = i + 1,
                      ok = n >= lo && n <= hi
                    const option = ok
                      ? calculate(v, setTarget(p, c.boss, n)).report.get(c.boss)
                      : undefined
                    return (
                      <button
                        key={n}
                        className={'tick ' + (option ? (option.issues.length ? 'fail' : 'pass') : '')}
                        aria-pressed={n === c.target}
                        aria-label={stageTitle(c.boss) + '目标 +' + n}
                        disabled={!ok || !s}
                        onPointerMove={(e) => {
                          if (
                            e.pointerType === 'mouse' &&
                            ok &&
                            (hover?.boss !== c.boss || hover.target !== n)
                          )
                            show({ boss: c.boss, target: n })
                        }}
                        onFocus={(e) => {
                          if (e.target.matches(':focus-visible')) show({ boss: c.boss, target: n })
                        }}
                        onBlur={() => show(undefined)}
                        onClick={() => {
                          show(undefined)
                          desk.edit(setTarget(p, c.boss, n), stageTitle(c.boss) + '目标 +' + n)
                        }}
                      >
                        {n}
                      </button>
                    )
                  })}
                </div>
              )
            })}
          </div>
          <small>
            悬停试算，点击设为目标　<span className="good">■ 能达到</span>　
            <span className="bad">■ 有缺口</span>　灰格超出前后战斗的等级范围
          </small>
        </div>
        <div className="scaleSummary">
          <b>
            {trial
              ? '试算 · ' + stageTitle(hover!.boss) + ' +' + hover!.target
              : changed
                ? '对比场景初始值'
                : '两场进场余额'}
          </b>
          {before ? (
            <Compare a={before} b={alternates} />
          ) : (
            r.stages.map((s) => (
              <div className="spread" key={s.boss}>
                {stageTitle(s.boss)} +{s.level}
                <strong>{fmt(s.closing)} 卢恩</strong>
              </div>
            ))
          )}
          {alternates.stages.map(
            (s) =>
              s.issues.length > 0 && (
                <p key={s.boss} className="bad">
                  {stageTitle(s.boss)} · {s.issues.join('、')}
                </p>
              ),
          )}
        </div>
      </div>
    </section>
  )
}

export function Alternatives({ desk }: { desk: Desk }) {
  const { v } = desk
  const p = v.d.prep!
  const r = v.supply!
  const [excluded, change] = useState('greyoll')
  const candidate = p.excluded.includes(excluded) ? p : setSource(p, excluded)
  const second = candidate.path === 'thrift' ? 'gather' : 'thrift'
  const options: { name: string; p: Prep }[] = [
    { name: '当前草稿', p },
    { name: '沿用取材偏好', p: candidate },
    { name: second === 'thrift' ? '多跑省钱' : '沿途采集', p: { ...candidate, path: second } },
  ]
  return (
    <section className="experiment compare">
      <div className="spread">
        <h3>
          <GitCompare />
          换一个来源，哪条路合算？
        </h3>
        <label>
          两份候选都排除
          <select aria-label="对照排除来源" value={excluded} onChange={(e) => change(e.target.value)}>
            {['greyoll', 'bridge', 'altus-beast', 'bell1', 'iron'].map((id) => (
              <option key={id} value={id}>
                {site(id)}
              </option>
            ))}
          </select>
        </label>
        <div className="quick">
          {p.checks.map((c) => (
            <Level desk={desk} key={c.boss} boss={c.boss} />
          ))}
        </div>
      </div>
      <div className="options">
        {options.map((item, i) => {
          const a = calculate(v, item.p)
          const diff = changes(!i && desk.base.supply ? desk.base.supply : r, a)
          return (
            <article className={i === 0 ? 'current' : ''} key={item.name}>
              <div className="spread">
                <b>{item.name}</b>
                <small className={a.ready ? 'good' : 'bad'}>{a.ready ? '两场达标' : '未达标'}</small>
              </div>
              {a.stages.map((s) => (
                <div className="spread match" key={s.boss}>
                  <span>
                    {stageTitle(s.boss)}前 +{s.level}
                  </span>
                  <strong>{fmt(s.closing)}</strong>
                  <small>{i > 0 ? delta(s.closing - r.report.get(s.boss)!.closing) : '卢恩'}</small>
                </div>
              ))}
              <small>
                支出 {fmt(a.total)} · {a.used.size} 处来源与入口 · 追加 {a.fights.length} 战
              </small>
              <p>
                {diff.length
                  ? (i ? '' : '相对初始路线 · ') + diff.join('，')
                  : i
                    ? '追加战斗与当前草稿相同。'
                    : '已选取材与追加战斗可在节点查看。'}
              </p>
              {a.stages.map(
                (s) =>
                  s.issues.length > 0 && (
                    <p key={s.boss} className="bad">
                      {stageTitle(s.boss)} · {s.issues.join('、')}
                    </p>
                  ),
              )}
              <div className="foot">
                {i ? (
                  <button
                    disabled={p === item.p || !a.ready}
                    aria-label={'采用' + item.name}
                    onClick={() =>
                      desk.edit(item.p, '已采用「' + item.name + '」，排除' + site(excluded))
                    }
                  >
                    {p === item.p ? '已采用' : a.ready ? '采用此路线' : '有缺口'}
                    <ArrowRight />
                  </button>
                ) : (
                  <button onClick={() => desk.locate('radahn')}>
                    查看战前明细
                    <ExternalLink />
                  </button>
                )}
              </div>
            </article>
          )
        })}
      </div>
    </section>
  )
}
