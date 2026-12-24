import { useRef, useState, useEffect, useMemo, type ReactNode } from 'react'
import { createRoot } from 'react-dom/client'
import {
  ArrowRight,
  Check,
  ChevronRight,
  CircleHelp,
  Compass,
  Flag,
  Hammer,
  ListOrdered,
  Network,
  RotateCcw,
  Undo2,
  X,
} from 'lucide-react'
import { engine } from '../../../src/games/elden-ring/progress'
import { validPrep } from '../../../src/games/elden-ring/preparation'
import { validBuild } from '../../../src/games/elden-ring/build'
import { check, label, steps, keys, unique, type Key, type Sheet } from '../model'
import { variants, scenes, seed, review, type Scene, type Mode, type Desk } from './logic'
import { Progress } from './Progress'
import { Mesh } from './Mesh'
import { Node } from './Node'
import { Equipment } from './Gear'
import { Scale, Alternatives } from './Experiments'
import './style.css'

type Panel = 'node' | 'equipment' | 'route' | 'help'
const names = { node: '节点详情', equipment: '装备计划', route: '路线草稿', help: '体验说明' }
const entry = document.documentElement.dataset.start!
const hash = location.hash.slice(1)
const initial: Scene = Object.hasOwn(scenes, hash) && hash !== 'live' ? (hash as Scene) : 'supply'
const startMode = Object.hasOwn(variants, entry) ? (entry as Mode) : 'C'
const compact = () => matchMedia('(max-width: 960px)').matches
const defaultNode: Record<Scene, Key> = {
  fresh: 'altus',
  run: 'grace',
  supply: 'radahn',
  gear: 'morgott',
  live: 'altus',
}
function Modal({ name, close, children }: { name: Panel; close: () => void; children: ReactNode }) {
  const ref = useRef<HTMLDialogElement>(null)
  useEffect(() => {
    const el = ref.current!
    el.showModal()
    return () => el.close()
  }, [])
  return (
    <dialog
      ref={ref}
      aria-label={names[name]}
      onCancel={close}
      onClick={(e) => {
        if (e.target === ref.current) close()
      }}
    >
      <article>
        <div className="spread title">
          <b>{names[name]}</b>
          <button aria-label="关闭" onClick={close}>
            <X />
          </button>
        </div>
        <div className="inside">{children}</div>
      </article>
    </dialog>
  )
}
function Help() {
  return (
    <>
      <h2>用同一条路线试四种操作</h2>
      <p>
        从「剑刃戟两战」开始。试试不打桂奥尔，留意谁提前出场，两场进场余额差多少。再把红狼目标改成
        +21，检查缺口，撤销。
      </p>
      {[
        'C · 节点侧栏|在全网点碎星或红狼，直接在旁边改强化和来源。',
        'D · 补给支线|点图右侧的桂奥尔，观察坠星兽移动到哪场战斗。',
        'E · 强化刻度|在刻度上悬停看预测，点选目标。灰格表示不符合两场的先后要求。',
        'F · 路线对照|选要排除的来源，对比两种候选走法。采用后才会动草稿。',
      ].map((t) => (
        <p key={t}>
          <b>{t.split('|')[0]}</b>
          <br />
          {t.split('|')[1]}
        </p>
      ))}
      <p>
        在「从零开始」添加亚坛，点左符节，再点大升降机补齐。已就绪的绿色节点直接加入，右键排除，点信息图标仅看详情。
      </p>
      <p>在「38 步周目」点布莱泽调查，回到冲突前，自动续排，再恢复原草稿。</p>
      <p>
        在「月隐与暗月」点腐败湖，停补第 7 档失色石，观察蒙葛特前的变化。四种界面共用这套双武器检查。
      </p>
      <p>
        进度依赖保留目标、前置和实玩记录。带入全网只复制当前快照。切换 C–F
        会保留草稿，改换场景或刷新将重置。未写入正式应用，数值为首周目估算，版本待实测。
      </p>
    </>
  )
}
function Workspace({ scene, mode, live }: { scene: Scene; mode: Mode; live?: Sheet }) {
  const base = useMemo(() => review(seed(scene, live)), [scene, live])
  const [stack, push] = useState<Sheet[]>([])
  const d = stack.at(-1) ?? base.d
  const v = useMemo(() => review(d), [d])
  const [selected, choose] = useState<Key>(defaultNode[scene])
  const [panel, open] = useState<Panel>()
  const [move, go] = useState<{ k: Key } | null>(null)
  const [message, say] = useState('')
  const side = mode === 'C' || !!v.build
  const [collapsed, collapse] = useState(false)
  const sidebar = useRef<HTMLElement>(null)
  const dismiss = () => open(undefined)
  useEffect(() => {
    go(null)
    dismiss()
    collapse(false)
  }, [mode])
  useEffect(() => {
    sidebar.current?.scrollTo(0, 0)
  }, [selected])
  const apply = (next: Sheet, msg: string) => {
    const problem = check(next)
    if (
      problem ||
      (next.prep && next.build) ||
      (next.prep && !validPrep(next.prep)) ||
      (next.build && !validBuild(next.build))
    ) {
      say(problem?.message ?? '配置或战前顺序无效')
      dismiss()
      return
    }
    push([...stack, next])
    say(msg)
  }
  const select = (k: Key) => {
    choose(k)
    collapse(false)
    open(!side || compact() ? 'node' : undefined)
  }
  const locate = (k: Key) => {
    go({ k })
    select(k)
  }
  const append = (k?: Key) => {
    const r = v.propose(k)
    if (r.warning || !r.plan.length) {
      say(r.warning || '所选目标已覆盖')
      dismiss()
      return
    }
    apply(
      { ...d, route: [...d.route, ...r.plan] },
      '新增 ' +
        r.plan.length +
        ' 步 · ' +
        r.plan.slice(0, 3).map(label).join(' → ') +
        (r.plan.length > 3 ? ' …' : ''),
    )
    dismiss()
    if (k) choose(k)
  }
  const exclude = (k: Key) => {
    if (engine.value(d.base, k) === true) {
      say('起点已完成，不能在草稿中排除')
      return
    }
    const edited = v.exclude(k)
    const count = d.route.length - edited.route.length
    apply(
      edited,
      (v.excluded(k) ? '恢复' : '排除') + label(k) + (count ? ' · 移出 ' + count + ' 步' : ''),
    )
    dismiss()
  }
  const desk: Desk = {
    v,
    base,
    mode,
    selected,
    select,
    locate,
    apply,
    edit: (prep, msg) => apply({ ...d, prep }, msg),
  }
  const action = (k: Key) => {
    if (v.ready(k)) {
      append(k)
      return
    }
    select(k)
  }
  const inspect = <Node key={selected} desk={desk} append={append} exclude={exclude} />
  const loss =
    v.lost.find((x) => v.goals.includes(x.goal)) ?? (!v.supply && !v.build ? v.lost[0] : undefined)
  const auto = v.pending.length > 0
  const getGoal = (k: Key) => {
    if (!v.losses(k)) apply({ ...d, goals: unique([...d.goals, k]) }, '追踪' + label(k))
    locate(k)
  }
  const problem = v.supply?.first
  const active = !!stack.length
  const undo = () => {
    push(stack.slice(0, -1))
    say('已撤销上次改动')
  }
  const reset = () => {
    push([])
    choose(defaultNode[scene])
    go(null)
    say('已恢复场景初始草稿')
  }
  return (
    <div className={'desk mode' + mode}>
      <div className="toolbar">
        <div className="targets">
          <b>
            <Flag />
            {v.goals.length - v.pending.length}/{v.goals.length} 已覆盖
          </b>
          {v.goals.map((k) => (
            <button key={k} className={v.done(k) ? 'covered' : ''} onClick={() => locate(k)}>
              {v.done(k) && <Check />}
              {label(k)}
            </button>
          ))}
          <select value="" aria-label="添加目标" onChange={(e) => getGoal(e.target.value as Key)}>
            <option value="" disabled>
              ＋ 添加目标
            </option>
            {keys
              .filter((k) => !v.goals.includes(k))
              .map((k) => (
                <option key={k} value={k}>
                  {steps[k].name}
                </option>
              ))}
          </select>
        </div>
        <div className="tools">
          <button onClick={() => open('equipment')}>
            <Hammer />
            {d.prep ? '剑刃戟' : d.build ? '双武器' : '装备计划'}
          </button>
          <button onClick={() => open('route')}>
            <ListOrdered />
            草稿 {d.route.length} 步
          </button>
          <button disabled={!active} onClick={undo}>
            <Undo2 />
            撤销
          </button>
          <button disabled={!active} aria-label="恢复原草稿" title="恢复原草稿" onClick={reset}>
            <RotateCcw />
            <span>恢复原草稿</span>
          </button>
          {auto && (
            <button className="primary" onClick={() => append()}>
              自动续排
              <ArrowRight />
            </button>
          )}
        </div>
      </div>
      <div className="notice">
        {problem ? (
          <button className="bad" onClick={() => locate(problem.boss)}>
            {label(problem.boss)}前 · {problem.issues[0]} <ChevronRight />
          </button>
        ) : v.supply?.pending.length ? (
          <button onClick={() => open('equipment')}>
            {v.supply.warnings.join('、')}
            <ChevronRight />
          </button>
        ) : v.build ? (
          <button
            className={v.build.fulfilled ? 'good' : 'bad'}
            onClick={() => locate(d.build!.campaign!.boss!)}
          >
            {label(d.build!.campaign!.boss!)}前 ·{' '}
            {v.build.fulfilled
              ? '双武器可用'
              : v.build.battle.main?.reasons[0] || v.build.sideIssue || '条件未齐'}
            <ChevronRight />
          </button>
        ) : loss ? (
          <button onClick={() => locate(loss.goal)}>
            {v.goals.includes(loss.goal) ? '目标冲突' : '可选分支'} · {label(loss.goal)}已错过，查冲突{' '}
            <ChevronRight />
          </button>
        ) : v.supply ? (
          <span className="good">
            两场达标 ·{' '}
            {mode === 'D'
              ? '点补给节点排除或恢复'
              : mode === 'C'
                ? '点战斗查看战前配置'
                : '进场余额不含本场奖励'}
          </span>
        ) : (
          <span>
            {!v.goals.length
              ? '可直接点绿色节点选路，或添加目标。'
              : v.next.length
                ? '可先做 ' + v.next.slice(0, 3).map(label).join('、')
                : '点节点查看前置与其他入口。'}
          </span>
        )}
        <span role="status">{message || '临时草稿 · 不更改实玩'}</span>
      </div>
      {!!v.supply && mode === 'E' && <Scale desk={desk} />}
      {!!v.supply && mode === 'F' && <Alternatives desk={desk} />}
      <div className={'split ' + (side && !collapsed ? 'withSide' : '')}>
        <Mesh
          desk={desk}
          activate={action}
          move={move}
          exclude={exclude}
          details={() => select(selected)}
        />
        {side && !collapsed && (
          <aside ref={sidebar}>
            <button className="close" aria-label="收起侧栏" onClick={() => collapse(true)}>
              <X />
            </button>
            {inspect}
          </aside>
        )}
      </div>
      {panel && (
        <Modal key={panel === 'node' ? panel + selected : panel} name={panel} close={dismiss}>
          {panel === 'node' && (
            <>
              {inspect}
              {active && (
                <button className="other" onClick={undo}>
                  <Undo2 />
                  撤销上次改动
                </button>
              )}
            </>
          )}
          {panel === 'equipment' && <Equipment desk={desk} close={dismiss} />}
          {panel === 'route' && (
            <>
              <p>{d.route.length} 步 · 选择一步定位，详情中可从这里回退或排除。</p>
              {d.excluded?.map((k) => (
                <button key={k} className="bad" onClick={() => exclude(k)}>
                  解除排除 · {label(k)}
                </button>
              ))}
              {d.route.map((k, i) => (
                <button className="jump" key={k} onClick={() => locate(k)}>
                  <b>{i + 1}</b>
                  {steps[k].name}
                  <ChevronRight />
                </button>
              ))}
            </>
          )}
        </Modal>
      )}
    </div>
  )
}

