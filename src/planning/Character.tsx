import { supplyOffers } from './supplyHelp'
import { enemy } from './supplyReplay'
import { access } from './charmAccess'
import { useState } from 'react'
import { BookOpen, ChevronDown, UserRound, Plus, X } from 'lucide-react'
import { charms, validKit, suggestKit, type Kit } from './attributes'
import { Acquisition } from './Acquisition'
import { encounters, rack, usesBothHands, gripNeeds, setGrip, configure } from './arsenal'
import { weaponStats as stats, panelIndex, charmById } from './attributes'
import { origins } from '../games/elden-ring/preparation'
import type { Desk } from './logic'
import {
  hero,
  pickupWindow,
  fields,
  record,
  setOrigin,
  type Fight,
  type Possession,
  type PanelValues,
  type person,
} from './readiness'

type Info = { desk: Desk; a: Fight; info: ReturnType<typeof person> }
function Grip({ desk, a, info }: Info) {
  const d = desk.v.d,
    r = rack(d),
    pref = d.prep ?? r.preference
  const chosen = r.list.filter((w) => r.goals[a.id]?.[w.id] != null)
  return (
    <div className="grip">
      {chosen.length === 0 && <small>勾选本场武器后，在这里查看属性要求。</small>}
      {chosen.map((w) => {
        const both = usesBothHands(w, pref)
        const req = gripNeeds(w, both)
        const describe = (ns: number[]) =>
          ns.flatMap((n, i) => (n ? [stats[i] + ' ' + n] : [])).join(' · ')
        return (
          <div key={w.id} className="gripArm">
            <b>{w.name}</b>
            {!req.length ? (
              <small>在本场武器卡片中补充持握要求。</small>
            ) : (
              <>
                <div className="choice" role="group" aria-label={w.name + '持握'}>
                  {[false, true].map((x) => (
                    <button
                      key={String(x)}
                      aria-label={w.name + (x ? '双手' : '单手')}
                      aria-pressed={x === both}
                      onClick={() => desk.apply(setGrip(d, w.id, x), '已重算持握要求')}
                    >
                      {x ? '双手' : '单手'}
                    </button>
                  ))}
                </div>
                <small>
                  {both ? '双手' : '单手'}需要 {describe(req)}
                </small>
                {info.scheduled && req.some((n, i) => n > (info.values[panelIndex[i]] ?? 0)) && (
                  <div className="gripCheck">
                    {req.map(
                      (n, i) =>
                        n > 0 && (
                          <span
                            key={i}
                            className={(info.values[panelIndex[i]] ?? 0) < n ? 'bad' : 'good'}
                          >
                            {stats[i]} {info.values[panelIndex[i]] ?? '—'} / {n}
                          </span>
                        ),
                    )}
                  </div>
                )}
              </>
            )}
          </div>
        )
      })}
      {chosen.some((w) => !w.custom || w.minimum) && <small>持握方式适用于该武器的所有场次。</small>}
    </div>
  )
}
function Accessories({ desk, a, info }: Info) {
  const d = desk.v.d,
    cfg = hero(d)
  const limit = info.frame?.limit ?? 1
  const kit = cfg.accessories?.[a.id] ?? { slots: limit, ids: [] }
  const r = rack(d)
  const pickupTimes = pickupWindow(desk.v, a.id)
  const fixes = info.frame && kit.ids.some((id) => info.frame!.blocks[id]) ? supplyOffers(desk.v, a) : []
  const suggested =
    info.frame &&
    suggestKit(
      info.frame,
      r.list
        .filter((w) => r.goals[a.id]?.[w.id] != null)
        .map((w) => gripNeeds(w, usesBothHands(w, d.prep ?? r.preference))),
    )
  function update(next: Kit, obtained = cfg.obtained) {
    desk.apply(
      record(d, { accessories: { ...cfg.accessories, [a.id]: next }, obtained }),
      '已按本场护符和取得时间重算',
    )
  }
  return (
    <div className="accessoryList">
      <label className="settingLine">
        本场分配（可用 {limit}）
        <select
          aria-label="可用护符槽位"
          value={kit.slots}
          onChange={(e) => update({ ...kit, slots: +e.target.value })}
        >
          {[1, 2, 3, 4].map((n) => (
            <option key={n} disabled={n < kit.ids.length || n > limit} value={n}>
              {n}
            </option>
          ))}
        </select>
      </label>
      <small>
        击败玛尔基特或蒙葛特、两枚大卢恩后找恩雅、击败葛孚雷金色幻影，各增一槽。新选护符默认本场前取得，保留已生效的更早记录。起点持有为手动声明。烙印会增加承伤。
      </small>
      {suggested && (
        <small className="good">
          按当前路线可补齐持握属性 · {suggested.map((t) => t.name).join(' + ')}
        </small>
      )}
      {charms.map((t) => {
        const on = kit.ids.includes(t.id)
        const rule = access[t.id],
          reason = info.frame?.blocks[t.id],
          parent = rule.battle
        const fix = on && reason ? fixes.find((x) => x.charm === t.id) : undefined
        const missing = parent ? encounters(parent).filter((id) => !info.frame?.collected.has(id)) : []
        const moving = missing.some((id) => r.pins[id] || desk.v.supply?.used.has(id))
        const next = { ...kit, ids: on ? kit.ids.filter((x) => x !== t.id) : [...kit.ids, t.id] }
        const previous = cfg.obtained?.[t.id]
        const at = previous ?? pickupTimes.defaultAt
        const pickup =
          previous && pickupTimes.dates.has(previous) && !reason ? previous : pickupTimes.defaultAt
        return (
          <div key={t.id} className="accessory">
            <button
              aria-label={t.name}
              aria-pressed={on}
              disabled={!validKit(next) || (!on && kit.ids.length >= limit)}
              onClick={() => update(next, on ? cfg.obtained : { ...cfg.obtained, [t.id]: pickup })}
            >
              <span>
                {on ? '✓ ' : ''}
                {t.name}
              </span>
              <small>
                {[...new Set(Object.values(t.effects))]
                  .map(
                    (n) =>
                      t.indices
                        .filter((i) => t.effects[i] === n)
                        .map((i) => fields[i])
                        .join('、') +
                      ' +' +
                      n,
                  )
                  .join(' · ')}
              </small>
            </button>
            {reason && (
              <small className={on ? 'bad' : ''}>
                {reason} · {rule.path}
              </small>
            )}
            {on && !reason && <small>{at === 'start' ? '起点持有' : rule.path}</small>}
            {fix?.next && (
              <>
                {moving && (
                  <small>
                    {missing.map((id) => enemy[id]).join(' → ')} · 提前到{a.name}前
                  </small>
                )}
                {rule.gate && <small>{fix.detail}</small>}
                <button
                  className="charmRepair"
                  onClick={() => desk.apply(fix.next!, '已按本场取得时间重算')}
                >
                  {missing.length
                    ? moving
                      ? '提前前置战斗'
                      : '安排前置战斗'
                    : rule.gate && reason === '需先交出猎杀指头刀'
                      ? '补齐或提前上述步骤'
                      : '改为本场前取得'}
                </button>
              </>
            )}
            {fix?.reason && <small className="bad">{fix.reason}</small>}
            {on && (
              <Acquisition
                deadline={a.id}
                v={desk.v}
                at={at}
                label={t.name + '取得时间'}
                change={(at) => update(kit, { ...cfg.obtained, [t.id]: at })}
              />
            )}
          </div>
        )
      })}
    </div>
  )
}
function Numbers({ desk, a, info }: Info) {
  const { d } = desk.v
  const [tab, set] = useState('本场数值')
  const goal = tab === '本场数值',
    r = rack(d)
  const values = goal ? info.panel : info.start
  const keys = fields
  return (
    <div className="editStats">
      <div className="choice">
        {['本场数值', '护符', '武器持握', '起始面板'].map((t) => (
          <button key={t} aria-pressed={tab === t} onClick={() => set(t)}>
            {t}
          </button>
        ))}
      </div>
      {tab === '护符' ? (
        <Accessories desk={desk} a={a} info={info} />
      ) : tab === '武器持握' ? (
        <Grip desk={desk} a={a} info={info} />
      ) : (
        <>
          <small>
            {goal
              ? '填不含护符的实际数值，留空沿用上一场。修改会延续到下一次填写。属性旁显示佩戴后的数值。'
              : '各场沿用起始面板，直到在某场改写。等级仅作记录。'}
          </small>
          <form
            key={JSON.stringify([a.id, goal, values, r.flask.charges, r.flask.potency])}
            onSubmit={(e) => {
              e.preventDefault()
              const data = new FormData(e.currentTarget)
              const numbers: PanelValues = keys.map((k) => (data.get(k) ? Number(data.get(k)) : null))
              const panels = { ...hero(d).panels, [a.id]: numbers }
              desk.apply(
                goal
                  ? record(d, { panels })
                  : configure(setOrigin(d, numbers), {
                      flask: {
                        ...r.flask,
                        charges: Number(data.get('charges')),
                        potency: Number(data.get('potency')),
                      },
                    }),
                goal ? '已更新' + a.name + '的基础数值' : '已更新全程面板',
              )
            }}
          >
            {!goal && (
              <label className="originLine">
                出身
                <select
                  aria-label="出身预设"
                  defaultValue=""
                  onChange={(e) => {
                    const o = origins[e.target.value as keyof typeof origins]
                    const form = e.currentTarget.form!
                    ;[o.level, ...o.stats].forEach((value, i) => {
                      ;(form.elements.namedItem(keys[i]) as HTMLInputElement).value = String(value)
                    })
                  }}
                >
                  <option value="" disabled>
                    套用等级与力敏智
                  </option>
                  {Object.entries(origins).map(([k, v]) => (
                    <option key={k} value={k}>
                      {v.name}
                    </option>
                  ))}
                </select>
              </label>
            )}
            <div className="statGrid">
              {[0, 4, 5, 6, 1, 2, 3, 7, 8].map((i) => (
                <label key={keys[i]}>
                  <span>
                    {keys[i]} {goal && <b>{info.scheduled ? (info.values[i] ?? '—') : '—'}</b>}
                  </span>
                  <input
                    aria-label={(goal ? '本场' : '面板') + keys[i]}
                    name={keys[i]}
                    defaultValue={values[i] ?? ''}
                    type="number"
                    inputMode="numeric"
                    min={1}
                    max={i === 0 ? 713 : 99}
                    placeholder={
                      goal && info.scheduled ? String(info.frame?.inherited[i] ?? '未填') : '未填'
                    }
                    required={!goal && i < 4}
                  />
                </label>
              ))}
            </div>
            {!goal && (
              <div className="flaskCounts">
                {(
                  [
                    ['charges', '初始瓶数', 4, 14],
                    ['potency', '初始强化', 0, 12],
                  ] as const
                ).map(([k, text, min, max]) => (
                  <label key={k}>
                    圣杯{text}
                    <input
                      aria-label={text}
                      name={k}
                      type="number"
                      min={min}
                      max={max}
                      required
                      defaultValue={r.flask[k]}
                    />
                  </label>
                ))}
              </div>
            )}
            <button className="primary">{goal ? '应用本场数值' : '应用全程面板'}</button>
          </form>
        </>
      )}
    </div>
  )
}
function Inventory({ desk, a, info }: Info) {
  const { v, apply } = desk,
    { d } = v
  const items = (hero(d).items ?? []).filter((x) => x.kind === '魔法' || x.kind === '祷告')
  const [error, fail] = useState('')
  const write = (next: Possession[]) => apply(record(d, { items: next }), '已按取得时间重算所有战斗')
  const edit = (i: number, p: Partial<Possession>) =>
    write(items.map((x, j) => (j === i ? { ...x, ...p } : x)))
  return (
    <div className="inventory">
      <small>魔法需要法杖，祷告需要圣印记。可在本场武器中添加。</small>
      {info.items.map((item, i) => (
        <div className="possession" key={item.kind + item.name}>
          <div className="itemName">
            <small>{item.kind}</small>
            <b>{item.name}</b>
            <button
              aria-label={'移除' + item.name}
              title="从全程清单移除"
              onClick={() => write(items.filter((_, j) => j !== i))}
            >
              <X />
            </button>
          </div>
          <div className="itemState">
            <span className={item.owned ? 'good' : item.required ? 'bad' : ''}>
              {!info.scheduled ? '待排' : item.owned ? '已持有' : '未取得'}
            </span>
            <label>
              <input
                type="checkbox"
                aria-label={item.name + '本场需要'}
                checked={item.required}
                onChange={() =>
                  edit(i, {
                    needed: item.required
                      ? item.needed.filter((id) => id !== a.id)
                      : [...item.needed, a.id],
                  })
                }
              />
              本场需要
            </label>
          </div>
          <Acquisition
            v={v}
            at={item.at}
            change={(at) => edit(i, { at })}
            label={item.name + '取得时间'}
          />
        </div>
      ))}
      <form
        onSubmit={(e) => {
          e.preventDefault()
          const data = new FormData(e.currentTarget)
          const name = String(data.get('name')).trim()
          const kind = String(data.get('kind')) as Possession['kind']
          if (!name) return fail('请填写名称')
          if (items.some((x) => x.name === name && x.kind === kind))
            return fail('已在清单中，可直接调整取得时间。')
          write([
            ...items,
            { name, kind, at: String(data.get('at')), needed: data.has('need') ? [a.id] : [] },
          ])
          e.currentTarget.reset()
          fail('')
        }}
      >
        <div className="itemName">
          <select aria-label="法术类型" name="kind">
            {['魔法', '祷告'].map((x) => (
              <option key={x}>{x}</option>
            ))}
          </select>
          <input name="name" aria-label="法术名称" placeholder="法术名称" maxLength={32} required />
        </div>
        <Acquisition v={v} at={info.scheduled ? '<' + a.id : ''} />
        <div className="itemState">
          <label>
            <input name="need" type="checkbox" defaultChecked />
            本场需要
          </label>
          <button className="primary">
            <Plus />
            加入清单
          </button>
        </div>
        {error && (
          <small className="bad" role="alert">
            {error}
          </small>
        )}
      </form>
    </div>
  )
}
export function Character(props: Info) {
  const { info } = props,
    { scheduled, values, items, frame, gaps, missing } = info
  const [open, set] = useState('')
  const chosen = items.filter((i) => i.required)
  const gapsInKit = [...missing.map((x) => x.name), ...info.missingTools]
  const show = (name: string) => () => set(open === name ? '' : name)
  const r = rack(props.desk.v.d)
  const held = r.list.filter((w) => r.goals[props.a.id]?.[w.id] != null)
  const visible = panelIndex.filter((_, i) => i < 3 || held.some((w) => gripNeeds(w, false)[i]))
  const deficits = Object.values(frame?.weapons ?? {}).flatMap((w) =>
    w.issues.filter((x) => stats.some((k) => x.startsWith(k))),
  )
  const feedback = [
    ...new Set([...gaps.filter((g) => !frame?.outfit?.warnings.includes(g)), ...deficits]),
  ]
  const blocked = frame?.kit.ids.some((id) => frame.blocks[id])
  return (
    <section className="character">
      <button
        className="sectionRow"
        aria-label="人物等级与属性"
        aria-expanded={open === 'stats'}
        onClick={show('stats')}
      >
        <UserRound />
        <b>人物</b>
        <span>{scheduled ? (values[0] ? '等级 ' + values[0] : '等级未填') : '还未排入'}</span>
        <ChevronDown />
      </button>
      <div className="statsLine">
        {visible.map((i) => (
          <span key={i}>
            {fields[i]} <b>{scheduled ? (values[i] ?? '—') : '—'}</b>
          </span>
        ))}
        {frame && (
          <span>
            圣杯 {frame.flask.charges} 瓶 +{frame.flask.potency}
          </span>
        )}
      </div>
      {!!frame?.kit.ids.length && (
        <small>护符 · {frame.kit.ids.map((id) => charmById.get(id)!.name).join('、')}</small>
      )}
      {scheduled && feedback.length > 0 && (
        <small className="bad">
          {feedback.join('、')} · {blocked ? '请先安排护符来源' : '在人物中调整数值、护符或持握'}
        </small>
      )}
      {open === 'stats' && <Numbers {...props} />}
      <button
        className="sectionRow"
        aria-label="法术"
        aria-expanded={open === 'items'}
        onClick={show('items')}
      >
        <BookOpen />
        <b>法术</b>
        <span className={'kitSummary ' + (scheduled && gapsInKit.length ? 'bad' : '')}>
          {!chosen.length
            ? items.length
              ? '本场未选'
              : '添加'
            : !scheduled
              ? '待排'
              : gapsInKit.length
                ? '缺 ' + gapsInKit.join('、')
                : chosen.map((x) => x.name).join('、')}
        </span>
        <ChevronDown />
      </button>
      {open === 'items' && <Inventory {...props} />}
    </section>
  )
}
