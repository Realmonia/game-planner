import { useMemo, useRef, useState } from 'react'
import { ArrowLeft, Check, ChevronRight, MapPin, Search } from 'lucide-react'
import { weaponStats } from '../games/elden-ring/equipment'
import { HowToGet, useWalk } from '../save/WalkGuide'
import { CollectionPanel } from '../save/CollectionPanel'
import { Scaling } from '../save/Scaling.tsx'
import { bossFlags } from '../save/flagMilestones'
import { mapPoints, type MapPoint } from '../save/mapPoints'
import type { Action } from '../save/continue'
import {
  hasTemporaryMarks,
  offlineCollection,
  readOfflineMarks,
  saveOfflineMarks,
} from './offlineCollection'
import { guideGroups, guideIndex } from './offlineGuide'
import styles from './offlineTools.css?inline'

type MapAccess = { openMap: (point?: MapPoint) => void }

export function OfflineTools({ page, openMap }: MapAccess & { page: 'guide' | 'collection' | 'stats' }) {
  return (
    <main className={'offlineTools offline-' + page} key={page}>
      <style>{styles}</style>
      {page === 'guide' ? (
        <Guide openMap={openMap} />
      ) : page === 'collection' ? (
        <Checklist openMap={openMap} />
      ) : (
        <Calculator />
      )}
    </main>
  )
}

function Instructions({
  actions,
  toggle,
  openMap,
}: MapAccess & { actions: Action[]; toggle?: (id: string) => void }) {
  const [limit, more] = useState(40)
  return (
    <>
      <ol className="offlineSteps">
        {actions.slice(0, limit).map((action) => {
          const id =
            action.collectionId ??
            (Object.hasOwn(bossFlags, action.id) ? 'battle-' + action.id : undefined)
          const point = id && mapPoints.find((p) => p.collectionId === id)
          return (
            <li key={action.id}>
              <div>
                <small>{action.place}</small>
                <h3>{action.name}</h3>
                <p>{action.detail}</p>
                {action.warnings.map((warning) => (
                  <p className="warn" key={warning}>
                    {warning}
                  </p>
                ))}
                <HowToGet id={id} openMap={openMap} />
                {point && (
                  <button onClick={() => openMap(point)}>
                    <MapPin /> 在地图上查看
                  </button>
                )}
                {toggle && id && (
                  <button aria-label={'确认完成' + action.name} onClick={() => toggle(id)}>
                    <Check /> 确认完成
                  </button>
                )}
              </div>
            </li>
          )
        })}
      </ol>
      {limit < actions.length && (
        <button className="collectMore" onClick={() => more(limit + 40)}>
          查看更多步骤 · 已显示 {limit} / {actions.length}
        </button>
      )}
    </>
  )
}

function Guide({ openMap }: MapAccess) {
  const index = useMemo(guideIndex, [])
  const [group, choose] = useState('')
  const [query, search] = useState('')
  const [limit, more] = useState(40)
  const [selected, select] = useState(0)
  const list = useRef<HTMLDivElement>(null)
  const hits = useMemo(() => index.find(query, group), [query, group, index])
  const entry = hits[selected]
  const info = useMemo(() => entry && index.detail(entry), [entry, index])
  function reset() {
    select(0)
    more(40)
    list.current?.scrollTo(0, 0)
  }
  return (
    <>
      <div className="guideTop">
        <h1>攻略查询</h1>
        <label>
          <Search />
          <input
            type="search"
            aria-label="查找攻略"
            placeholder="搜索人物、战斗、装备或地点"
            value={query}
            onChange={(e) => {
              search(e.target.value)
              reset()
            }}
          />
        </label>
      </div>
      <div className="guideGroups">
        {['', ...guideGroups].map((g) => (
          <button
            key={g}
            aria-pressed={group === g}
            onClick={() => {
              choose(g)
              reset()
            }}
          >
            {g || '全部'}
          </button>
        ))}
        <small>{hits.length} 条攻略</small>
      </div>
      {entry && info ? (
        <div className="guideColumns">
          <div className="guideResults" ref={list}>
            {hits.slice(0, limit).map((hit, i) => (
              <button key={hit.group + hit.id} aria-pressed={i === selected} onClick={() => select(i)}>
                <span>
                  {hit.name}
                  <small>
                    {hit.group} · {hit.place}
                  </small>
                </span>
                <ChevronRight />
              </button>
            ))}
            {limit < hits.length && <button onClick={() => more(limit + 40)}>查看更多攻略</button>}
          </div>
          <article key={entry.group + entry.id}>
            <h2>{entry.name}</h2>
            {info.caption && <p>{info.caption}</p>}
            {info.sources.length > 0 && (
              <details>
                <summary>全部获取方式</summary>
                {info.sources.map((note, i) => (
                  <p key={i}>{note}</p>
                ))}
              </details>
            )}
            {info.notes.map((note) => (
              <p className="warn" key={note}>
                {note}
              </p>
            ))}
            {!!info.actions.length && (
              <h3>
                {entry.type === 'supplies'
                  ? '收录地点共 ' + info.actions.length + ' 处'
                  : '从新周目开始 · 参考路线共 ' + info.actions.length + ' 步'}
              </h3>
            )}
            <Instructions actions={info.actions} openMap={openMap} />
          </article>
        </div>
      ) : (
        <p>没有匹配的攻略。试试更短的名称或切换到「全部」。</p>
      )}
    </>
  )
}

