import { useState, useMemo, useEffect, useRef, type ReactNode } from 'react'
import { createRoot } from 'react-dom/client'
import {
  ArrowRight,
  BookOpen,
  Check,
  ChevronRight,
  CircleHelp,
  Compass,
  Flag,
  GitFork,
  Hammer,
  ListOrdered,
  Network as Net,
  Plus,
  RotateCcw,
  Undo2,
  X,
} from 'lucide-react'
import { Panorama, Terrain } from '../../src/art'
import { fmt } from '../../src/games/elden-ring/build'
import {
  journal,
  start,
  inspect,
  label,
  check,
  track,
  steps,
  keys,
  checkpoints,
  kit,
  unique,
  type Scene,
  type Sheet,
  type Key,
  type View,
} from './model'
import { Glyph, LocalGraph, Network, group } from './Graph'
import { Journey } from './Journey'
import { Inspector, type Edit } from './Inspector'
import { Balances } from './Battle'
import './style.css'

const scenes = { fresh: '空白开局', run: '38 步周目', supply: '剑刃戟战前' }
const tasks = {
  fresh: '以亚坛高原为目标。先亲自拿左符节，再从大升降机补齐剩余步骤。也可以改走断崖。',
  run: '四个目标都已覆盖。想改用布莱泽的调查开启祭典？找出最早冲突，试走另一条路，再恢复原草稿。',
  supply: '点开碎星，试着排除桂奥尔。比较两场进雾门前的余额和战斗顺序，最后撤销。',
}
const initial = { fresh: 'altus', run: 'grace', supply: 'radahn' } as const
const titles = { fresh: '从零开始', run: '菈妮与修复法环', supply: '先碎星，后红狼' }
const modals = {
  network: '完整关系网',
  gear: '装备计划',
  steps: '路线草稿',
  help: '体验任务',
  goals: '选择目标',
  trial: '改线预演',
  inspect: '节点详情',
}
type Modal = keyof typeof modals
const sceneFromHash = (): Scene =>
  location.hash === '#run' ? 'run' : location.hash === '#supply' ? 'supply' : 'fresh'
const narrow = () => matchMedia('(max-width: 850px)').matches

function Dialog({ name, close, children }: { name: Modal; close: () => void; children: ReactNode }) {
  const ref = useRef<HTMLDialogElement>(null)
  useEffect(() => {
    const el = ref.current!
    el.showModal()
    return () => el.close()
  }, [])
  return (
    <dialog
      className={name}
      ref={ref}
      aria-label={modals[name]}
      onCancel={close}
      onClick={(e) => {
        if (e.target === ref.current) close()
      }}
    >
      <div>
        <header>
          <h3>{modals[name]}</h3>
          <button aria-label="关闭" onClick={close}>
            <X />
          </button>
        </header>
        <article>{children}</article>
      </div>
    </dialog>
  )
}

function Targets({ v, pick }: { v: View; pick: (k: Key) => void }) {
  const featured: Key[] = ['altus', 'charm', 'sword']
  return (
    <div className="targets">
      {featured.map((k, i) => (
        <button key={k} className="choice" onClick={() => pick(k)}>
          <Glyph k={k} />
          <span>
            {steps[k].name}
            <small>{['两个入口 · 适合第一次选路', '留意交刀时机', '跨区域长线目标'][i]}</small>
          </span>
          {v.d.goals.includes(k) ? <Check /> : <ChevronRight />}
        </button>
      ))}
      <select value="" aria-label="全部目标" onChange={(e) => pick(e.target.value as Key)}>
        <option value="" disabled>
          浏览全部 {keys.length} 个目标
        </option>
        {keys.map((k) => (
          <option key={k} value={k}>
            {steps[k].name}
          </option>
        ))}
      </select>
    </div>
  )
}

