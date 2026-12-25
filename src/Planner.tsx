import { storyPositions } from './games/elden-ring/story.ts'
import { useState } from 'react'
import { ArrowLeft, GitBranch, Route, Undo2, RotateCcw, Plus, X, Check } from 'lucide-react'
import { Terrain } from './art'
import { PlanTools } from './PlanTools'
import { BuildTools } from './BuildTools'
import { Preparation, StageActions } from './Preparation'
import { prepare } from './games/elden-ring/preparation.ts'
import { simulateBuild } from './games/elden-ring/build.ts'
import { LossNotice } from './LossNotice'
import { recoveryPoint } from './games/elden-ring/conflicts.ts'
import { labels } from './Progress'
import { engine, freshStart, rules, steps, keys, type Key } from './games/elden-ring/progress.ts'
import {
  cancelStep,
  protectedGoals,
  names,
  preview,
  parseTargets,
  type Draft,
  type Comparison,
} from './games/elden-ring/draft.ts'
export type Session = Draft & {
  avoid: boolean
  blade: boolean
  independent?: boolean
  title?: string
  planId?: string
  comparison?: Comparison
}
type Props = {
  draft: Session
  goals: Key[]
  setGoals: (g: Key[]) => void
  setDraft: (d: Session) => void
  fresh: () => Session
  back: (focus?: Key) => void
}
const positions: Record<Key, [number, number, string]> = {
  ...storyPositions,
  left: [88, 0, '左符节'],
  right: [254, 0, '右符节'],
  killed: [420, 0, '马卡尔'],
  loretta: [586, 0, '罗蕾塔'],
  veil: [752, 0, '名刀月隐'],
  academyKey: [918, 0, '学院辉石钥匙'],
  lift: [171, 1, '迪可达斯升降机'],
  cliff: [420, 1, '古遗迹断崖'],
  joined: [586, 1, '加入菈妮'],
  wolf: [918, 1, '拉达冈的红狼'],
  altus: [275, 2, '亚坛高原'],
  scheme: [586, 2, '塞尔维斯的计划'],
  intel: [752, 2, '布莱泽的调查'],
  queen: [918, 2, '满月女王'],
  amber: [124, 3, '琥珀星光'],
  grace: [362, 3, '高原赐福休息'],
  festival: [752, 3, '开启碎星祭典'],
  charm: [124, 4, '魔力对蝎'],
  radahn: [752, 4, '碎星拉塔恩'],
  knife: [250, 5, '猎杀指头刀'],
  mimic: [492, 5, '仿身泪滴'],
  nokron: [752, 5, '进入诺克隆恩'],
  delivered: [250, 6, '向菈妮交刀'],
  doll: [492, 6, '娇小菈妮'],
  lakeRot: [285, 7, '腐败湖'],
  shadow: [654, 7, '灾厄影子'],
  astel: [285, 8, '黑暗弃子'],
  ring: [654, 8, '暗月戒指'],
  moon: [470, 9, '月光祭坛'],
  sword: [710, 9, '暗月大剑'],
  sentinel: [90, 10, '龙装大树守卫'],
  capital: [300, 10, '双卢恩进王城'],
  shade: [500, 10, '葛孚雷幻影'],
  morgott: [700, 10, '恶兆王'],
  rold: [900, 10, '洛德符节'],
  giant: [900, 11, '火焰巨人'],
  forge: [700, 11, '点燃大锅'],
  bolt: [500, 11, '古兰桑克斯雷电'],
  duo: [300, 11, '神皮双人组'],
  maliketh: [90, 11, '黑剑'],
  gideon: [90, 12, '百智爵士'],
  loux: [300, 12, '荷莱·露'],
  beast: [500, 12, '最终战'],
  mend: [700, 12, '修复法环通关'],
}
const center = (row: number) => 46 + row * 94
const detours: Record<string, string> = {
  'scheme-charm': 'M586 262 V325 Q586 422 206 422',
  'grace-festival': 'M436 328 H672',
  'joined-knife': 'M586 168 V181 H500 V370 Q500 391 479 391 H274 Q250 391 250 413 V483',
  'joined-delivered': 'M656 140 H670 V550 Q670 563 657 563 H316 Q250 563 250 574 V577',
  'queen-ring': 'M918 262 V765 Q918 798 888 798 H734',
  'radahn-joined': 'M825 422 H834 V115 H664',
}
function link(from: Key, to: Key, offset: number) {
  const [x, r] = positions[from],
    [u, t] = positions[to],
    y = center(r) - (r >= 10 ? offset : 0),
    v = center(t) - (t >= 10 ? offset : 0)
  if (from === 'altus' && to === 'sentinel')
    return 'M202 234 H32 Q10 234 10 256 V' + (v - 49) + ' H90 V' + (v - 34)
  if (from === 'queen' && to === 'capital') return 'M991 234 H999 V' + (v - 45) + ' H300 V' + (v - 34)
  if (from === 'radahn' && to === 'capital') return 'M825 422 H842 V' + (v - 56) + ' H250 V' + (v - 34)
  if (from === 'forge' && to === 'duo') return 'M700 ' + (y + 28) + ' v19 H300 v-13'
  if (detours[from + '-' + to]) return detours[from + '-' + to]
  if (r === t) {
    const d = Math.sign(u - x)
    return 'M' + (x + 73 * d) + ' ' + y + ' H' + (u - 80 * d)
  }
  const mid = (y + v) / 2
  return 'M' + x + ' ' + (y + 28) + ' C' + x + ' ' + mid + ' ' + u + ' ' + mid + ' ' + u + ' ' + (v - 34)
}

