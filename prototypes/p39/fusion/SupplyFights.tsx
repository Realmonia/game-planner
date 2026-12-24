import { ArrowUp, ArrowDown, ChevronRight } from 'lucide-react'
import { fmt } from '../../../src/games/elden-ring/build'
import type { Stage } from '../../../src/games/elden-ring/preparation'
import { byId, type Sheet, type View } from '../model'
import { assessment, fight } from './readiness'
import { title, inspectPlan } from './plan'
import { assign, rack, limit } from './arsenal'
import { group, atFight } from './ledger'
import { breakdown, enemy, reordered, type Encounter } from './supplyReplay'

export function SupplyFights({
  s,
  v,
  chosen,
  choose,
  move,
}: {
  s: Stage
  v: View
  chosen?: string
  choose: (id: string) => void
  move: (id: string, offset: number) => void
}) {
  const { rows, error } = breakdown(s)
  if (!rows.length) return null
  return (
    <div className="encounters">
      <small>
        {title(s.boss)}前 · {rows.length} 场补给战
      </small>
      {error && <p className="bad">已恢复取材顺序。{error}</p>}
      {rows.map((f, i) => {
        const state = assessment(v, fight(s.boss, f))
        return (
          <div
            key={f.id}
            className={'encounter ' + (chosen === f.id ? 'highlight' : '')}
            data-encounter={f.id}
          >
            <button className="inspectEncounter" onClick={() => choose(f.id)}>
              <span>{enemy[f.id]}</span>
              <small className={state.issues.length ? 'bad' : state.planned ? 'good' : ''}>
                {state.issues.length ? '未达标 · ' : state.planned ? '达标 · ' : ''}
                {state.status || '未取武器'}
              </small>
              <ChevronRight />
            </button>
            <div className="supplyArrows">
              <button disabled={!i} aria-label={'提前' + enemy[f.id]} onClick={() => move(f.id, -1)}>
                <ArrowUp />
              </button>
              <button
                disabled={i === rows.length - 1}
                aria-label={'推后' + enemy[f.id]}
                onClick={() => move(f.id, 1)}
              >
                <ArrowDown />
              </button>
            </div>
          </div>
        )
      })}
    </div>
  )
}
export function moveSource(d: Sheet, s: Stage, id: string, offset: number) {
  const next = reordered(d, s, id, offset)
  const result = group(inspectPlan(next), s.boss)!
  return { next, error: breakdown(result).error }
}
export function EncounterDetail({
  v,
  f,
  update,
  back,
}: {
  v: View
  f: Encounter
  update: (d: Sheet, msg: string) => void
  back: () => void
}) {
  const site = byId.get(f.id)!,
    name = enemy[f.id]
  const d = v.d
  const id = 'site/' + f.id
  const state = atFight(v, id)!
  const offers = rack(d).list.flatMap((w) => {
    const now = state.weapons[w.id]
    if (!now.owned || now.actual >= limit(w)) return []
    const plan = inspectPlan(assign(d, id, w.id, limit(w)))
    const future = atFight(plan, id)!
    const full = future.weapons[w.id]
    if (full.actual <= now.actual) return []
    const displaced = rack(d).list.filter(
      (other) => future.weapons[other.id].actual < state.weapons[other.id].actual,
    )
    return [
      <div key={w.id}>
        <button
          className="trialLink"
          onClick={() =>
            update(assign(d, id, w.id, full.actual), '已提前强化' + w.name + '，后续不重复扣费')
          }
        >
          {w.name}可提前强化到 +{full.actual} · 花费 {fmt(full.fee - now.fee)} 卢恩
          <ChevronRight />
        </button>
        {displaced.length > 0 && (
          <small className="bad">
            本场会挤占{displaced.map((other) => other.name).join('、')}的强化资源
          </small>
        )}
      </div>,
    ]
  })
  return (
    <>
      {state.weapons.glaive && !state.weapons.glaive.owned && <p>此时还没有剑刃戟，可选用其他武器。</p>}
      {offers.length > 1 ? (
        <details>
          <summary>可提前强化 · {offers.length} 把</summary>
          <small>各项单独试算。选择一项后按剩余预算更新。</small>
          {offers}
        </details>
      ) : (
        offers
      )}
      {rack(d).list.map((w) => {
        const here = state.weapons[w.id]
        return (
          here.fee > 0 && (
            <p key={w.id}>
              {w.name}进场前已从 +{here.before} → +{here.actual}，支出 {fmt(here.fee)} 卢恩。
            </p>
          )
        )
      })}
      <div className="lootBox">
        {site.tier && (
          <p>
            进场时持有锻造石 [{site.tier}] ×{f.stones[site.tier - 1]}
          </p>
        )}
        <h4>打完后才能取得</h4>
        <p>
          {site.name}
          {site.tier ? ' · 锻造石 [' + site.tier + '] ×' + site.qty : ''}
          {site.income ? ' · ' + fmt(site.income) + ' 卢恩' : ' · 未计击杀卢恩'}
        </p>
        <small>{site.detail}</small>
      </div>
      <p>
        <small>按进场时的库存和预算强化，不能预支战后奖励。持握与材料为估算，未模拟伤害。</small>
      </p>
      <button className="trialLink" onClick={back}>
        查看{title(f.host)}进场状态
        <ChevronRight />
      </button>
    </>
  )
}
