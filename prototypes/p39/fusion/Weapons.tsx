import { useState } from 'react'
import { Check, ChevronRight, Minus, Plus, Swords } from 'lucide-react'
import { fmt } from '../../../src/games/elden-ring/build'
import type { Desk } from '../net/logic'
import type { Sheet } from '../model'
import { inspectPlan } from './plan'
import { shortIssue, seven, sevenNote } from './trial'
import { Roster } from './Roster'
import { rack, configure, assign } from './arsenal'
import { tiers } from '../../../src/games/elden-ring/build'
import { Character } from './Character'
import { assessment, type Fight, type Weapon } from './readiness'

type Props = { desk: Desk; a: Fight; trial?: (d: Sheet) => void }
export function Loadout({ desk, a, trial }: Props) {
  const { v, apply } = desk
  const [draft, set] = useState<{ id: string; level: number; base: Sheet }>()
  const saved = assessment(v, a)
  const edits = draft?.base === v.d ? draft : undefined
  const slot = saved.slots.find((w) => w.id === edits?.id)
  const preview = slot && edits ? inspectPlan(slot.change(edits.level)) : v
  const { sheet, slots } = preview === v ? saved : assessment(preview, a)
  const current = sheet.stage
  const explore = !!current && seven(current) && a.host === 'wolf' && !a.source
  const tryLevel = (w: Weapon, n: number) => {
    if (trial) set(w.chosen && n === w.target ? undefined : { id: w.id, level: n, base: v.d })
    else apply(w.change(n), '已试算' + a.name + ' · ' + w.name + (n ? ' +' + n : '沿用'))
  }
  const off = (w: Weapon) => {
    set(undefined)
    apply(assign(v.d, a.id, w.id, undefined), '已移除本场武器要求')
  }
  return (
    <div className="readiness" data-check={a.id}>
      <Character desk={desk} a={a} info={saved.sheet} />
      <Roster desk={desk} a={a} slots={saved.slots} />
      {slots.map((w, i) => {
        const prior = saved.slots[i],
          pending = !!edits && w.id === edits.id
        if (!w.chosen && slots.length > 1) return null
        const value = w.chosen ? w.target : w.suggestion
        const uncertain = !sheet.scheduled
        const prefix = slots.length === 1 ? '' : w.name
        const label = slots.length === 1 ? a.name : prefix
        return (
          <div key={w.id} data-weapon={w.id} className="levelBox weaponCard">
            <div className="slotLine">
              <b>{w.name}</b>
              <span className="actual">
                <small>{pending ? '预计进场' : '进场实得'}</small>
                <strong>{uncertain ? '—' : w.owned ? '+' + w.actual : '未取得'}</strong>
              </span>
            </div>
            <div className="slotLine targetLine">
              <span>{pending ? '试算下限' : w.chosen ? '本场下限' : '未设下限'}</span>
              <select
                aria-label={label + '战前下限'}
                value={w.chosen ? w.target : ''}
                onChange={(e) => (e.target.value !== '' ? tryLevel(prior, +e.target.value) : off(prior))}
              >
                {w.clearable && <option value="">不限</option>}
                {Array.from({ length: w.max + 1 }, (_, j) => (
                  <option key={j} value={j}>
                    +{j}
                  </option>
                ))}
              </select>
              <div className="slider">
                <button
                  aria-label={prefix + '降低一级'}
                  disabled={value === 0}
                  onClick={() => tryLevel(prior, value - 1)}
                >
                  <Minus />
                </button>
                <input
                  aria-label={prefix + '强化下限'}
                  type="range"
                  min="0"
                  max={w.max}
                  value={value}
                  onChange={(e) => tryLevel(prior, +e.target.value)}
                />
                <button
                  aria-label={prefix + '提高一级'}
                  disabled={value === w.max}
                  onClick={() => tryLevel(prior, value + 1)}
                >
                  <Plus />
                </button>
              </div>
            </div>
            {w.issues.map((x) => (
              <div key={x} className="bad">
                {shortIssue(x)}
              </div>
            ))}
            {w.chosen && !uncertain && !w.issues.length ? (
              <div className="good">
                <Check />
                {w.actual! > w.target ? '沿用上场强化 · ' : ''}达到 +{w.target} · {w.hint}
              </div>
            ) : (
              <small>{w.hint}</small>
            )}
            {explore && w.id === 'glaive' && <small>{sevenNote(current)}</small>}
            {pending && sheet.cash != null && (
              <small>
                试算后进场 {fmt(sheet.cash)} 卢恩
                {sheet.values[0] !== saved.sheet.values[0] ? ' · 等级 ' + sheet.values[0] : ''}
              </small>
            )}
            {(pending || (!w.chosen && !a.source && !edits)) && (
              <div className="save">
                <button
                  className={explore ? 'keepGoal' : pending ? 'primary' : 'setMinimum'}
                  onClick={() => {
                    apply(prior.change(value), '已设' + a.name + ' · ' + w.name + ' +' + value)
                    set(undefined)
                  }}
                >
                  {explore && w.id === 'glaive' ? '仅保存下限' : prior.chosen ? '采用' : '设为本场下限'}{' '}
                  +{value}
                </button>
                {pending && <button onClick={() => set(undefined)}>取消</button>}
              </div>
            )}
          </div>
        )
      })}
      {trial && sheet.scheduled && (
        <button className={'trialLink' + (explore ? ' primary' : '')} onClick={() => trial(preview.d)}>
          <Swords />
          {explore ? '试排战斗 · 查看绕行取石' : '试排战斗顺序'}
          <ChevronRight />
        </button>
      )}
    </div>
  )
}

