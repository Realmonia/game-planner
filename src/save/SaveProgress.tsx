import { useMemo, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { Database, X, ArrowRight, Check, AlertTriangle, RefreshCw } from 'lucide-react'
import { isBattle, keys, rules, steps, type Key } from '../games/elden-ring/progress'
import { questOutcomes } from '../games/elden-ring/objectives'
import { by, blank, type Journey, type Plan } from '../journey/model'
import { emptyIntent, targetName, upsert } from '../journey/goals'
import { FloatingGuide, SaveFileControl } from './controls'
import { readSave, type SaveSlot } from './reader'
import { readEvents } from './events'
import { continueRoute, sameCharacter } from './continue'
import { inventoryFor } from './inventory'
import styles from './progress.css?inline'

const names = ['生命力', '集中力', '耐力', '力气', '灵巧', '智力', '信仰', '感应']
const pages = ['剩余路线', '游戏进度', '装备与材料'] as const
function readCharacter(slot: SaveSlot) {
  const events = readEvents(slot)
  const inventory = inventoryFor(slot)
  const battles = events.done.filter(isBattle)
  return { slot, events, inventory, battles }
}
type Character = ReturnType<typeof readCharacter>
function time(seconds: number) {
  return Math.floor(seconds / 3600) + ' 小时 ' + (Math.floor(seconds / 60) % 60) + ' 分'
}

export function SaveProgress({
  plan,
  journey,
  editing,
}: {
  plan: Plan
  journey: Journey
  editing: boolean
}) {
  const ref = useRef<HTMLDialogElement>(null)
  const [slots, setSlots] = useState<SaveSlot[]>([])
  const [selected, select] = useState<number>()
  const [sync, setSync] = useState(false)
  const [error, setError] = useState('')
  const [note, setNote] = useState('')
  const [tab, setTab] = useState<(typeof pages)[number]>(pages[0])
  const [target, pick] = useState<Key>()
  const [manual, mark] = useState<Key[]>([])
  const active = slots.find((s) => s.slot === selected)
  const data = useMemo(() => active && readCharacter(active), [active])
  const focused = useMemo(
    () => (target ? { ...blank(), intent: upsert(emptyIntent(), target, 'must') } : plan),
    [target, plan],
  )
  const report = useMemo(() => {
    if (!data || data.slot.cycle !== 1) return
    return continueRoute(focused, data.events, data.inventory, data.slot.stats, manual)
  }, [focused, data, manual])
  const reset = (id?: number) => {
    select(id)
    pick(undefined)
    mark([])
    setTab(pages[0])
    setNote('')
  }
  function load(bytes: Uint8Array, automatic: boolean) {
    const list = readSave(bytes)
    if (!list.length) throw Error('没有找到可读取的角色。')
    const next = list.find((s) => s.slot === selected)
    if (automatic) {
      if (!active || !next || !sameCharacter(active, next))
        throw Error('存档角色、周目或进度发生异常变化，请手动核对后重新读取。')
      const latest = readEvents(next)
      if (latest.incomplete) throw Error('事件记录不完整，请重新读取。')
      if (
        data?.events.done.some((k) => isBattle(k) && latest.pending.includes(k)) ||
        (data?.events.ended && !latest.ended) ||
        data?.events.graces.some((g) => !latest.graces.includes(g)) ||
        data?.events.encounters.some((id) => !latest.encounters.includes(id))
      )
        throw Error('检测到战斗或结局进度回退，已保留上一次的结果。请手动重新读取。')
      const fresh = latest.done.filter((k) => !data?.events.done.includes(k))
      const newGraces = latest.graces.filter((k) => !data?.events.graces.includes(k))
      setNote(
        '已同步' +
          (fresh.length
            ? ' · 新完成' +
              fresh
                .slice(0, 3)
                .map((k) => steps[k].name)
                .join('、')
            : '') +
          (newGraces.length ? ' · 新增 ' + newGraces.length + ' 处赐福' : ''),
      )
      mark((prev) => prev.filter((k) => !latest.done.includes(k) && !latest.pending.includes(k)))
    } else {
      // 手动切换文件时绝不沿用另一份存档的进度。
      if (!active || !next || !sameCharacter(active, next) || list.length !== 1)
        reset(list.length === 1 ? list[0].slot : undefined)
      else {
        mark([])
        setNote('已重新读取')
      }
    }
    setSlots(list)
  }
  const hasPlan = !!target || !!journey.items.length || !!journey.seq.length
  const title = target ? targetName(target) : plan.name
  const remaining = journey.items.filter((v) => !plan.checked.includes(v.id))
  const lines = active
    ? [
        error
          ? '读取异常，显示上一次进度'
          : !report
            ? '仅支持首周目规划'
            : !hasPlan
              ? '请先生成路线或选择临时目标'
              : report.notices[0] ||
                (report.actions.length
                  ? '存档路线 · 剩余 ' + report.actions.length + ' 项'
                  : '当前没有待办行动'),
        ...(report?.actions
          .slice(0, 3)
          .map(
            (a) =>
              a.place +
              ' · ' +
              a.name +
              (a.warnings.length ? ' · ' + a.warnings[0] : a.confirm ? ' · 请核对' : ''),
          ) ?? []),
      ]
    : [
        !journey.items.length
          ? '请先生成路线'
          : remaining.length
            ? '执行清单 · 剩余 ' + remaining.length + ' 项'
            : '已勾选全部行动',
        ...remaining.slice(0, 3).map((v) => v.label),
      ]
  const targets =
    data &&
    keys.filter(
      (k) =>
        k === target ||
        (!data.events.done.includes(k) &&
          !rules[k].oneOf &&
          (isBattle(k) || questOutcomes[k] || (rules[k].terminal && !data.events.ended))),
    )
  return (
    <>
      <style>{styles}</style>
      <button
        className={'saveOpen' + (active ? ' linked' : '') + (error ? ' warn' : '')}
        aria-label="游戏存档"
        aria-haspopup="dialog"
        title={error || (sync ? '正在自动同步，点此查看或停止' : '读取游戏存档，查看剩余路线')}
        onClick={() => ref.current?.showModal()}
      >
        {error ? <AlertTriangle /> : sync ? <RefreshCw /> : <Database />}
        <span>{sync ? '同步中' : active ? '剩余路线' : '游戏存档'}</span>
      </button>
      <FloatingGuide title={title} lines={lines} />
      {createPortal(
        <dialog ref={ref} className="saveProgress" aria-label="游戏存档与剩余路线">
          <div className="saveTitle">
            <div>
              <small>艾尔登法环 · 电脑原版</small>
              <h2>从游戏存档继续</h2>
            </div>
            <button aria-label="关闭存档面板" onClick={() => ref.current?.close()}>
              <X />
            </button>
          </div>
          <div className="saveBody">
            <SaveFileControl
              active={!!active}
              onFile={load}
              onSyncChange={setSync}
              onError={setError}
              onClear={() => {
                setSlots([])
                reset()
              }}
            />
            {error && data && <p className="warn">当前仍显示上一次读取结果。</p>}
            {!slots.length && (
              <section className="saveWelcome">
                <h3>已玩到半途，也能接着排</h3>
                <p>
                  在 Windows 文件资源管理器地址栏输入 <code>%APPDATA%\EldenRing</code>
                  ，进入数字文件夹，选择 <code>ER0000.sl2</code>
                  。若浏览器限制访问，请用「单次读取」或本机启动方式。
                </p>
                <p>
                  选择角色后，这里会按当前方案重算剩余行动。原方案与清单勾选保持不变。没有方案也可以临时选一个目标。
                </p>
                <p>
                  进度只在本页使用。刷新即清除，也不会写进导出的方案。可关闭面板，用顶栏的浮窗看下一步。
                </p>
              </section>
            )}
            {!!slots.length && (
              <div className="saveCharacter">
                <label>
                  角色{' '}
                  <select
                    aria-label="存档角色"
                    disabled={sync}
                    value={selected ?? ''}
                    onChange={(e) => reset(Number(e.target.value))}
                  >
                    <option value="" disabled>
                      请选择
                    </option>
                    {slots.map((s) => (
                      <option key={s.slot} value={s.slot}>
                        {s.slot + 1} · {s.name} · {s.level} 级
                      </option>
                    ))}
                  </select>
                </label>
                {active && (
                  <span>
                    {active.cycle ? '第 ' + active.cycle + ' 周目' : '周目待确认'} ·{' '}
                    {time(active.seconds)}
                  </span>
                )}
                {sync && slots.length > 1 && <small>切换角色前请先停止自动同步。</small>}
                {note && (
                  <small className="good" role="status">
                    {note}
                  </small>
                )}
              </div>
            )}
            {data && (
              <>
                <div className="saveTabs">
                  {pages.map((page) => (
                    <button key={page} aria-pressed={tab === page} onClick={() => setTab(page)}>
                      {page}
                    </button>
                  ))}
                </div>
                {tab === pages[0] &&
                  (report ? (
                    <>
                      <div className="saveTarget">
                        <label>
                          按什么目标继续
                          <select
                            aria-label="按什么目标继续"
                            value={target ?? ''}
                            onChange={(e) => pick((e.target.value || undefined) as Key | undefined)}
                          >
                            <option value="">当前方案 · {plan.name}</option>
                            <optgroup label="临时目标 · 首领、支线或结局">
                              {targets?.map((k) => (
                                <option key={k} value={k}>
                                  {targetName(k)}
                                </option>
                              ))}
                            </optgroup>
                          </select>
                        </label>
                        <small>
                          {target
                            ? '只排这个目标，不覆盖原方案。'
                            : editing
                              ? '使用上次已应用的目标。'
                              : '原路线与手动勾选保持不变。'}
                        </small>
                      </div>
                      {!hasPlan && <p>请选择临时目标，或回到「周目目标」生成路线。</p>}
                      <div className="saveSummary">
                        <span>
                          <b>
                            {target ? Number(data.events.done.includes(target)) : report.finished.length}
                          </b>
                          {target ? '已完成目标' : '原路线已完成'}
                        </span>
                        <span>
                          <b>{report.actions.length}</b>剩余行动
                        </span>
                        <span>
                          <b>{report.owned.length}</b>目标装备已持有
                        </span>
                      </div>
                      {report.owned.length > 0 && (
                        <details>
                          <summary>库存已匹配，不再安排获取</summary>
                          <p>{report.owned.join('、')}</p>
                        </details>
                      )}
                      {data.events.notes.length > 0 && (
                        <section className="saveNotes">
                          {data.events.notes.map((t) => (
                            <p key={t}>{t}</p>
                          ))}
                        </section>
                      )}
                      {report.notices.map((n) => (
                        <p className="warn" key={n}>
                          {n}
                        </p>
                      ))}
                      {!!manual.length && (
                        <div className="saveMarks">
                          手动确认过的行动
                          {manual.map((k) => (
                            <button key={k} onClick={() => mark(manual.filter((x) => x !== k))}>
                              {steps[k].name} · 撤销
                            </button>
                          ))}
                        </div>
                      )}
                      {report.confirm.map((k) => (
                        <button key={k} className="saveMark" onClick={() => mark([...manual, k])}>
                          确认已完成「{steps[k].name}」
                        </button>
                      ))}
                      {report.actions.length > 0 ? (
                        <>
                          <p className="saveComment">
                            按最近一次存档试排。未识别的行动按尚未完成列出，已做过可手动确认。涉及剧情分歧时请先核对。
                          </p>
                          <ol className="saveList">
                            {report.actions.map((a, i) => (
                              <li key={a.id} data-action={a.id}>
                                {i === 0 ? <ArrowRight /> : <b>{i + 1}</b>}
                                <div>
                                  <small>
                                    {i === 0 ? '下一步 · ' : ''}
                                    {a.place}
                                  </small>
                                  <h3>{a.name}</h3>
                                  <p>{a.detail}</p>
                                  {a.warnings.map((w) => (
                                    <p key={w} className="warn">
                                      {w}
                                    </p>
                                  ))}
                                </div>
                                {a.confirm && (
                                  <button
                                    className="saveMark"
                                    title="存档未确认，可手动标记"
                                    onClick={() => mark([...manual, a.confirm!])}
                                  >
                                    <Check />
                                    已做过
                                  </button>
                                )}
                              </li>
                            ))}
                          </ol>
                        </>
                      ) : (
                        hasPlan && (
                          <p>
                            {report.notices.length
                              ? '没有可以继续安排的行动，请核对上方提示。'
                              : '当前目标无需再安排行动。'}
                          </p>
                        )
                      )}
                    </>
                  ) : (
                    <p>目前只为本体第一周目重算路线。可在其他页签查看读取结果。</p>
                  ))}
                {tab === pages[1] && <World data={data} />}
                {tab === pages[2] && <Items data={data} />}
              </>
            )}
          </div>
        </dialog>,
        document.body,
      )}
    </>
  )
}

function World({ data: { events, battles, slot } }: { data: Character }) {
  return (
    <>
      <p>
        已死亡 {slot.deaths} 次 · {events.ended ? '本周目已看过结局' : '未确认已看过结局'}
      </p>
      <div className="saveGrid">
        {names.map((n, i) => (
          <span key={n}>
            {n} <b>{slot.stats[i]}</b>
          </span>
        ))}
      </div>
      <details open>
        <summary>已击败的首领与敌人 · {battles.length}</summary>
        <div className="saveGrid">
          {battles.map((k) => (
            <span key={k}>{steps[k].name}</span>
          ))}
        </div>
      </details>
      <details>
        <summary>地区战斗记录 · {events.encounters.length}（与首领列表有重叠）</summary>
        <div className="saveGrid">
          {events.encounters.map((k) => (
            <span key={k}>{by[k]?.name}</span>
          ))}
        </div>
      </details>
      <details>
        <summary>已解锁的赐福 · {events.graces.length}</summary>
        <div className="saveGrid">
          {events.graces.map((name, i) => (
            <span key={i}>{name}</span>
          ))}
        </div>
      </details>
      <details>
        <summary>已确认的剧情与探索</summary>
        <div className="saveGrid">
          {events.done
            .filter((k) => !isBattle(k))
            .map((k) => (
              <span key={k}>{steps[k].name}</span>
            ))}
        </div>
      </details>
      <small>仅列出能对应到本体资料的记录。未列出不代表未完成。</small>
    </>
  )
}

function Items({ data: { inventory } }: { data: Character }) {
  const [filter, search] = useState('')
  const rows = [...inventory.gear.values()].filter(
    (g) => g.item.name.includes(filter.trim()) || g.item.group.includes(filter.trim()),
  )
  return (
    <>
      <h3>强化材料与消耗品</h3>
      <small>数量为背包持有，仓库另列。战前核对只扣减背包中的材料。</small>
      <div className="saveGrid">
        {[...inventory.stock].map(([name, s]) => (
          <span key={name}>
            {name} <b>{s.carried}</b>
            {s.stored > 0 && ' · 仓库 ' + s.stored}
          </span>
        ))}
      </div>
      <label>
        已匹配装备、战灰与法术 · {inventory.gear.size}
        <input
          type="search"
          value={filter}
          aria-label="筛选持有物品"
          placeholder="输入名称或类别"
          onChange={(e) => search(e.target.value)}
        />
      </label>
      <small>同种物品合并，显示最高强化等级。未识别的物品不会计入，未列出不代表从未获得。</small>
      <div className="saveGrid">
        {rows.map((g) => (
          <span key={g.item.id}>
            {g.item.name}
            {g.level > 0 && ' +' + g.level} <b>×{g.carried + g.stored}</b>
            {g.stored > 0 && ' · 仓库 ' + g.stored}
          </span>
        ))}
      </div>
      {!rows.length && <p>没有匹配的物品。</p>}
    </>
  )
}
