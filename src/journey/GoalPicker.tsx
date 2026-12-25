import { useEffect, useMemo, useRef, useState } from 'react'
import { Check, Plus, Search, X } from 'lucide-react'
import { atlas } from '../games/elden-ring/world'
import {
  achievementBosses,
  battleName,
  itemCategories,
  itemCategory,
  objectives,
  questItems,
  questOutcomes,
} from '../games/elden-ring/objectives'
import { equipment, searchEquipment, togglePickup } from '../games/elden-ring/equipment'
import { steps, type Key } from '../games/elden-ring/progress'
import { label } from '../planning/model'
import { by } from './model'
import { visibleTargets, addAchievementBosses, upsert, listFor, preferSkip, type Intent } from './goals'

const inventory = '装备与物品'
const categories = ['全部', inventory, '战斗', '剧情', '结局']
const groups = ['全部物品', ...itemCategories, '关键物品']
const routes = Object.entries(objectives).flatMap(([category, ids]) =>
  ids.map((key) => {
    const name =
      category === '战斗'
        ? battleName(key)
        : category === '剧情'
          ? questOutcomes[key]!
          : category === '关键物品'
            ? questItems[key]!
            : steps[key].name
    const area = atlas[steps[key].place].name
    return {
      key,
      category,
      name,
      area,
      search: [name, steps[key].name, label(key), by[key].short, area].join(' '),
    }
  }),
)
const names = new Set<string>()
const duplicates = new Set<string>()
for (const t of equipment) {
  if (names.has(t.name)) duplicates.add(t.name)
  names.add(t.name)
}
const pageSize = 60
export default function GoalPicker({
  intent,
  change,
  close,
}: {
  intent: Intent
  change: (intent: Intent) => void
  close: () => void
}) {
  const dialog = useRef<HTMLDialogElement>(null)
  const list = useRef<HTMLDivElement>(null)
  const [filter, setFilter] = useState('全部')
  const [group, setGroup] = useState(groups[0])
  const [kind, setKind] = useState('')
  const kinds =
    filter === inventory && itemCategories.includes(group)
      ? [...new Set(equipment.filter((i) => itemCategory(i) === group).map((i) => i.group))]
      : []
  const [query, search] = useState('')
  const [count, show] = useState(pageSize)
  const [achievements, setAchievements] = useState(false)
  useEffect(() => {
    dialog.current?.showModal()
  }, [])
  useEffect(() => {
    list.current?.scrollTo(0, 0)
    show(pageSize)
  }, [query, filter, group, kind, achievements])
  const all = filter === '全部'
  const choices = useMemo(() => {
    const q = query.trim().replaceAll('拉尼', '菈妮')
    const actions = routes.filter((x) => {
      if (
        !all &&
        !(filter === inventory
          ? x.category === '关键物品' && [groups[0], x.category].includes(group)
          : x.category === filter)
      )
        return false
      if (filter === '战斗' && achievements && !achievementBosses.includes(x.key)) return false
      return x.search.includes(q)
    })
    const items =
      all || filter === inventory
        ? searchEquipment(
            all || group === groups[0] ? equipment : equipment.filter((i) => itemCategory(i) === group),
            q,
            kind,
          )
        : []
    const rows = [
      ...actions.map((x) => ({
        id: x.category + x.key,
        key: x.key as Key | undefined,
        name: x.name,
        note: all ? x.category : x.area,
      })),
      ...items.map((i) => ({
        id: i.id,
        key: undefined,
        name: i.name,
        note: duplicates.has(i.name) ? i.en : [...new Set([itemCategory(i), i.group])].join(' · '),
      })),
    ]
    if (q) rows.sort((a, b) => Number(b.name.includes(q)) - Number(a.name.includes(q)))
    return rows
  }, [group, query, filter, all, achievements, kind])
  const obtain = intent.outfit?.obtain ?? []
  const targets = visibleTargets(intent)
  const has = (key: Key) => targets.some((t) => t.key === key)
  const banned = listFor(intent, 'exclude')
  const exclusions = achievementBosses.filter((k) => banned.includes(k))
  const complete = achievementBosses.every((k) =>
    intent.targets.some((t) => t.key === k && t.mode === 'must'),
  )
  const selected = targets.length + obtain.length
  return (
    <dialog ref={dialog} className="goalPicker" aria-label="选择周目目标" onCancel={close}>
      <div className="spread">
        <h2>添加目标</h2>
        <button aria-label="关闭目标库" onClick={close}>
          <X />
        </button>
      </div>
      <label className="librarySearch">
        <Search />
        <input
          aria-label="搜索目标"
          placeholder="搜索装备、Boss、支线或结局"
          value={query}
          onChange={(e) => search(e.target.value)}
        />
      </label>
      <div className="pickerFilters">
        <div className="goalCategories">
          {categories.map((c) => (
            <button
              aria-pressed={filter === c}
              key={c}
              onClick={() => {
                setFilter(c)
                setKind('')
                setGroup(groups[0])
                setAchievements(false)
              }}
            >
              {c}
            </button>
          ))}
        </div>
        {filter === inventory && (
          <>
            <div className="goalCategories types">
              {groups.map((c) => (
                <button
                  key={c}
                  aria-pressed={group === c}
                  onClick={() => {
                    setKind('')
                    setGroup(c)
                  }}
                >
                  {c}
                </button>
              ))}
            </div>
            <div className="spread">
              {kinds.length > 1 && (
                <select aria-label="物品细类" value={kind} onChange={(ev) => setKind(ev.target.value)}>
                  <option value="">全部{group}</option>
                  {kinds.map((x) => (
                    <option key={x}>{x}</option>
                  ))}
                </select>
              )}
              <small>只安排获取，不占配装栏。可在「目标配装」调整来源。</small>
            </div>
          </>
        )}
        {filter === '战斗' && (
          <div className="goalCategories types">
            <button aria-pressed={achievements} onClick={() => setAchievements(!achievements)}>
              只看成就 Boss
            </button>
            <button
              disabled={!!exclusions.length || complete}
              onClick={() => change(addAchievementBosses(intent))}
            >
              {complete ? '已选全部成就 Boss' : '添加全部成就 Boss'} · {achievementBosses.length}
            </button>
            {!!exclusions.length && (
              <small className="warn">
                已排除 {exclusions.map(battleName).join('、')}，请先在路线规划取消排除。
              </small>
            )}
          </div>
        )}
        {filter === '剧情' && <small>选支线和希望看到的结果，具体步骤在路线图中展开。</small>}
      </div>
      <div className="pickList scroll" ref={list}>
        {choices.slice(0, count).map((row) => {
          const key = row.key
          const blocked = key && banned.includes(key)
          const on = key ? has(key) : obtain.includes(row.id)
          return (
            <button
              key={row.id}
              disabled={blocked}
              aria-pressed={on}
              data-objective={key ?? row.id}
              onClick={() =>
                change(
                  key
                    ? on
                      ? preferSkip(upsert(intent, key), key, false)
                      : upsert(intent, key, 'must')
                    : { ...intent, outfit: togglePickup(intent.outfit, row.id) },
                )
              }
            >
              {on ? <Check /> : <Plus />}
              <span>{row.name}</span>
              <small>{blocked ? '路线已排除' : row.note}</small>
            </button>
          )
        })}
        {!choices.length && <p>没有找到，试试其他关键词。</p>}
        {choices.length > count && (
          <button className="moreResults" onClick={() => show(count + pageSize)}>
            显示更多 · 还有 {choices.length - count} 项
          </button>
        )}
      </div>
      <div className="spread">
        <small>
          已选 {selected} 项 · 当前结果 {choices.length} 项
        </small>
        <button className="primary" onClick={close}>
          完成选择
        </button>
      </div>
    </dialog>
  )
}
