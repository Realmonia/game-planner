import { nightGate } from '../games/elden-ring/progress'
import { SupplyReason } from './SupplyReason'
import { ChevronRight, Swords, ArrowRight } from 'lucide-react'
import { rules } from '../games/elden-ring/progress'
import { byId, label, type Key, type Sheet } from './model'
import type { Desk } from './logic'
import { battleParents, encounters, allowedAt, rack, place, configure, routeGates } from './arsenal'
import { results } from './readiness'
import { enemy } from './supplyReplay'
import { Loadout, Stones } from './Weapons'
import { title } from './plan'
import { setSource } from './logic'
import { BranchLink } from './Combat'
import { EncounterDetail } from './SupplyFights'

export const sourceNodes = Array.from(byId.values()).filter((s) => s.boss)
export function SourceNode({
  desk,
  id,
  branches,
  trial,
}: {
  desk: Desk
  id: string
  branches: () => void
  trial: (d: Sheet, id: string) => void
}) {
  const { v, apply } = desk,
    d = v.d,
    r = rack(d),
    site = byId.get(id)!
  const entry = results(v).find((x) => x.source?.id === id)
  const hosts = d.route.filter((k) => allowedAt(v, id, k))
  const pref = d.prep ?? r.preference
  const off = pref.excluded.includes(id)
  const gates = [...new Set(encounters(id).flatMap(routeGates))]
  const missing = gates.filter((k) => !v.done(k))
  const pinned = r.pins[id]
  const automatic = v.supply?.used.has(id)
  return (
    <>
      <h2>{site.name}</h2>
      {site.rewards && (
        <small>
          {site.kind} · 战后 · {site.rewards.join('、')}
        </small>
      )}
      <p>{site.detail}</p>
      {battleParents(id).length > 0 && (
        <small>
          前置战 ·{' '}
          {battleParents(id)
            .map((p) => enemy[p])
            .join('、')}
          {!entry && '。未安排的前置战会一并加入。'}
        </small>
      )}
      {site.incompatible && (
        <p className={r.pins[site.incompatible] ? 'bad' : undefined}>
          与「{enemy[site.incompatible]}」互斥{r.pins[site.incompatible] ? '，请先取消另一场。' : ''}
        </p>
      )}
      {site.beforeBoss && <small>须在{enemy[site.beforeBoss]}之前完成</small>}
      {site.night && !pref.night && (
        <p className="bad">
          {desk.v.d.excluded?.includes(nightGate) ? '周目目标已限制夜战。' : '需在补给支线允许夜战。'}
        </p>
      )}
      {!gates.length && !battleParents(id).length && !entry && (
        <small>
          {site.region} · 可独立安排{site.night ? ' · 需夜间' : ''}
          {site.mine ? ' · 需进入结晶坑道' : ''}
        </small>
      )}
      {entry ? (
        <>
          <SupplyReason v={v} f={entry.source!} />
          <Loadout desk={desk} a={entry} trial={(next) => trial(next, id)} />
          <BranchLink open={branches} />
          <Stones desk={desk} a={entry} />
          <EncounterDetail v={v} f={entry.source!} update={apply} back={() => desk.select(entry.host)} />
        </>
      ) : (
        <>
          <small>可安排在满足通行条件的战斗前。</small>
          {off ? (
            <button
              className="trialLink"
              onClick={() => {
                const next = setSource(pref, id)
                apply(configure({ ...d, prep: next }, { preference: next }), '已恢复来源')
              }}
            >
              恢复来源
            </button>
          ) : null}
          {!off && !hosts.length && (
            <p className="bad">
              {d.avoid
                ? '当前限制排除了战斗。'
                : missing.length
                  ? '先排入' + missing.map(label).join('、') + '，再安排后续战斗。'
                  : '暂无符合前置的后续战斗，请先在全网选路。'}
            </p>
          )}
        </>
      )}
      {site.threshold && (
        <small>路线前置 · 大卢恩任选 {rules[site.threshold].count!.min} 枚，面见恩雅</small>
      )}
      {gates.map((gate) => (
        <button key={gate} className="jump" onClick={() => desk.select(gate)}>
          路线前置 · {label(gate)}
          <ChevronRight />
        </button>
      ))}
      {!automatic && hosts.length > 0 && (
        <form
          className="placeForm"
          key={hosts.join(',') + pinned}
          onSubmit={(e) => {
            e.preventDefault()
            const k = new FormData(e.currentTarget).get('host') as Key
            if (hosts.includes(k)) apply(place(d, id, k), '已排到' + title(k) + '前')
          }}
        >
          <label>
            <Swords />
            安排在
            <select
              name="host"
              aria-label="选择后续战斗"
              defaultValue={pinned && hosts.includes(pinned) ? pinned : hosts[0]}
            >
              {hosts.map((k) => (
                <option key={k} value={k}>
                  {title(k)}前
                </option>
              ))}
            </select>
          </label>
          <button className="primary">
            {entry ? '更新顺序' : '加入试排'}
            <ArrowRight />
          </button>
        </form>
      )}
      {pinned && (
        <button className="jump" onClick={() => apply(place(d, id), '已取消手动安排')}>
          取消手动安排
        </button>
      )}
    </>
  )
}
