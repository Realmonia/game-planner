import JourneyApp from './journey/app'
import type { Bridge } from './planning/Workspace'
import { useState, useEffect, useRef, useMemo } from 'react'
import { createRoot } from 'react-dom/client'
import {
  ArrowRight,
  ArrowDown,
  ArrowUpDown,
  ChevronRight,
  ChevronDown,
  Check,
  Compass,
  Map as MapIcon,
  BookOpen,
  Search,
  CircleHelp,
  Route,
  LockKeyhole,
  ExternalLink,
  ScrollText,
  X,
  Milestone,
  Info,
  Waypoints,
  Castle,
  Swords,
  TriangleAlert,
  RotateCcw,
  GitBranch,
} from 'lucide-react'
import {
  atlas,
  ids,
  edges,
  layouts,
  relatives,
  sources,
  type Edge,
  type Id,
  type Source,
  type Layer,
} from './games/elden-ring/world.ts'
import { routes, simulate, type Loadout, type Quest } from './games/elden-ring/logic.ts'
import {
  analyze,
  initial,
  freshStart,
  defaults,
  keys,
  steps,
  type Key,
  type RecordState,
  type Analysis,
} from './games/elden-ring/progress.ts'
import { Progress, labels } from './Progress'
import { Planner, type Session } from './Planner'
import { Early } from './Early'
import example from '../examples/altus-ranni-finale.json' with { type: 'json' }
import campaign from '../examples/moonveil-morgott.json' with { type: 'json' }
import glaive from '../examples/glaive-checkpoints.json' with { type: 'json' }
import { defaultBuild } from './games/elden-ring/build.ts'
import { readPlan, loadPlan } from './storage/plans.ts'
import { Mark, Panorama, Terrain } from './art'
import { MapView, type Camera } from './Map'
import { JournalBar, Brand, type JournalPage } from './JournalBar'
import journalStyle from './journal.css?inline'
import { PlanningApp } from './planning/Workspace'
import campaignStyle from './campaign.css?inline'
import siteStyle from './style.css?inline'
import progressStyle from './progress.css?inline'
import classicStyle from './planner.css?inline'
const classic = new URLSearchParams(location.search).has('classic')
const legacyStyles = <style>{siteStyle + progressStyle + classicStyle + campaignStyle}</style>