function Gear({
  v,
  apply,
  undo,
  changed,
}: {
  v: View
  apply: Edit
  undo: () => void
  changed: boolean
}) {
  const { d, build, supply } = v
  const [to, choose] = useState<'build' | 'prep' | 'none'>()
  return (
    <>
      <p>
        两种配置共用一条路线，同一时间只能启用一种。切换会替换当前装备配置，保留步骤和手选目标，可以撤销。
      </p>
      {(['prep', 'build'] as const).map((id, i) => (
        <button className="choice" key={id} onClick={() => choose(id)} disabled={!!d[id]}>
          <Glyph k={i ? 'sword' : 'radahn'} />
          <span>
            {i ? '双武器与圣杯' : '分场战前准备'}
            <small>
              {i
                ? '主武器与过渡武器共享库存。本例为暗月大剑 +9、月隐 +4，检查蒙葛特战前。'
                : '按战斗核算加点、取材和强化。本例为剑刃戟，碎星 +16、红狼 +20。'}
            </small>
          </span>
          {d[id] ? '当前' : <ChevronRight />}
        </button>
      ))}
      {build && (
        <p>
          {build.summary} · 余 {fmt(build.remaining.runes)} 卢恩
          <br />
          {build.sideName} +{build.sideLevel} · {build.fulfilled ? '已达标' : '战前条件未齐'}
        </p>
      )}
      {supply && (
        <p>
          {supply.ready
            ? '两场战前均达标'
            : [...supply.warnings, ...supply.stages.flatMap((s) => s.issues)].join('、')}
        </p>
      )}
      {!!(supply || build) && (
        <button className="row" onClick={() => choose('none')}>
          停用装备计划
        </button>
      )}
      {to && (
        <div className="risk">
          <p>
            {to === 'none'
              ? '移除当前配置'
              : (build || supply ? '替换为' : '启用') +
                (to === 'build' ? '双武器与圣杯' : '分场战前准备')}
            ？只按原步骤重算，不自动改动行程。
          </p>
          <button
            className="primary"
            onClick={() =>
              apply(
                {
                  ...d,
                  prep: to === 'prep' ? checkpoints : undefined,
                  build: to === 'build' ? kit : undefined,
                },
                '已更新装备计划',
              )
            }
          >
            确认{to === 'none' ? '停用' : '切换'}
          </button>
        </div>
      )}
      {changed && (
        <button className="row" onClick={undo}>
          <Undo2 />
          撤销上次改动
        </button>
      )}
    </>
  )
}

type Trial = { next: Sheet; msg: string; focus?: Key }
function Preview({ v, trial, apply, close }: { v: View; trial: Trial; apply: Edit; close: () => void }) {
  const { next, msg, focus } = trial
  const test = inspect(next)
  const first = v.d.route.findIndex((k, i) => next.route[i] !== k)
  const keep = first < 0 ? v.d.route.length : first
  let same = 0
  while (
    same < Math.min(v.d.route.length, next.route.length) - keep &&
    next.route.at(-1 - same) === v.d.route.at(-1 - same)
  )
    same++
  const changed = next.route.slice(keep, next.route.length - same)
  return (
    <>
      <div className="kicker">尚未写入草稿</div>
      <h2>{msg}</h2>
      {v.supply && test.supply && next.prep !== v.d.prep ? (
        <Balances before={v.supply} after={test.supply} />
      ) : (
        <>
          <p>
            草稿 {v.d.route.length} → {next.route.length} 步 · 目标覆盖{' '}
            {test.goals.length - test.pending.length}/{test.goals.length}
          </p>
          {first >= 0 && (
            <div className="plan">
              第 {keep + 1} 步 · {label(v.d.route[keep])} →{' '}
              {next.route[keep] ? label(next.route[keep]) : '移出后续'}
            </div>
          )}
          {changed.length > 0 && (changed.length > 1 || first < 0) && <p>{track(changed)}</p>}
          {same > 0 && (
            <details>
              <summary>后 {same} 步顺序不变</summary>
              <p>{track(next.route.slice(-same))}</p>
            </details>
          )}
        </>
      )}
      <div className="actions">
        <button onClick={close}>放弃预演</button>
        <button className="primary" onClick={() => apply(next, msg, focus)}>
          采用改动 <ArrowRight />
        </button>
      </div>
    </>
  )
}

