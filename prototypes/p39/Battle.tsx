import { ArrowRight, Ban, Coins, Undo2 } from 'lucide-react'
import { fmt } from '../../src/games/elden-ring/build'
import type { PrepReport, Stage } from '../../src/games/elden-ring/preparation'
import { battleChanges, byId, journal, label, toggle, type Key, type View, type Sheet } from './model'

export function Balances({ before, after }: { before: PrepReport; after: PrepReport }) {
  const changes = battleChanges(before, after)
  return (
    <div className="balances">
      <h4>
        <Coins />
        进场余额 · 卢恩
      </h4>
      {after.stages.map((stage) => {
        const old = before.report.get(stage.boss)
        const delta = stage.closing - (old?.closing ?? 0)
        return (
          <div key={stage.boss} className="money">
            <span>
              {label(stage.boss)} +{stage.level}
            </span>
            <b>
              {old && fmt(old.closing)} <ArrowRight /> {fmt(stage.closing)}
            </b>
            <em className={delta < 0 ? 'warn' : 'good'}>
              {delta > 0 ? '+' : ''}
              {fmt(delta)}
            </em>
            {stage.issues.length > 0 && <small className="warn">{stage.issues.join('、')}</small>}
          </div>
        )
      })}
      {changes.map((text) => (
        <p key={text}>{text}</p>
      ))}
      {before.stages.map((s) =>
        s.events
          .filter((e) => e.boss && e.source && !after.used.has(e.source))
          .map((e) => (
            <p key={e.source}>
              移出{e.label}（{fmt(e.delta)} 卢恩）。
            </p>
          )),
      )}
    </div>
  )
}
function Ledger({ s }: { s: Stage }) {
  return (
    <details>
      <summary>收支与取材来源 · {s.events.length} 项</summary>
      <p>
        带入 {fmt(s.opening)} ＋ 收入 {fmt(s.income)} − 花费 {fmt(s.cost)} ＝ {fmt(s.closing)} 卢恩
      </p>
      {s.events.map((e, i) => {
        const site = e.source && byId.get(e.source)
        return (
          <div className="ledger" key={i}>
            <span>{e.label}</span>
            <b>
              {e.delta > 0 ? '+' : ''}
              {fmt(e.delta)}
            </b>
            {site && <small>{site.detail}</small>}
          </div>
        )
      })}
      <small>首周目估算，点位与数值待实测。进场余额不含本场奖励。</small>
    </details>
  )
}
type Props = { v: View; k: Key; change: (next: Sheet, msg: string) => void; original: View }
export function Battle({ v, k, change, original }: Props) {
  const prep = v.d.prep!,
    stage = v.supply!.report.get(k)!
  const removed = prep.excluded.includes('greyoll')
  const alter = (id: string) =>
    change(
      { ...v.d, prep: { ...prep, excluded: toggle(prep.excluded, id) } },
      (prep.excluded.includes(id) ? '恢复' : '排除') + byId.get(id)!.name,
    )
  const compared = original.supply && prep.excluded.join() !== original.d.prep?.excluded.join()
  return (
    <>
      <div className="stats">
        <div>
          <small>剑刃戟 / 目标 +{stage.target}</small>
          <strong>+{stage.level}</strong>
        </div>
        <div>
          <small>进场 · 卢恩</small>
          <strong>{fmt(stage.closing)}</strong>
        </div>
      </div>
      {stage.issues.length ? (
        <p className="warn">{stage.issues.join('、')}</p>
      ) : (
        <p className="good">强化与持握达标 · 无缺口</p>
      )}
      {compared && (
        <>
          <small>与开局样例对比</small>
          <Balances before={original.supply!} after={v.supply!} />
        </>
      )}
      {k === 'radahn' && (
        <>
          <button className="primary" onClick={() => alter('greyoll')}>
            {removed ? <Undo2 /> : <Ban />}
            {removed ? '恢复桂奥尔' : journal ? '预演排除桂奥尔' : '排除桂奥尔'}
          </button>
          {!removed && v.supply!.used.has('greyoll') && (
            <small>这条路线靠桂奥尔取得 50,000 卢恩。排除后会重算两场战前收支。</small>
          )}
        </>
      )}
      <details>
        <summary>调整取材与战斗</summary>
        {Array.from(
          new Set([
            ...prep.excluded,
            ...stage.events.map((e) => e.source).filter((x): x is string => !!x && byId.has(x)),
          ]),
        ).map((id) => (
          <button key={id} className="row" onClick={() => alter(id)}>
            {byId.get(id)?.name}
            <small>{prep.excluded.includes(id) ? '恢复' : '排除'}</small>
          </button>
        ))}
      </details>
      <Ledger s={stage} />
    </>
  )
}