type Select = (id: Id, layer?: Layer, edge?: string) => void
function Evidence({ refs }: { refs: Source[] }) {
  return (
    <details className="evidence">
      <summary>
        <BookOpen />
        资料来源与覆盖范围
        <ChevronDown />
      </summary>
      <p>本体 · 资料整理，未经指定补丁实测。仅列部分入口及关键条件，未覆盖全部捷径、支线与赐福传送。</p>
      {[...new Set(refs)].map((k) => {
        const url = new URL(sources[k])
        return (
          <a key={k} target="_blank" rel="noreferrer" href={url.href}>
            {url.hostname.replace('www.', '')} ·{' '}
            {url.pathname
              .split('/')
              .filter(Boolean)
              .at(-1)
              ?.replace(/elden-ring-|-walkthrough|\.shtml/g, '')
              .replaceAll('-', ' ')}{' '}
            <ExternalLink />
          </a>
        )
      })}
    </details>
  )
}
function Altus({ f, set, edge }: { f: Loadout; set: (f: Loadout) => void; edge?: string }) {
  const { lift, cliff, pick, missing } = routes(f)
  const box = (key: keyof Loadout, title: string, sub?: string) => (
    <label className="option">
      <input type="checkbox" checked={f[key]} onChange={() => set({ ...f, [key]: !f[key] })} />
      <span>{title}</span>
      {sub && <small>{sub}</small>}
    </label>
  )
  const steps =
    pick === 'lift'
      ? ['高举符节', '乘升降机', '亚坛高原']
      : [
          '谷底秘村',
          ...(f.blade ? ['支路取弯刀'] : []),
          ...(!f.killed ? ['击败马卡尔'] : []),
          '升降梯',
          '亚坛高原',
        ]
  return (
    <>
      <h3>
        <Route />
        湖区入口 <small>2 条候选</small>
      </h3>
      <div className="choices">
        <section
          className={'way ' + (pick === 'lift' ? 'best ' : '') + (edge === 'lift' ? 'inspect' : '')}
        >
          <h4>
            <Castle />
            迪可达斯大升降机{' '}
            <em className={lift ? 'good' : 'bad'}>
              {lift ? <Check /> : <LockKeyhole />}
              {lift ? '可通行' : '缺符节'}
            </em>
          </h4>
          {box('left', '持有左符节', '海德要塞')}
          {box('right', '持有右符节', '法洛斯要塞')}
        </section>
        <section
          className={'way ' + (pick === 'cliff' ? 'best ' : '') + (edge === 'cliff' ? 'inspect' : '')}
        >
          <h4>
            <Swords />
            古遗迹断崖{' '}
            <em className={cliff ? 'good' : 'bad'}>
              {cliff ? <Check /> : <LockKeyhole />}
              {f.killed ? '可通行' : cliff ? '需战斗' : '受限'}
            </em>
          </h4>
          {box('killed', '已击败马卡尔', '熔岩土龙')}
        </section>
      </div>
      <div className="prefs">
        {box('avoid', '不再打 Boss')}
        {box('blade', '顺路拿蛇神弯刀')}
      </div>
      <div role="status" className={'advice ' + (!pick ? 'problem' : '')}>
        <strong>
          <Milestone />
          {pick
            ? '建议走' + (pick === 'lift' ? '大升降机' : '古遗迹断崖')
            : '当前两个入口均受限 · 可补齐符节'}
        </strong>
        {pick ? <p>{steps.join(' → ')}</p> : <p>{missing.join('、')}，或允许挑战马卡尔。</p>}
        {pick === 'lift' && f.blade && <p>升降机不经过弯刀，需另去断崖支路。</p>}
      </div>
    </>
  )
}
function Connection({
  id,
  e,
  select,
  highlight,
}: {
  id: Id
  e: Edge
  select: Select
  highlight?: boolean
}) {
  const other = id === e.from ? e.to : e.from
  return (
    <div className={'connection ' + (highlight ? 'inspect' : '')}>
      <button onClick={() => select(other, undefined, e.id)}>
        <span>{atlas[other].name}</span>
        <small>
          {e.kind} · {e.name}
        </small>
        <ChevronRight />
      </button>
      <p>{e.note}</p>
    </div>
  )
}
function Region({
  id,
  edge,
  select,
  f,
  set,
  quest,
  progress,
  analysis,
  goals,
}: {
  id: Id
  edge?: string
  select: Select
  f: Loadout
  set: (f: Loadout) => void
  quest: () => void
  progress: (k: Key) => void
  analysis: Analysis
  goals: Key[]
}) {
  const node = atlas[id],
    each = relatives(id),
    incoming = each.filter((e) => e.to === id),
    out = each.filter((e) => e.from === id)
  const shelf = useRef<HTMLElement>(null)
  useEffect(() => {
    shelf.current?.scrollTo(0, 0)
  }, [id, edge])
  const group = (list: Edge[], name: string) =>
    list.length > 0 && (
      <div className="group">
        <h3>
          <Waypoints />
          {name}
          <small>{list.length} 条</small>
        </h3>
        {list.map((e) => (
          <Connection key={e.id} e={e} id={id} select={select} highlight={edge === e.id} />
        ))}
      </div>
    )
  return (
    <aside ref={shelf} aria-label="区域详情">
      <div className="banner">
        <Panorama
          tone={
            !layouts.surface[id] || ['lake', 'caria', 'academy', 'snow', 'peak', 'moon'].includes(id)
              ? 'blue'
              : ['caelid', 'dragon', 'red', 'gelmir', 'manor', 'ash'].includes(id)
                ? 'red'
                : 'gold'
          }
        />
        <div className="bannerText">
          <div className="eyebrow">
            {layouts.surface[id] || id === 'moon' ? '地表' : '地下'} <span>/</span> 区域档案
          </div>
          <h1>{node.name}</h1>
          <div className="latin">{node.en}</div>
        </div>
      </div>
      <div className="pad">
        {id === 'altus' ? (
          <Altus f={f} set={set} edge={edge} />
        ) : (
          <p className="summary">{node.summary}</p>
        )}
        {keys
          .filter((k) => steps[k].place === id)
          .sort((a, b) => Number(goals.includes(b)) - Number(goals.includes(a)))
          .map((k) => (
            <button className="related" key={k} onClick={() => progress(k)}>
              <GitBranch />
              {steps[k].name}
              <small>
                {goals.includes(k) ? '目标 · ' : ''}
                {labels[analysis.status(k)]}
              </small>
              <ChevronRight />
            </button>
          ))}
        {['lake', 'caria', 'main', 'nokron', 'moon'].includes(id) && (
          <button className="related" onClick={quest}>
            <ScrollText />
            菈妮与塞尔维斯 · 交刀顺序
            <ChevronRight />
          </button>
        )}
        {id === 'altus' && (
          <button className="related" onClick={() => select('lake')}>
            <MapIcon />
            查看起点 · 湖之利耶尼亚
            <ChevronRight />
          </button>
        )}
        {id !== 'altus' && group(incoming, '从哪里来')}
        {group(out, '可前往')}
        {id === 'red' && (
          <button className="related" onClick={() => select('nokron')}>
            <Milestone />
            击败碎星后 · 诺克隆恩
            <ChevronRight />
          </button>
        )}
        <Evidence key={id} refs={[node.source, ...each.map((e) => e.source)]} />
      </div>
    </aside>
  )
}
function Story({
  select,
  progress,
  actual,
  change,
  first,
  order,
}: {
  select: Select
  progress: (k: Key) => void
  actual: Quest
  change: (q: Quest) => void
  first: boolean
  order: (v: boolean) => void
}) {
  const { status, steps, history } = simulate(actual, first)
  const controls = (k: keyof Quest, title: string) => (
    <label className="fact">
      {title}
      <select
        value={String(actual[k])}
        onChange={(e) => change({ ...actual, [k]: JSON.parse(e.target.value) })}
      >
        <option value="false">未完成</option>
        <option value="true">已完成</option>
        <option value="null">不确定</option>
      </select>
    </label>
  )
  const message = {
    lost: ['本周目已错过', '已实际交刀，无法再通过塞尔维斯取得护符。重排计划不会撤销实际进度。'],
    risk: ['交刀会关闭护符窗口', '先把琥珀星光交给塞尔维斯，取得魔力对蝎后再交刀。'],
    unknown: ['需要确认实际进度', '先核对背包和对话历史。未知状态不会自动当成未完成。'],
    ok: ['没有发现顺序冲突', '这两个目标可以兼顾。后续结局、其他支线和赎罪条件需另行确认。'],
  }[status]
  return (
    <>
      <section className="story">
        <Terrain />
        <article>
          <div className="latin">Ranni · Seluvis</div>
          <h1>交刀之前</h1>
          <p>顺序试算 · 假设两项交付前置均已满足</p>
          <div className="flowtop">
            <Compass />
            三姊妹塔
          </div>
          {steps.map((s, i) => {
            const give = s === 'give',
              ok = history[i]?.allowed
            return (
              <div className="phase" key={s}>
                <ArrowDown />
                <div
                  className={'action ' + (ok === false || (give && status === 'risk') ? 'broken' : '')}
                >
                  <span className="number">0{i + 1}</span>
                  <div>
                    <h3>{give ? '向菈妮交付猎杀指头刀' : '向塞尔维斯交付琥珀星光'}</h3>
                    <p>{give ? '推进菈妮支线' : '领取魔力对蝎'}</p>
                  </div>
                  <small>
                    {ok === false
                      ? '已受阻'
                      : ok === true
                        ? give && status === 'risk'
                          ? '关闭窗口'
                          : '可执行'
                        : ok === null
                          ? '未知'
                          : '待确认'}
                  </small>
                </div>
              </div>
            )
          })}
          {!steps.length && <p>两步均已在实际周目中完成。</p>}
          {steps.length === 2 && (
            <button className="swap" onClick={() => order(!first)}>
              <ArrowUpDown />
              调换两步顺序
            </button>
          )}
          <div role="status" className={'advice ' + (status !== 'ok' ? 'problem' : '')}>
            <strong>
              {status === 'ok' ? <Check /> : <TriangleAlert />}
              {message[0]}
            </strong>
            <p>{message[1]}</p>
          </div>
        </article>
      </section>
      <aside>
        <div className="banner">
          <Panorama tone="blue" />
          <div className="bannerText">
            <div className="eyebrow">湖之利耶尼亚 / 支线</div>
            <h1>三姊妹塔</h1>
            <div className="latin">Three Sisters</div>
          </div>
        </div>
        <div className="pad">
          <h3>
            <ScrollText />
            实际进度
            <button
              className="reset"
              onClick={() => {
                change({ delivered: false, charm: false })
                order(true)
              }}
            >
              <RotateCcw />
              重置
            </button>
          </h3>
          {controls('delivered', '向菈妮交刀')}
          {controls('charm', '领取魔力对蝎')}
          <p className="summary">
            只推演两项交付的顺序。假设未交付的道具已备齐，其余对话前置均满足。拾取刀本身不会关闭窗口。
          </p>
          <button className="related" onClick={() => progress('charm')}>
            <GitBranch />
            {status === 'lost' ? '查看交刀冲突与回退' : '按实际进度查看前置'}
            <ChevronRight />
          </button>
          <h3>
            <MapIcon />
            关联地点
          </h3>
          {(['caria', 'altus', 'nokron', 'main'] as Id[]).map((v, i) => (
            <button className="related" key={v} onClick={() => select(v)}>
              {atlas[v].name}
              <small>{['前往三姊妹塔', '琥珀星光', '猎杀指头刀', '后续区域'][i]}</small>
              <ChevronRight />
            </button>
          ))}
          <Evidence refs={['seluvis', 'charm', 'ranni']} />
        </div>
      </aside>
    </>
  )
}
const sample =
  location.hash === '#supply'
    ? readPlan(JSON.stringify(glaive))
    : location.hash === '#campaign'
      ? readPlan(JSON.stringify(campaign))
      : ['#run', '#build'].includes(location.hash)
        ? readPlan(JSON.stringify(example))
        : null
