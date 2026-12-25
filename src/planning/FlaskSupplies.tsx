import { useEffect, useRef } from 'react'
import { flaskWindows, pickupName, seedCost } from '../games/elden-ring/campaign'
import { rack, configure } from './arsenal'
import { book } from './ledger'
import { enemy } from './supplyReplay'
import { title } from './plan'
import { label, toggle, type Key } from './model'
import type { Desk } from './logic'

type Window = ReturnType<typeof flaskWindows>[number]
type Props = { desk: Desk; host?: Key; source?: string; pickup?: string }
export function FlaskSupplies({ desk, host, source, pickup }: Props) {
  const { v } = desk,
    { d } = v,
    { flask } = rack(d)
  const { timeline, frames } = book(v)
  const at = host ? d.route.indexOf(host) : -1
  const selected = (s: Window) => flask.pickups.includes(s.id)
  const windows = flaskWindows(v.history)
  const target = useRef<HTMLLabelElement>(null)
  useEffect(() => {
    target.current?.scrollIntoView({ block: 'nearest' })
  }, [pickup])
  const change = (s: Window) => {
    const pickups = toggle(flask.pickups, s.id)
    desk.apply(
      configure(d, { flask: { ...flask, pickups } }),
      (selected(s) ? '已取消' : '已安排') + s.place,
    )
  }
  const row = (s: Window) => (
    <label
      key={s.id}
      className="flaskPick"
      data-pickup={s.id}
      ref={s.id === pickup ? target : undefined}
      data-current={s.id === pickup}
    >
      <input
        type="checkbox"
        aria-label={s.place + ' · ' + pickupName(s)}
        checked={selected(s)}
        disabled={s.index <= 0 && !selected(s)}
        onChange={() => change(s)}
      />
      <span>{s.place}</span>
      <small>{pickupName(s)}</small>
    </label>
  )
  const steps = Array.from(new Set(windows.map((s) => s.index).filter((i) => i > 0))).sort(
    (a, b) => a - b,
  )
  const step = (i: number) => (
    <div className="pickupGroup" key={i}>
      <div className="pickupTime">
        第 {i} 步 · {label(d.route[i - 1])}后
      </div>
      {windows.filter((s) => s.index === i).map(row)}
    </div>
  )
  const summary = (name: string, i: number, fight?: string) => {
    const { charges, potency, seeds } = (fight && frames.get(fight)?.flask) || timeline[i].flask
    return (
      <div>
        <small>{name}</small>
        <strong>
          {charges} 瓶 +{potency}
        </strong>
        {charges === 14 ? (
          <small>已达瓶数上限</small>
        ) : (
          <small>
            下次增瓶 · 种子 {seeds}/{seedCost(charges)}
          </small>
        )}
      </div>
    )
  }
  const pending = windows.filter((s) => s.index <= 0)
  const held = pending.filter(selected).length
  const before = steps.filter((i) => i <= at),
    later = steps.filter((i) => i > at)
  return (
    <section className="flaskSupplies" aria-label="圣杯补给计划">
      <div className="flaskSummary" aria-live="polite">
        {summary(
          host && at >= 0 ? (source ? enemy[source] : title(host)) + '进场' : '路线起点',
          Math.max(0, at),
          source ? 'site/' + source : host,
        )}
        {summary('路线结束', timeline.length - 1)}
      </div>
      <p>沿途拾取和战后掉落的黄金种子都会计入，材料足够时自动强化。</p>
      {!!before.length && (
        <>
          <h4>本场前</h4>
          {before.map(step)}
        </>
      )}
      {at >= 0 && !before.length && <small>本场前没有可安排的拾取点。</small>}
      {!!later.length && (
        <>
          <h4>{at >= 0 ? '本场后' : '沿途拾取'}</h4>
          {later.map(step)}
        </>
      )}
      {!!pending.length && (
        <details className="pendingPickups" open={!!held || !steps.length}>
          <summary>
            未计入路线 · {pending.length} 处{held ? '（已选 ' + held + ' 处）' : ''}
          </summary>
          {held > 0 && <p>保留已选地点，补回对应步骤后重新计入。取消勾选即可移除。</p>}
          {Array.from(new Set(pending.map((s) => s.anchor))).map((k) => {
            const list = pending.filter((s) => s.anchor === k)
            return (
              <div className="pickupGroup" key={k}>
                <div className="pickupTime">
                  {list[0].index === 0 ? label(k) + ' · 起点前已完成' : '需先安排 · ' + label(k)}
                </div>
                {list.map(row)}
              </div>
            )
          })}
        </details>
      )}
    </section>
  )
}
