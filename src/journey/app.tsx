import { RegressionCheck } from './RegressionCheck'
import { SectionMenu } from './SectionMenu'
import { OfflineTools } from './OfflineTools'
import { readOfflineMarks } from './offlineCollection'
import { OfflineMap } from '../save/WorldMap'
import type { MapSource } from '../save/mapTiles'
import type { MapPoint } from '../save/mapPoints'
import { Map as MapIcon, BookOpenText, Shield, Calculator } from 'lucide-react'
import { ReleaseNotes } from './ReleaseNotes'
import { travelGate, travelOptions } from '../games/elden-ring/itinerary'
import { rules } from '../games/elden-ring/progress'
import showcase from '../../examples/showcase.json'
import { readPlan, storePlan } from '../storage/plans'
import { byId } from '../games/elden-ring/sources'
import { graphChange, syncGraphExclusions } from './graphActions'
import { GraphRelations } from './GraphHints'
import { regionOf } from './geography'
import RouteGraph from './RouteGraph'
import graphCSS from './graph.css?inline'
import React, { useEffect, useState, useRef, useMemo, useLayoutEffect } from 'react'
import { PlanLibrary } from '../PlanTools'
import { forStorage } from '../planning/arsenal'
import { sessionKey as key, useJourneyStorage, type Startup } from './session'
import { createJourneyFile, currentSignature, fileSettings, openJourney } from './files'
import journeyCSS from './style.css?inline'
import goalCSS from './goals.css?inline'
import {
  Check,
  Undo2,
  BookOpen,
  Save,
  Pencil,
  ScrollText,
  Network,
  ListChecks,
  ArrowRight,
  ArrowLeft,
  ChevronRight,
  Swords,
  Plus,
  FolderOpen,
  Flag,
  CornerUpLeft,
  Search,
  X,
  CheckCheck,
  ChevronDown,
  Compass,
  TriangleAlert,
} from 'lucide-react'
import { atlas } from '../games/elden-ring/world'
import { type Key } from '../games/elden-ring/progress'
import {
  project,
  clean,
  blank,
  nodes,
  by,
  num,
  restore,
  type Visit,
  type Node,
  type Plan,
  type Journey,
} from './model'
import Atlas from './Atlas'
import GoalEditor from './GoalEditor'
import { OutfitEditor } from './OutfitEditor'
import { editorFor } from './goals'
import { derive, requestOf, listFor, validIntent, type Editor } from './goals'
import { label } from '../planning/model'
import { book } from '../planning/ledger'
import Battle, { useBattleTools } from './Battle'