function App() {
  const [mode, switchMode] = useState<Mode>(startMode)
  const [scene, load] = useState<Scene>(initial)
  const [live, snapshot] = useState<Sheet>()
  const [progress, show] = useState(hash === 'progress' || (!hash && entry === 'progress'))
  const [help, open] = useState(false)
  useEffect(() => {
    const change = () => {
      const target = location.hash.slice(1)
      if (target === 'progress') show(true)
      else if (Object.hasOwn(scenes, target) && target !== 'live') {
        load(target as Scene)
        show(false)
      }
    }
    window.addEventListener('hashchange', change)
    return () => window.removeEventListener('hashchange', change)
  }, [])
  useEffect(() => {
    window.scrollTo(0, 0)
  }, [progress, scene, mode])
  return (
    <>
      <header>
        <div className="brand">
          <Compass />
          交界地手札
        </div>
        <nav>
          <button aria-pressed={progress} onClick={() => show(true)}>
            进度依赖
          </button>
          <button aria-pressed={!progress} onClick={() => show(false)}>
            <Network />
            周目规划网
          </button>
        </nav>
        {!progress && (
          <div className="switcher">
            {(Object.keys(variants) as Mode[]).map((m) => (
              <button aria-pressed={m === mode} key={m} onClick={() => switchMode(m)}>
                {m} {variants[m]}
              </button>
            ))}
          </div>
        )}
        <div className="case">
          {!progress && (
            <select
              aria-label="切换场景"
              value={scene}
              title="切换会重置草稿"
              onChange={(e) => load(e.target.value as Scene)}
            >
              {(Object.keys(scenes) as Scene[])
                .filter((s) => s !== 'live' || !!live)
                .map((s) => (
                  <option key={s} value={s}>
                    {scenes[s]}
                  </option>
                ))}
            </select>
          )}
          <button aria-label="体验说明" title="体验说明" onClick={() => open(true)}>
            <CircleHelp />
          </button>
        </div>
      </header>
      <div hidden={!progress}>
        <Progress
          begin={(d) => {
            snapshot(d)
            load('live')
            show(false)
          }}
        />
      </div>
      <div hidden={progress}>
        <Workspace key={scene} scene={scene} mode={mode} live={live} />
      </div>
      {help && (
        <Modal name="help" close={() => open(false)}>
          <Help />
        </Modal>
      )}
    </>
  )
}
createRoot(document.getElementById('root')!).render(<App />)