export function Planner({ draft, setDraft, goals, setGoals, back, fresh }: Props) {
  const { base, route, avoid, blade, comparison, excluded = [] } = draft
  const { state, history, analysis: a, propose, blocked } = preview(draft, goals, avoid, blade)
  const [full, expand] = useState(false)
  const [target, choose] = useState<Key>('altus')
  const [message, say] = useState('')
  const [input, type] = useState('')
  const [unmatched, reject] = useState('')
  const [assist, showAssist] = useState(false)
  const [backup, saveBackup] = useState<{ draft: Session; goals: Key[] }>()
  const [previousPrep, rememberPrep] = useState<Session>()
  const extra = assist && a.status(target) === 'lost' && !goals.includes(target) ? target : undefined
  const point = recoveryPoint(history, protectedGoals(draft, extra ? [...goals, extra] : goals))
  const origin = (k: Key) => point?.first.causes.includes(k)
  const isDone = (k: Key) => engine.value(state, k) === true
  const ready = (k: Key) => a.available.includes(k)
  const wasPlanned = (k: Key) => comparison?.seen.includes(k) && !isDone(k)
  const nearby = (x: Key) => isDone(x) || ready(x)
  const visible = keys.filter((k) => {
    if (
      full ||
      nearby(k) ||
      wasPlanned(k) ||
      excluded.includes(k) ||
      k === 'altus' ||
      engine.lossCauses(state, k).length
    )
      return true
    const parents = engine.parents(state, k)
    return !parents.length || (parents.some(nearby) && (!!rules[k].oneOf || parents.every(nearby)))
  })
  const rows = visible.map((k) => positions[k][1])
  const last = Math.max(...rows)
  // Keep the capital close to the visible branches when underground quests are collapsed.
  const offset = last >= 10 ? (9 - Math.max(...rows.filter((r) => r < 10))) * 94 : 0
  const height = center(last) + 50 - offset
  const newBase = fresh()
  const startsEmpty = keys.every((k) => base[k] === false)
  const stale =
    (!draft.independent && base !== newBase.base) || avoid !== newBase.avoid || blade !== newBase.blade
  const forge = draft.build ? simulateBuild(history, draft.build) : undefined
  const supply = draft.prep ? prepare(draft.prep, base, route, avoid) : undefined
  const routeGoals = [
    ...new Set([...goals, ...(forge?.needed ?? []), ...(draft.prep?.checks.map((c) => c.boss) ?? [])]),
  ]
  const allDone = routeGoals.length > 0 && routeGoals.every(isDone)
  const suggestion = assist ? propose(target) : undefined
  function change(next: Session, text: string) {
    rememberPrep(undefined)
    saveBackup(undefined)
    setDraft(next)
    say(text)
    showAssist(false)
  }
  function recover(keep: number) {
    change(
      { ...draft, route: route.slice(0, keep) },
      '已回退，保留前 ' + keep + ' 步。可重新选路或自动续排。',
    )
    saveBackup({ draft, goals })
    if (extra) setGoals([...goals, extra])
  }
  function append(k?: Key, requested = goals) {
    if (!k && forge) requested = [...new Set([...requested, ...forge.needed])]
    const result = preview(draft, requested, avoid, blade).propose(k)
    if (result.warning) {
      say(result.warning)
      return
    }
    if (!result.plan.length) {
      say('所选目标已满足。')
      return
    }
    const after = result.plan.reduce(engine.apply, state)
    const unlocks = engine.analyze(after, blocked).available.filter((x) => !ready(x))
    const achieved = keys.filter((x) => !isDone(x) && rules[x].oneOf && engine.value(after, x) === true)
    const info = [
      '新增 ' + result.plan.length + ' 步',
      achieved.length ? '达成 ' + names(achieved) : '',
      unlocks.length ? '解锁 ' + names(unlocks) : '',
    ].filter(Boolean)
    change({ ...draft, route: [...route, ...result.plan] }, info.join(' · '))
  }
  function click(k: Key) {
    if (excluded.includes(k)) {
      say('「' + positions[k][2] + '」已排除。再次右键或点击排除列表中的 × 解除。')
      return
    }
    if (isDone(k)) {
      say(steps[k].name + ' · ' + steps[k].detail)
      return
    }
    if (ready(k)) {
      append(k)
      return
    }
    choose(k)
    showAssist(true)
    say('')
    if (a.status(k) === 'lost')
      requestAnimationFrame(() =>
        document.querySelector('.planningSide .lossNotice')?.scrollIntoView({ block: 'nearest' }),
      )
  }
  function parse() {
    const result = parseTargets(input)
    if (result.unmatched.length || !result.goals.length) {
      reject(
        '未识别或超出样例范围 · ' +
          (result.unmatched.join('、') || '请输入目标') +
          '。原目标与草稿已保留。',
      )
      return
    }
    reject('')
    saveBackup(undefined)
    setGoals(result.goals)
    showAssist(false)
    append(undefined, result.goals)
  }
  function truncate(i: number) {
    change(
      {
        ...draft,
        route: route.slice(0, i),
      },
      '已保留前 ' + i + ' 步。',
    )
  }
  function toggleExclusion(k: Key) {
    if (engine.value(base, k) === true) return
    if (excluded.includes(k)) {
      change(
        { ...draft, excluded: excluded.filter((x) => x !== k) },
        '已解除排除「' + positions[k][2] + '」，可以重新规划。',
      )
      return
    }
    const note = rules[k].oneOf ? ' · 同时禁用所有入口' : ''
    if (!isDone(k)) {
      change({ ...draft, excluded: [...excluded, k] }, '已排除「' + positions[k][2] + '」' + note + '。')
      return
    }
    const edit = cancelStep(draft, k, protectedGoals(draft, goals))
    if (!edit) return
    change(
      { ...draft, ...edit },
      '已排除「' +
        positions[k][2] +
        '」' +
        note +
        ' · 移出 ' +
        (route.length - edit.route.length) +
        ' 步，保留 ' +
        edit.route.length +
        ' 步。可自动规划剩余目标。',
    )
  }
  function finishComparison(restore: boolean) {
    if (!comparison) return
    if (
      restore &&
      route.some((k) => !comparison.original.includes(k)) &&
      !window.confirm('恢复原路线和当时的排除列表？对照期间新加的步骤将被替换。')
    )
      return
    change(
      {
        ...draft,
        route: restore ? comparison.original : route,
        excluded: restore ? comparison.originalExcluded : excluded,
        comparison: undefined,
      },
      restore ? '已恢复原路线和原排除列表。' : '已保留当前草稿和排除列表。',
    )
  }
  return (
    <div className="app editor">
      <header className="top">
        <button onClick={() => back()}>
          <ArrowLeft />
          进度依赖
        </button>
        <div className="brand">
          <GitBranch />
          周目规划网
        </div>
        <small>草稿 · 不更改实玩记录</small>
        <button disabled={!route.length} onClick={() => truncate(route.length - 1)}>
          <Undo2 />
          退一步
        </button>
        <button
          className="zeroStart"
          onClick={() => {
            if (
              (route.length || comparison || excluded.length || draft.build || draft.prep) &&
              !window.confirm(
                '清空草稿、装备计划和排除列表，从零进度开始？保留目标和当前偏好，实玩记录不变。',
              )
            )
              return
            change(
              { ...newBase, base: freshStart, independent: true },
              '已从零开始。可先取得左右符节，或挑战马卡尔。',
            )
            expand(false)
            reject('')
          }}
        >
          <Plus />
          Fresh Start
        </button>
        <button
          onClick={() => {
            if (
              (!route.length && !comparison && !excluded.length && !draft.build && !draft.prep) ||
              window.confirm('清空草稿、装备计划和排除列表并同步当前实玩进度与限制？')
            )
              change(newBase, '已同步实玩进度与限制。')
          }}
        >
          <RotateCcw />
          从实玩重新开始
        </button>
      </header>
      <main>
        <section className="mesh">
          <Terrain />
          <div className="meshHead">
            <div>
              <h3>{startsEmpty ? 'Fresh Start · 从零开始' : '从当前进度向前规划'}</h3>
              {startsEmpty && (
                <small className="zeroNote">
                  起点为零进度，未持有符节、未击败 Boss、未加入菈妮。样例从可自由探索时开始。
                </small>
              )}
              <small>左键加入或预览前置，右键排除节点，再次右键解除。多条入线默认全部需要。</small>
            </div>
            <button aria-pressed={full} onClick={() => expand(!full)}>
              {full ? '收起远期节点' : '展开全网'}
            </button>
          </div>
          <div className="meshKey">
            <span>● 实玩已达成</span>
            <span>● 草稿已达成</span>
            <span>● 可选行动</span>
            {comparison && <span>▧ 已移出</span>}
            {!!excluded.length && <span className="caution">⊘ 已排除</span>}
            <span>◇ 追踪目标</span>
          </div>
          {comparison && (
            <div className="comparisonBar">
              <span>原路线对照 · 虚框已移出，结束对照后仍保留排除列表</span>
              <button onClick={() => finishComparison(true)}>恢复原路线</button>
              <button onClick={() => finishComparison(false)}>结束对照</button>
            </div>
          )}
          <div className="meshScroll" key={startsEmpty ? 'zero' : 'active'}>
            <svg viewBox={'0 0 1006 ' + height} className="meshSvg" aria-label="行动依赖网">
              <defs>
                {['live', 'pending'].map((c) => (
                  <marker
                    key={c}
                    id={'tip-' + c}
                    markerWidth="7"
                    markerHeight="7"
                    refX="6"
                    refY="3"
                    orient="auto"
                  >
                    <path className={c} d="M0 0 L6 3 L0 6Z" />
                  </marker>
                ))}
              </defs>
              {visible.map((to) =>
                engine
                  .parents(state, to)
                  .filter((from) => visible.includes(from))
                  .map((from) => {
                    const c = isDone(from) ? 'live' : 'pending'
                    return (
                      <path
                        key={from + to}
                        d={link(from, to, offset)}
                        className={'thread ' + c}
                        markerEnd={'url(#tip-' + c + ')'}
                      />
                    )
                  }),
              )}
              {visible.map((k) => {
                const [x, r, title] = positions[k],
                  y = center(r) - (r >= 10 ? offset : 0)
                const mode = excluded.includes(k)
                  ? 'excluded'
                  : isDone(k)
                    ? engine.value(base, k) === true
                      ? 'real'
                      : 'planned'
                    : ready(k)
                      ? 'enabled'
                      : 'waiting'
                const previous = wasPlanned(k)
                const missed = mode !== 'excluded' && a.status(k) === 'lost'
                const note = missed
                  ? '已错过 · 查冲突'
                  : previous && mode !== 'excluded' && a.status(k) !== 'restricted'
                    ? ready(k)
                      ? '＋ 可重新加入'
                      : '已移出 · 查前置'
                    : {
                        excluded: '已排除',
                        real: '实玩已达成',
                        planned: '草稿已达成',
                        enabled: '＋ 加入草稿',
                        waiting:
                          rules[k].oneOf && a.status(k) !== 'restricted'
                            ? '任选其一'
                            : a.status(k) === 'later'
                              ? '查看前置'
                              : labels[a.status(k)],
                      }[mode]
                return (
                  <g
                    key={k}
                    id={'plan-' + k}
                    role="button"
                    aria-label={steps[k].name}
                    tabIndex={0}
                    transform={'translate(' + x + ' ' + y + ')'}
                    onClick={() => click(k)}
                    onContextMenu={
                      mode !== 'real'
                        ? (e) => {
                            e.preventDefault()
                            toggleExclusion(k)
                          }
                        : undefined
                    }
                    aria-keyshortcuts={mode !== 'real' ? 'Delete' : undefined}
                    onKeyDown={(e) => {
                      if (e.key === 'Delete' && mode !== 'real' && !e.repeat) {
                        e.preventDefault()
                        toggleExclusion(k)
                      }
                      if (['Enter', ' '].includes(e.key)) {
                        e.preventDefault()
                        click(k)
                      }
                    }}
                    className={
                      'orb ' +
                      mode +
                      (previous ? ' previous' : '') +
                      (origin(k) ? ' conflictOrigin' : '') +
                      (missed ? ' missed' : '')
                    }
                  >
                    <title>
                      {steps[k].detail}
                      {mode === 'excluded'
                        ? ' 右键或 Delete 解除排除。'
                        : mode !== 'real'
                          ? ' 右键或 Delete 排除。'
                          : ''}
                    </title>
                    <rect x="-73" y="-28" width="146" height="56" rx="9" />
                    <text y="-3">{title}</text>
                    <text y="16">{note}</text>
                    {routeGoals.includes(k) && (
                      <path d="M62 -34 L69 -27 62 -20 55 -27Z" fill="var(--gold)" />
                    )}
                    {supply?.report.has(k) && (
                      <g className="sBadge" transform="translate(-72,-36)">
                        <rect width="60" height="19" rx="4" />
                        <text
                          x="30"
                          y="14"
                          style={{
                            fill: supply.report.get(k)!.issues.length ? 'var(--red)' : 'var(--green)',
                          }}
                        >
                          战前 +{supply.report.get(k)!.level}
                        </text>
                      </g>
                    )}
                  </g>
                )
              })}
            </svg>
          </div>
          <div role="status" className="meshFoot">
            {message ||
              (route.length
                ? '已排 ' + route.length + ' 步，可回到任一步重新选路。'
                : '可任选绿色节点开始，或用右侧辅助功能试算前置。')}
          </div>
        </section>
        <aside className="planningSide">
          <div className="pad">
            <h3>
              <Route />
              {draft.title ?? '规划目标'}
              <small>
                {goals.filter(isDone).length} / {goals.length} 已覆盖
              </small>
            </h3>
            <PlanTools
              draft={draft}
              goals={goals}
              title={draft.title}
              planId={draft.planId}
              current={newBase.base}
              apply={(edited, selected, title, planId) => {
                setGoals(selected)
                if (title !== undefined) {
                  change(
                    { ...edited, title, planId, independent: true },
                    '已载入「' + title + '」。实玩记录保持不变。',
                  )
                  expand(false)
                  reject('')
                } else change({ ...draft, route: edited.route }, '已应用编辑，逐步校验通过。')
              }}
            />
            <Preparation
              draft={draft}
              goals={goals}
              report={supply}
              apply={(prep, route) => {
                change(
                  { ...draft, prep, build: undefined, route },
                  prep
                    ? '已应用战前路线，展开右侧战斗可核对取材与收支。'
                    : '已移除战前设置，保留进度步骤。',
                )
                rememberPrep(draft)
              }}
            />
            {previousPrep && (
              <button className="sUndo" onClick={() => change(previousPrep, '已撤销战前路线改动。')}>
                <Undo2 />
                撤销战前改动
              </button>
            )}
            {!draft.prep && (
              <BuildTools
                build={draft.build}
                history={history}
                route={route}
                result={forge}
                apply={(build) =>
                  change(
                    { ...draft, build },
                    build
                      ? '已应用强化计划，路线变动时会重算材料与费用。'
                      : '已移除强化计划，原有路线不变。',
                  )
                }
              />
            )}
            {base.veil === null && (
              <div className="lossNotice">
                旧方案没有盖尔坑道记录。请确认草稿起点是否已经取得名刀月隐，实玩记录不会改变。
                <div className="lossActions">
                  {[false, true].map((v) => (
                    <button
                      key={String(v)}
                      disabled={v && excluded.includes('veil')}
                      onClick={() =>
                        change(
                          { ...draft, independent: true, base: { ...base, veil: v } },
                          '已更新草稿起点的月隐记录。',
                        )
                      }
                    >
                      {v ? '起点已有月隐' : '起点尚未取得'}
                    </button>
                  ))}
                </div>
              </div>
            )}
            {forge?.events[0] && <small className="supply">起点 · {forge.events[0].join('、')}</small>}
            {stale && (
              <p className="caution">实玩记录或偏好已变化。当前沿用原起点和偏好，重新开始可同步。</p>
            )}
            <small>
              {avoid ? '禁止新增 Boss 战' : '允许 Boss 战'}
              {blade ? ' · 偏好断崖' : ''} · 未保存的修改刷新后重置
            </small>
            <div className="aims">
              {goals.map((k) => (
                <button
                  key={k}
                  className={isDone(k) ? 'covered' : ''}
                  aria-label={'移除' + steps[k].name}
                  onClick={() => {
                    saveBackup(undefined)
                    showAssist(false)
                    setGoals(goals.filter((x) => x !== k))
                    say('')
                  }}
                >
                  {isDone(k) && <Check />}
                  {positions[k][2]}
                  <X />
                </button>
              ))}
              <label className="addGoal">
                <Plus />
                添加
                <select
                  value=""
                  aria-label="追加规划目标"
                  onChange={(e) => {
                    saveBackup(undefined)
                    showAssist(false)
                    setGoals([...goals, e.target.value as Key])
                    say('')
                  }}
                >
                  <option value="" disabled>
                    选择目标
                  </option>
                  {keys
                    .filter((k) => !goals.includes(k))
                    .map((k) => (
                      <option key={k} value={k}>
                        {steps[k].name}
                      </option>
                    ))}
                </select>
              </label>
            </div>
            {!!excluded.length && (
              <div className="exclusions">
                <small>本草稿已排除 · 点击解除</small>
                <div className="aims">
                  {excluded.map((k) => (
                    <button
                      key={k}
                      aria-label={'解除排除' + steps[k].name}
                      onClick={() => toggleExclusion(k)}
                    >
                      {positions[k][2]}
                      <X />
                    </button>
                  ))}
                </div>
              </div>
            )}
            <LossNotice
              point={point}
              previous={point?.keep ? route[point.keep - 1] : undefined}
              onInspect={!draft.independent && base === newBase.base ? back : undefined}
              extra={extra}
              onRecover={recover}
              onLocate={(k) => {
                const node = document.getElementById('plan-' + k)
                node?.focus({ preventScroll: true })
                node?.scrollIntoView({ block: 'center', inline: 'center' })
              }}
            />
            {backup && (
              <button
                className="undoLoss"
                onClick={() => {
                  setGoals(backup.goals)
                  change(backup.draft, '已撤销回退，恢复原草稿和目标。')
                }}
              >
                <Undo2 />
                撤销回退
              </button>
            )}
            {goals
              .filter((k) => ['restricted', 'unknown'].includes(a.status(k)))
              .map((k) => (
                <p className="caution" key={k}>
                  {steps[k].name} · {labels[a.status(k)]}
                </p>
              ))}
            <button
              className="autoPlan"
              disabled={!routeGoals.length || allDone}
              onClick={() => append()}
            >
              {allDone
                ? (forge && !forge.fulfilled) || (supply && !supply.ready)
                  ? '路线已齐 · 请检查装备缺口'
                  : '草稿已覆盖全部目标'
                : '自动规划剩余目标'}
            </button>
            <details className="localText">
              <summary>用一句话规划 · 本地匹配</summary>
              <small>
                试试「打碎星，拿魔力对蝎和暗月大剑，通关」。通关样例固定用满月女王和碎星进入王城，最后修复法环。匹配成功会替换目标，保留已排步骤。
              </small>
              <form
                onSubmit={(e) => {
                  e.preventDefault()
                  parse()
                }}
              >
                <input
                  aria-label="一句话目标"
                  value={input}
                  onChange={(e) => {
                    type(e.target.value)
                    reject('')
                  }}
                  placeholder="打碎星，拿暗月大剑"
                />
                <button>生成</button>
              </form>
              {unmatched && <p className="caution">{unmatched}</p>}
            </details>
            <section className="assist">
              <h3>
                <GitBranch />
                辅助补到
              </h3>
              <select
                aria-label="辅助补到"
                value={target}
                onChange={(e) => {
                  choose(e.target.value as Key)
                  showAssist(true)
                  say('')
                }}
              >
                {keys.map((k) => (
                  <option key={k} value={k}>
                    {steps[k].name}
                  </option>
                ))}
              </select>
              {!assist ? (
                <button onClick={() => showAssist(true)}>预览所需步骤</button>
              ) : (
                suggestion && (
                  <>
                    <p>{steps[target].detail}</p>
                    {a.status(target) === 'lost' ? (
                      <small>已错过，请查看上方冲突与回退范围。</small>
                    ) : suggestion.warning ? (
                      <p className="caution">{suggestion.warning}</p>
                    ) : suggestion.plan.length ? (
                      <>
                        <p>{suggestion.plan.map((k) => positions[k][2]).join(' → ')}</p>
                        <button onClick={() => append(target)}>追加 {suggestion.plan.length} 步</button>
                      </>
                    ) : (
                      <small>已达成</small>
                    )}
                  </>
                )
              )}
            </section>
            <h3>
              路线草稿<small>{route.length} 步</small>
            </h3>
            {!route.length ? (
              <small>先在网中选一步，也可以自动生成整段。</small>
            ) : (
              <ol>
                {route.map((k, i) => (
                  <li key={k} className={origin(k) ? 'conflictOrigin' : ''}>
                    {supply?.report.has(k) && (
                      <details className="sInline">
                        <summary>
                          战前 +{supply.report.get(k)!.level} ·{' '}
                          {supply.report.get(k)!.issues.length ? '有缺口' : '已达标'} · 查看取材
                        </summary>
                        <StageActions
                          stage={supply.report.get(k)!}
                          exclude={(id) => {
                            if (!draft.prep) return
                            change(
                              {
                                ...draft,
                                prep: { ...draft.prep, excluded: [...draft.prep.excluded, id] },
                              },
                              '已排除来源并重算。可在战前路线的「来源」中恢复。',
                            )
                            rememberPrep(draft)
                          }}
                        />
                      </details>
                    )}
                    {steps[k].name}
                    <button
                      aria-label={'取消规划并排除' + steps[k].name}
                      title="排除此步并重新检查后续"
                      onClick={() => toggleExclusion(k)}
                    >
                      <X />
                    </button>
                    <button onClick={() => truncate(i + 1)} disabled={i === route.length - 1}>
                      回到此步
                    </button>
                    {forge?.events[i + 1] && (
                      <small className="supply">{forge.events[i + 1].join('、')}</small>
                    )}
                  </li>
                ))}
              </ol>
            )}
          </div>
        </aside>
      </main>
    </div>
  )
}
