import { useState } from 'react'
import { BookOpen, ChevronDown, UserRound, Plus, X } from 'lucide-react'
import { fmt } from '../../../src/games/elden-ring/build'
import type { Desk } from '../net/logic'
import {
  hero,
  line,
  fields,
  record,
  setOrigin,
  type Fight,
  type Possession,
  type PanelValues,
  type person,
} from './readiness'

type Info = { desk: Desk; a: Fight; info: ReturnType<typeof person> }
function Numbers({ desk, a, info }: Info) {
  const { d } = desk.v
  const [goal, setGoal] = useState(true)
  const values = goal ? info.goals : info.start
  const keys = fields
  return (
    <div className="editStats">
      <div className="choice">
        <button aria-pressed={goal} onClick={() => setGoal(true)}>
          本场要求
        </button>
        <button aria-pressed={!goal} onClick={() => setGoal(false)}>
          起始面板
        </button>
      </div>
      <small>
        {goal
          ? '属性旁为进场值。填入最低要求，留空就不检查。'
          : '起点等级和力、敏、智影响全程加点与预算，其余属性仅作手填记录。'}
      </small>
      <form
        key={JSON.stringify([goal, values])}
        onSubmit={(e) => {
          e.preventDefault()
          const data = new FormData(e.currentTarget)
          const numbers: PanelValues = keys.map((k) => (data.get(k) ? Number(data.get(k)) : null))
          const goals = { ...hero(d).goals, [a.id]: numbers }
          desk.apply(
            goal ? record(d, { goals }) : setOrigin(d, numbers),
            goal ? '已更新' + a.name + '的属性要求' : '已更新全程面板',
          )
        }}
      >
        <div className="statGrid">
          {[0, 4, 5, 6, 1, 2, 3, 7, 8].map((i) => (
            <label key={keys[i]}>
              <span>
                {keys[i]} {goal && <b>{info.scheduled ? (info.values[i] ?? '—') : '—'}</b>}
              </span>
              <input
                aria-label={(goal ? '要求' : '面板') + keys[i]}
                name={keys[i]}
                defaultValue={values[i] ?? ''}
                type="number"
                inputMode="numeric"
                min={1}
                max={i === 0 ? 713 : 99}
                placeholder={goal ? '不限' : '未填'}
                required={!goal && i < 4}
              />
            </label>
          ))}
        </div>
        <button className="primary">{goal ? '应用本场要求' : '应用全程面板'}</button>
      </form>
      {desk.v.supply && (
        <small>
          持握加点按实际支出计入。预计{desk.v.supply.person.labels.join('、') || '无需加点'}，共{' '}
          {fmt(desk.v.supply.person.fee)} 卢恩。
        </small>
      )}
    </div>
  )
}
function Inventory({ desk, a, info }: Info) {
  const { v, apply } = desk,
    { d } = v,
    order = line(v)
  const items = hero(d).items ?? []
  const [error, fail] = useState('')
  const write = (next: Possession[]) => apply(record(d, { items: next }), '已按取得时间重算所有战斗')
  const edit = (i: number, p: Partial<Possession>) =>
    write(items.map((x, j) => (j === i ? { ...x, ...p } : x)))
  const when = (at: string, change?: (s: string) => void, label = '取得时间') => (
    <select
      aria-label={label}
      name="at"
      {...(change ? { value: at, onChange: (e) => change(e.target.value) } : { defaultValue: at })}
    >
      <option value="start">起点持有</option>
      <option value="">尚未安排取得</option>
      {at && at !== 'start' && !order.some((x) => x.id === at.slice(1)) && (
        <option value={at}>原战斗已移出</option>
      )}
      {order.map((x) => (
        <optgroup key={x.id} label={x.name}>
          <option value={'<' + x.id}>{x.name}前取得</option>
          <option value={'>' + x.id}>{x.name}后取得</option>
        </optgroup>
      ))}
    </select>
  )
  return (
    <div className="inventory">
      <small>手动安排取得时间，只检查持有。未核对来源、购买费用、记忆空格或施法条件。</small>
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
          {when(item.at, (at) => edit(i, { at }), item.name + '取得时间')}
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
          <select aria-label="物品类型" name="kind">
            {['魔法', '祷告', '法杖', '圣印记'].map((x) => (
              <option key={x}>{x}</option>
            ))}
          </select>
          <input
            name="name"
            aria-label="法术或触媒名称"
            placeholder="法术或触媒名称"
            maxLength={32}
            required
          />
        </div>
        {when(info.scheduled ? '<' + a.id : '')}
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
    { scheduled, values, items, cash, frame, gaps, missing } = info
  const [open, set] = useState('')
  const held = items.filter((i) => i.owned)
  const show = (name: string) => () => set(open === name ? '' : name)
  const targets = info.goals.flatMap((n, i) => (n ? [fields[i] + ' ≥ ' + n] : []))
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
        <span className="purse">{cash != null && fmt(cash) + ' 卢恩'}</span>
        <ChevronDown />
      </button>
      <div className="statsLine">
        {[1, 2, 3].map((i) => (
          <span key={i}>
            {fields[i]} <b>{scheduled ? (values[i] ?? '—') : '—'}</b>
          </span>
        ))}
        {frame && (
          <span>
            圣杯 {frame.flask.charges} 次 +{frame.flask.potency}
          </span>
        )}
      </div>
      {targets.length > 0 && (
        <small className={!scheduled ? '' : gaps.length ? 'bad' : 'good'}>
          {!scheduled ? '待排 · ' : gaps.length ? '未满足 · ' : '已满足 · '}
          {scheduled && gaps.length ? gaps.join('、') : targets.join('、')}
        </small>
      )}
      {open === 'stats' && <Numbers {...props} />}
      <button
        className="sectionRow"
        aria-label="法术与触媒"
        aria-expanded={open === 'items'}
        onClick={show('items')}
      >
        <BookOpen />
        <b>法术与触媒</b>
        <span className={'kitSummary ' + (scheduled && missing.length ? 'bad' : '')}>
          {!items.length
            ? '添加'
            : !scheduled
              ? '待排'
              : missing.length
                ? '缺 ' + missing.map((x) => x.name).join('、')
                : held.length
                  ? held.map((x) => x.name).join('、')
                  : '尚未持有'}
        </span>
        <ChevronDown />
      </button>
      {open === 'items' && <Inventory {...props} />}
    </section>
  )
}
