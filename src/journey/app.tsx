import { quickPlace } from '../planning/arsenal'
import { boardHeight } from '../planning/layout'
import React, { useEffect, useState, useRef, useMemo, useLayoutEffect } from 'react'
import type { Bridge } from '../planning/Workspace'
import { freshStart, keys } from '../games/elden-ring/progress'
import { prepared } from './model'
import { upsert } from './goals'
import journeyCSS from './style.css?inline'
import goalCSS from './goals.css?inline'
import {
  Check,
  Undo2,
  RotateCcw,
  Pencil,
  ScrollText,
  Network,
  ListChecks,
  ArrowRight,
  ArrowLeft,
  ChevronRight,
  MapPin,
  Swords,
  Plus,
  Route,
  Flag,
  CornerUpLeft,
  ZoomIn,
  ZoomOut,
  Search,
  X,
  CheckCheck,
  ChevronDown,
  Compass,
  TriangleAlert,
  Star,
} from 'lucide-react'
import { atlas } from '../games/elden-ring/world'
import { Terrain } from '../art'
import { type Key } from '../games/elden-ring/progress'
import {
  project,
  clean,
  blank,
  nodes,
  hint,
  by,
  optKeys,
  num,
  initial,
  link,
  restore,
  type Visit,
  type Node,
  type Plan,
  type Journey,
} from './model'
import Atlas from './Atlas'
import GoalEditor from './GoalEditor'
import { achieved, derive, requestOf, listFor, validIntent, type Editor } from './goals'
import { label } from '../planning/model'
import { book } from '../planning/ledger'
import Battle, { useBattleTools } from './Battle'

