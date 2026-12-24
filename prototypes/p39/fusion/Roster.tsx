import { useState } from 'react'
import { ListOrdered, Plus, ArrowUp, ArrowDown, X, Check, Hammer } from 'lucide-react'
import type { Desk } from '../net/logic'
import { rack, catalog, discard, prioritize, assign, enlist, somber, type Arm } from './arsenal'
import { type Fight, type Weapon } from './readiness'

const describe = (w: Arm) =>
  w.custom
    ? '假设起点持有'
    : w.id === 'uchi'
      ? '假设起点持有'
      : w.id === 'glaive'
        ? '湖区黑夜骑兵掉落'
        : w.id === 'veil'
          ? '盖尔坑道熔岩土龙掉落'
          : '完成菈妮支线取得'
export function Roster({ desk, a, slots }: { desk: Desk; a: Fight; slots: Weapon[] }) {
  const { v, apply } = desk,
    d = v.d,
    r = rack(d)
  const [mode, set] = useState('')
  const [pending, remove] = useState('')
  const [error, say] = useState('')
  const toggle = (m: string) => {
    set(mode === m ? '' : m)
    remove('')
    say('')
  }
  const add = (w: Arm) => {
    const next = enlist(d, w)
    apply(assign(next, a.id, w.id, 1), '已加入' + w.name + '，本场先按 +1 试算')
    set('')
    say('')
  }
  const deficits = slots.filter((w) => w.chosen && w.issues.length)
  const available = catalog.filter((w) => !r.list.some((x) => x.id === w.id))
  return (
    <section className="roster">
      <div className="armory">
        <Hammer />
        <b>本场武器</b>
        <button aria-label="强化优先级" aria-expanded={mode === 'order'} onClick={() => toggle('order')}>
          <ListOrdered />
          优先级
        </button>
        <button aria-label="添加武器" aria-expanded={mode === 'add'} onClick={() => toggle('add')}>
          <Plus />
          添加
        </button>
      </div>
      {mode === 'order' ? (
        <div className="rackPanel">
          <small>
            全周目共用此顺序。先满足更早的战斗，同场从上到下强化。移除武器会清除它在各场的要求。
          </small>
          {r.list.map((w, i) => (
            <div key={w.id}>
              <div className="rackItem" data-rank={w.id}>
                <i>{i + 1}</i>
                <span>
                  {w.name}
                  <small>
                    {somber(w) ? '失色' : '普通'} ·{' '}
                    {Object.values(r.goals).filter((row) => row[w.id] != null).length} 场
                    {slots[i].chosen && slots[i].actual != null && (
                      <b className={slots[i].issues.length ? 'bad' : 'good'}>
                        {' '}
                        · {slots[i].owned ? '+' + slots[i].actual : '未得'} / 需 +{slots[i].target}
                      </b>
                    )}
                  </small>
                </span>
                {[-1, 1].map((by) => (
                  <button
                    key={by}
                    disabled={!r.list[i + by]}
                    aria-label={(by < 0 ? '上调' : '下调') + w.name + '优先级'}
                    onClick={() => {
                      remove('')
                      apply(prioritize(d, i, by), '已重算全部战斗的材料与余额')
                    }}
                  >
                    {by < 0 ? <ArrowUp /> : <ArrowDown />}
                  </button>
                ))}
                <button aria-label={'移除' + w.name} onClick={() => remove(w.id)}>
                  <X />
                </button>
              </div>
              {pending === w.id && (
                <div className="confirmRemove">
                  <button
                    className="bad"
                    onClick={() => {
                      apply(discard(d, w.id), '已移除' + w.name)
                      remove('')
                    }}
                  >
                    确认全程移除
                  </button>
                  <button onClick={() => remove('')}>取消</button>
                </div>
              )}
            </div>
          ))}
          {deficits.map((w) => (
            <small className="bad" key={w.id}>
              {w.name} · {w.issues[0]}
            </small>
          ))}
          <button className="rackDone" onClick={() => toggle('order')}>
            收起优先级
          </button>
        </div>
      ) : mode === 'add' ? (
        <div className="rackPanel">
          <small>添加至周目清单并在本场选用。其他场次可独立勾选。</small>
          {available.map((w) => (
            <button key={w.id} className="rackAdd" aria-label={'添加' + w.name} onClick={() => add(w)}>
              <Plus />
              <span>
                {w.name}
                <small>
                  {somber(w) ? '失色' : '普通'} · {describe(w)}
                </small>
              </span>
            </button>
          ))}
          <form
            className="customArm"
            onSubmit={(e) => {
              e.preventDefault()
              const form = new FormData(e.currentTarget),
                name = String(form.get('name')).trim()
              if (!name || [...catalog, ...r.list].some((x) => x.name === name))
                return say('请填写未使用的武器名')
              add({
                id: 'custom-' + r.next,
                name,
                recipe: form.get('type') as Arm['recipe'],
                custom: true,
              })
            }}
          >
            <input
              name="name"
              aria-label="自定义武器名称"
              placeholder="自定义武器名称"
              maxLength={24}
              required
            />
            <select name="type" aria-label="强化模板">
              <option value="uchi">普通 +25</option>
              <option value="veil">失色 +10</option>
            </select>
            <button className="primary">添加自定义武器</button>
            <small>自定义武器假设起点持有，费用按打刀或月隐估算，未检查属性。</small>
            {error && <small className="bad">{error}</small>}
          </form>
        </div>
      ) : null}
      <div className="choices">
        {slots.map((w) => (
          <button
            key={w.id}
            aria-label={'本场使用' + w.name}
            aria-pressed={w.chosen}
            onClick={() =>
              apply(
                assign(d, a.id, w.id, w.chosen ? undefined : w.suggestion),
                w.chosen ? '本场不要求' + w.name : '本场使用' + w.name,
              )
            }
          >
            {w.chosen ? <Check /> : <Plus />}
            {w.name.replace('黑夜骑兵', '').replace('名刀', '')}
            {!w.chosen &&
              slots.length > 1 &&
              w.actual != null &&
              (w.owned ? ' +' + w.actual : ' · 未得')}
          </button>
        ))}
      </div>
      {!slots.length && <small>先添加一把武器。可以在多场战斗中使用。</small>}
    </section>
  )
}
