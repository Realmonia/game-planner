import { useRef, useState, type ReactNode } from 'react'
import {
  Check,
  ChevronDown,
  ExternalLink,
  Flag,
  GitBranch,
  MapPin,
  Plus,
  Route,
  Swords,
  Undo2,
  X,
  TriangleAlert,
  Compass,
  ScrollText,
} from 'lucide-react'
import { Terrain, Mark } from './art'
import { LossNotice } from './LossNotice'
import { recoveryPoint } from './games/elden-ring/conflicts.ts'
import { atlas, sources, type Id } from './games/elden-ring/world.ts'
import {
  steps,
  rules,
  engine,
  keys,
  presets,
  snapshot,
  type Key,
  type Analysis,
  type RecordState,
} from './games/elden-ring/progress.ts'
import type { Status } from './core/progression.ts'

export const labels: Record<Status, string> = {
  done: '已完成',
  ready: '可执行',
  later: '可推进',
  restricted: '受限制',
  lost: '已错过',
  unknown: '待确认',
}
type Props = {
  simple?: boolean
  inspectOnOpen?: boolean
  openPlanner: () => void
  facts: RecordState
  history: RecordState[]
  recover: (keep: number) => void
  commit: (s: RecordState, reset?: boolean) => void
  undo?: () => void
  analysis: Analysis
  goals: Key[]
  setGoals: (g: Key[]) => void
  focus: Key
  inspect: (k: Key) => void
  avoid: boolean
  setAvoid: (b: boolean) => void
  blade: boolean
  setBlade: (b: boolean) => void
  select: (id: Id) => void
  quest: () => void
}
const names = (list: Key[]) => list.map((k) => steps[k].name).join('、')
export function Progress({
  simple,
  inspectOnOpen,
  openPlanner,
  facts,
  history,
  recover,
  commit,
  undo,
  analysis: a,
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
}: Props) {
  const [mode, setMode] = useState<'actions' | 'tree' | 'plan'>(
    simple && !inspectOnOpen ? 'actions' : 'tree',
  )
  const section = useRef<HTMLElement>(null)
  const merged = mode === 'plan'
  const recording = mode === 'actions'
  const [all, showAll] = useState(false)
  const done = goals.filter((k) => a.status(k) === 'done').length
  const candidates = (all ? a.available : a.useful)
    .slice()
    .sort((x, y) => Number(y === a.next) - Number(x === a.next))
  const conflict =
    goals.includes('charm') &&
    facts.charm === false &&
    facts.delivered === false &&
    a.active.includes('delivered')
  const state = (k: Key) => <span className={'badge ' + a.status(k)}>{labels[a.status(k)]}</span>
  const view = (k: Key) => {
    inspect(k)
    setMode('tree')
    if (simple && section.current) {
      section.current.scrollTop = 0
      section.current.scrollIntoView({ block: 'start' })
    }
  }
  function toggle(k: Key) {
    if (goals.includes(k)) {
      const others = goals.filter((g) => g !== k)
      setGoals(others)
      if (k === focus && others.length) inspect(others[0])
    } else {
      setGoals([...goals, k])
      view(k)
    }
  }
  function complete(k: Key) {
    if (!a.available.includes(k)) return
    const effect = a.impact(k, goals)
    const warning = effect.closes.length
      ? '将错过目标「' + names(effect.closes) + '」。'
      : k === 'delivered' && facts.charm !== true
        ? '交刀后无法再领取魔力对蝎。'
        : ''
    if (!warning || window.confirm(warning + '确定已在游戏中完成这一步？')) commit(effect.after)
  }
  function detail(k: Key) {
    const step = steps[k]
    const required = rules[k].before
    return (
      <div className="stepInfo">
        <p>{step.detail}</p>
        {required && facts[k] !== true && (
          <p className="caution">
            需在{names([...required])}之前完成。
            {required.includes('delivered') && facts.delivered === null
              ? '请在支线推演中确认交刀记录。'
              : ''}
          </p>
        )}
        {k === 'joined' &&
          engine.value(facts, 'festival') === true &&
          !facts.radahn &&
          !facts.joined && (
            <p className="caution">按祭典期间菈妮暂时离塔的情况推导。若已加入，请以实玩记录为准。</p>
          )}
        {a.status(k) === 'restricted' && (
          <p className="caution">受「不再打 Boss」限制，允许战斗后可继续。</p>
        )}
        <div>
          <button onClick={() => select(step.place)}>
            <MapPin />
            {atlas[step.place].name}
          </button>
          <button onClick={() => toggle(k)}>
            {goals.includes(k) ? <Check /> : <Plus />}
            {goals.includes(k) ? '取消追踪' : '追踪目标'}
          </button>
          <a href={sources[step.source]} target="_blank" rel="noreferrer">
            资料
            <ExternalLink />
          </a>
        </div>
      </div>
    )
  }
  function node(k: Key, index?: number) {
    const step = steps[k]
    return (
      <details className={'milestone ' + (a.next === k ? 'upNext' : '')} key={k}>
        <summary>
          {index !== undefined ? (
            <b>{String(index + 1).padStart(2, '0')}</b>
          ) : a.status(k) === 'done' ? (
            <Check />
          ) : step.boss ? (
            <Swords />
          ) : (
            <Mark art={atlas[step.place].art} />
          )}
          <span>{step.name}</span>
          {state(k)}
          <ChevronDown />
        </summary>
        {detail(k)}
      </details>
    )
  }
  function tree(k: Key, path: Key[] = []): ReactNode {
    const parents = path.includes(k) || a.status(k) === 'done' ? [] : engine.parents(facts, k)
    return (
      <div key={k} className="branch">
        {node(k)}
        {parents.length > 0 && (
          <>
            <div className="logic">
              {rules[k].oneOf ? '任选其一' : parents.length === 1 ? '前置' : '全部需要'}
            </div>
            <div className={!path.length && parents.length === 2 ? 'fork' : 'branches'}>
              {parents.map((x) => tree(x, [...path, k]))}
            </div>
          </>
        )}
      </div>
    )
  }
  const undoButton = (
    <button className="reset" disabled={!undo} onClick={undo}>
      <Undo2 />
      撤销记录
    </button>
  )
  const bring = (
    <button className="openPlanner" onClick={openPlanner}>
      <GitBranch />
      {simple ? '带入草稿' : '规划网'}
    </button>
  )
  const log = (
    <details className="log">
      <summary>
        已确认 {keys.filter((k) => facts[k] === true).length} 项 · 刷新后重置
        <ChevronDown />
      </summary>
      <p>{names(keys.filter((k) => facts[k] === true)) || '尚无进度'}</p>
    </details>
  )
  const tracking = (
    <>
      <div className="goalsHead">
        {simple ? <strong>追踪目标</strong> : <h1>周目目标</h1>}
        <small>
          {done} / {goals.length} 已完成
        </small>
        <label className="addGoal">
          <Plus />
          添加目标
          <select aria-label="添加目标" value="" onChange={(e) => toggle(e.target.value as Key)}>
            <option value="" disabled>
              选择要追踪的里程碑
            </option>
            {keys
              .filter((k) => !goals.includes(k))
              .map((k) => (
                <option key={k} value={k}>
                  {steps[k].name} · {atlas[steps[k].place].name}
                </option>
              ))}
          </select>
        </label>
      </div>
      <div className="targets">
        {goals.map((k) => (
          <div key={k} className={focus === k && mode === 'tree' ? 'selected' : ''}>
            <button onClick={() => view(k)} aria-label={'查看' + steps[k].name}>
              <Flag />
              {steps[k].name}
              {state(k)}
            </button>
            <button aria-label={'移除' + steps[k].name} onClick={() => toggle(k)}>
              <X />
            </button>
          </div>
        ))}
        {!goals.length && <small>添加一个目标，或从前置关系中追踪节点。</small>}
      </div>
    </>
  )
  const available = (
    <>
      <h3>
        <Route />
        当前可执行<small>{candidates.length} 项</small>
        <button className="reset" onClick={() => showAll(!all)}>
          {all ? '只看目标相关' : '查看全部'}
        </button>
      </h3>
      {!candidates.length && (
        <p className="summary">
          {goals.length && done === goals.length
            ? '已达成全部目标。'
            : '当前没有匹配行动，可调整目标、进度或限制。'}
        </p>
      )}
      <div className={simple ? 'recordActions' : undefined}>
        {candidates.map((k) => {
          const effect = a.impact(k, goals)
          const helps = a.dependencies.filter((d) => d.chain.has(k)).map((d) => d.g)
          const risk = effect.closes.length
            ? '将错过 ' + names(effect.closes)
            : k === 'delivered' && facts.charm !== true
              ? '交刀后将关闭护符窗口'
              : ''
          return (
            <div key={k} className={'candidate ' + (a.next === k ? 'suggested' : '')}>
              <div>
                <button onClick={() => select(steps[k].place)}>
                  <MapPin />
                  {atlas[steps[k].place].name}
                </button>
                {a.next === k && <small>建议下一步</small>}
              </div>
              <h4>
                <button onClick={() => view(k)}>{steps[k].name}</button>
              </h4>
              <details open={simple ? undefined : true}>
                {simple && <summary>行动详情</summary>}
                <p>{steps[k].detail}</p>
                {helps.length > 0 && <p>关联 · {names(helps)}</p>}
                {effect.achieves.length > 0 && <p>达成 · {names(effect.achieves)}</p>}
                {effect.unlocks.length > 0 && <p>解锁 · {names(effect.unlocks)}</p>}
              </details>
              {effect.pauses.length > 0 && (
                <p className="caution">暂缓 · {names(effect.pauses)}，需先击败碎星</p>
              )}
              {risk && <p className="caution">{risk}</p>}
              <button
                className="record"
                aria-label={'记录完成' + steps[k].name}
                onClick={() => complete(k)}
              >
                <Check />
                记录完成
              </button>
            </div>
          )
        })}
      </div>
    </>
  )
  return (
    <>
      <section ref={section} className="progress">
        <Terrain />
        <article>
          {simple ? (
            <>
              <div className="liveTitle">
                <h1>实玩记录</h1>
                {undoButton}
                {bring}
              </div>
              {log}
            </>
          ) : (
            <div className="latin">Journey planner</div>
          )}
          {!simple && tracking}
          <div className="pTabs">
            {simple && (
              <button aria-pressed={recording} onClick={() => setMode('actions')}>
                <Check />
                记录行动
              </button>
            )}
            <button aria-pressed={mode === 'tree'} onClick={() => setMode('tree')}>
              <GitBranch />
              前置关系
            </button>
            <button aria-pressed={merged} onClick={() => setMode('plan')}>
              <Route />
              合并路线{!simple && a.active.length ? ' · ' + a.active.length + ' 步' : ''}
            </button>
            {!simple && bring}
          </div>
          <LossNotice
            actual
            point={recoveryPoint(history, mode !== 'tree' ? goals : [...goals, focus])}
            onRecover={recover}
          />
          <div aria-live="polite" className="notices">
            {goals
              .filter((g) => ['unknown', 'restricted'].includes(a.status(g)))
              .map((g) => (
                <p key={g}>
                  <TriangleAlert />
                  {steps[g].name} ·{' '}
                  {a.status(g) === 'restricted'
                    ? '需要新增 Boss 战，已从试算中排除。'
                    : '请在支线推演中核对实际进度。'}
                </p>
              ))}
            {conflict && (
              <p>
                <TriangleAlert />
                {a.active.includes('charm')
                  ? '已安排先领魔力对蝎，再向菈妮交刀。'
                  : '继续交刀将错过魔力对蝎，请先调整限制。'}
                <button onClick={quest}>顺序推演</button>
              </p>
            )}
            {facts.charm === null && a.active.includes('delivered') && (
              <p>
                <TriangleAlert />
                护符进度未知，交刀前请核对背包。<button onClick={quest}>核对进度</button>
              </p>
            )}
            {a.plan === null && (
              <p>
                <TriangleAlert />
                各目标无法同时满足，请调整目标。
              </p>
            )}
          </div>
          {recording ? (
            available
          ) : merged ? (
            <div className="itinerary">
              <p>
                {a.partial ? '仅列可推进目标。' : ''}
                {a.active.length
                  ? '从当前记录试算，按顺序逐步验证。标签显示此刻的状态，展开可查看地点。'
                  : goals.length && done === goals.length
                    ? '全部目标已完成。'
                    : '暂无可合并的步骤。'}
              </p>
              {a.active.map((k, i) => node(k, i))}
            </div>
          ) : (
            <>
              <div className="treeTitle">
                <span>{goals.includes(focus) ? '追踪中' : '正在查看'}</span>
                <button onClick={() => select(steps[focus].place)}>
                  <MapPin />
                  {atlas[steps[focus].place].name}
                </button>
                {!goals.includes(focus) && (
                  <button onClick={() => toggle(focus)}>
                    <Plus />
                    追踪目标
                  </button>
                )}
              </div>
              <div className="dependency" key={focus}>
                {tree(focus)}
              </div>
              <p className="treeHint">
                从目标向下查看前置，展开节点查看地点与来源。已完成的分支停止追溯。
              </p>
            </>
          )}
        </article>
      </section>
      <aside className="execution" aria-label="实玩记录">
        <div className="pad">
          <h3>
            <Compass />
            {simple ? '进度与偏好' : '实际进度'}
            {!simple && undoButton}
          </h3>
          <select
            aria-label="载入示例进度"
            value=""
            onChange={(e) => commit(snapshot(presets[e.target.value as keyof typeof presets]), true)}
          >
            <option disabled value="">
              载入示例进度…
            </option>
            <option value="empty">Fresh Start · 从零开始</option>
            <option value="lake">湖区 · 左符节，已加入菈妮</option>
            <option value="window">交刀前 · 刀与琥珀星光齐备</option>
          </select>
          {!simple && log}
          <details className="progressPrefs" open={simple ? undefined : true}>
            {simple && <summary>路线偏好</summary>}
            <div className="prefs">
              <label className="option">
                <input type="checkbox" checked={avoid} onChange={(e) => setAvoid(e.target.checked)} />
                不再打 Boss
              </label>
              <label className="option">
                <input type="checkbox" checked={blade} onChange={(e) => setBlade(e.target.checked)} />
                顺路拿蛇神弯刀
              </label>
            </div>
          </details>
          {simple ? tracking : available}
          <button className="related" onClick={quest}>
            <ScrollText />
            核对交刀与护符进度
          </button>
        </div>
      </aside>
    </>
  )
}
