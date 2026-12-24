import { Fragment } from 'react'
import { group } from './ledger'
import { breakdown } from './supplyReplay'
import { SupplyFights, EncounterDetail, moveSource } from './SupplyFights'
import { useEffect, useState, useMemo, useRef } from 'react'
import { ArrowLeft, ArrowUp, ArrowDown, Check, ChevronRight, GitFork, Swords, Undo2 } from 'lucide-react'
import { rewards } from '../../../src/games/elden-ring/campaign'
import { fmt } from '../../../src/games/elden-ring/build'
import { type Stage } from '../../../src/games/elden-ring/preparation'
import { label, track, type Key, type Sheet } from '../model'
import { type Desk } from '../net/logic'
import { Loadout, Stones } from './Weapons'
import { results, fight, type Fight } from './readiness'
import { inspectPlan, title } from './plan'
import { battles, exchange, detour, seven, loot, supplyIds, underground } from './trial'
import { SupplyPoint } from './Combat'
import './trial.css'

function Detour({ d, update }: { d: Sheet; update: (d: Sheet, msg: string) => void }) {
  const r = detour(d)
  return (
    <div className="detour">
      <h4>
        <GitFork />
        红狼前绕行取石
      </h4>
      {r.next ? (
        <>
          <b>{r.collected.map(loot).join(' · ')}</b>
          {r.extra.length > 0 && (
            <p>
              新增 {r.extra.length} 步 · {track(r.extra)}
            </p>
          )}
          {r.moved.length > 0 && (
            <p>
              提前 {r.moved.length} 步 · {track(r.moved)}
            </p>
          )}
          <p>还要走梵雷任务线、击败双英雄石像鬼。按梵雷在场且入侵成功估算，额外战斗与采集另计。</p>
          {r.lost.length > 0 && (
            <p className="bad">提前交刀等行动会关闭窗口 · {r.lost.map(label).join('、')}</p>
          )}
          <button className="primary" onClick={() => update(r.next, '已试排地下绕行，检查各场进场状态')}>
            试排绕行 · 预计 +{r.wolf.level}
          </button>
        </>
      ) : (
        <p>{r.error}</p>
      )}
    </div>
  )
}

