import { FightOrder, OrderGrip } from './FightOrder'
import { configure } from './arsenal'
import { Fragment } from 'react'
import { group } from './ledger'
import { regionalDefault, type Move } from './trialOrder'
import visitStyles from './trialVisits.css?inline'
import { EncounterDetail } from './SupplyFights'
import { useEffect, useState, useMemo, useRef } from 'react'
import { ArrowLeft, ArrowUp, ArrowDown, Check, ChevronRight, GitFork, Swords, Undo2 } from 'lucide-react'
import { type Stage } from '../games/elden-ring/preparation'
import { type Key, label, track, type Sheet } from './model'
import { type Desk } from './logic'
import { Loadout, Stones } from './Weapons'
import { results, fight, type Fight } from './readiness'
import { inspectPlan, title } from './plan'
import { battles, detour, seven, loot, supplyIds, underground } from './trial'
import { SupplyPoint } from './Combat'

function Detour({ d, host, update }: { d: Sheet; host: Key; update: (d: Sheet, msg: string) => void }) {
  const r = detour(d, host)
  return (
    <div className="detour">
      <h4>
        <GitFork />
        {label(host)}前绕行取石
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
          <p>以试排中实际新增的取材战和拾取为准，采用前请检查其他场次。</p>
          {r.lost.length > 0 && (
            <p className="bad">这些行动会错过时限 · {r.lost.map(label).join('、')}</p>
          )}
          <button className="primary" onClick={() => update(r.next, '已试排地下绕行，检查各场进场状态')}>
            试排绕行 · 预计 +{r.stage.level}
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
function TrialGuide() {
  return (
    <details className="trialGuide">
      <summary aria-label="操作说明">
        操作说明<span>点战斗调整准备，拖动左侧手柄排序。</span>
      </summary>
      <dl>
        <dt>选多场</dt>
        <dd>
          先点第一场，按住 Shift 点最后一场，选中这一段。按住 Ctrl（Mac 用
          ⌘）逐场加选或取消。点「清除」取消多选。
        </dd>
        <dt>跨区移动</dt>
        <dd>
          拖任一已选战斗的手柄，整批按列表原顺序移动。比如选中红狼和满月女王，拖到碎星下沿，看到「碎星之后」再松手。
        </dd>
        <dt>移动整组</dt>
        <dd>
          拖地区名可移动本次到访的战斗。同一地区的回访单独成组。也可聚焦地区名或手柄，按 ↑ 或 ↓ 微调。
        </dd>
        <dt>补给联动</dt>
        <dd>
          进入试排时，系统会在取材时限内优先把自动补给战排到同区主战前。单拖主战只带走专供该场的自动补给战。手排和共享补给留在原位，想一起移动就一并选中。
        </dd>
        <dt>检查落点</dt>
        <dd>
          松手前查看「之前」或「之后」和联动提示。违反前置或取材时限时，整批不移动。拖动中按 Esc
          可取消这次拖动。
        </dd>
        <dt>撤销与采用</dt>
        <dd>
          点「撤销」或按 Ctrl + Z（Mac 用 ⌘ +
          Z）可撤销整批移动。进入时的自动归组可单独撤销。点「采用试排」写入周目，点「返回」放弃本次试排。
        </dd>
      </dl>
    </details>
  )
}

export function Trial({
  desk,
  seed,
  firstSource,
  cancel,
  commit,
}: {
  desk: Desk
  seed: Sheet
  firstSource?: string
  cancel: () => void
  commit: (d: Sheet) => void
}) {
  const [history, setHistory] = useState<{ d: Sheet; msg: string; grouped?: boolean }[]>(() => {
    const change = regionalDefault(seed)
    return change ? [{ ...change, grouped: true }] : []
  })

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
  const visible = (row: Fight) => everything || selectedHosts.has(row.host)
  const canSort = entries.filter(visible).length > 1
  const detail = useRef<HTMLElement>(null)
  const update = (next: Sheet, msg: string) => {
    // Show new prerequisite battles even when the player started in the
    // loadout-only tab. Most prerequisites don't have a loadout of their own.
    if (!everything && battles(next).some((k) => !main.includes(k))) showAll(true)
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
  function applyMove(from: string, move: Move) {
    if ('error' in move) return notify(move.error)
    choose(from)
    update(move.next, move.message)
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
      <style>{visitStyles}</style>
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
            <TrialGuide />
            {history.length === 1 && history[0].grouped && <small>{history[0].msg}，可撤销。</small>}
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
            <FightOrder
              key={String(everything)}
              v={v}
              rows={entries}
              visible={visible}
              active={active.id}
              commit={applyMove}
            >
              {(row, picked, previous, next) => {
                const k = row.host
                const stage = group(v, k)
                const danger = row.issues.length > 0
                const label = row.planned ? (danger ? '有缺口' : '达标') : '未设要求'
                const side = !!row.source
                return (
                  <div
                    key={row.id}
                    data-fight={side ? undefined : k}
                    data-encounter={row.source?.id}
                    data-picked={picked || undefined}
                    className={
                      (side ? 'encounter' : 'fightRow') +
                      (row.id === active.id ? (side ? ' highlight' : ' selected') : '')
                    }
                  >
                    {canSort && <OrderGrip name={row.name} />}
                    <button
                      className={side ? 'inspectEncounter' : 'fightName'}
                      aria-pressed={picked}
                      onClick={() => show(row)}
                    >
                      <div>
                        <small>
                          {side
                            ? '补给战 · ' + title(k) + '前'
                            : '第 ' + (d.route.indexOf(k) + 1) + ' 步'}
                        </small>
                        <strong>{row.name}</strong>
                      </div>
                      <div>
                        {!side && (
                          <small>
                            {stage && r?.report.has(k) && row.slots.filter((w) => w.chosen).length === 1
                              ? '下限 +' + stage.target
                              : row.sheet.values[0]
                                ? '等级 ' + row.sheet.values[0]
                                : '战前能力'}
                          </small>
                        )}
                        <span className={danger ? 'bad' : row.planned ? 'good' : ''}>
                          {!danger && row.planned && <Check />}
                          {label}
                          {row.status && ' · ' + row.status}
                        </span>
                      </div>
                    </button>
                    <div className={side ? 'supplyArrows' : 'nudge'}>
                      <button
                        aria-label={'提前' + row.name}
                        title={'提前' + row.name}
                        disabled={!previous}
                        onClick={previous}
                      >
                        <ArrowUp />
                      </button>
                      <button
                        aria-label={'推后' + row.name}
                        title={'推后' + row.name}
                        disabled={!next}
                        onClick={next}
                      >
                        <ArrowDown />
                      </button>
                    </div>
                  </div>
                )
              }}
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
                {seven(s) && <Detour host={focus} d={d} update={update} />}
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