function Checklist({ openMap }: MapAccess) {
  const { keepIfIncluded } = useWalk()
  const [marked, setMarked] = useState(readOfflineMarks)
  const [scope, setScope] = useState<{ ids: string[]; title: string }>()
  const { catalog, route } = useMemo(() => offlineCollection(marked), [marked])
  const result = useMemo(() => scope && route(scope.ids), [route, scope])
  const wrapper = useRef<HTMLDivElement>(null)
  const position = useRef(0)
  function toggle(id: string) {
    const next = new Set(marked)
    if (!next.delete(id)) next.add(id)
    saveOfflineMarks(next)
    setMarked(next)
  }
  return (
    <div className="offlineContent" ref={wrapper}>
      <div className="offlineTitle">
        <h1>{scope ? '收集路线' : '收集清单'}</h1>
        <small>
          {hasTemporaryMarks()
            ? '浏览器无法保存，勾选仅在本页有效。'
            : '勾选保存在本机浏览器，与周目方案分开。'}
        </small>
      </div>
      <div hidden={!!scope}>
        <CollectionPanel
          catalog={catalog}
          marked={marked}
          toggle={toggle}
          canPlan
          offline
          openMap={openMap}
          onCollect={(ids, title) => {
            position.current = wrapper.current!.scrollTop
            wrapper.current!.scrollTop = 0
            keepIfIncluded(ids)
            setScope({ ids, title })
          }}
        />
      </div>
      {scope && result && (
        <section className="offlineRoute">
          <button
            onClick={() => {
              setScope(undefined)
              requestAnimationFrame(() => wrapper.current?.scrollTo(0, position.current))
            }}
          >
            <ArrowLeft /> 返回收集清单
          </button>
          <h2>{scope.title}</h2>
          <p>
            按本体新周目和已勾选的首领安排，未计入自备材料。已安排 {result.planned} 项，已确认{' '}
            {result.finished.length} 项。
          </p>
          {result.skipped.length > 0 && (
            <details>
              <summary className="warn">未排入的目标与原因 · {result.skipped.length}</summary>
              {result.skipped.map((message, i) => (
                <p key={i}>{message}</p>
              ))}
            </details>
          )}
          <Instructions actions={result.actions} toggle={toggle} openMap={openMap} />
        </section>
      )}
    </div>
  )
}

function Calculator() {
  const [stats, setStats] = useState(() => weaponStats.map(() => '10'))
  return (
    <div className="offlineContent">
      <div className="offlineTitle">
        <h1>属性计算</h1>
        <small>先填入未穿装备的基础属性，再比较强化、加点或试穿后的变化。</small>
      </div>
      <div className="offlineAttributes">
        {weaponStats.map((name, i) => (
          <label key={name}>
            {name}
            <input
              type="number"
              min="1"
              max="99"
              value={stats[i]}
              onChange={(e) => setStats(stats.map((value, j) => (i === j ? e.target.value : value)))}
            />
          </label>
        ))}
      </div>
      <Scaling stats={stats.map(Number)} />
    </div>
  )
}
