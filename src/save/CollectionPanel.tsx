import { useState } from 'react'
import { ChevronDown, Map, Search, Route } from 'lucide-react'
import { atlas, ids, type Id } from '../games/elden-ring/world'
import { steps, engine } from '../games/elden-ring/progress'
import { categories, countRegions, legendary, type Collection, type Entry } from './collection'
import { outstanding } from './collectionRoute'
import { mapPoints, type MapPoint } from './mapPoints'
import { HowToGet } from './WalkGuide'
import styles from './collection.css?inline'

const groups: Record<string, string> = { items: '装备、法术和战灰', battle: '首领', grace: '赐福' }
const labels = {
  done: '已确认',
  open: '可前往',
  check: '需核对',
  closed: '途径已关闭',
  marked: '手动确认',
}
export function CollectionPanel({
  catalog,
  marked,
  toggle,
  onCollect,
  openMap,
  canPlan,
  offline = false,
}: {
  catalog: Collection
  marked: ReadonlySet<string>
  toggle: (id: string) => void
  onCollect: (ids: string[], title: string) => void
  openMap: (point?: MapPoint) => void
  canPlan: boolean
  offline?: boolean
}) {
  const [kind, category] = useState('')
  const [region, setRegion] = useState<Id>()
  const [query, search] = useState('')
  const [state, show] = useState('remaining')
  const [limit, more] = useState(24)
  const [selection, select] = useState<string[]>([])
  const groupsFor = (entry: Entry, k: string) => {
    if (!k) return true
    if (k === 'items') return !!entry.source
    if (Object.hasOwn(legendary, k)) return legendary[k as keyof typeof legendary].includes(entry.id)
    return entry.kind === k
  }
  const status = (e: Entry) => (e.status !== 'done' && marked.has(e.id) ? 'marked' : e.status)
  const eligible = (r: Entry) => outstanding(r, marked)
  const term = query.trim().toLowerCase()
  const all = catalog.rows.filter(
    (r) =>
      groupsFor(r, kind) &&
      (!term || (r.search + ' ' + atlas[r.region].name).toLowerCase().includes(term)),
  )
  const counts = countRegions(all.filter(eligible))
  const local = all.filter((r) => !region || region === r.region)
  const matches = local.filter(
    (r) => state === 'all' || (state === 'remaining' ? eligible(r) : state === status(r)),
  )
  const active = selection.length
    ? catalog.rows.filter((r) => selection.includes(r.id) && eligible(r))
    : matches.filter(eligible)
  function reset() {
    category('')
    setRegion(undefined)
    search('')
    show('remaining')
    select([])
    more(24)
  }
  function filter(k: string) {
    reset()
    category(kind === k ? '' : k)
    if (!catalog.rows.some((r) => groupsFor(r, k) && eligible(r))) show('all')
  }
  function changeRegion(id?: Id) {
    setRegion(id)
    more(24)
    select([])
  }
  function title() {
    if (selection.length) return '自选收集'
    const group = groups[kind] ?? categories[kind as keyof typeof categories] ?? kind
    return [region ? atlas[region].name : '', group, term].filter(Boolean).join(' · ') || '全部剩余收集'
  }
  function stat(k: string, label: string) {
    const rows = catalog.rows.filter((r) => groupsFor(r, k))
    const done = rows.filter((r) => r.status === 'done').length
    return (
      <button key={k} aria-pressed={kind === k} onClick={() => filter(k)}>
        <span>{label}</span>
        <strong>
          {done} <small>/ {rows.length}</small>
        </strong>
        <progress value={done} max={rows.length} />
      </button>
    )
  }
  return (
    <section className="collect">
      <style>{styles}</style>
      <div className="collectTotals">{Object.entries(groups).map(([k, label]) => stat(k, label))}</div>
      <div className="collectSeries">{Object.keys(legendary).map((k) => stat(k, k))}</div>
      <p className="collectHelp">
        {offline
          ? '勾选左侧方框可指定路线目标。点右侧按钮记录已完成的收集，点「已确认」可查看和撤销。'
          : '数字按当前库存和存档记录统计。未找到的物品可能已卖出或转交。手动确认仅用于这次规划。'}
      </p>
      <div className="collectFilter">
        <button className="collectMapToggle" onClick={() => openMap()}>
          <Map size={16} />
          查看地图
        </button>
        <select
          aria-label="收集地区"
          value={region ?? ''}
          onChange={(e) => changeRegion((e.target.value as Id) || undefined)}
        >
          <option value="">全部地区</option>
          {ids.map((id) => (
            <option value={id} key={id}>
              {atlas[id].name} · {counts[id] ?? 0}
            </option>
          ))}
        </select>
        <select
          aria-label="收集类别"
          value={kind}
          onChange={(e) => {
            category(e.target.value)
            more(24)
            select([])
          }}
        >
          <option value="">全部类别</option>
          <option value="items">全部物品</option>
          {Object.entries(categories).map(([k, name]) => (
            <option key={k} value={k}>
              {name}
            </option>
          ))}
          {Object.keys(legendary).map((name) => (
            <option key={name}>{name}</option>
          ))}
        </select>
        <label>
          <Search size={16} />
          <input
            type="search"
            aria-label="查找收集目标"
            placeholder="名称、地点或类别"
            value={query}
            onChange={(e) => {
              search(e.target.value)
              more(24)
              select([])
            }}
          />
        </label>
        <button onClick={reset}>重置</button>
      </div>
      {region && (
        <p className="collectArea">
          <b>{atlas[region].name}</b>　{atlas[region].summary}
        </p>
      )}
      <div className="collectStates">
        {Object.entries({ remaining: '剩余', ...labels, all: '全部' }).map(([k, name]) => {
          const count =
            k === 'remaining'
              ? local.filter(eligible).length
              : k === 'all'
                ? local.length
                : local.filter((r) => status(r) === k).length
          return k === 'marked' && !count && state !== k ? null : (
            <button
              key={k}
              aria-pressed={state === k}
              onClick={() => {
                show(k)
                more(24)
                select([])
              }}
            >
              {name} {count}
            </button>
          )
        })}
      </div>
      <div className="collectPlan">
        <span>
          {!canPlan
            ? '当前周目仅供核对'
            : selection.length
              ? '已选 ' + active.length + ' 项'
              : '按当前筛选安排 ' + active.length + ' 项'}
          {selection.length > 0 && <button onClick={() => select([])}>清除选择</button>}
        </span>
        <button
          className="primary"
          disabled={!active.length || !canPlan}
          onClick={() =>
            onCollect(
              active.map((x) => x.id),
              title(),
            )
          }
        >
          <Route size={16} />
          生成剩余收集路线
        </button>
      </div>
      {!matches.length && (
        <p className="collectHelp">此范围内没有符合条件的记录，可切换到「全部」或重置筛选。</p>
      )}
      {matches.slice(0, limit).map((row) => {
        const selected = selection.includes(row.id)
        const needs = row.gates.filter(
          (k) => engine.value(catalog.base, k) !== true && row.kind !== 'battle',
        )
        const isMarked = status(row) === 'marked'
        const point = mapPoints.find((p) => p.collectionId === row.id)
        return (
          <div className="collectEntry" key={row.id} data-entry={row.id}>
            {canPlan && eligible(row) ? (
              <input
                type="checkbox"
                aria-label={'选择' + row.name}
                checked={selected}
                onChange={() =>
                  select(selected ? selection.filter((x) => x !== row.id) : [...selection, row.id])
                }
              />
            ) : (
              <span />
            )}
            <details>
              <summary>
                <ChevronDown size={16} />
                <b>{row.name}</b>
                <span>
                  {categories[row.kind]} · {atlas[row.region].name}
                </span>
                <em className={status(row)}>{labels[status(row)]}</em>
              </summary>
              <p>{row.detail}</p>
              {needs.length > 0 && <p>相关前置　{needs.map((k) => steps[k].name).join('、')}</p>}
              {row.reason && <p className="collectHelp">{row.reason}</p>}
              <HowToGet id={row.id} openMap={openMap} />
              {point && (
                <button onClick={() => openMap(point)}>
                  <Map size={15} />
                  在地图上查看
                </button>
              )}
              {!offline && canPlan && row.kind !== 'battle' && row.status !== 'done' && (
                <button onClick={() => toggle(row.id)}>
                  {isMarked ? '撤销手动确认' : '手动确认已收集'}
                </button>
              )}
            </details>
            <div className="collectActions">
              {canPlan && eligible(row) && (
                <button
                  className="collectOne"
                  aria-label={'为' + row.name + '生成路线'}
                  onClick={() => onCollect([row.id], row.name)}
                >
                  单独规划
                </button>
              )}
              {offline && (
                <button
                  aria-label={'确认完成' + row.name}
                  aria-pressed={marked.has(row.id)}
                  onClick={() => {
                    if (selected) select(selection.filter((x) => x !== row.id))
                    toggle(row.id)
                  }}
                >
                  {marked.has(row.id)
                    ? '撤销确认'
                    : row.kind === 'battle'
                      ? '已击败'
                      : row.kind === 'grace'
                        ? '已点亮'
                        : '已收集'}
                </button>
              )}
            </div>
          </div>
        )
      })}
      {matches.length > limit && (
        <button className="collectMore" onClick={() => more(limit + 40)}>
          查看更多 · 已显示 {limit} / {matches.length}
        </button>
      )}
    </section>
  )
}
