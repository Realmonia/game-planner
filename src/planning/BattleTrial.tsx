import { FightOrder, OrderGrip, type Move } from './FightOrder'
import { configure } from './arsenal'
import { Fragment } from 'react'
import { group } from './ledger'
import { breakdown } from './supplyReplay'
import { SupplyFights, EncounterDetail, moveSource } from './SupplyFights'
import { useEffect, useState, useMemo, useRef } from 'react'
import { ArrowLeft, ArrowUp, ArrowDown, Check, ChevronRight, GitFork, Swords, Undo2 } from 'lucide-react'
import { type Stage } from '../games/elden-ring/preparation'
import { label, track, type Key, type Sheet } from './model'
import { type Desk } from './logic'
import { Loadout, Stones } from './Weapons'
import { results, fight, type Fight } from './readiness'
import { inspectPlan, title } from './plan'
import { battles, moveBattle, detour, seven, loot, supplyIds, underground } from './trial'
import { SupplyPoint } from './Combat'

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

  const [all, showAll] = useState(true)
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
    ;['力气', '灵巧', '智力'].forEach((stat, i) => {
      if (before.values[i + 1] !== after.values[i + 1])
        changes.push(stat + ' ' + before.values[i + 1] + ' → ' + after.values[i + 1])
    })
  }
  const focus = active.host,
    encounter = active.source,
    s = r?.report.get(focus)
  const selectedHosts = new Set(checked.map((x) => x.host))
  const everything = all || !checked.length || !selectedHosts.has(focus)
  const main = battles(d)
  const list = everything ? main : main.filter((k) => selectedHosts.has(k))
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
    detail.current?.scrollTo(0, 0)
    if (matchMedia('(max-width:760px)').matches)
      requestAnimationFrame(() => detail.current?.scrollIntoView({ block: 'start' }))
  }
  function preview(from: string, to: string): Move {
    const a = entries.find((row) => row.id === from)
    const b = entries.find((row) => row.id === to)
    if (!a || !b) return { error: '未找到战斗' }
    const message = a.name + ' → ' + b.name + (entries.indexOf(a) < entries.indexOf(b) ? '之后' : '之前')
    if (a.source && b.source && a.host === b.host) {
      const stage = group(v, a.host)!
      const change = moveSource(d, stage, a.source.id, entries.indexOf(b) - entries.indexOf(a))
      return change.error ? { error: change.error } : { next: change.next, message }
    }
    if (a.source || b.source) return { error: '补给战只能在同一组内排序' }
    const change = moveBattle(d, a.host, b.host)
    return change.next ? { next: change.next, message } : { error: change.error }
  }
  function applyMove(from: string, move: Move) {
    if ('error' in move) return notify(move.error)
    choose(from)
    update(move.next, move.message)
  }
  const move = (k: Key, other: Key) => applyMove(k, preview(k, other))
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
    edit: (prep, msg) => update(configure({ ...d, prep }, { preference: prep }), msg),
  }
  const planned = checked.filter((x) => !x.source)
  const crossing = planned.filter((x) => d.route.indexOf(x.host) !== desk.v.d.route.indexOf(x.host))
  const impact = planned.flatMap((row) => {
    const before = beforeRows.find((x) => x.id === row.id)
    if (!before) return []
    const diff = before.status !== row.status ? [before.status + ' → ' + row.status] : []
    const added = row.issues.filter((x) => !before.issues.includes(x))
    const cleared = before.issues.filter((x) => !row.issues.includes(x))
    if (added.length) diff.push('新增 ' + added.join('、'))
    if (cleared.length) diff.push('消除 ' + cleared.join('、'))
    return diff.length ? [row.name + ' · ' + diff.join(' · ')] : []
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
              <h2>{checked.length ? score + ' / ' + checked.length + ' 场达标' : '战斗顺序'}</h2>
              {first ? (
                <button className="bad" onClick={() => show(first)}>
                  {first.name}有缺口
                  <ChevronRight />
                </button>
              ) : (
                <b className="unchecked">共 {entries.length} 场</b>
              )}
            </div>
            <p>
              拖动左侧手柄排序，点战斗调整准备。
              {entries.some((row) => row.source) && '补给战可在同一组内移动。'}
            </p>
            {magic && (
              <p className="storyNote">
                手填示例 · 原计划等级 55，打完罗蕾塔再去拿陨石杖。点红狼右侧的
                ↑，看看月隐和法杖有什么变化。
              </p>
            )}
            {selectedHosts.size > 0 && selectedHosts.size < main.length && (
              <div className="timelineBar">
                <button aria-pressed={everything} onClick={() => showAll(true)}>
                  全部战斗 · {entries.length}
                </button>
                <button
                  aria-pressed={!everything}
                  onClick={() => {
                    showAll(false)
                    if (!selectedHosts.has(focus)) choose(checked[0].id)
                  }}
                >
                  战前计划
                </button>
              </div>
            )}
            {notice && (
              <p role="alert" className="bad">
                {notice}
              </p>
            )}
            <FightOrder preview={preview} commit={applyMove}>
              {list.map((k, i) => {
                const stage = group(v, k)
                const row = entries.find((x) => x.id === k)!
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
                          const rows = breakdown(stage).rows
                          const to = rows[rows.findIndex((row) => row.id === id) + offset]
                          if (to) applyMove('site/' + id, preview('site/' + id, 'site/' + to.id))
                        }}
                      />
                    )}
                    <div
                      data-fight={k}
                      className={'fightRow ' + (k === focus && !encounter ? 'selected' : '')}
                    >
                      {list.length > 1 && <OrderGrip name={row.name} />}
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
                      </button>
                      <div className="nudge">
                        <button
                          aria-label={'提前' + title(k)}
                          title={'提前' + title(k)}
                          disabled={i === 0}
                          onClick={() => move(k, list[i - 1])}
                        >
                          <ArrowUp />
                        </button>
                        <button
                          aria-label={'推后' + title(k)}
                          title={'推后' + title(k)}
                          disabled={i === list.length - 1}
                          onClick={() => move(k, list[i + 1])}
                        >
                          <ArrowDown />
                        </button>
                      </div>
                    </div>
                  </Fragment>
                )
              })}
            </FightOrder>
            {impact.length > 0 && (
              <div className="effect">
                <small>与草稿相比 · 武器与缺口变化</small>
                {impact.map((line) => (
                  <p key={line}>{line}</p>
                ))}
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