type Page = 'goals' | 'plan' | 'run'
type View = {
  page: Page
  selected: string
  anchor: string
  back: boolean
  returnTo?: string
}
type Session = View & {
  plan: Plan
  trail?: View[]
  fileId?: string
  draft?: Editor
}
const tabs = [
  ['goals', '周目目标', '目标', Flag],
  ['plan', '路线规划', '规划', Network],
  ['run', '执行清单', '清单', ListChecks],
] as const
const sections = [
  ['map', '世界地图', MapIcon],
  ['guide', '攻略查询', BookOpenText],
  ['planner', '目标与路线', Network],
  ['outfit', '装备配装', Shield],
  ['stats', '属性计算', Calculator],
  ['collection', '收集清单', ListChecks],
] as const
type Section = (typeof sections)[number][0]
const origin = nodes[0].id
// Navigation restores a location, never the plan or a pending edit.
function navigate(from: Session, to: Session): Session {
  if (from.page === to.page) return to
  const { page, selected, anchor, back, returnTo } = from
  return { ...to, trail: [...(from.trail ?? []).slice(-23), { page, selected, anchor, back, returnTo }] }
}
function validView(value: View) {
  return (
    value &&
    tabs.some(([page]) => page === value.page) &&
    typeof value.selected === 'string' &&
    Object.hasOwn(by, value.selected) &&
    typeof value.anchor === 'string' &&
    typeof value.back === 'boolean' &&
    (value.returnTo === undefined || typeof value.returnTo === 'string')
  )
}
function session(plan: Plan, page: Page): Session {
  const selected = plan.workspace.stars.find((k) => plan.order?.includes(k)) ?? plan.order?.[0] ?? origin
  return {
    plan,
    page,
    selected,
    anchor: plan.workspace.stars.includes(selected as Key)
      ? selected
      : (project(plan).items[0]?.id ?? selected),
    back: false,
  }
}
function destination(state: Session): Session {
  const [h, k] = location.hash.slice(1).split('/')
  if (!tabs.some((t) => t[0] === h)) return state
  const next = { ...state, page: h as Page, back: false, returnTo: undefined }
  if (h === 'plan' && k && Object.hasOwn(by, k)) next.selected = k
  if (h === 'run' && k && project(state.plan).items.some((v) => v.id === k)) next.anchor = k
  return navigate(state, next)
}
function initialState(): Startup<Session> {
  let state = session(blank(), 'goals')
  let previous: string | null | undefined
  try {
    previous = localStorage.getItem(key)
    if (previous === null) return { state: destination(state), previous }
    const v = JSON.parse(previous)
    if (
      v &&
      typeof v.plan?.name === 'string' &&
      Array.isArray(v.plan.checked) &&
      tabs.some((t) => t[0] === v.page) &&
      Object.hasOwn(by, v.selected)
    ) {
      if (
        v.draft &&
        (typeof v.draft.name !== 'string' ||
          typeof v.draft.text !== 'string' ||
          !validIntent(v.draft.intent))
      )
        throw Error()
      const plan = restore(v.plan)
      project(plan)
      if (!Array.isArray(v.trail) || !v.trail.every(validView)) delete v.trail
      return { state: destination({ ...v, plan }), previous }
    }
    throw Error()
  } catch {
    return { state: destination(state), problem: previous === undefined ? 'failed' : 'corrupt' }
  }
}
type Desk = {
  p: Plan
  j: Journey
  current: Visit
  selected: Node
  back: boolean
  apply: (next: Plan) => void
  select: (id: string) => void
  edit: (id: string) => void
  page: (to: Page) => void
  look: (id: string) => void
  preview: (next: Plan) => void
}
export default function JourneyApp() {
  const [library, showLibrary] = useState<{ error?: string }>()
  const [start] = useState(initialState)
  const [section, openSection] = useState<Section>('planner')
  const [point, focusPoint] = useState<MapPoint>()
  const [mapReturn, setMapReturn] = useState<'guide' | 'collection'>()
  const tool = section === 'map' ? mapReturn : section
  const [source, setSource] = useState<MapSource>()
  const planner = section === 'planner'
  const openMap = (initial?: MapPoint) => {
    setMapReturn(section === 'guide' || section === 'collection' ? section : undefined)
    focusPoint(initial)
    openSection('map')
  }
  const [s, set] = useState(start.state),
    [undo, stack] = useState<Session[]>([])
  const storage = useJourneyStorage(start, s)
  const [editing, rename] = useState<string>()
  const [change, preview] = useState<Plan>()
  const modal = useRef<HTMLDialogElement>(null)
  const p = s.plan,
    j = useMemo(() => project(p), [p])
  const current =
    j.items.find((v) => v.id === s.anchor) ?? j.items.find((v) => v.id === s.selected) ?? j.items[0]
  const previous = s.trail?.at(-1)
  const goBack = () => {
    if (section === 'map' && mapReturn) return openSection(mapReturn)
    if (!planner) return openSection('planner')
    if (!previous) return
    set((v) => ({
      ...v,
      page: previous.page,
      selected: previous.selected,
      anchor: j.items.some((item) => item.id === previous.anchor) ? previous.anchor : v.anchor,
      back: previous.back,
      returnTo: previous.returnTo,
      trail: v.trail?.slice(0, -1),
    }))
  }
  const setPage = (page: Page) => {
    openSection('planner')
    if (page === s.page) return
    // A removed visit may have been restored by undo or re-selection during editing.
    set((v) => {
      const next = {
        ...v,
        page,
        back: false,
        returnTo: undefined,
        anchor:
          page === 'run' && v.returnTo && j.items.some((item) => item.id === v.returnTo)
            ? v.returnTo
            : v.anchor,
      }
      // An explicit "在清单中查看" has already selected its own visit.
      if (page === 'run' && v.back && v.returnTo && previous?.page === 'run')
        return { ...next, trail: v.trail?.slice(0, -1) }
      return navigate(v, next)
    })
  }
  const apply = (next: Plan, fromGoals = false) => {
    const plan = clean(next)
    stack((u) => [...u.slice(-49), { ...s, draft: fromGoals ? undefined : s.draft }])
    const projected = project(plan)
    const remains = (id: string) => projected.items.some((t) => t.id === id)
    const index = j.items.indexOf(current)
    const anchor =
      fromGoals && s.draft?.fresh
        ? (projected.items[0]?.id ?? origin)
        : current && remains(current.id)
          ? current.id
          : (j.items.slice(index).find((v) => remains(v.id))?.id ?? projected.items[0]?.id ?? origin)
    set((v) =>
      navigate(v, {
        ...v,
        draft: v.draft && !v.draft.fresh ? syncGraphExclusions(v.draft, p, plan) : v.draft,
        plan,
        fileId: fromGoals && v.draft?.fresh ? undefined : v.fileId,
        anchor,
        ...(fromGoals
          ? {
              page: 'plan' as const,
              back: false,
              draft: undefined,
              returnTo: undefined,
              selected:
                !v.draft?.fresh && j.seq.length && projected.position(v.selected)
                  ? v.selected
                  : (projected.seq[0] ?? origin),
            }
          : {}),
      }),
    )
  }
  const desk: Desk = {
    p,
    j,
    current,
    selected: by[s.selected],
    back: s.back,
    apply,
    page: setPage,
    edit: (id) =>
      set((v) => navigate(v, { ...v, selected: id, page: 'plan', back: true, returnTo: v.anchor })),
    select: (id) => set((v) => ({ ...v, anchor: id, returnTo: undefined })),
    look: (id) => set((v) => ({ ...v, selected: id })),
    preview,
  }
  useEffect(() => {
    if (location.hash)
      try {
        history.replaceState(null, '', location.href.split('#')[0])
      } catch {}
  }, [s])
  useEffect(() => {
    if (change) modal.current?.showModal()
    else modal.current?.close()
  }, [change])
  useEffect(() => {
    const go = () => {
      openSection('planner')
      set((v) => destination(v))
    }
    window.addEventListener('hashchange', go)
    return () => window.removeEventListener('hashchange', go)
  }, [])
  const updateName = (str: string) => {
    const name = str.trim()
    if (name && s.page === 'goals' && s.draft) set({ ...s, draft: { ...s.draft, name } })
    else if (name && name !== p.name) apply({ ...p, name })
    rename(undefined)
  }
  const sample = () => {
    if (
      (!j.items.length && !s.draft) ||
      confirm('载入「' + showcase.name + '」？会替换本机当前周目，刷新前可以撤销。')
    ) {
      stack([...undo.slice(-49), s])
      openSection('planner')
      set(session(openJourney(readPlan(JSON.stringify(showcase))), s.page))
    }
  }
  const empty = !j.items.length && !j.seq.length
  const signature = useMemo(() => (empty ? undefined : currentSignature(p, j)), [p, j, empty])
  const nameChanged = !!editing?.trim() && editing.trim() !== p.name
  const matched = !nameChanged && !!signature && storage.plans?.has(signature)
  const canSave = !storage.warning && !s.draft && !empty && !!storage.plans && !matched
  const save = () => {
    try {
      const file = createJourneyFile(
        forStorage(j.v.d, p.workspace.stars),
        j.v.d.goals,
        p.name,
        fileSettings(p, j),
      )
      storePlan(window.localStorage, file)
    } catch (error) {
      showLibrary({
        error:
          error instanceof DOMException
            ? '无法写入浏览器存储，请导出 JSON 备份。'
            : '保存失败 · ' + (error as Error).message,
      })
    }
    storage.refresh()
  }
  const status = storage.warning
    ? storage.problem === 'conflict'
      ? '暂存已暂停'
      : storage.problem === 'corrupt'
        ? '草稿读取失败'
        : '暂存失败'
    : !storage.cached
      ? '暂存中'
      : s.draft
        ? '目标待应用'
        : empty
          ? ''
          : !storage.plans
            ? '方案库不可用'
            : matched
              ? '方案已保存'
              : ''
  const hint =
    storage.warning ??
    (storage.cached ? '草稿和勾选已暂存在此浏览器。' : '') +
      (s.draft
        ? '请先应用目标修改，再另存方案。'
        : !storage.plans
          ? '无法核对已保存的方案。'
          : matched
            ? '「我的方案」中有与当前规划一致的副本。勾选不随方案保存。'
            : '保存为本机独立副本，保留旧版本。执行勾选只随草稿暂存。')
  const diff = change ? project(change) : null
  const topName = s.page === 'goals' && s.draft ? s.draft.name || '新周目' : p.name
  return (
    <div className="shell">
      <style>{journeyCSS + goalCSS + graphCSS}</style>
      <header>
        <div className="brand">
          <button
            className="pageBack"
            aria-label="返回上一页"
            title={
              section === 'map' && mapReturn
                ? '返回查看地图前的页面'
                : !planner
                  ? '返回规划'
                  : previous
                    ? '返回' + tabs.find(([id]) => id === previous.page)![1]
                    : '没有上一页'
            }
            disabled={planner && !previous}
            onClick={goBack}
          >
            <ArrowLeft />
            <span>返回</span>
          </button>
          <Compass />
          <div className="identity">
            <ReleaseNotes />
            {editing !== undefined ? (
              <input
                aria-label="计划名称"
                maxLength={64}
                autoFocus
                value={editing}
                onChange={(e) => rename(e.target.value)}
                onFocus={(e) => e.target.select()}
                onBlur={(e) => updateName(e.target.value)}
                onKeyDown={(e) => {
                  if (e.nativeEvent.isComposing) return
                  if (e.key === 'Enter') e.currentTarget.blur()
                  if (e.key === 'Escape') {
                    e.currentTarget.value = topName
                    e.currentTarget.blur()
                  }
                }}
              />
            ) : (
              <button
                className="name"
                title={topName}
                aria-label="修改计划名称"
                onClick={() => rename(topName)}
              >
                <strong>{topName}</strong>
                <Pencil />
              </button>
            )}
          </div>
        </div>
        <nav aria-label="规划流程">
          {tabs.map(([id, label, short, Icon]) => (
            <button
              key={id}
              aria-label={label}
              aria-current={planner && s.page === id ? 'page' : undefined}
              onClick={() => setPage(id)}
            >
              <Icon />
              <span>{label}</span>
              <b>{short}</b>
            </button>
          ))}
        </nav>
        <div className="actions">
          {canSave ? (
            <span role="status">
              <button className="savePlan" onClick={save} title={hint} aria-label="保存方案">
                <Save />
                <span>保存方案</span>
              </button>
            </span>
          ) : (
            <small
              role="status"
              title={hint}
              className={
                storage.warning || !storage.plans
                  ? 'warn'
                  : matched && !s.draft && storage.cached
                    ? 'good'
                    : ''
              }
            >
              {matched && !s.draft && !storage.warning && storage.cached && <CheckCheck />}
              {status}
            </small>
          )}
          <button
            className="undoButton"
            title="撤销操作"
            aria-label="撤销操作"
            disabled={!undo.length}
            onClick={() => {
              const last = undo.at(-1)!
              const items = project(last.plan).items
              set({
                ...last,
                anchor: items.some((x) => x.id === s.anchor) ? s.anchor : last.anchor,
                selected: last.page === 'goals' ? last.selected : s.selected,
                page: !items.length ? 'goals' : s.page,
                back: s.back,
                returnTo: s.returnTo,
                trail: !items.length ? last.trail : s.trail,
              })
              stack(undo.slice(0, -1))
            }}
          >
            <Undo2 />
            <span>撤销操作</span>
          </button>
          <button
            className="libraryButton"
            title="另存、导入或导出方案"
            aria-label="我的方案"
            aria-haspopup="dialog"
            onClick={() => {
              storage.refresh()
              showLibrary({})
            }}
          >
            <FolderOpen />
            <span>我的方案</span>
          </button>
          <button
            className="sampleButton"
            title={'打开完整示例「' + showcase.name + '」'}
            aria-label="打开完整示例"
            onClick={sample}
          >
            <BookOpen />
            <span>完整示例</span>
          </button>
        </div>
      </header>
      {library && (
        <PlanLibrary
          draft={forStorage(j.v.d, p.workspace.stars)}
          goals={j.v.d.goals}
          title={p.name}
          planId={s.fileId}
          current={signature}
          initialError={library.error}
          settings={fileSettings(p, j)}
          pending={!!s.draft}
          empty={empty}
          warning={storage.warning}
          retry={storage.retry}
          refresh={storage.refresh}
          saved={(name) => {
            if (name !== p.name) apply({ ...p, name })
          }}
          close={() => showLibrary(undefined)}
          load={(file) => {
            openSection('planner')
            const plan = openJourney(file)
            stack([...undo.slice(-49), s])
            const loaded = { ...session(plan, 'plan'), fileId: file.id }
            set(navigate({ ...loaded, page: s.page }, loaded))
          }}
        />
      )}
      <div className="editionBody">
        <SectionMenu
          edition="离线攻略"
          items={sections}
          current={section}
          compact={planner && s.page !== 'goals'}
          choose={(next) => {
            if (next === 'map') return openMap()
            openSection(next)
          }}
        >
          <small>本地使用 · 手动记录</small>
        </SectionMenu>
        <div className="editionContent">
          {(tool === 'guide' || tool === 'stats' || tool === 'collection') && (
            <div className="editionContent" hidden={section === 'map'}>
              <OfflineTools key={tool} page={tool} openMap={openMap} />
            </div>
          )}
          {section === 'map' ? (
            <OfflineMap
              initial={point}
              source={source}
              setSource={setSource}
              marked={readOfflineMarks()}
            />
          ) : section === 'outfit' ? (
            <main className="goals scroll">
              <div className="goalsBody">
                <section className="hero">
                  <h1>装备配装</h1>
                  <p>和当前方案共用一套装备。选好后回到目标页，核对获取方式与路线变化。</p>
                </section>
                <OutfitEditor
                  value={(s.draft ?? editorFor(p)).intent.outfit}
                  onChange={(outfit) =>
                    set((v) => {
                      const draft = v.draft ?? editorFor(v.plan)
                      return { ...v, draft: { ...draft, intent: { ...draft.intent, outfit } } }
                    })
                  }
                />
                <div>
                  <button className="primary" onClick={() => setPage('goals')}>
                    核对目标与路线 <ArrowRight />
                  </button>
                </div>
              </div>
            </main>
          ) : !planner ? null : s.page === 'goals' ? (
            <GoalEditor
              p={p}
              j={j}
              draft={s.draft}
              update={(draft) => set((v) => ({ ...v, draft }))}
              sample={sample}
              open={() => setPage('plan')}
              submit={(next) => (j.items.length ? preview(next) : apply(next, true))}
            />
          ) : !j.items.length ? (
            <main className="emptyJourney">
              <h2>还没有路线</h2>
              <p>先选一个想完成的目标，再生成本次行程。</p>
              <button className="primary" onClick={() => setPage('goals')}>
                选择周目目标
                <ArrowRight />
              </button>
            </main>
          ) : s.page === 'plan' ? (
            j.seq.length ? (
              <Planner {...desk} />
            ) : (
              <main className="emptyJourney">
                <h2>{j.phases[0] ?? '开局配装'}</h2>
                <p>没有需要推进的主线步骤。按地点查看获取方式。</p>
                <button className="primary" onClick={() => setPage('run')}>
                  查看执行清单
                  <ArrowRight />
                </button>
              </main>
            )
          ) : (
            <Run {...desk} />
          )}
        </div>
      </div>
      <dialog ref={modal} className="dialog" aria-label="预览改线" onCancel={() => preview(undefined)}>
        {change && diff && (
          <>
            <small>
              确认修改 · {j.seq.length} → {diff.seq.length} 个进度步骤
            </small>
            <h2>这次改线会影响什么？</h2>
            <RouteImpact before={j} after={diff} fresh={s.page === 'goals' && !!s.draft?.fresh} />
            <VisitChanges items={diff.items.filter((v) => !j.items.some((x) => v.id === x.id))} />
            <VisitChanges
              items={j.items.filter((v) => !diff.items.some((x) => v.id === x.id))}
              checked={p.checked}
              removed
            />
            {diff.seq
              .filter((k) => !j.idx(k) && rules[k].before?.some((t) => diff.idx(t)))
              .map((k) => {
                const cutoff = diff.seq.find((t) => rules[k].before!.includes(t))!
                return (
                  <p key={k}>
                    第 {diff.idx(k)} 步 · {label(k)}，在第 {diff.idx(cutoff)} 步「{label(cutoff)}」之前。
                  </p>
                )
              })}
            <small>
              {s.page === 'goals' && s.draft?.fresh
                ? '开始新周目会重置配装与勾选。'
                : '保留共同步骤的配装和勾选。'}
              刷新前可撤销。
            </small>
            <div className="buttons">
              <button onClick={() => preview(undefined)}>取消</button>
              <button
                className="primary"
                onClick={() => {
                  apply(change, s.page === 'goals')
                  preview(undefined)
                }}
              >
                应用改线
              </button>
            </div>
          </>
        )}
      </dialog>
    </div>
  )
}
function VisitChanges({
  items,
  removed,
  checked = [],
}: {
  items: Visit[]
  removed?: boolean
  checked?: string[]
}) {
  const marks = items.filter((v) => checked.includes(v.id)).length
  const rows = items.map((v) => (
    <p key={v.id} className={removed ? 'warn' : 'good'}>
      {removed ? '－ ' : '＋ '}
      {v.label}
      {checked.includes(v.id) ? ' · 已勾选' : ''}
    </p>
  ))
  return items.length > 5 ? (
    <details>
      <summary>
        {removed ? '移出' : '新增'} {items.length} 项行动{marks ? '，其中 ' + marks + ' 项已勾选' : ''}
      </summary>
      {rows}
    </details>
  ) : (
    <>{rows}</>
  )
}
function RouteImpact({ before, after, fresh }: { before: Journey; after: Journey; fresh: boolean }) {
  const kept = before.seq.filter((k) => after.seq.includes(k))
  const moved = after.seq.filter((k) => kept.includes(k)).filter((k, i) => kept[i] !== k)
  const configured = before.battles.filter((x) => x.planned || x.source)
  const dormant = configured.filter((x) => !after.battles.some((t) => t.id === x.id))
  const recheck = after.battles.filter(
    (x) =>
      x.issues.length && before.battles.find((b) => b.id === x.id)?.issues.join() !== x.issues.join(),
  )
  const invalid = book(after.v).invalid
  if (fresh) return <p className="warn">从零开始，不继承原路线的手排与补给。</p>
  return (
    <div className="routeImpact">
      <p>
        保留 {kept.length} 个原步骤{kept.length && !moved.length ? '，相对顺序不变' : ''}。
      </p>
      {!!moved.length && (
        <details open>
          <summary>相对顺序变化 · {moved.length} 项</summary>
          {moved.map((k) => (
            <p key={k}>
              {label(k)} · 第 {before.idx(k)} → {after.idx(k)} 步
            </p>
          ))}
        </details>
      )}
      {!!dormant.length && (
        <p className="warn">移出路线，保留配置 · {dormant.map((t) => t.name).join('、')}</p>
      )}
      {!!invalid.length && (
        <p className="warn">需重新安排取材 · {invalid.map((id) => by[id].short).join('、')}</p>
      )}
      {!!recheck.length && (
        <details open>
          <summary>战前缺口变化 · {recheck.length} 场</summary>
          {recheck.map((x) => (
            <p className="warn" key={x.id}>
              {x.name} · {x.issues[0]}
            </p>
          ))}
        </details>
      )}
    </div>
  )
}
function Run({ j, p, current, select, edit, apply, page }: Desk) {
  const phases = j.phases
  const stage = current.phase
  const done = (v: Visit) => p.checked.includes(v.id)
  const check = (v: Visit) => {
    if (v.needsCasting) return edit(v.focus)
    apply({ ...p, checked: done(v) ? p.checked.filter((x) => x !== v.id) : [...p.checked, v.id] })
    select(v.id)
  }
  const groups = j.groups.filter((g) => g.phase === stage)
  const list = useRef<HTMLDivElement>(null)
  const [seen, detail] = useState('')
  const [compact, fold] = useState(false)
  useLayoutEffect(() => {
    const el = list.current,
      target = el?.querySelector<HTMLElement>('.current')
    if (el && target) {
      const row = target.getBoundingClientRect(),
        box = el.getBoundingClientRect()
      if (row.top < box.top + 32 || row.bottom > box.bottom)
        el.scrollTop += row.top - box.top - box.height * 0.4
    }
  }, [current.id, j.items.length])
  const jump = (i: number) => select(j.items.find((v) => v.phase === i)!.id)
  return (
    <main className={compact ? 'run compact' : 'run'}>
      <aside className="chapters">
        <div className="sectionTitle">
          <h2>执行清单</h2>
          <small>
            {p.checked.length} / {j.items.length}
          </small>
        </div>
        <progress value={p.checked.length} max={j.items.length} />
        <div className="phaseLinks">
          {phases.map((n, i) => {
            const rows = j.items.filter((v) => v.phase === i),
              d = rows.filter(done).length
            return (
              <button key={i} aria-pressed={stage === i} onClick={() => jump(i)}>
                <i>{d === rows.length ? <Check /> : num(i + 1)}</i>
                <span>
                  {n}
                  <small>
                    {d} / {rows.length} 项
                  </small>
                </span>
                <ChevronRight />
              </button>
            )
          })}
        </div>
        <small className="help">
          勾选只跟随浏览器草稿
          <br />
          另存和导出均不含勾选
        </small>
        <label className="phaseSelect">
          阶段
          <select value={stage} aria-label="切换阶段" onChange={(e) => jump(Number(e.target.value))}>
            {phases.map((t, i) => (
              <option key={i} value={i}>
                {num(i + 1)} · {t}
              </option>
            ))}
          </select>
          <ChevronDown />
        </label>
        <button className="fold" aria-expanded={!compact} onClick={() => fold(!compact)}>
          {compact ? '展开地图' : '收起地图'}
        </button>
      </aside>
      <div className="tasks">
        <div className="taskTop">
          <div>
            <small>阶段　{num(stage + 1)}</small>
            <h1>{phases[stage]}</h1>
          </div>
          <span>{groups.length} 次到访</span>
        </div>
        <div ref={list} className="todo scroll">
          {groups.map((g, i) => (
            <section key={g.visits[0].id} className="stop">
              <button className="stopName" onClick={() => select(g.visits[0].id)}>
                <i>{i + 1}</i>
                {atlas[g.place].name}
                {g.repeat && <small>再访</small>}
              </button>
              {g.visits.map((v) => (
                <React.Fragment key={v.id}>
                  <div
                    data-item={v.id}
                    className={
                      'task ' + (v.id === current.id ? 'current ' : '') + (done(v) ? 'checked' : '')
                    }
                  >
                    <button
                      className="tick"
                      aria-label={(v.needsCasting ? '核对此步施法条件 · ' : '勾选') + v.label}
                      title={v.needsCasting ? '先在规划网核对施法条件' : undefined}
                      aria-pressed={done(v)}
                      onClick={() => check(v)}
                    >
                      <span>{done(v) && <Check />}</span>
                    </button>
                    <button
                      className="taskName"
                      aria-expanded={seen === v.id}
                      onClick={() => {
                        select(v.id)
                        detail(v.id === seen ? '' : v.id)
                      }}
                    >
                      <span>{v.label}</span>
                      {v.note && <small>{v.note}</small>}
                    </button>
                    <button
                      className="editStep"
                      title={v.gear ? '调整目标配装' : v.pickup ? '调整圣杯补给' : '在规划网调整'}
                      aria-label={'调整' + v.label}
                      onClick={() => {
                        select(v.id)
                        v.gear ? page('goals') : edit(v.focus)
                      }}
                    >
                      <Network />
                    </button>
                  </div>
                  {seen === v.id && (
                    <div className="inlineNote">
                      {v.id === v.focus ? by[v.focus].detail : (v.detail ?? v.note)}
                      <button
                        onClick={() => {
                          select(v.id)
                          v.gear ? page('goals') : edit(v.focus)
                        }}
                      >
                        {v.gear ? '调整目标配装' : v.pickup ? '调整圣杯补给' : '在规划网调整'}
                        <ArrowRight />
                      </button>
                    </div>
                  )}
                  {j.deadlines.has(v.id) && (
                    <button
                      className="riskline"
                      onClick={() => {
                        select(v.id)
                        edit(v.id)
                      }}
                    >
                      <TriangleAlert />
                      本步有 {j.deadlines.get(v.id)!.length} 项分支截止
                      <ChevronRight />
                    </button>
                  )}
                </React.Fragment>
              ))}
            </section>
          ))}
          {stage < phases.length - 1 && (
            <button className="nextPhase" onClick={() => jump(stage + 1)}>
              下一阶段 · {phases[stage + 1]}
              <ArrowRight />
            </button>
          )}
        </div>
      </div>
      <Atlas key={stage} journey={j} current={current} select={select} edit={edit} />
    </main>
  )
}

