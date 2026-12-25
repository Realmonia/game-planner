import { recipeCode } from '../games/elden-ring/equipment'
import { steps as milestones } from '../games/elden-ring/progress'
import {
  armId,
  equipment,
  fits,
  describe,
  searchEquipment,
  choices,
  type Item,
} from '../games/elden-ring/equipment'
import { Acquisition } from './Acquisition'
import { atFight } from './ledger'
import { useEffect, useRef, useState } from 'react'
import { ListOrdered, Plus, ArrowUp, ArrowDown, X, Check, Hammer } from 'lucide-react'
import type { Desk } from './logic'
import {
  addBattleArm,
  outfitIncludes,
  configure,
  rack,
  discard,
  prioritize,
  assign,
  enlist,
  somber,
  type Arm,
  type Session,
} from './arsenal'
import { type Fight, type Weapon } from './readiness'

const library = equipment.filter((t) => fits('right', t))
const groups = [...new Set(library.map((t) => t.group))]
function ArmLibrary({ desk, a, done }: { desk: Desk; a: Fight; done: () => void }) {
  const [query, search] = useState('')
  const [group, filter] = useState('')
  const [limit, more] = useState(24)
  const panel = useRef<HTMLDivElement>(null)
  const d: Session = desk.v.d
  const r = rack(d)
  const matches = searchEquipment(library, query, group)
  useEffect(() => {
    more(24)
    panel.current?.scrollTo(0, 0)
  }, [query, group])
  function add(t: Item, path: number) {
    const next = addBattleArm(d, a.id, t, path)
    desk.apply(next, '已加入' + t.name)
    done()
  }
  return (
    <>
      <div className="weaponSearch">
        <input
          autoFocus
          type="search"
          aria-label="搜索本场武器"
          placeholder="武器、盾牌、英文名或来源"
          value={query}
          onChange={(e) => search(e.target.value)}
        />
        <select aria-label="本场武器类别" value={group} onChange={(e) => filter(e.target.value)}>
          <option value="">全部类别</option>
          {groups.map((g) => (
            <option key={g}>{g}</option>
          ))}
        </select>
      </div>
      <small>装备库 · {matches.length} 项　加入本场，保留周目目标配装。</small>
      <div className="weaponResults" ref={panel}>
        {!matches.length && <small>没有匹配项，请更换关键词或类别。</small>}
        {matches.slice(0, limit).map((t) => {
          const id = armId(t.id)
          const existing = r.list.find((w) => w.id === id)
          const active = !!existing && (!!existing.fixed || r.goals[a.id]?.[id] != null)
          const paths = choices(t)
          const current = existing?.pickup
          const goal = outfitIncludes(d.outfit, t.id)
          const pick = goal
            ? paths.findIndex((c) => !d.outfit?.excluded.includes(c.id))
            : current
              ? paths.findIndex((c) => c.id === current)
              : 0
          const path = paths[Math.max(0, pick)]
          const locked = active || (goal && pick < 0 && !d.outfit?.owned.includes(t.id))
          return (
            <div className="weaponResult" key={t.id}>
              <button
                className="rackAdd"
                aria-label={'添加' + t.name}
                disabled={locked}
                onClick={() => add(t, Math.max(0, pick))}
              >
                {active ? <Check /> : <Plus />}
                <span>
                  {t.name}
                  {active ? ' · 已加入' : ''}
                  <small>{describe(t)}</small>
                  <small>
                    {goal && d.outfit?.owned.includes(t.id)
                      ? '目标配装 · 起点持有'
                      : pick < 0
                        ? '全部来源已排除'
                        : path.note + (path.gate ? ' · 前置 ' + milestones[path.gate].name : '')}
                  </small>
                </span>
              </button>
              {!goal &&
                !active &&
                !existing &&
                paths.slice(1).map((s, i) => (
                  <button key={s.id} className="rackAdd alternate" onClick={() => add(t, i + 1)}>
                    另选 · {s.note}
                  </button>
                ))}
            </div>
          )
        })}
        {matches.length > limit && (
          <button className="rackDone" onClick={() => more((n) => n + 24)}>
            显示更多
          </button>
        )}
      </div>
    </>
  )
}
export function Roster({ desk, a, slots }: { desk: Desk; a: Fight; slots: Weapon[] }) {
  const { v, apply } = desk,
    d = v.d,
    r = rack(d)
  const [mode, set] = useState('')
  const [kind, choose] = useState<'' | NonNullable<Arm['catalyst']>>('')
  const ranked = r.list.filter((w) => !w.fixed)
  const tools = r.list.filter((w) => w.catalyst)
  const frame = atFight(v, a.id)
  const [pending, remove] = useState('')
  const [error, say] = useState('')
  const toggle = (m: string) => {
    choose('')
    set(mode === m ? '' : m)
    remove('')
    say('')
  }
  const add = (w: Arm) => {
    const next = enlist(d, w)
    apply(w.catalyst ? next : assign(next, a.id, w.id, 1), '已加入' + w.name)
    set('')
    say('')
  }
  const deficits = slots.filter((w) => w.chosen && w.issues.length)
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
          {ranked.map((w, i) => {
            const slot = slots.find((x) => x.id === w.id)
            return (
              <div key={w.id}>
                <div className="rackItem" data-rank={w.id}>
                  <i>{i + 1}</i>
                  <span>
                    {w.name}
                    <small>
                      {somber(w) ? '失色' : '普通'} ·{' '}
                      {Object.values(r.goals).filter((row) => row[w.id] != null).length} 场
                      {slot?.chosen && slot.actual != null && (
                        <b className={slot.issues.length ? 'bad' : 'good'}>
                          {' '}
                          · {slot.owned ? '+' + slot.actual : '未得'} / 需 +{slot.target}
                        </b>
                      )}
                    </small>
                  </span>
                  {[-1, 1].map((by) => (
                    <button
                      key={by}
                      disabled={!ranked[i + by]}
                      aria-label={(by < 0 ? '上调' : '下调') + w.name + '优先级'}
                      onClick={() => {
                        remove('')
                        const from = r.list.indexOf(w)
                        apply(
                          prioritize(d, from, r.list.indexOf(ranked[i + by]) - from),
                          '已重算全部战斗的材料分配',
                        )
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
            )
          })}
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
          <ArmLibrary desk={desk} a={a} done={() => set('')} />
          <details className="manualWeapon">
            <summary>自定义武器或触媒</summary>
            <div className="choice">
              {(['', '法杖', '圣印记'] as const).map((k) => (
                <button
                  key={k}
                  aria-pressed={kind === k}
                  onClick={() => {
                    choose(k)
                    say('')
                  }}
                >
                  {k || '常规武器'}
                </button>
              ))}
            </div>
            <form
              className="customArm"
              key={kind}
              onSubmit={(e) => {
                e.preventDefault()
                const form = new FormData(e.currentTarget),
                  name = String(form.get('name')).trim()
                if (library.some((x) => x.name === name)) return say('装备库已有该武器，请在上方搜索。')
                if (!name || r.list.some((x) => x.name === name)) return say('请填写未使用的武器名')
                add({
                  id: 'custom-' + r.next,
                  name,
                  recipe: recipeCode(Number(form.get('type'))),
                  ...(kind
                    ? {
                        catalyst: kind,
                        at: String(form.get('at')),
                        fixed: form.get('type') === 'fixed',
                      }
                    : {}),
                  custom: true,
                })
              }}
            >
              <input
                name="name"
                aria-label={kind ? kind + '名称' : '自定义武器名称'}
                placeholder={kind ? kind + '名称' : '自定义武器名称'}
                maxLength={24}
                required
              />
              <select name="type" aria-label="强化模板">
                {kind && <option value="fixed">仅记录持有</option>}
                <option value="25">普通 +25</option>
                <option value="10">失色 +10</option>
              </select>
              {kind && <Acquisition v={v} at="" label="武器取得时间" />}
              <button className="primary">{kind ? '添加' + kind : '添加自定义武器'}</button>
              <small>
                {kind ? '取得后即可满足相应法术的触媒要求。' : '自定义武器默认起点持有。'}
                可强化的武器可在卡片中填写持握要求。
              </small>
              {error && <small className="bad">{error}</small>}
            </form>
          </details>
        </div>
      ) : null}
      {tools.map((w) => (
        <details className="toolArm" key={w.id}>
          <summary>
            {w.catalyst} · {w.name}
            <small>{!frame ? '待排' : frame.weapons[w.id].owned ? '已取得' : '未取得'}</small>
          </summary>
          {w.id.startsWith('gear-') ? (
            <small>取得条件随装备来源和战斗顺序校验。</small>
          ) : (
            <Acquisition
              v={v}
              at={w.at!}
              label={w.name + '取得时间'}
              change={(at) =>
                apply(
                  configure(d, { list: r.list.map((x) => (x.id === w.id ? { ...x, at } : x)) }),
                  '已重算武器取得时间',
                )
              }
            />
          )}
          {w.fixed && (
            <button
              className="bad"
              aria-label={'移除' + w.name}
              onClick={() => apply(discard(d, w.id), '已移除' + w.name)}
            >
              移除{w.catalyst}
            </button>
          )}
        </details>
      ))}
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
      {!r.list.length && <small>先添加一把武器。可以在多场战斗中使用。</small>}
    </section>
  )
}
