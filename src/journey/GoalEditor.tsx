import { routeChoices } from './routeChoices'
import { fightComparison, preferenceReport } from './preferences'
import { OutfitEditor } from './OutfitEditor'
import { useMemo, useState } from 'react'
import { ArrowRight, Flag, Plus, X, MapPin, Route, PenLine } from 'lucide-react'
import { Panorama } from '../art'
import { label } from '../planning/model'
import GoalPicker from './GoalPicker'
import { equipment, itemsById, togglePickup } from '../games/elden-ring/equipment'
import {
  nightGate,
  questOutcomes,
  shortcuts,
  achievementBosses,
  battleName,
} from '../games/elden-ring/objectives'
import { blank, project, type Plan, type Journey } from './model'
import {
  derive,
  fightOptions,
  setFightOption,
  type FightOption,
  avoidsNight,
  listFor,
  preferSkip,
  visibleTargets,
  optionalStepBudget,
  readIdea,
  editorFor,
  upsert,
  modes,
  targetName,
  type Editor,
  type GoalMode,
} from './goals'
import { isBattle, type Key } from '../games/elden-ring/progress'
const common = Object.keys(shortcuts) as Key[]
const title = (k: Key) => questOutcomes[k] ?? (isBattle(k) ? battleName(k) : targetName(k))
type Props = {
  p: Plan
  j: Journey
  draft?: Editor
  update: (e?: Editor) => void
  submit: (p: Plan) => void
  open: () => void
  sample: () => void
}
export default function Goals({ p, j, draft, update, submit, open, sample }: Props) {
  const e = draft ?? editorFor(p),
    { intent, text } = e
  const base = useMemo(() => (e.fresh ? blank() : p), [e.fresh, p])
  const active = !!j.items.length
  const dirty = !!draft || !active
  const [error, report] = useState('')
  const [picking, pick] = useState(false)
  const targets = visibleTargets(intent)
  const excluded = listFor(intent, 'exclude')
  const obtain = intent.outfit?.obtain ?? []
  const achievementCount = targets.filter(
    (t) => t.mode === 'must' && achievementBosses.includes(t.key),
  ).length
  const result = useMemo(
    () => derive(base, intent, e.fresh ? [] : j.seq),
    [base, intent, e.fresh, j.seq],
  )
  const future = useMemo(
    () => (!dirty ? j : result.plan ? project(result.plan) : null),
    [result, dirty, j],
  )
  const counts = future && {
    fights: future.items.filter((v) => v.fight).length,
    pending: future.items.filter((v) => v.pending).length,
    visits: future.groups.length,
  }
  const branches = future ? routeChoices(future.seq) : []
  const review =
    future && result.plan ? preferenceReport(intent, !dirty ? p : result.plan, future) : null
  const comparison = useMemo(() => {
    if (!future || !result.plan || !intent.fightPreferences?.length) return ''
    if (!dirty) return fightComparison(intent, future)
    const baseline = derive(base, { ...intent, fightPreferences: undefined }, e.fresh ? [] : j.seq)
    return fightComparison(intent, future, baseline.plan ? project(baseline.plan) : undefined)
  }, [future, result, intent, dirty, base, e.fresh, j.seq])
  const change = (fields: Partial<Editor>) => {
    report('')
    update({ ...e, ...fields })
  }
  const choose = (k: Key, mode?: GoalMode, from?: GoalMode) => {
    const cleared = from === 'avoid' ? preferSkip(intent, k, false) : upsert(intent, k)
    change({
      intent: mode === 'avoid' ? preferSkip(cleared, k) : mode ? upsert(cleared, k, mode) : cleared,
    })
  }
  const selected = (k: Key) => excluded.includes(k) || targets.some((t) => t.key === k)
  const parse = () => {
    const parsed = readIdea(text, intent)
    if (parsed.errors.length) {
      report('未识别或有冲突 · ' + parsed.errors.join('、') + '。请分开填写或从目标库选择。')
      return
    }
    change({ text: '', intent: parsed.intent })
  }
  const reset = () => {
    report('')
    update(undefined)
  }
  return (
    <main className="goals scroll">
      <div className="goalsBody">
        <section className="hero">
          <Panorama />
          <small>艾尔登法环　/　周目构想</small>
          <label className="goalName">
            <input
              aria-label="周目名称"
              value={e.name}
              maxLength={64}
              onChange={(ev) => change({ name: ev.target.value })}
              placeholder="为周目起个名字"
            />
            <PenLine />
          </label>
          <div className="goalStart">
            {active && !e.fresh ? (
              <button
                onClick={() => {
                  report('')
                  update(editorFor(blank(), true))
                }}
              >
                <Plus />
                从零开始
              </button>
            ) : (
              <button onClick={sample}>体验完整示例</button>
            )}
            {draft && <button onClick={reset}>{e.fresh ? '返回原周目' : '放弃修改'}</button>}
          </div>
        </section>
        <OutfitEditor
          value={intent.outfit}
          onChange={(outfit) => change({ intent: { ...intent, outfit } })}
          warning={
            intent.outfit?.by
              ? future?.battles.find((b) => b.id === intent.outfit?.by)?.sheet.frame?.outfit?.warnings
              : undefined
          }
        />
        <div className="columns">
          <section className="block goalEditor">
            <div className="spread">
              <h2>这趟想做什么</h2>
              <button className="openLibrary" onClick={() => pick(true)}>
                <Plus />
                添加目标
              </button>
            </div>
            <form
              className="idea"
              onSubmit={(event) => {
                event.preventDefault()
                parse()
              }}
            >
              <input
                aria-label="用一句话规划"
                placeholder="拿月隐，完成菈妮支线，尽量避免夜战，通关"
                value={text}
                onChange={(ev) => change({ text: ev.target.value })}
              />
              <button disabled={!text.trim()}>解析目标</button>
            </form>
            {error && (
              <small className="warn" role="alert">
                {error}
              </small>
            )}
            {achievementCount === achievementBosses.length && (
              <small>全部成就 Boss · {achievementCount} 场已设为必达</small>
            )}
            <div className="targetRows scroll">
              {obtain.map((id) => {
                const t = itemsById.get(id)!
                return (
                  <div className="goal" key={id} data-obtain={id}>
                    <Flag />
                    <span>{t.name}</span>
                    <small>
                      {Object.values(intent.outfit?.parts ?? {}).includes(id) ? '已配装' : '只获取'}
                    </small>
                    <button
                      aria-label={'移除物品目标' + t.name}
                      onClick={() =>
                        change({ intent: { ...intent, outfit: togglePickup(intent.outfit, id) } })
                      }
                    >
                      <X />
                    </button>
                  </div>
                )
              })}
              {targets.map(({ key: k, mode }) => (
                <div className={'goal goal-' + mode} key={k + mode} data-target={k}>
                  {mode === 'avoid' ? <Route /> : mode === 'must' ? <Flag /> : <MapPin />}
                  <span>{title(k)}</span>
                  {mode === 'avoid' && intent.targets.some((t) => t.key === k) ? (
                    <small>尽量避开</small>
                  ) : (
                    <select
                      value={mode}
                      aria-label={label(k) + '目标类型'}
                      onChange={(event) => choose(k, event.target.value as GoalMode, mode)}
                    >
                      {Object.entries(modes).map(([value, name]) => (
                        <option key={value} value={value}>
                          {name}
                        </option>
                      ))}
                    </select>
                  )}
                  <button
                    aria-label={(mode === 'avoid' ? '取消避开' : '移除目标') + label(k)}
                    title="移除目标"
                    onClick={() => choose(k, undefined, mode)}
                  >
                    <X />
                  </button>
                </div>
              ))}
            </div>
            {common.some((k) => !selected(k)) && (
              <div className="quickGoals">
                <small>{targets.length || obtain.length ? '快速添加' : '常用目标'}</small>
                <div>
                  {common
                    .filter((k) => !selected(k))
                    .map((k) => (
                      <button key={k} onClick={() => choose(k, 'must')}>
                        <Plus />
                        {shortcuts[k]}
                      </button>
                    ))}
                </div>
              </div>
            )}
            {intent.targets.some((t) => t.mode === 'wish') && (
              <small>
                尽量达成的目标按列表顺序尝试，合计最多增加 {optionalStepBudget} 步，不增加进度路线的
                Boss。
              </small>
            )}
          </section>
          <section className="block goalResult">
            <h2>路线偏好</h2>
            <label className="strictBoss">
              <input
                type="checkbox"
                checked={intent.avoid}
                onChange={(ev) => change({ intent: { ...intent, avoid: ev.target.checked } })}
              />
              尽量不打 Boss <small>优先减少场次</small>
            </label>
            <label className="strictBoss">
              <input
                type="checkbox"
                checked={avoidsNight(intent)}
                onChange={(e) => change({ intent: preferSkip(intent, nightGate, e.target.checked) })}
              />
              尽量避免夜战 <small>含补给战</small>
            </label>
            {(Object.keys(fightOptions) as FightOption[]).map((key) => (
              <label className="strictBoss" key={key}>
                <input
                  type="checkbox"
                  checked={!!intent.fightPreferences?.includes(key)}
                  onChange={(ev) => change({ intent: setFightOption(intent, key, ev.target.checked) })}
                />
                {fightOptions[key]}
                <small>{key === 'solo' ? '少打多人战，含敌方援军' : '同类从第二场算起'}</small>
              </label>
            ))}
            <small>
              必达目标和可行手排优先。偏好可能让路线变长，未标注的战斗不计。要彻底排除某一步，请在「路线规划」右键操作。
            </small>
            {!!excluded.length && (
              <small>
                已排除 · {excluded.map(label).join('、')}。旧方案的排除仍生效，可在「路线规划」右键取消。
              </small>
            )}
            <div className="goalSummary" aria-live="polite">
              {future && counts && result.plan ? (
                <>
                  <div className="routeNumbers">
                    <div>
                      <strong>{future.items.length}</strong> 项清单
                    </div>
                    <div>
                      <strong>{counts.fights}</strong> 场战斗
                    </div>
                    <div>
                      <strong>{counts.visits}</strong> 次到访
                    </div>
                  </div>
                  {comparison && <p>{comparison}</p>}
                  {!!review?.fightNotes.length && (
                    <details className="routeChoices" open={review.fightNotes.length <= 2}>
                      <summary>为什么保留这些战斗</summary>
                      {review.fightNotes.map((note) => (
                        <p key={note}>{note}</p>
                      ))}
                    </details>
                  )}
                  {review?.notes.map((note) => (
                    <p key={note}>{note}</p>
                  ))}
                  {future.items.some((v) => v.needsCasting) && (
                    <p className="warn">在规划网的「回归性原理」步骤核对临时配装和 FP。</p>
                  )}
                  {counts.pending > 0 && (
                    <p className="warn">{counts.pending} 项获取待确认，见获取方式与排除或本场武器。</p>
                  )}
                  {!!future.resources.length && (
                    <p className="warn">核对总用量 · {future.resources.join('；')}</p>
                  )}
                  {future.seq.length ? (
                    <>
                      <p>
                        起步 · {label(future.seq[0])}
                        {result.plan.via && future.seq.includes(result.plan.via)
                          ? '（沿用手选入口）'
                          : ''}
                      </p>
                      {!!branches.length && (
                        <details className="routeChoices">
                          <summary>查看本次采用的分支</summary>
                          {branches.map(({ gate, used }, i) => (
                            <p key={gate + i}>
                              {label(gate)} · {used.map(label).join('、')}
                            </p>
                          ))}
                        </details>
                      )}
                    </>
                  ) : (
                    <p>获取安排见执行清单</p>
                  )}
                  {!!result.skipped.length && (
                    <p className="warn">未顺路达成 · {result.skipped.map(label).join('、')}</p>
                  )}
                  {!!result.dropped.length && (
                    <p className="warn">手排支路受限 · {result.dropped.map(label).join('、')}</p>
                  )}
                  {p.via && future.position('altus') > 0 && !future.seq.includes(p.via) && !e.fresh && (
                    <p className="warn">原入口与新目标冲突，需切换入口。</p>
                  )}
                </>
              ) : (
                <p className={intent.targets.length ? 'warn' : ''}>{result.warning}</p>
              )}
            </div>
            {text.trim() && <small>先解析输入的内容，或清空输入再继续。</small>}
            {dirty ? (
              <button
                className="primary"
                disabled={!result.plan || !e.name.trim() || !!text.trim()}
                onClick={() => result.plan && submit({ ...result.plan, name: e.name.trim() })}
              >
                {active ? '预览改线' : '生成路线'}
                <ArrowRight />
              </button>
            ) : (
              <button className="primary" onClick={open}>
                打开规划网
                <ArrowRight />
              </button>
            )}
            {active && draft && (
              <small>
                {e.fresh
                  ? '新周目从空白开始，应用后替换当前周目。'
                  : '应用前，规划网与清单继续使用原路线。'}
              </small>
            )}
          </section>
        </div>
        <small>
          装备与法术库共 {equipment.length.toLocaleString('en-US')}{' '}
          项。文字输入按本地关键词匹配，生成或应用路线后，可在「我的方案」另存或导出。
        </small>
      </div>
      {picking && (
        <GoalPicker intent={intent} change={(intent) => change({ intent })} close={() => pick(false)} />
      )}
    </main>
  )
}