function Planner(d: Desk) {
  const { p, j, selected: n, look, back, page } = d
  const [open, panel] = useState(true),
    [focusRequest, focus] = useState(0),
    [q, search] = useState('')
  const [branch, setBranch] = useState<{ id: string; pickup?: string } | null>(() =>
    back && d.current.pickup && d.current.focus === n.id ? { id: n.id, pickup: d.current.pickup } : null,
  )
  const branches = branch?.id === n.id
  const toggleBranches = (open: boolean) => setBranch(open ? { id: n.id } : null)
  const tools = useBattleTools(d, toggleBranches)
  const choose = (id: string) => {
    focus((v) => v + 1)
    setBranch(null)
    look(id)
    panel(true)
    search('')
  }
  const commit = (node: Node, next: Plan) => {
    choose(node.id)
    // Confirm collateral removals and any loss of checked actions, not an
    // explicit request to remove a single unchecked node.
    const kept = new Set(project(next).items.map((t) => t.id))
    if (j.items.some((t) => !kept.has(t.id) && (t.id !== node.id || p.checked.includes(t.id))))
      d.preview(next)
    else d.apply(next)
  }
  useEffect(() => {
    const handler = (e: KeyboardEvent) => {
      if (
        document.querySelector('dialog[open]') ||
        (e.target instanceof HTMLInputElement && e.target.type !== 'checkbox') ||
        e.target instanceof HTMLSelectElement
      )
        return
      if (e.key === 'Escape') {
        if (branches) setBranch(null)
        else panel(false)
      }
      if (e.key === '/') {
        e.preventDefault()
        document.querySelector<HTMLInputElement>('.nodeSearch input')?.focus()
      }
    }
    window.addEventListener('keydown', handler)
    return () => window.removeEventListener('keydown', handler)
  }, [branches])
  const exact = (t: Node) => Number(t.name === q.trim() || t.short === q.trim())
  const matches = nodes
    .filter((t) =>
      (
        t.name +
        t.short +
        atlas[t.place].name +
        atlas[regionOf(t)].name +
        (t.site ? t.detail : '') +
        (byId.get(t.id)?.rewards ?? []).join('')
      ).includes(q.trim()),
    )
    .sort((a, b) => exact(b) - exact(a))
  const supplyAdvice = j.items.find((v) => v.id === n.id)?.supplyAdvice
  return (
    <main className={'planner ' + (open ? 'inspecting' : '')}>
      {tools.dialog}
      <div className="work">
        <div className="graphTools">
          {back && (
            <button className="back" onClick={() => page('run')}>
              <CornerUpLeft />
              返回清单
            </button>
          )}
          <div className="nodeSearch">
            <Search />
            <input
              aria-label="查找节点"
              placeholder="查找行动、地区或掉落"
              value={q}
              onKeyDown={(e) => {
                if (e.key === 'Enter' && matches.length) {
                  choose(matches[0].id)
                  e.currentTarget.blur()
                }
                if (e.key === 'Escape') {
                  search('')
                  e.currentTarget.blur()
                }
              }}
              onChange={(e) => search(e.target.value)}
            />
            {q && (
              <>
                <button aria-label="清空搜索" onClick={() => search('')}>
                  <X />
                </button>
                <div className="results">
                  {matches.map((t) => (
                    <button key={t.id} onClick={() => choose(t.id)}>
                      {t.short}
                      <small>{atlas[regionOf(t)].name}</small>
                    </button>
                  ))}
                  {!matches.length && <p>未找到相关节点</p>}
                </div>
              </>
            )}
          </div>
          {j.battles.length > 0 && (
            <button
              className="openTrial"
              onClick={() => {
                search('')
                tools.openOrder()
              }}
            >
              <Swords />
              战斗试排
              {tools.gapCount > 0 && <span>{tools.gapCount} 场有缺口</span>}
            </button>
          )}
        </div>
        <RouteGraph
          p={p}
          j={j}
          selected={n}
          open={open}
          choose={choose}
          commit={commit}
          close={() => panel(false)}
          focusRequest={focusRequest}
        />
        {tools.confirmation && (
          <div className="graphMessage" role="status">
            {tools.confirmation}
          </div>
        )}
      </div>
      {open && (
        <aside className={n.fight ? 'inspector combatPanel' : 'inspector'} aria-label="节点详情">
          <div className="spread inspectTitle">
            <span>
              {branches ? (
                <button title="返回本场准备" aria-label="返回本场准备" onClick={() => setBranch(null)}>
                  <ArrowLeft />
                </button>
              ) : n.fight ? (
                <Swords />
              ) : (
                <Compass />
              )}
              {branches ? '补给支线' : n.fight ? '战前准备' : '探索行动'}
            </span>
            <button aria-label="关闭详情" onClick={() => panel(false)}>
              <X />
            </button>
          </div>
          <div className="details scroll" key={n.id}>
            {!branches && (
              <small>
                {atlas[regionOf(n)].name}　·　
                {j.position(n.id) ? '第 ' + j.position(n.id) + ' 步' + (n.site ? '前' : '') : '未排入'}
              </small>
            )}
            {!branches && <GraphRelations j={j} node={n} choose={choose} />}
            {!n.fight && !branches && <h2>{n.name}</h2>}
            {!branches && <Deadlines key={n.id} {...d} />}
            {!branches && supplyAdvice && <p className="supplyAdvice">{supplyAdvice}</p>}
            {n.fight || branches ? (
              <Battle
                {...d}
                branches={branches}
                tools={tools}
                show={toggleBranches}
                pickup={branch?.pickup}
              />
            ) : (
              <p>{n.detail}</p>
            )}
            {!branches && !j.battles.length && j.position(n.id) > 0 && (
              <button className="primary" onClick={() => setBranch({ id: n.id })}>
                补给支线
                <ArrowRight />
              </button>
            )}
            {!branches && (n.id === 'smithRetort' || n.id === 'regression') && (
              <RegressionCheck key={JSON.stringify(p.workspace.regression)} plan={p} apply={d.apply} />
            )}
            {!branches && <Options {...d} />}
            {!branches && j.items.some((v) => v.id === n.id) && (
              <button
                className="toList"
                onClick={() => {
                  d.select(n.id)
                  page('run')
                }}
              >
                <ListChecks />
                在清单中查看
                <ArrowRight />
              </button>
            )}
          </div>
        </aside>
      )}
    </main>
  )
}
function Deadlines(d: Desk) {
  const list = d.j.deadlines.get(d.selected.id)
  const [error, report] = useState('')
  if (!list?.length) return null
  return (
    <details className="warning">
      <summary>
        <TriangleAlert />
        本步有 {list.length} 项分支截止
      </summary>
      <small>只列出尚未安排的直接截止条件。改线时会检查其他目标和互斥条件。</small>
      {error && <p role="alert">{error}</p>}
      {list.map((k) => (
        <button
          key={k}
          onClick={() => {
            const result = graphChange(d.p, d.j, by[k], 'add')
            if (result.plan) {
              report('')
              applyBranch(d, result.plan)
            } else report(result.reason ?? '当前路线无法合并这条支路')
          }}
        >
          <Plus />
          {by[k].name}
        </button>
      ))}
    </details>
  )
}
function applyBranch(d: Desk, next: Plan) {
  const after = project(next)
  const kept = new Set(after.items.map((v) => v.id))
  if (d.j.items.some((v) => !kept.has(v.id))) d.preview(next)
  else d.apply(next)
}
function Options(d: Desk) {
  const { p, j, selected: n } = d
  const k = n.id as Key
  if (n.site) return null
  const intent = requestOf(p)
  if (listFor(intent, 'exclude').includes(k)) return <small>已排除，右键可恢复</small>
  const used = travelOptions.find((x) => j.idx(x))
  const via = travelOptions.find((x) => !j.idx(x))
  let next: Plan | undefined
  let title = ''
  if (
    used &&
    via &&
    (k === travelGate || travelOptions.some((t) => t === k || (rules[t].needs?.includes(k) && !n.fight)))
  ) {
    const attempt = derive(p, intent, j.seq, p.optional, via)
    if (
      attempt.plan?.order?.includes(via) &&
      !attempt.dropped.length &&
      !attempt.plan.order.includes(used)
    ) {
      next = attempt.plan
      title = '改走' + label(via)
    }
  } else if (!j.position(k) || p.optional.includes(k)) {
    const exists = !!j.position(k)
    title = exists ? '移出这项支路' : '排入这项支路'
    next = graphChange(p, j, n, exists ? 'remove' : 'add').plan
  }
  return next ? (
    <button className="primary" onClick={() => applyBranch(d, next!)}>
      {title}
      <ArrowRight />
    </button>
  ) : null
}