function App({ bridge }: { bridge?: Bridge }) {
  // Keep undo across preset switches and corrections, but trace only the active timeline.
  const [records, record] = useState<RecordState[][]>([
    [sample || location.hash === '#fresh' || !classic ? freshStart : initial],
  ])
  const history = records[records.length - 1]
  const facts = history[history.length - 1]
  const remember = (next: RecordState[]) => record((prev) => [...prev.slice(-60), next])
  const commit = (s: RecordState, reset = false) => remember(reset ? [s] : [...history.slice(-60), s])
  const actual: Quest = { delivered: facts.delivered, charm: facts.charm }
  const change = (q: Quest) => commit({ ...facts, ...q })
  const [goals, setGoals] = useState<Key[]>(sample?.goals ?? defaults)
  const [focus, inspect] = useState<Key>('altus')
  const [avoid, setAvoid] = useState(false),
    [blade, setBlade] = useState(false)
  const analysis = useMemo(() => analyze(facts, goals, avoid, blade), [facts, goals, avoid, blade])
  const [first, order] = useState(true)
  const [planning, showPlanner] = useState(
    classic
      ? !!sample || ['#plan', '#fresh'].includes(location.hash)
      : !['#map', '#story', '#progress'].includes(location.hash),
  )
  const [draft, setDraft] = useState<Session | undefined>(() =>
    sample
      ? {
          ...loadPlan(sample, freshStart),
          title: sample.name,
          planId: sample.id,
          independent: true,
          ...(location.hash === '#build'
            ? { build: defaultBuild(), title: '暗月大剑 · 修复法环', planId: 'example-dark-moon' }
            : {}),
        }
      : undefined,
  )
  const fresh = () => ({ base: facts, route: [], avoid, blade })
  const [scene, setScene] = useState<'map' | 'story' | 'progress'>(
    location.hash === '#progress' ? 'progress' : location.hash === '#story' ? 'story' : 'map',
  )
  const camera = useRef<Camera | null>(null)
  const [id, setId] = useState<Id>('altus'),
    [layer, setLayer] = useState<Layer>('surface'),
    [edge, setEdge] = useState<string>()
  const f = { left: !!facts.left, right: !!facts.right, killed: !!facts.killed, avoid, blade }
  const set = (next: Loadout) => {
    setAvoid(next.avoid)
    setBlade(next.blade)
    if (next.left !== f.left || next.right !== f.right || next.killed !== f.killed)
      commit({ ...facts, left: next.left, right: next.right, killed: next.killed })
  }
  const [query, search] = useState(''),
    [open, toggle] = useState(false)
  const input = useRef<HTMLInputElement>(null),
    dialog = useRef<HTMLDialogElement>(null)
  useEffect(() => {
    if (planning && !classic) return
    function key(e: KeyboardEvent) {
      if (e.key === '/' && !dialog.current?.open && e.target !== input.current) {
        e.preventDefault()
        input.current?.focus()
      }
      if (e.key === 'Escape') {
        toggle(false)
        input.current?.blur()
      }
    }
    window.addEventListener('keydown', key)
    return () => window.removeEventListener('keydown', key)
  }, [planning])
  const close = () => {
    toggle(false)
    search('')
    input.current?.blur()
  }
  const select: Select = (key, next, e) => {
    setScene('map')
    setId(key)
    setEdge(e)
    const connection = edges.find((x) => x.id === e)
    const onLayer = connection && layouts[layer][connection.from] && layouts[layer][connection.to]
    setLayer(
      next ??
        (connection && !onLayer
          ? layouts.surface[connection.from] && layouts.surface[connection.to]
            ? 'surface'
            : 'underground'
          : layouts[layer][key]
            ? layer
            : layouts.surface[key]
              ? 'surface'
              : 'underground'),
    )
    close()
  }
  const q = query.trim().toLowerCase()
  const matches = (text: string) => text.toLowerCase().includes(q)
  const names = ids.filter((k) => matches(atlas[k].name + ' ' + atlas[k].en))
  const actions = q ? keys.filter((k) => matches(steps[k].name)) : []
  const [inspection, requestDetails] = useState(0)
  const progress = (k: Key) => {
    if (!classic) requestDetails((n) => n + 1)
    inspect(k)
    setScene('progress')
    close()
  }
  const paths = q
    ? edges.filter((e) =>
        matches(
          e.name +
            e.note +
            (e.id === 'cliff' ? '蛇神弯刀马卡尔' : e.id === 'lift' ? '海德要塞法洛斯要塞左右符节' : ''),
        ),
      )
    : []
  const storyMatch =
    q && matches('菈妮 魔力对蝎 交刀 塞尔维斯 琥珀星光 猎杀指头刀 ranni seluvis magic scorpion charm')
  const quest = () => {
    setScene('story')
    close()
  }
  const [liveRequest, bring] = useState(0)
  if (classic && planning)
    return (
      <>
        {legacyStyles}
        <Planner
          {...{
            draft: draft ?? fresh(),
            setDraft,
            goals,
            setGoals,
            fresh,
            back: (key = focus) => {
              showPlanner(false)
              progress(key)
            },
          }}
        />
      </>
    )
  const lookup = (
    <>
      <div
        className="search"
        onBlur={(e) => {
          if (!e.currentTarget.contains(e.relatedTarget)) toggle(false)
        }}
      >
        <Search />
        <input
          aria-label="搜索区域、入口或任务"
          ref={input}
          placeholder="搜索区域、入口或任务"
          value={query}
          onFocus={() => toggle(true)}
          onChange={(e) => {
            search(e.target.value)
            toggle(true)
          }}
          onKeyDown={(e) => {
            if (e.key === 'Enter' && q) {
              if (storyMatch) quest()
              else if (names.length) select(names[0])
              else if (actions.length) progress(actions[0])
              else if (paths.length) select(paths[0].to, undefined, paths[0].id)
            }
          }}
        />
        {query ? (
          <button aria-label="清空" onClick={close}>
            <X />
          </button>
        ) : (
          <kbd>/</kbd>
        )}
        {open && (
          <div className="results">
            {storyMatch && (
              <button onClick={quest}>
                <ScrollText />
                交刀与魔力对蝎<small>支线推演</small>
              </button>
            )}
            {names.map((k) => (
              <button key={k} onClick={() => select(k)}>
                <Mark art={atlas[k].art} />
                {atlas[k].name}
                <small>{layouts.surface[k] || k === 'moon' ? '地表' : '地下'}</small>
              </button>
            ))}
            {actions.map((k) => (
              <button key={k} onClick={() => progress(k)}>
                <GitBranch />
                {steps[k].name}
                <small>{classic ? '进度依赖' : '实玩记录'}</small>
              </button>
            ))}
            {paths.map((e) => (
              <button key={e.id} onClick={() => select(e.to, undefined, e.id)}>
                <ArrowRight />
                {e.name}
                <small>{atlas[e.to].name}</small>
              </button>
            ))}
            {!names.length && !paths.length && !actions.length && !storyMatch && (
              <p>当前样例未收录匹配项</p>
            )}
          </div>
        )}
      </div>
      <button className="help" aria-label="使用说明" onClick={() => dialog.current?.showModal()}>
        <CircleHelp />
      </button>
    </>
  )
  const navigate = (page: JournalPage) => {
    close()
    if (page === 'progress') requestDetails(0)
    showPlanner(page === 'plan')
    if (page !== 'plan') setScene(page)
  }
  return (
    <div className={classic ? undefined : 'journalShell'}>
      {!classic && (
        <>
          <style>{journalStyle}</style>
          <JournalBar current={planning ? 'plan' : scene} navigate={navigate}>
            {!planning && lookup}
          </JournalBar>
          <div className="journalPlanner" hidden={!planning}>
            <PlanningApp
              bridge={bridge}
              liveRequest={liveRequest}
              active={planning}
              live={{ ...fresh(), goals }}
            />
          </div>
        </>
      )}
      {!planning && (
        <>
          {legacyStyles}
          <div className="app" key={scene}>
            {classic && (
              <header className="top">
                <Brand />
                <nav>
                  <button aria-pressed={scene === 'map'} onClick={() => setScene('map')}>
                    <Waypoints />
                    世界关系图
                  </button>
                  <button aria-pressed={scene === 'progress'} onClick={() => progress(focus)}>
                    <GitBranch />
                    进度依赖
                  </button>
                  <button aria-pressed={scene === 'story'} onClick={quest}>
                    <ScrollText />
                    支线推演
                  </button>
                </nav>
                {lookup}
              </header>
            )}
            <main>
              {scene === 'map' ? (
                <>
                  <MapView
                    camera={camera}
                    {...{
                      id,
                      select,
                      layer,
                      edge,
                      facts: f,
                      targets: goals
                        .filter((k) => analysis.status(k) !== 'done')
                        .map((k) => steps[k].place),
                      next: analysis.next && steps[analysis.next].place,
                    }}
                  />
                  <Region {...{ id, edge, select, f, set, quest, progress, analysis, goals }} />
                </>
              ) : scene === 'progress' ? (
                <Progress
                  key={inspection}
                  inspectOnOpen={inspection > 0}
                  {...{
                    simple: !classic,
                    openPlanner: () => {
                      if (!classic) bring((n) => n + 1)
                      if (!draft) setDraft(fresh())
                      showPlanner(true)
                    },
                    facts,
                    history,
                    recover: (keep: number) => remember(history.slice(0, keep + 1)),
                    commit,
                    analysis,
                    goals,
                    setGoals,
                    focus,
                    inspect,
                    avoid,
                    setAvoid,
                    blade,
                    setBlade,
                    select,
                    quest,
                    undo: records.length > 1 ? () => record((prev) => prev.slice(0, -1)) : undefined,
                  }}
                />
              ) : (
                <Story {...{ select, actual, change, first, order, progress }} />
              )}
            </main>
            <dialog ref={dialog}>
              <h3>
                <Info />
                使用说明
                <button aria-label="关闭" onClick={() => dialog.current?.close()}>
                  <X />
                </button>
              </h3>
              <p>
                选择地区查看入口、后续和出处。拖动空白处平移，放大以所选区域为中心。用 /
                搜索中文名、英文地名或已收录的任务。
              </p>
              <p>
                箭头表示常用推进方向，不表示道路只能单向走。虚线代表绕行、传送或剧情转移。只有明确注明单向或不可逆的步骤才有相应限制。
              </p>
              <p>
                本体样例共 {ids.length} 个地点、{edges.length}{' '}
                条连接。两层共用部分锚点。线长没有距离含义。进度规则覆盖亚坛双入口、菈妮支线和满月女王＋碎星的修复法环路线，共{' '}
                {keys.length}{' '}
                个里程碑。数据未按特定补丁实测。规划网可手动保存方案，刷新会重置未保存的内容及实玩记录。
              </p>
              <p>
                {classic ? '进度依赖' : '实玩记录'}
                中可查看前置、合并路线和确认完成。地图和支线推演中的实际进度也会同步。
                {!classic && '切换页面会保留草稿。选择「带入草稿」才会从实玩进度重新规划。'}
              </p>
            </dialog>
          </div>
        </>
      )}
    </div>
  )
}
createRoot(document.getElementById('root')!).render(
  location.hash === '#early' ? (
    <>
      {legacyStyles}
      <Early />
    </>
  ) : !classic && (!location.hash || /^#(goals$|plan\/|run\/)/.test(location.hash)) ? (
    <JourneyApp workspace={(bridge) => <App bridge={bridge} />} />
  ) : (
    <App />
  ),
)