function Planner({ scene }: { scene: Scene }) {
  const original = useMemo(() => inspect(start(scene)), [scene])
  const [history, save] = useState<Sheet[]>([])
  const d = history.at(-1) ?? original.d
  const v = useMemo(() => inspect(d), [d])
  const [focus, choose] = useState<Key>(initial[scene])
  const [modal, open] = useState<Modal>()
  const [message, say] = useState('')
  const [trial, stage] = useState<Trial>()
  const dismiss = () => open(undefined)
  const blank = !v.goals.length && !d.route.length
  const changed = !!history.length
  const select = (k: Key) => {
    choose(k)
    open(narrow() || blank ? 'inspect' : undefined)
    say('')
  }
  const apply: Edit = (next, msg, k) => {
    const err = check(next)
    if (err) {
      say(err.message)
      dismiss()
      return
    }
    save([...history, next])
    say(msg)
    open(
      narrow() && v.d.prep && next.prep && next.prep !== v.d.prep && v.supply?.report.has(focus)
        ? 'inspect'
        : undefined,
    )
    if (k) choose(k)
  }
  const tryEdit: Edit = (next, msg, k) => {
    if (!journal || check(next)) return apply(next, msg, k)
    stage({ next, msg, focus: k })
    open('trial')
  }
  const undo = () => {
    save(history.slice(0, -1))
    dismiss()
    say('已撤销上次改动')
  }
  const restore = () => {
    save([])
    choose(initial[scene])
    dismiss()
    say('已恢复原草稿与配置')
  }
  const pick = (k: Key) => {
    if (v.losses(k) || d.goals.includes(k)) {
      select(k)
      return
    }
    apply({ ...d, goals: unique([...d.goals, k]) }, '已追踪' + label(k), k)
  }
  const auto = () => {
    const result = v.propose()
    if (result.warning || !result.plan.length) {
      say(result.warning || '没有需要补入的步骤')
      return
    }
    tryEdit(
      { ...d, route: [...d.route, ...result.plan] },
      '续排 ' + result.plan.length + ' 步',
      v.pending[0],
    )
  }
  const lift =
    v.pending.includes('altus') && (v.done('left') || v.done('right')) && !v.excluded('lift')
      ? v.propose('lift')
      : undefined
  const panel = (
    <Inspector {...{ v, original, k: focus, select, apply, tryEdit, undo, restore, changed }} />
  )
  const completed = v.goals.length - v.pending.length
  const beyond = v.next.filter((k) => !group(v, focus).flat().includes(k))
  const risk = v.lost.find((l) => v.goals.includes(l.goal)) ?? v.lost[0]
  const battle = v.supply?.first
  const headline = blank
    ? '这一趟，想先去哪里？'
    : scene === 'fresh'
      ? label(d.goals[0] ?? v.goals[0] ?? focus)
      : titles[scene]
  const guide = blank
    ? '选一个目标，亲手排第一步。'
    : !v.goals.length
      ? '添加目标，或在全网里选下一步。'
      : v.pending.length
        ? v.next.length
          ? '下一步可选 ' + v.next.slice(0, 3).map(label).join('、') + '。'
          : '点开未完成的目标，检查前置与限制。'
        : v.supply
          ? '查看战斗，试着换一笔卢恩来源。'
          : '目标已覆盖，可以试试另一条路。'
  const controls = (
    <div className="controls">
      <button onClick={() => open('network')}>
        <Net />
        全网
      </button>
      <button onClick={() => open('steps')}>
        <ListOrdered />
        草稿 {d.route.length} 步
      </button>
      <button onClick={() => open('gear')}>
        <Hammer />
        装备{d.build ? ' · 双武器' : d.prep ? ' · 战前' : ''}
      </button>
    </div>
  )
  return (
    <>
      <nav>
        <div className="navInner">
          <div className="brand">
            <Compass />
            交界地手札
          </div>
          <div className="versions">
            <a aria-current={!journal ? 'page' : undefined} href={'A.html#' + scene}>
              A 岔路图
            </a>
            <a aria-current={journal ? 'page' : undefined} href={'B.html#' + scene}>
              B 行程簿
            </a>
          </div>
          <div className="scenes">
            {(Object.keys(scenes) as Scene[]).map((s) => (
              <a key={s} href={'#' + s} aria-current={s === scene ? 'page' : undefined}>
                {scenes[s]}
              </a>
            ))}
          </div>
          <button className="help" aria-label="体验任务" onClick={() => open('help')}>
            <CircleHelp />
            <span>体验任务</span>
          </button>
        </div>
      </nav>
      <main>
        <div className={blank ? 'hero' : 'hero compact'}>
          <Panorama />
          <div className="cover" />
          <div className="heroContent">
            <div className="kicker">
              {journal ? '行程簿　/　按顺序试排' : '岔路图　/　沿关系选路'}　·　{scenes[scene]}
            </div>
            <h1>{headline}</h1>
            <p>{guide}</p>
          </div>
        </div>
        <div className="bar">
          {controls}
          <div className="actions">
            <button disabled={!changed} onClick={undo}>
              <Undo2 />
              撤销
            </button>
            <button disabled={!changed} onClick={restore}>
              <RotateCcw />
              恢复原草稿
            </button>
          </div>
        </div>
        {message && (
          <div className="status" role="status">
            {message}
            <button aria-label="收起提示" onClick={() => say('')}>
              <X />
            </button>
          </div>
        )}
        {blank ? (
          <section className="start">
            <div className="selection">
              <h2>
                <Flag />
                选择目标
              </h2>
              <Targets v={v} pick={pick} />
            </div>
            <div className="intro">
              <Terrain />
              <Glyph k={journal ? 'moon' : 'altus'} />
              <h2>{journal ? '从行程里找岔路' : '从终点倒推入口'}</h2>
              <p>
                {journal
                  ? '先排一步，余下的可以预演。看过前后差异，再决定是否改动草稿。'
                  : '点选相连的地点，看清哪几步必须走，哪里可以绕路。选好后随时能撤销。'}
              </p>
              <button onClick={() => open('network')}>
                <Net />
                先逛逛全网 <ArrowRight />
              </button>
            </div>
          </section>
        ) : (
          <>
            <section className="goals">
              <b>
                <Flag />
                {completed}/{v.goals.length} 已覆盖
              </b>
              {v.goals.map((k) => (
                <button key={k} className={v.done(k) ? 'good' : ''} onClick={() => select(k)}>
                  {v.done(k) && <Check />}
                  {label(k)}
                </button>
              ))}
              <button onClick={() => open('goals')}>
                <Plus />
                添加目标
              </button>
            </section>
            <div className="workspace">
              <section className="work">
                {lift && !lift.warning && lift.plan.length > 0 && (
                  <button className="alert" onClick={() => select('lift')}>
                    <GitFork />
                    沿升降机路线补齐 · {track(lift.plan)}
                    <ChevronRight />
                  </button>
                )}
                {!journal && beyond.length > 0 && (
                  <div className="available">
                    <small>图外可选</small>
                    {beyond.map((k) => (
                      <button key={k} onClick={() => select(k)}>
                        {label(k)}
                        <ChevronRight />
                      </button>
                    ))}
                  </div>
                )}
                {battle ? (
                  <button className="alert" onClick={() => select(battle.boss)}>
                    {label(battle.boss)} · {battle.issues[0]}
                    <ChevronRight />
                  </button>
                ) : v.supply?.ready ? (
                  <button className="alert" onClick={() => select('radahn')}>
                    <GitFork />
                    {d.prep?.excluded.includes('greyoll')
                      ? '桂奥尔已排除 · 查看两场变化'
                      : '两场已达标 · 试试不打桂奥尔'}
                    <ChevronRight />
                  </button>
                ) : risk ? (
                  <button className="alert" onClick={() => select(risk.goal)}>
                    <GitFork />
                    {v.goals.includes(risk.goal) ? '目标冲突' : '可选分支'} · {label(risk.goal)}
                    已错过，查看原因
                    <ChevronRight />
                  </button>
                ) : v.build && !v.build.fulfilled ? (
                  <button className="alert" onClick={() => open('gear')}>
                    装备未齐 · {v.build.summary}
                    <ChevronRight />
                  </button>
                ) : null}
                {journal ? (
                  <Journey {...{ v, focus, select }} />
                ) : (
                  <div className="chart">
                    <Terrain />
                    <div className="chartHead">
                      <h3>
                        <GitFork />
                        局部关系
                      </h3>
                      <small>沿箭头推进 · 点节点查看</small>
                    </div>
                    <LocalGraph {...{ v, focus, select }} />
                    <div className="legend">
                      <span>现在可做</span>
                      <span>已排入</span>
                      <span>当前选中</span>
                    </div>
                  </div>
                )}
                <div className="tools">
                  {v.pending.length > 0 && (
                    <button className="auto" onClick={auto}>
                      {journal ? '预演自动续排' : '自动续排剩余目标'}
                      <ArrowRight />
                    </button>
                  )}
                  {d.excluded?.map((k) => (
                    <button key={k} onClick={() => select(k)}>
                      已排除 · {label(k)}
                    </button>
                  ))}
                  {!journal && (
                    <button onClick={() => open('steps')}>
                      <ListOrdered />
                      查看 {d.route.length} 步草稿
                    </button>
                  )}
                </div>
              </section>
              <aside>{panel}</aside>
            </div>
          </>
        )}
        <footer>
          <BookOpen />
          离线原型 · 仅改临时草稿，切换场景、方案或刷新即重置。数据待实机核验。
        </footer>
      </main>
      {modal && (
        <Dialog key={modal} name={modal} close={dismiss}>
          {modal === 'network' && <Network {...{ v, focus, select }} />}
          {modal === 'inspect' && panel}
          {modal === 'goals' && <Targets v={v} pick={pick} />}
          {modal === 'steps' && (
            <>
              {!d.route.length && <p>还没有排入步骤。</p>}
              {d.route.map((k, i) => (
                <button key={k} className="row" onClick={() => select(k)}>
                  <b>{i + 1}</b>
                  {steps[k].name}
                  <ChevronRight />
                </button>
              ))}
            </>
          )}
          {modal === 'trial' && trial && <Preview {...{ v, trial, apply, close: dismiss }} />}
          {modal === 'gear' && <Gear {...{ v, apply, undo, changed }} />}
          {modal === 'help' && (
            <>
              <p>
                A 直接编辑关系图，B
                在行程里预演改动。切换会重新打开同一场景的初始草稿。试试两种方式，哪种更容易看懂改了什么？
              </p>
              {(Object.keys(tasks) as Scene[]).map((s) => (
                <a className="choice" key={s} href={'#' + s} onClick={dismiss}>
                  <span>
                    {scenes[s]}
                    <small>{tasks[s]}</small>
                  </span>
                  <ChevronRight />
                </a>
              ))}
              <p>
                所有计算来自本地样例。不会读取存档、写入实玩或保存方案。装备只展示两套互斥预设，完整编辑器与文件管理仍在正式应用中。
              </p>
            </>
          )}
        </Dialog>
      )}
    </>
  )
}

function App() {
  const [scene, set] = useState(sceneFromHash)
  useEffect(() => {
    const update = () => {
      set(sceneFromHash())
      window.scrollTo(0, 0)
    }
    window.addEventListener('hashchange', update)
    return () => window.removeEventListener('hashchange', update)
  }, [])
  return <Planner key={scene} scene={scene} />
}
createRoot(document.getElementById('root')!).render(<App />)