type Page = 'goals' | 'plan' | 'run'
type Session = {
  plan: Plan
  page: Page
  selected: string
  anchor: string
  back: boolean
  returnTo?: string
  draft?: Editor
}
const tabs = [
  ['goals', '周目目标', '目标', Flag],
  ['plan', '路线规划', '规划', Network],
  ['run', '执行清单', '清单', ListChecks],
] as const
const key = 'gp.journey.1'
const defaults: Session = { plan: initial, page: 'run', anchor: 'grace', selected: 'grace', back: false }
function destination(state: Session): Session {
  const [h, k] = location.hash.slice(1).split('/')
  if (!tabs.some((t) => t[0] === h)) return state
  const next = { ...state, page: h as Page, back: false, returnTo: undefined }
  if (h === 'plan' && k && Object.hasOwn(by, k)) next.selected = k
  if (h === 'run' && k && project(state.plan).items.some((v) => v.id === k)) next.anchor = k
  return next
}
function initialState() {
  let state: Session = /^#(plan|run)\//.test(location.hash)
    ? defaults
    : { ...defaults, plan: blank(), page: 'goals' }
  try {
    const v = JSON.parse(localStorage.getItem(key) || 'null')
    if (
      v &&
      typeof v.plan?.name === 'string' &&
      Array.isArray(v.plan.checked) &&
      tabs.some((t) => t[0] === v.page) &&
      Object.hasOwn(by, v.selected)
    ) {
      state = {
        ...v,
        plan: restore(v.plan),
        draft:
          v.draft &&
          typeof v.draft.name === 'string' &&
          typeof v.draft.text === 'string' &&
          validIntent(v.draft.intent)
            ? v.draft
            : undefined,
      }
    }
  } catch {}
  return destination(state)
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
export default function JourneyApp({ workspace }: { workspace: (bridge: Bridge) => React.ReactNode }) {
  const [advanced, work] = useState(false)
  const [s, set] = useState(initialState),
    [undo, stack] = useState<Session[]>([]),
    [saved, status] = useState(true)
  const [editing, rename] = useState(false)
  const [change, preview] = useState<Plan>()
  const modal = useRef<HTMLDialogElement>(null)
  const p = s.plan,
    j = useMemo(() => project(p), [p])
  const current =
    j.items.find((v) => v.id === s.anchor) ?? j.items.find((v) => v.id === s.selected) ?? j.items[0]
  const setPage = (page: Page) => {
    // A removed visit may have been restored by undo or re-selection during editing.
    set((v) => ({
      ...v,
      page,
      back: false,
      returnTo: undefined,
      anchor:
        page === 'run' && v.returnTo && j.items.some((item) => item.id === v.returnTo)
          ? v.returnTo
          : v.anchor,
    }))
  }
  const apply = (next: Plan, fromGoals = false) => {
    const plan = clean(next)
    stack((u) => [...u.slice(-49), { ...s, draft: fromGoals ? undefined : s.draft }])
    const projected = project(plan)
    const remains = (id: string) => projected.items.some((t) => t.id === id)
    const index = j.items.indexOf(current)
    const anchor =
      fromGoals && s.draft?.fresh
        ? projected.items[0].id
        : current && remains(current.id)
          ? current.id
          : (j.items.slice(index).find((v) => remains(v.id))?.id ?? projected.items[0]?.id ?? 'grace')
    set((v) => ({
      ...v,
      plan,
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
                : (projected.seq[0] ?? 'left'),
          }
        : {}),
    }))
  }
  const desk: Desk = {
    p,
    j,
    current,
    selected: by[s.selected],
    back: s.back,
    apply,
    page: setPage,
    edit: (id) => set((v) => ({ ...v, selected: id, page: 'plan', back: true, returnTo: v.anchor })),
    select: (id) => set((v) => ({ ...v, anchor: id, returnTo: undefined })),
    look: (id) => set((v) => ({ ...v, selected: id })),
    preview,
  }
  useEffect(() => {
    if (location.hash)
      try {
        history.replaceState(null, '', location.href.split('#')[0])
      } catch {}
    try {
      localStorage.setItem(key, JSON.stringify(s))
      status(true)
    } catch {
      status(false)
    }
  }, [s])
  useEffect(() => {
    if (change) modal.current?.showModal()
    else modal.current?.close()
  }, [change])
  useEffect(() => {
    const go = () => set((v) => destination(v))
    if (advanced) return
    window.addEventListener('hashchange', go)
    return () => window.removeEventListener('hashchange', go)
  }, [advanced])
  const updateName = (str: string) => {
    const name = str.trim()
    if (name && s.page === 'goals' && s.draft) set({ ...s, draft: { ...s.draft, name } })
    else if (name && name !== p.name) apply({ ...p, name })
    rename(false)
  }
  const sample = () => {
    if (
      (!j.seq.length && !s.draft) ||
      confirm('载入月隐与菈妮示例？会替换本机当前周目，刷新前可以撤销。')
    ) {
      stack([...undo.slice(-49), s])
      set({ ...defaults, page: s.page })
    }
  }
  if (advanced)
    return workspace({
      initial: { d: j.v.d, stars: p.workspace.stars, name: p.name },
      finish: (snapshot) => {
        if (snapshot) {
          const { d, stars } = snapshot
          if (keys.some((k) => d.base[k] !== freshStart[k]))
            return '实玩或中途开局请存到「我的方案」。周目清单仅支持从零开局。'
          if (d.blade) return '周目清单暂不支持蛇神弯刀偏好，请保存在「我的方案」。'
          const old = requestOf(p)
          const keep = old.targets.filter(
            (t) => t.mode === 'wish' && !d.excluded?.includes(t.key) && !d.goals.includes(t.key),
          )
          let intent: import('./goals').Intent = {
            ...old,
            outfit: (d as import('../planning/arsenal').Session).outfit,
            avoid: d.avoid,
            targets: keep,
          }
          for (const k of d.goals) intent = upsert(intent, k, 'must')
          for (const k of d.excluded ?? []) intent = upsert(intent, k, 'exclude')
          const next = prepared(
            { ...p, intent, order: j.seq, optional: p.optional.filter((k) => d.route.includes(k)) },
            d,
          )
          next.workspace.stars = stars
          if (d.route.includes('lift') || d.route.includes('cliff')) {
            next.cliff = d.route.includes('cliff')
            if (next.cliff !== j.seq.includes('cliff')) next.via = next.cliff ? 'cliff' : 'lift'
          }
          if (!d.route.length || !d.goals.length) return '请先选定目标并排入路线。'
          try {
            project(next)
          } catch {
            return '请先补齐必达目标和路线前置，或将草稿保存到「我的方案」。'
          }
          apply(next)
          set((v) => ({
            ...v,
            page: 'plan',
            back: false,
            returnTo: undefined,
            selected: d.route.includes(v.selected as Key) ? v.selected : d.route[0],
          }))
        }
        try {
          history.replaceState(null, '', location.href.split('#')[0])
        } catch {}
        work(false)
      },
    })
  const diff = change ? project(change) : null
  const topName = s.page === 'goals' && s.draft ? s.draft.name || '新周目' : p.name
  return (
    <div className="shell">
      <style>{journeyCSS + goalCSS}</style>
      <header>
        <div className="brand">
          <Compass />
          <div className="identity">
            <small>交界地手札</small>
            {editing ? (
              <input
                aria-label="计划名称"
                maxLength={26}
                autoFocus
                defaultValue={topName}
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
                title="修改计划名称"
                aria-label="修改计划名称"
                onClick={() => rename(true)}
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
              aria-current={s.page === id ? 'page' : undefined}
              onClick={() => setPage(id)}
            >
              <Icon />
              <span>{label}</span>
              <b>{short}</b>
            </button>
          ))}
        </nav>
        <div className="actions">
          <small role="status" className={saved ? 'good' : 'warn'}>
            {saved ? (
              <>
                <CheckCheck />
                已存本机
              </>
            ) : (
              '仅本页有效'
            )}
          </small>
          <button
            title="撤销"
            aria-label="撤销"
            disabled={!undo.length}
            onClick={() => {
              const last = undo.at(-1)!
              set({
                ...last,
                anchor: project(last.plan).items.some((x) => x.id === s.anchor) ? s.anchor : last.anchor,
                selected: last.page === 'goals' ? last.selected : s.selected,
                page: last.plan.order?.length === 0 ? 'goals' : s.page,
                back: s.back,
                returnTo: s.returnTo,
              })
              stack(undo.slice(0, -1))
            }}
          >
            <Undo2 />
          </button>
          <button
            title="完整工作台 · 方案库与实玩记录"
            aria-label="完整工作台"
            onClick={() => work(true)}
          >
            <Route />
            <span className="workspaceText">工作台</span>
          </button>
          <button title="恢复示例" aria-label="恢复示例" onClick={sample}>
            <RotateCcw />
          </button>
        </div>
      </header>
      {s.page === 'goals' ? (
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
            <h2>开局配装</h2>
            <p>没有需要推进的主线步骤。按地点查看装备来源。</p>
            <button className="primary" onClick={() => setPage('run')}>
              查看执行清单
              <ArrowRight />
            </button>
          </main>
        )
      ) : (
        <Run {...desk} />
      )}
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
            {diff.idx('charm') > 0 && diff.idx('delivered') > 0 && !j.idx('charm') && (
              <p>
                在第 {diff.idx('charm')} 步拿护符，第 {diff.idx('delivered')} 步再交刀。
              </p>
            )}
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
          勾选仅记录本次进度
          <br />
          不影响正式方案或游戏存档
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
                      aria-label={'勾选' + v.label}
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
                  {v.id === 'delivered' && !j.idx('charm') && !j.v.excluded('charm') && (
                    <button
                      className="riskline"
                      onClick={() => {
                        select(v.id)
                        edit('delivered')
                      }}
                    >
                      <TriangleAlert />
                      交刀后将错过魔力对蝎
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
    [zoom, scale] = useState(1),
    [q, search] = useState('')
  const [branch, setBranch] = useState<{ id: string; pickup?: string } | null>(() =>
    back && d.current.pickup && d.current.focus === n.id ? { id: n.id, pickup: d.current.pickup } : null,
  )
  const branches = branch?.id === n.id
  const toggleBranches = (open: boolean) => setBranch(open ? { id: n.id } : null)
  const tools = useBattleTools(d, toggleBranches)
  const field = useRef<HTMLDivElement>(null)
  const drag = useRef<{ x: number; y: number } | undefined>(undefined)
  const choose = (id: string) => {
    setBranch(null)
    look(id)
    panel(true)
    search('')
  }
  // Only the card itself edits the route. Search, links and right-click inspect it.
  const activate = (t: Node) => {
    choose(t.id)
    if (j.position(t.id)) return
    if (t.site) {
      const sheet = quickPlace(j.v, t.id)
      if (sheet) tools.desk.apply(sheet, '已加入战斗')
      return
    }
    const k = t.id as Key
    if (j.v.excluded(k) || (!p.intent && !optKeys.includes(k))) return
    if (j.position('altus') && ['cliff', 'killed', 'left', 'right', 'lift'].includes(k)) return
    const next = sideChange(p, j, k)
    if (!next) return
    applyBranch(d, next)
  }
  useLayoutEffect(() => {
    const el = field.current
    if (!el) return
    const center = () => {
      if (!open) return
      const w = el.clientWidth,
        h = el.clientHeight
      el.scrollLeft = Math.max(0, n.x * zoom - Math.min(w, 1190 * zoom) / 2)
      el.scrollTop = Math.max(0, n.y * zoom + 54 - h * 0.44)
    }
    center()
    const ob = new ResizeObserver(center)
    ob.observe(el)
    return () => ob.disconnect()
  }, [n.id, open, zoom])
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
  const battleByNode = new Map(j.battles.map((b) => [b.source?.id ?? b.id, b]))
  const focusedHost = open ? battleByNode.get(n.id)?.host : undefined
  const sources = j.battles.filter((b) => b.host === focusedHost && b.source)
  const hot = (k: string) =>
    open && (k === n.id || n.parents.includes(k) || by[k].parents.includes(n.id))
  const edges = nodes
    .flatMap((t) =>
      t.parents.map((k) => ({
        k,
        t,
        priority: open && (t.id === n.id || k === n.id) ? 2 : j.position(t.id) && j.position(k) ? 1 : 0,
      })),
    )
    .sort((a, b) => a.priority - b.priority)
  const exact = (t: Node) => Number(t.name === q.trim() || t.short === q.trim())
  const matches = nodes
    .filter((t) =>
      (t.name + t.short + atlas[t.place].name + (t.site ? t.detail : '')).includes(q.trim()),
    )
    .sort((a, b) => exact(b) - exact(a))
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
                      <small>{atlas[t.place].name}</small>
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
        <div
          ref={field}
          className="field scroll"
          onPointerDown={(e) => {
            if (
              e.pointerType === 'mouse' &&
              e.button === 0 &&
              !(e.target as HTMLElement).closest('button')
            ) {
              const el = e.currentTarget
              el.setPointerCapture(e.pointerId)
              drag.current = { x: e.clientX + el.scrollLeft, y: e.clientY + el.scrollTop }
            }
          }}
          onPointerMove={(e) => {
            if (drag.current)
              e.currentTarget.scrollTo(drag.current.x - e.clientX, drag.current.y - e.clientY)
          }}
          onLostPointerCapture={() => (drag.current = undefined)}
        >
          <div
            style={{ width: 1190 * zoom, height: boardHeight * zoom, overflow: 'clip', margin: 'auto' }}
          >
            <div className="graph" style={{ height: boardHeight, transform: 'scale(' + zoom + ')' }}>
              <Terrain />
              <svg className="edges" viewBox={'0 0 1190 ' + boardHeight} aria-hidden>
                {['idle', 'path', 'hot'].map((c) => (
                  <marker
                    id={c}
                    key={c}
                    markerWidth="8"
                    markerHeight="8"
                    refX="6"
                    refY="3"
                    orient="auto"
                  >
                    <path d="M0 0L6 3L0 6Z" className={c} />
                  </marker>
                ))}
                {edges.map(({ t, k, priority }) => {
                  const style = ['idle', 'path', 'hot'][priority]
                  return (
                    <path
                      key={k + t.id}
                      data-edge={k + '-' + t.id}
                      d={link(k, t.site ? { id: t.id } : (t.id as Key))}
                      className={style}
                      markerEnd={'url(#' + style + ')'}
                    />
                  )
                })}
              </svg>
              {nodes.map((t) => {
                const i = j.position(t.id),
                  sel = open && t.id === n.id
                const battle = battleByNode.get(t.id)
                const related = battle && battle.host === focusedHost && sources.length > 0
                const sourceOrder =
                  battle?.source && related && sources.length > 1
                    ? ' · ' + (sources.indexOf(battle) + 1) + '/' + sources.length
                    : ''
                const gap =
                  battle?.issues.length ||
                  (!t.site && j.battles.some((b) => b.host === t.id && b.issues.length))
                const arms = battle?.slots.filter((w) => w.chosen) ?? []
                const summary = gap
                  ? '战前有缺口'
                  : arms.length > 1
                    ? arms.length + ' 把武器'
                    : arms.length
                      ? '进场 +' + arms[0].actual
                      : battle?.planned
                        ? '人物与物品'
                        : ''
                return (
                  <button
                    key={t.id}
                    data-node={t.id}
                    data-supply={battle?.source ? battle.host : undefined}
                    style={{ top: t.y, left: t.x }}
                    onClick={() => activate(t)}
                    onContextMenu={(e) => {
                      e.preventDefault()
                      choose(t.id)
                    }}
                    title={(i ? '查看详情' : '左键排入可用支路，右键查看') + ' · ' + t.detail}
                    aria-pressed={sel}
                    className={
                      'node ' +
                      (i ? 'on ' : '') +
                      (t.site ? 'site ' : '') +
                      (related ? 'associated' : hot(t.id) ? 'near' : '')
                    }
                  >
                    <span>
                      {p.workspace.stars.includes(t.id as Key) ? (
                        <Star fill="currentColor" />
                      ) : t.fight ? (
                        <Swords />
                      ) : (
                        <MapPin />
                      )}
                      {t.short}
                    </span>
                    <small className={gap ? 'gap' : undefined}>
                      {battle?.source
                        ? (gap ? '⚠ ' : '') + by[battle.host].short + '前' + sourceOrder
                        : summary
                          ? '第 ' + i + ' 步 · ' + summary
                          : i
                            ? (t.id === 'festival' || t.id === 'altus' ? '解锁 · ' : '') +
                              '第 ' +
                              i +
                              ' 步'
                            : t.site
                              ? p.workspace.rack.preference.excluded.includes(t.id)
                                ? '已排除'
                                : p.workspace.rack.pins[t.id]
                                  ? '安排需调整'
                                  : hint(t)
                              : j.v.excluded(t.id as Key)
                                ? '已排除'
                                : '未排入'}
                    </small>
                  </button>
                )
              })}
            </div>
          </div>
        </div>
        <div className="control">
          <button aria-label="缩小" onClick={() => scale((z) => Math.max(0.5, z - 0.1))}>
            <ZoomOut />
          </button>
          <button aria-label="恢复比例" onClick={() => scale(1)}>
            {Math.round(zoom * 100)}%
          </button>
          <button aria-label="放大" onClick={() => scale((z) => Math.min(1.4, z + 0.1))}>
            <ZoomIn />
          </button>
        </div>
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
                {atlas[n.place].name}　·　
                {j.position(n.id) ? '第 ' + j.position(n.id) + ' 步' + (n.site ? '前' : '') : '未排入'}
              </small>
            )}
            {!n.fight && !branches && <h2>{n.short}</h2>}
            {n.fight || branches ? (
              <Battle
                {...d}
                branches={branches}
                tools={tools}
                show={toggleBranches}
                pickup={branch?.pickup}
              />
            ) : (
              <Explore {...d} choose={choose} />
            )}
            {!branches && !j.battles.length && j.position(n.id) > 0 && (
              <button className="primary" onClick={() => setBranch({ id: n.id })}>
                补给支线
                <ArrowRight />
              </button>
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
function Explore(d: Desk & { choose: (k: string) => void }) {
  const { selected: n, p, j, choose } = d
  const charm = n.id === 'delivered' && !j.idx('charm') ? sideChange(p, j, 'charm') : undefined
  return (
    <>
      <p>{n.detail}</p>
      {charm && (
        <div className="warning">
          <span>
            <TriangleAlert />
            交刀后会错过魔力对蝎
          </span>
          <button className="primary" onClick={() => applyBranch(d, charm)}>
            交刀前补拿护符
          </button>
        </div>
      )}
      {n.id === 'delivered' && !!j.idx('charm') && (
        <div className="tip good">
          <Check />第 {j.idx('charm')} 步已安排领取护符
        </div>
      )}
      {n.parents.length > 0 && (
        <>
          <h3>{['festival', 'altus'].includes(n.id) ? '任选一个入口' : '行动前置'}</h3>
          {n.parents.map((k) => (
            <button key={k} className="parent" onClick={() => choose(k)}>
              {j.position(k) ? <Check /> : <Route />}
              {by[k].short}
              <ChevronRight />
            </button>
          ))}
        </>
      )}
    </>
  )
}
function sideChange(p: Plan, j: Journey, k: Key) {
  const exists = j.position(k) > 0
  const manual = exists
    ? p.optional.filter((t) => t !== k && (!['scheme', 'amber'].includes(k) || t !== 'charm'))
    : [...p.optional, k]
  if (!p.intent) return { ...p, optional: manual }
  const next = derive(p, p.intent, j.seq, manual)
  if (!next.plan || next.dropped.length || achieved(next.plan.order!, k) === exists) return
  return next.plan
}
function applyBranch(d: Desk, next: Plan) {
  const after = project(next)
  const kept = new Set(after.items.map((v) => v.id))
  if (d.j.items.some((v) => !kept.has(v.id))) d.preview(next)
  else d.apply(next)
}
function Options(d: Desk) {
  const { p, j, selected: n } = d
  const id = n.id,
    k = n.id as Key
  if (n.site) return null
  let next: Plan | undefined,
    title = ''
  if (listFor(requestOf(p), 'exclude').includes(k)) return <small>周目目标中已排除</small>
  if (['altus', 'cliff', 'killed', 'left', 'right', 'lift'].includes(id) && j.position('altus')) {
    const via = p.cliff ? 'lift' : 'cliff'
    const attempt = derive(p, requestOf(p), j.seq, p.optional, via)
    if (attempt.plan?.order?.includes(via) && !attempt.plan.order.includes(p.cliff ? 'cliff' : 'lift')) {
      next = attempt.plan
      title = p.cliff ? '改走升降机' : '改走古遗迹断崖'
    }
  } else if (id === 'grace' && p.optional.includes('intel')) {
    title = '改用高原赐福开启祭典'
    next = sideChange(p, j, 'intel')
  } else if (optKeys.includes(k) || (p.intent && (!j.position(k) || p.optional.includes(k)))) {
    title = j.position(k) ? '移出这项支路' : '排入这项支路'
    next = sideChange(p, j, k)
  }
  return next ? (
    <button className="primary" onClick={() => applyBranch(d, next!)}>
      {title}
      <ArrowRight />
    </button>
  ) : null
}
