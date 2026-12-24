import { sourceNodes, SourceNode } from './SourceNode'
import { enemy } from './supplyReplay'
import { book } from './ledger'
import { DraftList } from './DraftList'
import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react'
import { createRoot } from 'react-dom/client'
import {
  ArrowLeft,
  ArrowRight,
  Check,
  ChevronDown,
  ChevronRight,
  Compass,
  Flag,
  ListOrdered,
  Plus,
  RotateCcw,
  Search,
  Star,
  Swords,
  Undo2,
  X,
} from 'lucide-react'
import { engine } from '../../../src/games/elden-ring/progress'
import { setup, needs } from './arsenal'
import { check, keys, label, steps, toggle, unique, type Key, type Sheet } from '../model'
import { type Desk } from '../net/logic'
import { Node } from '../net/Node'
import { Combat, Branches } from './Combat'
import { Trial } from './BattleTrial'
import { Mesh } from './Mesh'
import { initial, inspectPlan, scenes as samples, preset, validMinima, minimum } from './plan'
import { magicExample } from './readiness'
import { Stones } from './Weapons'
import { detour, battles } from './trial'
const scenes = {
  ...samples,
  gargoyles: '双英雄石像鬼',
  magic: '红狼与法杖',
  arsenal: '三武器分配',
  roots: '石像鬼与深根',
}
type Scene = keyof typeof scenes
function sceneStart(scene: Scene) {
  if (scene === 'magic') return setup(magicExample(initial('gear')), scene)
  if (scene === 'arsenal') return setup(initial('gear'), scene)
  if (scene !== 'gargoyles' && scene !== 'roots') return setup(initial(scene), scene)
  const route = detour(minimum(initial('many'), 'wolf', 21))
  if (!route.next) throw Error(route.error)
  return setup(route.next, scene)
}
import '../net/style.css'
import './style.css'
import './revision.css'
import './docked.css'
import './readiness.css'
import './arsenal.css'