function BranchDetails({ trial, s }: { trial: Desk; s: Stage }) {
  const p = trial.v.d.prep!,
    r = trial.v.supply!
  const used = supplyIds.filter((id) => s.events.some((e) => e.source === id))
  const optional = supplyIds.filter(
    (id) => p.excluded.includes(id) || (!r.used.has(id) && (!underground.includes(id) || p.extended)),
  )
  return (
    <>
      {' '}
      <h4>
        <GitFork />
        本场补给支线
      </h4>
      <small>点选来源可排除或恢复。来源与数量为估算，未实机核验。</small>
      {used.length ? (
        <div className="supplies">
          {used.map((id) => (
            <SupplyPoint key={id} id={id} desk={trial} />
          ))}
        </div>
      ) : (
        <p>本场未新增关键来源。</p>
      )}
      {optional.length > 0 && (
        <details>
          <summary>排除与备选 · {optional.length} 处</summary>
          <div className="supplies">
            {optional.map((id) => (
              <SupplyPoint key={id} id={id} desk={trial} />
            ))}
          </div>
        </details>
      )}
    </>
  )
}
export function Trial({
  desk,
  seed,
  firstSource,
  magic,
  cancel,
  commit,
}: {
  desk: Desk
  seed: Sheet
  magic?: boolean
  firstSource?: string
  cancel: () => void
  commit: (d: Sheet) => void
}) {
  const [history, setHistory] = useState<{ d: Sheet; msg: string }[]>([])

  const [all, showAll] = useState(!seed.prep)
  const [notice, notify] = useState('')
  const v = useMemo(() => inspectPlan(history.at(-1)?.d ?? seed), [history, seed])
  const d = v.d,
    r = v.supply
  const entries = results(v)
  const beforeRows = useMemo(() => results(desk.v), [desk.v])
  const first = entries.find((x) => x.issues.length)
  const checked = entries.filter((x) => x.planned)
  const score = checked.filter((x) => !x.issues.length).length
  const [selection, choose] = useState<string>(
    firstSource
      ? 'site/' + firstSource
      : (entries.find((x) => x.id === desk.selected)?.id ??
          first?.id ??
          checked[0]?.id ??
          entries[0].id),
  )
  const active =
    entries.find((x) => x.id === selection) ??
    entries.find((x) => x.id === desk.selected) ??
    checked[0] ??
    entries[0]
  const beforeActive = beforeRows.find((x) => x.id === active.id)
  const changes: string[] = []
  if (beforeActive) {
    const after = active.sheet,
      before = beforeActive.sheet
    if (before.values[0] !== after.values[0])
      changes.push('等级 ' + (before.values[0] ?? '未填') + ' → ' + (after.values[0] ?? '未填'))
    for (const weapon of active.slots) {
      const last = beforeActive.slots.find((w) => w.id === weapon.id)
      if (last && (last.owned !== weapon.owned || last.actual !== weapon.actual)) {
        changes.push(
          weapon.name +
            ' ' +
            (last.owned ? '+' + last.actual : '未取得') +
            ' → ' +
            (weapon.owned ? '+' + weapon.actual : '未取得'),
        )
      }
    }
    if (before.cash !== after.cash) changes.push(fmt(before.cash!) + ' → ' + fmt(after.cash!) + ' 卢恩')
  }
  const focus = active.host,
    encounter = active.source,
    s = r?.report.get(focus)
  const selectedHosts = new Set(checked.map((x) => x.host))
  const everything = all || !checked.length || !selectedHosts.has(focus)
  const list = battles(d).filter((k) => everything || selectedHosts.has(k))
  const detail = useRef<HTMLElement>(null)
  const update = (next: Sheet, msg: string) => {
    setHistory([...history, { d: next, msg }])
    notify('')
  }
  const undo = () => {
    setHistory(history.slice(0, -1))
    notify('')
  }
  const show = (a: Fight) => {
    choose(a.id)
    notify('')
    if (matchMedia('(max-width:760px)').matches)
      requestAnimationFrame(() => detail.current?.scrollIntoView({ block: 'start' }))
  }
  const move = (k: Key, other: Key, up: boolean) => {
    const result = up ? exchange(d, other, k) : exchange(d, k, other)
    choose(k)
    if (result.next) update(result.next, '已改为先打' + title(up ? k : other))
    else notify(result.error!)
  }
  useEffect(() => {
    if (firstSource && matchMedia('(max-width:760px)').matches)
      detail.current?.scrollIntoView({ block: 'start' })
  }, [firstSource])
  useEffect(() => {
    detail.current?.scrollTo(0, 0)
  }, [active.id])
  useEffect(() => {
    const key = (e: KeyboardEvent) => {
      if (e.key === 'Escape') cancel()
      if ((e.target as HTMLElement)?.matches('input,select')) return
      if ((e.ctrlKey || e.metaKey) && e.key === 'z') {
        e.preventDefault()
        undo()
      }
    }
    window.addEventListener('keydown', key)
    return () => window.removeEventListener('keydown', key)
  })
  const trial: Desk = {
    ...desk,
    v,
    base: desk.v,
    selected: focus,
    apply: update,
    edit: (prep, msg) => update({ ...d, prep }, msg),
  }
  const planned = checked.filter((x) => !x.source)
  const crossing = planned.filter((x) => d.route.indexOf(x.host) !== desk.v.d.route.indexOf(x.host))
  const impact = planned.flatMap(({ host: boss }) => {
    const stage = { boss, index: d.route.indexOf(boss) }
    const index = desk.v.d.route.indexOf(stage.boss)
    if (index < 0) return []
    const before = desk.v.d.route.slice(0, index),
      after = d.route.slice(0, stage.index)
    const added = after.filter((k) => !before.includes(k) && rewards[k])
    const lost = before.filter((k) => !after.includes(k) && rewards[k])
    const explain = (list: Key[], change: string) =>
      title(stage.boss) +
      '前' +
      change +
      list.map(title).join('、') +
      '的奖励，共 ' +
      fmt(list.reduce((n, k) => n + (rewards[k] ?? 0), 0)) +
      ' 卢恩。'
    return [
      ...(added.length ? [explain(added, '可多用')] : []),
      ...(lost.length ? [explain(lost, '用不到')] : []),
    ]
  })

  const pending = r?.pending.map((c) => title(c.boss)) ?? []
  return (
    <section className="trialPage" aria-label="试排战斗">
      <div className="trialNav">
        <button onClick={cancel} aria-label="退出试排">
          <ArrowLeft />
          返回
        </button>
        <b>战斗试排</b>
        <button disabled={!history.length} onClick={undo} aria-label="撤销试排">
          <Undo2 />
          <span>撤销</span>
        </button>
        <button className="primary" onClick={() => commit(d)}>
          采用试排
        </button>
      </div>
      <div className="trialScroll">
        <div className="trialLayout">
          <section className="sequence">
            <div className="trialSummary">
              <div>
                <small>仅检查已设要求的战斗</small>
                <h2>{checked.length ? score + ' / ' + checked.length + ' 场达标' : '还未设置要求'}</h2>
              </div>
              {first ? (
                <button className="bad" onClick={() => show(first)}>
                  {first.name}有缺口
                  <ChevronRight />
                </button>
              ) : (
                <b className="unchecked">{entries.length - checked.length} 场未设要求</b>
              )}
            </div>
            <p>点任一战斗规划进场状态。箭头调整路线战顺序，取材战可在同一组内换序。</p>
            {magic && (
              <p className="storyNote">
                手填示例 · 原计划等级 55，打完罗蕾塔再去拿陨石杖。点红狼右侧的
                ↑，看看月隐和法杖有什么变化。
              </p>
            )}
            <div className="timelineBar">
              <button
                aria-pressed={!everything}
                disabled={!checked.length}
                onClick={() => {
                  showAll(false)
                  if (!selectedHosts.has(focus)) choose(checked[0].id)
                }}
              >
                战前计划
              </button>
              <button aria-pressed={everything} onClick={() => showAll(true)}>
                全部战斗 · {entries.length}
              </button>
            </div>
            {notice && (
              <p role="alert" className="bad">
                {notice}
              </p>
            )}
            <div className="orderList">
              {list.map((k, i) => {
                const stage = group(v, k)
                const row = entries.find((x) => x.id === k)!
                const previous = beforeRows.find((x) => x.id === k)?.sheet.cash
                const rank = d.route.indexOf(k) + 1
                const danger = row.issues.length > 0
                const label = row.planned ? (danger ? '有缺口' : '达标') : '未设要求'
                return (
                  <Fragment key={k}>
                    {stage && (
                      <SupplyFights
                        v={v}
                        s={stage}
                        chosen={encounter?.id}
                        choose={(id) =>
                          show(
                            fight(
                              k,
                              breakdown(stage).rows.find((x) => x.id === id),
                            ),
                          )
                        }
                        move={(id, offset) => {
                          const change = moveSource(d, stage, id, offset)
                          choose('site/' + id)
                          if (change.error) notify(change.error)
                          else update(change.next, '已调整补给战顺序')
                        }}
                      />
                    )}
                    <div
                      data-fight={k}
                      className={'fightRow ' + (k === focus && !encounter ? 'selected' : '')}
                    >
                      <button className="fightName" onClick={() => show(row)}>
                        <div>
                          <small>第 {rank} 步</small>
                          <strong>{row.name}</strong>
                        </div>
                        <div>
                          <small>
                            {stage && r?.report.has(k) && row.slots.filter((w) => w.chosen).length === 1
                              ? '下限 +' + stage.target
                              : row.sheet.values[0]
                                ? '等级 ' + row.sheet.values[0]
                                : '战前能力'}
                          </small>
                          <span className={danger ? 'bad' : row.planned ? 'good' : ''}>
                            {!danger && row.planned && <Check />}
                            {label}
                            {row.status && ' · ' + row.status}
                          </span>
                        </div>
                        <div className="fightCash">
                          <small>进场卢恩</small>
                          <span>
                            {previous != null && previous !== row.sheet.cash && (
                              <del>{fmt(previous)}</del>
                            )}
                            {fmt(row.sheet.cash!)}
                          </span>
                        </div>
                      </button>
                      <div className="nudge">
                        <button
                          aria-label={'提前' + title(k)}
                          title={'提前' + title(k)}
                          disabled={i === 0}
                          onClick={() => move(k, list[i - 1], true)}
                        >
                          <ArrowUp />
                        </button>
                        <button
                          aria-label={'推后' + title(k)}
                          title={'推后' + title(k)}
                          disabled={i === list.length - 1}
                          onClick={() => move(k, list[i + 1], false)}
                        >
                          <ArrowDown />
                        </button>
                      </div>
                    </div>
                  </Fragment>
                )
              })}
            </div>
            {impact.length > 0 && (
              <div className="effect">
                <small>与草稿相比 · 可用战斗奖励</small>
                {impact.map((line) => (
                  <p key={line}>{line}</p>
                ))}
                <small>另计补给收入与强化支出，实际余额见各场。</small>
              </div>
            )}
            <p className="trialLog">{history.at(-1)?.msg ?? '试排中的改动只在采用后写入草稿。'}</p>
            {pending.length > 0 && <p>未排入草稿，暂不计入达标数 · {pending.join('、')}</p>}
            <details>
              <summary>
                查看完整行程 · {d.route.length} 步
                {crossing.length ? '，' + crossing.length + ' 场检查位置变化' : ''}
              </summary>
              <ol>
                {d.route.map((k) => (
                  <li key={k} className={selectedHosts.has(k) ? 'gold' : ''}>
                    {label(k)}
                  </li>
                ))}
              </ol>
            </details>
          </section>

          <section ref={detail} className="trialDetail">
            <div className="caption">
              <Swords />
              {encounter
                ? title(focus) + '前 · 补给战'
                : '第 ' + (d.route.indexOf(focus) + 1) + ' 步 · 路线战'}
            </div>
            <h2>{active.name}</h2>
            {changes.length > 0 && <small className="diffNote">相对草稿 · {changes.join('，')}</small>}
            <Loadout key={active.id} desk={trial} a={active} />
            {encounter ? (
              <EncounterDetail v={v} f={encounter} update={update} back={() => show(fight(focus))} />
            ) : s ? (
              <Fragment key={'branch/' + focus}>
                {focus === 'wolf' && seven(s) && <Detour d={d} update={update} />}
                <BranchDetails trial={trial} s={s} />
              </Fragment>
            ) : null}
            <Stones desk={trial} a={active} />
          </section>
        </div>
      </div>
    </section>
  )
}