export function Stones({ desk, a }: { desk: Desk; a?: Fight }) {
  const { v, apply } = desk,
    d = v.d,
    r = rack(d),
    frame = a && assessment(v, a).sheet.frame
  return (
    <>
      <details className="stoneSettings">
        <summary>补给与库存 · 普通石 / 失色石</summary>
        <p>全程共用同一笔卢恩和两类库存。填起始数量，档位旁显示本场强化后的剩余数量。</p>
        <form
          key={JSON.stringify([r.cash, r.normal, r.stock])}
          onSubmit={(e) => {
            e.preventDefault()
            const data = new FormData(e.currentTarget)
            apply(
              configure(d, {
                cash: Number(data.get('cash')),
                normal: r.normal.map((_, i) => Number(data.get('n' + i))),
                stock: r.stock.map((_, i) => Number(data.get('s' + i))),
              }),
              '已重算起始库存与战前余额',
            )
          }}
        >
          <label>
            起始卢恩
            <input
              type="number"
              aria-label="起始卢恩"
              name="cash"
              min="0"
              max="999999999"
              required
              defaultValue={r.cash}
            />
          </label>
          {(['n', 's'] as const).map((type) => {
            const name = type === 'n' ? '普通石' : '失色石'
            return (
              <div key={type}>
                <h4>{name}</h4>
                <div className="stockGrid">
                  {(type === 'n' ? r.normal : r.stock).map((n, i) => (
                    <label key={i}>
                      <small>
                        {i + 1} {frame && '余' + (type === 'n' ? frame.stones : frame.rare)[i]}
                      </small>
                      <input
                        type="number"
                        min="0"
                        max="999"
                        inputMode="numeric"
                        aria-label={'起始' + name + (i + 1)}
                        name={type + i}
                        defaultValue={n}
                        required
                      />
                    </label>
                  ))}
                </div>
              </div>
            )
          })}
          <button className="primary">应用起始库存</button>
        </form>
        <h4>失色石 · 点档位切换来源</h4>
        <div className="stones">
          {r.sources.map((source, i) => (
            <button
              key={i}
              title={tiers[i].place}
              aria-label={'失色石 ' + (i + 1)}
              onClick={() => {
                const sources = [...r.sources]
                sources[i] = source === 'stock' ? (i < 4 ? 'shop' : 'field') : 'stock'
                apply(configure(d, { sources }), '已重算失色石 [' + (i + 1) + ']')
              }}
            >
              {i + 1}
              <small>{{ field: '拾取', stock: '不补', shop: '购买' }[source]}</small>
            </button>
          ))}
        </div>
        <small>
          失色石前四档可按需购买，后续按已排取材点各取一次。普通石沿用补给支线与可达的免战采集点。未实机核验。
        </small>
      </details>
      {frame && (
        <details>
          <summary>收支明细 · {frame.events.length} 笔</summary>
          <small>自上一场路线战结算后至本场进场，含本段取材与强化，不含本场奖励。</small>
          {frame.events.map((e, i) => (
            <div className="row" key={i}>
              <small>{e.label}</small>
              <b>{fmt(e.delta)}</b>
            </div>
          ))}
        </details>
      )}
    </>
  )
}
