import { isSomber } from '../games/elden-ring/equipment'
import { weaponStats } from './attributes'
import { stoneOptions } from './stoneHelp'
import type { View } from './model'
import type { Shortage } from './ledger'
import { Options } from './Options'
import { useState } from 'react'
import { Check, ChevronRight, Minus, Plus, Swords } from 'lucide-react'
import type { Desk } from './logic'
import type { Sheet } from './model'
import { inspectPlan } from './plan'
import { shortIssue, seven, sevenNote } from './trial'
import { Roster } from './Roster'
import { rack, configure, assign } from './arsenal'
import { tiers } from '../games/elden-ring/build'
import { Character } from './Character'
import { assessment, type Fight, type Weapon } from './readiness'
import { supplyOffers, type SupplyOffer } from './supplyHelp'

// The caller owns the transaction. In a trial this edits only its undo history.
export function SupplyAction({
  offer,
  apply,
  staged,
  blocked,
}: {
  offer: SupplyOffer
  apply: Desk['apply']
  staged?: number
  blocked?: boolean
}) {
  const { name, detail, timing, reason, next, action, effect } = offer
  return (
    <>
      <small>{detail}</small>
      {timing && <small>{timing}</small>}
      {reason && <small className="bad">{reason}</small>}
      {next &&
        (blocked ? (
          <small>请先采用或取消另一把武器的试算下限。</small>
        ) : (
          <>
            {effect && <small className="supplyEffect">{effect}</small>}
            <button onClick={() => apply(next, '已更新' + name + '的获取路线')}>
              {staged != null && '采用 +' + staged + ' 并'}
              {action}
            </button>
          </>
        ))}
    </>
  )
}