type Panel = 'source' | 'menu' | 'route' | 'node' | 'find' | 'sources'
const panelNames = {
  menu: '周目与示例',
  source: '取材战 · 战前能力',

  route: '路线草稿',
  node: '节点详情',
  find: '查找节点',
  sources: '战前准备',
}
function fromHash(): Scene {
  const name = location.hash.slice(1) || document.documentElement.dataset.scene || 'many'
  return Object.hasOwn(scenes, name) ? (name as Scene) : 'many'
}
function Workspace({ scene }: { scene: Scene }) {
  const base = useMemo(() => inspectPlan(sceneStart(scene)), [scene])
  const [stack, push] = useState<{ d: Sheet; stars: Key[] }[]>([])
  const { d, stars } = stack.at(-1) ?? { d: base.d, stars: preset }
  const v = useMemo(() => inspectPlan(d), [d])
  const [trial, setTrial] = useState<{ d: Sheet; source?: string } | undefined>(
    scene === 'gargoyles' || scene === 'magic'
      ? { d: base.d, source: scene === 'gargoyles' ? 'roots' : undefined }
      : undefined,
  )
  const startTrial = (d?: Sheet, source?: string) => setTrial(d ? { d, source } : undefined)
  const [targets, toggleTargets] = useState(false)
  const [expanded, expand] = useState(false)
  const gearStart =
    scene === 'arsenal' || (scene === 'gear' && document.documentElement.dataset.scene === 'gear')
  const [panel, open] = useState<Panel | undefined>(
    scene === 'roots' ? 'source' : gearStart ? 'node' : undefined,
  )
  const [source, setSource] = useState('roots')
  const inspectSource = (id: string) => {
    setSource(id)
    open('source')
  }
  const [selected, choose] = useState<Key>(
    gearStart ? 'morgott' : scene === 'gargoyles' || scene === 'magic' ? 'wolf' : 'radahn',
  )
  const [move, go] = useState<{ k: Key } | null>(gearStart ? { k: 'morgott' } : null)
  const [message, say] = useState('')
  const [query, setQuery] = useState('')
  const sidebar = useRef<HTMLElement>(null)
  const dismiss = () => open(undefined)
  const select = (k: Key) => {
    choose(k)
    go({ k })
    open('node')
  }
  const undo = () => {
    if (!stack.length) return
    const prev = stack.at(-2)?.d ?? base.d
    if (panel === 'sources' && !prev.route.includes(selected)) open('node')
    push(stack.slice(0, -1))
    say('已撤销上次改动')
  }
  const reset = () => {
    push([])
    toggleTargets(false)
    expand(false)
    dismiss()
    go(null)
    say('已恢复原草稿')
  }
  useLayoutEffect(() => {
    sidebar.current?.scrollTo(0, 0)
    setQuery('')
  }, [selected, panel, source])
  useEffect(() => {
    if (!message) return
    const t = setTimeout(() => say(''), 2500)
    return () => clearTimeout(t)
  }, [message])
  const back = () => {
    if (panel === 'sources') open('node')
    else if (panel) dismiss()
    else toggleTargets(false)
  }
  useEffect(() => {
    if (trial) return
    const handle = (e: KeyboardEvent) => {
      if (e.key === 'Escape') back()
      if ((e.target as HTMLElement)?.matches('input,select')) return
      if ((e.ctrlKey || e.metaKey) && e.key === 'z') {
        e.preventDefault()
        undo()
      }
      if (e.key === '/') {
        e.preventDefault()
        open('find')
      }
    }
    window.addEventListener('keydown', handle)
    return () => window.removeEventListener('keydown', handle)
  })
  const apply = (next: Sheet, msg: string) => {
    const fail = check(next)
    if (fail || (next.prep && !validMinima(next.prep))) {
      say(fail?.message ?? '当前配置无法回放')
      return false
    }
    if (
      panel === 'node' &&
      v.losses(selected)?.keep === next.route.length &&
      next.route.length < d.route.length
    )
      open('route')
    push([...stack, { d: next, stars }])
    say(msg)
    return true
  }
  const append = (k?: Key) => {
    const result = v.propose(k)
    if (result.warning || !result.plan.length) {
      say(result.warning || '所选目标已覆盖')
      return
    }
    if (
      apply(
        { ...d, route: [...d.route, ...result.plan] },
        '新增 ' +
          result.plan.length +
          ' 步 · ' +
          result.plan.slice(0, 3).map(label).join(' → ') +
          (result.plan.length > 3 ? ' …' : ''),
      )
    ) {
      if (panel !== 'route') dismiss()
      if (!k) toggleTargets(false)
      go({ k: k ?? result.plan[0] })
    }
  }
  const exclude = (k: Key) => {
    if (engine.value(d.base, k) === true) {
      say('实玩已完成，不能在草稿中排除')
      return
    }
    const edited = v.exclude(k)
    const n = d.route.length - edited.route.length
    if (
      apply(edited, (v.excluded(k) ? '解除排除' : '排除') + label(k) + (n ? ' · 移出 ' + n + ' 步' : ''))
    )
      dismiss()
  }
  const desk: Desk = {
    v,
    base,
    selected,
    mode: 'C',
    apply,
    select,
    locate: select,
    edit: (prep, msg) => apply({ ...d, prep }, msg),
  }
  const boss = steps[selected].boss
  const featured = stars.includes(selected)
  const goalCount = v.goals.length
  const covered = goalCount - v.pending.length
  const goals = v.goals.filter(v.done)
  const fixed = keys.filter((k) => engine.value(d.base, k) === true)
  const auto = v.pending.length > 0 && (
    <button className="primary auto" onClick={() => append()}>
      自动续排
      <ArrowRight />
    </button>
  )
  const item = (k: Key) => (
    <div className="goalItem" key={k}>
      <button className="jump" onClick={() => select(k)}>
        {v.done(k) ? <Check /> : <Flag />}
        {label(k)}
        <small>{v.note(k)}</small>
        <ChevronRight />
      </button>
      {d.goals.includes(k) && !d.prep?.checks.some((c) => c.boss === k) && !needs(d).includes(k) ? (
        <button
          aria-label={'移除目标' + label(k)}
          onClick={() =>
            apply({ ...d, goals: d.goals.filter((g) => g !== k) }, '已取消追踪，保留已排行动')
          }
        >
          <X />
        </button>
      ) : (
        <small>装备</small>
      )}
    </div>
  )
  const togglePanel = (p: Panel) => open(panel === p ? undefined : p)
  const starText = featured ? '取消重点战斗' : '标为重点战斗'
  const mark = () => {
    push([...stack, { d, stars: toggle(stars, selected) }])
    say((featured ? '已取消重点 · ' : '已标为重点 · ') + label(selected))
  }
  const late = panel === 'sources'
  const combat = panel === 'node' && boss
  const info = panel === 'node' || late
  const pop = panel === 'menu' || panel === 'find'
  return (
    <>
      {trial && (
        <Trial
          desk={desk}
          seed={trial.d}
          magic={scene === 'magic' && trial.d === base.d}
          firstSource={trial.source}
          cancel={() => startTrial(undefined)}
          commit={(next) => {
            if (apply(next, '已采用试排，整组更改可撤销')) {
              startTrial(undefined)
              dismiss()
            }
          }}
        />
      )}
      <main className="fusion" inert={!!trial} aria-hidden={!!trial}>
        <header>
          <button
            className="home"
            aria-expanded={panel === 'menu'}
            aria-label="周目菜单"
            onClick={() => togglePanel('menu')}
          >
            <Compass />
            <b>{scenes[scene]}</b>
            <span className="compactName">周目</span>
            <ChevronDown />
          </button>
          <button
            className="target"
            aria-expanded={targets}
            aria-label="周目目标"
            onClick={() => {
              toggleTargets(!targets)
              expand(false)
            }}
          >
            <Flag />
            {goalCount > 0 && <em>目标</em>}
            {goalCount ? (
              <>
                <b>
                  {covered}/{goalCount}
                </b>
                {v.pending.length > 0 && <span className="brief">{label(v.pending[0])}</span>}
                <span>
                  {v.pending.length
                    ? '待完成 · ' +
                      label(v.pending[0]) +
                      (v.pending.length > 1 ? ' 等 ' + v.pending.length + ' 项' : '')
                    : '目标已覆盖'}
                </span>
              </>
            ) : (
              '选择目标'
            )}
            <ChevronDown />
          </button>
          <div className="actions">
            <button
              aria-expanded={panel === 'route'}
              aria-label={'草稿 ' + d.route.length + ' 步'}
              onClick={() => togglePanel('route')}
            >
              <ListOrdered />
              <em>草稿</em>
              {d.route.length} 步<ChevronDown />
            </button>
            <button disabled={!stack.length} title="撤销" aria-label="撤销" onClick={undo}>
              <Undo2 />
            </button>
          </div>
        </header>
        {targets && (
          <section className="goalStrip" aria-label="周目目标栏">
            <div className="goalTools">
              <b>周目目标</b>
              <label className="choose">
                <Plus />
                <select
                  aria-label="添加目标"
                  value=""
                  onChange={(e) => {
                    const k = e.target.value as Key
                    if (!v.losses(k))
                      apply({ ...d, goals: unique([...d.goals, k]) }, '已追踪' + label(k))
                    select(k)
                  }}
                >
                  <option disabled value="">
                    添加目标
                  </option>
                  {keys
                    .filter((k) => !v.goals.includes(k))
                    .map((k) => (
                      <option key={k} value={k}>
                        {label(k)}
                      </option>
                    ))}
                </select>
              </label>

              {!!goals.length && (
                <button className="covered" aria-expanded={expanded} onClick={() => expand(!expanded)}>
                  {expanded ? '收起' : '已覆盖'} {goals.length}
                  <ChevronDown />
                </button>
              )}
              {panel !== 'route' && auto}
              <button aria-label="收起目标栏" onClick={() => toggleTargets(false)}>
                <X />
              </button>
            </div>
            <div className="goalRows">
              {v.pending.map(item)}
              {expanded && goals.map(item)}
            </div>
          </section>
        )}
        <div
          className={
            'workspace ' +
            (pop ? 'popover pop-' + panel : panel === 'route' ? 'dockedRoute' : panel ? 'hasPanel' : '')
          }
        >
          <Mesh
            desk={desk}
            active={!!info}
            source={panel === 'source' ? source : undefined}
            inspectSource={inspectSource}
            stars={stars}
            move={move}
            search={() => togglePanel('find')}
            exclude={exclude}
            activate={(k) => (v.ready(k) ? append(k) : select(k))}
          />
          {panel && (
            <>
              {panel !== 'route' && <button className="scrim" aria-label="返回画布" onClick={dismiss} />}
              <aside ref={sidebar} aria-label={panelNames[panel]}>
                <div className="panelTop">
                  {late && (
                    <button onClick={back} aria-label="返回战斗">
                      <ArrowLeft />
                    </button>
                  )}
                  {combat ? (
                    <span>
                      <Swords />
                      {v.note(selected)} · 战前能力
                    </span>
                  ) : (
                    panelNames[panel]
                  )}
                  {combat && (
                    <button
                      className="star"
                      onClick={mark}
                      aria-label={starText}
                      title={starText}
                      aria-pressed={featured}
                    >
                      <Star fill={featured ? 'currentColor' : 'none'} />
                    </button>
                  )}
                  <button aria-label="关闭" onClick={dismiss}>
                    <X />
                  </button>
                </div>
                <div className="content">
                  {panel === 'source' && (
                    <SourceNode key={source} desk={desk} id={source} trial={startTrial} />
                  )}
                  {panel === 'menu' && (
                    <>
                      <h2>切换周目示例</h2>
                      <p>
                        点绿色节点直接加入，点信息图标查看详情。金色双剑标出重点战斗。虚框是可选的取材战，点开可安排顺序。箭头表示路线前置。右键排除，拖动空白处平移。
                      </p>
                      <div className="examples">
                        {(Object.keys(scenes) as Scene[]).map((k) => (
                          <button
                            key={k}
                            className="jump"
                            disabled={k === scene}
                            onClick={() => {
                              location.hash = k
                            }}
                          >
                            {scenes[k]}
                            {k === scene ? <Check /> : <ChevronRight />}
                          </button>
                        ))}
                      </div>
                      <button className="jump" onClick={reset}>
                        <RotateCcw />
                        恢复原草稿
                      </button>
                      <p>
                        <small>
                          离线体验版 ·
                          仅本次有效。刷新或换示例会重置，正式存档不受影响。数值按本体首周目估算。月隐与暗月、红狼与法杖、三武器示例使用手填
                          55 级起点。打刀与自定义武器按起点持有。
                        </small>
                      </p>
                    </>
                  )}
                  {panel === 'route' && (
                    <>
                      <div className="spread">
                        <h2>草稿 · {d.route.length} 步</h2>
                        {auto}
                      </div>
                      <small>
                        实玩起点 · {fixed.length ? fixed.map(label).join('、') : '尚未开始'}
                        。试排只影响草稿。
                      </small>
                      {battles(d).length ? (
                        <button className="trialLink" onClick={() => startTrial(d)}>
                          <Swords />
                          试排战斗顺序
                          <ChevronRight />
                        </button>
                      ) : null}
                      {d.excluded?.length ? (
                        <details>
                          <summary>排除的 {d.excluded.length} 个节点</summary>
                          {d.excluded.map((k) => (
                            <button className="jump" key={k} onClick={() => exclude(k)}>
                              解除排除 · {label(k)}
                            </button>
                          ))}
                        </details>
                      ) : null}
                      <button className="jump" onClick={reset}>
                        <RotateCcw />
                        恢复原草稿
                      </button>
                      {book(v).invalid.map((id) => (
                        <button key={id} className="jump bad" onClick={() => inspectSource(id)}>
                          {enemy[id]}的前置或顺序需调整
                        </button>
                      ))}
                      <DraftList desk={desk} stars={stars} />
                      {!d.route.length && <p>点绿色行动排入第一步，也可以从任意目标开始补齐。</p>}
                    </>
                  )}
                  {panel === 'find' && (
                    <>
                      <label className="look">
                        <Search />
                        <input
                          autoFocus
                          placeholder="输入节点名"
                          aria-label="搜索节点"
                          value={query}
                          onChange={(e) => setQuery(e.target.value)}
                        />
                      </label>
                      {sourceNodes
                        .filter(
                          (s) =>
                            query.trim() && (s.name + enemy[s.id] + s.detail).includes(query.trim()),
                        )
                        .map((s) => (
                          <button key={s.id} className="jump" onClick={() => inspectSource(s.id)}>
                            {enemy[s.id]}
                            <small>取材战</small>
                            <ChevronRight />
                          </button>
                        ))}
                      {keys
                        .filter((k) => (steps[k].name + label(k)).includes(query.trim()))
                        .map((k) => (
                          <button key={k} className="jump" onClick={() => select(k)}>
                            {label(k)}
                            <small>{v.note(k)}</small>
                            <ChevronRight />
                          </button>
                        ))}
                    </>
                  )}
                  {panel === 'node' &&
                    (boss ? (
                      <Combat
                        key={selected}
                        desk={desk}
                        append={append}
                        exclude={exclude}
                        trial={startTrial}

                        branches={() => open('sources')}
                      />
                    ) : (
                      <Node
                        renderForge={
                          selected === 'lakeRot' || selected === 'sword'
                            ? () => <Stones desk={desk} />
                            : undefined
                        }
                        key={selected}
                        desk={desk}
                        append={append}
                        exclude={exclude}
                      />
                    ))}
                  {panel === 'sources' && <Branches desk={desk} trial={startTrial} />}
                </div>
              </aside>
            </>
          )}
        </div>
        <div role="status" className="toast">
          {message}
        </div>
      </main>
    </>
  )
}
function App() {
  const [scene, setScene] = useState(fromHash)
  useEffect(() => {
    const change = () => setScene(fromHash())
    window.addEventListener('hashchange', change)
    return () => window.removeEventListener('hashchange', change)
  }, [])
  return <Workspace key={scene} scene={scene} />
}
createRoot(document.getElementById('root')!).render(<App />)