type Props = { desk: Desk; a: Fight; trial?: (d: Sheet) => void }
export function Loadout({ desk, a, trial }: Props) {
  const { v, apply } = desk
  const [draft, set] = useState<{ id: string; level: number; base: Sheet }>()
  const saved = assessment(v, a)
  const edits = draft?.base === v.d ? draft : undefined
  const slot = saved.slots.find((w) => w.id === edits?.id)
  const preview = slot && edits ? inspectPlan(slot.change(edits.level)) : v
  const { sheet, slots } = preview === v ? saved : assessment(preview, a)
  const missing = slots.filter((w) => w.chosen && !w.owned)
  const offers =
    sheet.scheduled && (missing.length || (!trial && sheet.gaps.length)) ? supplyOffers(preview, a) : []
  const otherOffers = offers.filter((o) => !missing.some((w) => w.id === o.weaponId))
  const current = sheet.stage
  const explore = !!current && seven(current) && !a.source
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
        const custom = rack(v.d).list.find((arm) => arm.id === w.id && arm.custom)
        const gap = sheet.frame?.weapons[w.id]?.gap
        const prior = saved.slots[i],
          pending = !!edits && w.id === edits.id
        if (!w.chosen && slots.length > 1) return null
        const value = w.chosen ? w.target : w.suggestion
        const uncertain = !sheet.scheduled
        const offer = w.chosen && !w.owned && offers.find((o) => o.weaponId === w.id)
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
            {custom && !custom.id.startsWith('gear-') && !edits && (
              <details className="manualGrip">
                <summary>单手持握要求 · {custom.minimum ? '已设置' : '未校验'}</summary>
                <form
                  key={JSON.stringify(custom.minimum)}
                  onSubmit={(e) => {
                    e.preventDefault()
                    const form = new FormData(e.currentTarget)
                    const req = weaponStats.map((key) => Number(form.get(key)))
                    const arm = {
                      ...custom,
                      minimum: req.some(Boolean) ? req : undefined,
                      twoHand: req.some(Boolean) ? custom.twoHand : undefined,
                    }
                    apply(
                      configure(v.d, { list: rack(v.d).list.map((x) => (x.id === arm.id ? arm : x)) }),
                      '已重算各场持握条件',
                    )
                  }}
                >
                  <div className="stockGrid">
                    {weaponStats.map((key, i) => (
                      <label key={key}>
                        {key}
                        <input
                          name={key}
                          type="number"
                          min="0"
                          max="99"
                          aria-label={custom.name + '需要' + key}
                          defaultValue={custom.minimum?.[i] || ''}
                        />
                      </label>
                    ))}
                  </div>
                  <button>保存武器要求</button>
                </form>
              </details>
            )}
            {w.issues.map((x) => (
              <div key={x} className="bad">
                {shortIssue(x)}
              </div>
            ))}
            {offer && (
              <div className="weaponRoute" aria-label={w.name + '获取路线'} role="group">
                <SupplyAction
                  offer={offer}
                  apply={apply}
                  staged={pending ? value : undefined}
                  blocked={!!edits && !pending}
                />
              </div>
            )}
            {gap && <StoneHelp desk={desk} a={a} w={w} gap={gap} v={preview} pending={!!edits} />}
            {w.chosen && !uncertain && !w.issues.length ? (
              <div className="good">
                <Check />
                {w.actual! > w.target ? '沿用上场强化 · ' : ''}达到 +{w.target} · {w.hint}
              </div>
            ) : (
              !offer && <small>{w.hint}</small>
            )}
            {explore && w.id === rack(v.d).preference.weapon && !isSomber(w.id) && (
              <small>{sevenNote(current)}</small>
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
                  {explore && w.id === rack(v.d).preference.weapon && !isSomber(w.id)
                    ? '仅保存下限'
                    : prior.chosen
                      ? '采用'
                      : '设为本场下限'}{' '}
                  +{value}
                </button>
                {pending && <button onClick={() => set(undefined)}>取消</button>}
              </div>
            )}
          </div>
        )
      })}
      {!trial &&
        otherOffers.map((o) => (
          <div className="weaponRoute" key={o.name} role="group" aria-label={o.name + '获取路线'}>
            <b>{o.name}</b>
            <SupplyAction offer={o} apply={apply} />
          </div>
        ))}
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
    <Options
      desk={desk}
      used={
        new Set(
          (frame?.events ?? []).flatMap((e) => (e.source && !e.source.includes('/') ? [e.source] : [])),
        )
      }
    >
      <small>输入全程起始库存，档位旁显示本场强化后的余量。</small>
      <form
        key={JSON.stringify([r.normal, r.stock])}
        onSubmit={(e) => {
          e.preventDefault()
          const data = new FormData(e.currentTarget)
          apply(
            configure(d, {
              normal: r.normal.map((_, i) => Number(data.get('n' + i))),
              stock: r.stock.map((_, i) => Number(data.get('s' + i))),
            }),
            '已重算起始库存',
          )
        }}
      >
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
              sources[i] =
                source === 'stock' ? (i < 4 ? 'shop' : 'field') : source === 'shop' ? 'field' : 'stock'
              apply(configure(d, { sources }), '已重算失色石 [' + (i + 1) + ']')
            }}
          >
            {i + 1}
            <small>{{ field: '拾取', stock: '不补', shop: '购买' }[source]}</small>
          </button>
        ))}
      </div>
      <small>伊吉的失色石 [3]、[4] 各限购三块，所有武器共用。默认起点未购买。数量据公开资料估算。</small>
    </Options>
  )
}

export function StoneHelp({
  desk,
  a,
  w,
  gap,
  v,
  pending,
}: {
  desk: Desk
  a: Fight
  w: Weapon
  gap: Shortage
  v: View
  pending: boolean
}) {
  const [open, show] = useState(false)
  const options = open ? stoneOptions(v, a, w.id, gap) : []
  return (
    <div className="stoneHelp">
      <button aria-expanded={open} onClick={() => show(!open)}>
        <ChevronRight />
        怎么补 · {gap.name} 共差 {gap.need} 块
      </button>
      {open && (
        <div>
          <small>
            升到 +{w.target} 时，这一档还差 {gap.need} 块。
            {pending ? '先采用下限，再安排取材。' : '选择后会重算全程库存。'}
          </small>
          {!options.some((x) => x.next) && (
            <small>目前没有能直接补上的来源。可调整战斗顺序、降低此前用量或上调这把武器的优先级。</small>
          )}
          {options.map(({ site, reason, action, next, effect }) => (
            <div key={site.id}>
              <b>
                {site.region} · {site.name}
                {site.qty ? ' ×' + site.qty : ''}
              </b>
              <small>{site.detail}</small>
              {reason && <small>{reason}</small>}
              {next && !pending && (
                <button onClick={() => desk.apply(next, '已更新取材 · ' + site.name)}>
                  {action} · {effect}
                </button>
              )}
            </div>
          ))}
        </div>
      )}
    </div>
  )
}
