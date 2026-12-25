import { OutfitEditor } from './OutfitEditor'
import { useMemo, useState, useRef } from 'react'
import { ArrowRight, Check, Flag, Plus, X, Search, MapPin, Swords, Route, PenLine } from 'lucide-react'
import { Panorama } from '../art'
import { label } from '../planning/model'
import { atlas } from '../games/elden-ring/world'
import { blank, keys, steps, by, project, type Plan, type Journey } from './model'
import {
  derive,
  readIdea,
  editorFor,
  upsert,
  measure,
  priorities,
  modes,
  targetName,
  type Editor,
  type Mode,
  type Priority,
} from './goals'
import { rules, type Key } from '../games/elden-ring/progress'

const category = (k: Key) =>
  ['veil', 'sword', 'bolt', 'charm', 'ring', 'knife', 'amber'].includes(k)
    ? '装备与物品'
    : rules[k].terminal
      ? '结局'
      : steps[k].boss || k === 'shadow'
        ? '战斗'
        : ['altus', 'lift', 'cliff', 'nokron', 'capital', 'lakeRot', 'moon', 'rold'].includes(k)
          ? '区域'
          : '剧情'
const categories = ['全部', '装备与物品', '战斗', '剧情', '区域', '结局']
const common: Key[] = ['veil', 'sword', 'mend', 'charm', 'altus', 'radahn', 'bolt']
const title = (k: Key) => (k === 'veil' ? '取得名刀月隐' : targetName(k))
const preferenceNote: Record<Priority, string> = {
  boss: '优先比较进度路线的 Boss 数。',
  steps: '优先比较完成目标所需的进度步骤。',
  travel: '优先减少离开后再次到访同一区域的次数。',
}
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
  const [error, report] = useState('')
  const [filter, categoryFilter] = useState('全部')
  const [query, search] = useState('')
  const picker = useRef<HTMLDialogElement>(null)
  const result = useMemo(
    () => derive(base, intent, e.fresh ? [] : j.seq),
    [base, intent, e.fresh, j.seq],
  )
  const future = useMemo(
    () => (!draft && active ? j : result.plan ? project(result.plan) : null),
    [result, draft, active, j],
  )
  const counts = future ? measure(future.seq) : undefined
  const change = (fields: Partial<Editor>) => {
    report('')
    update({ ...e, ...fields })
  }
  const choose = (k: Key, mode?: Mode) => change({ intent: upsert(intent, k, mode) })
  const selected = (k: Key) => intent.targets.some((t) => t.key === k)
  const choices = keys.filter(
    (k) =>
      (filter === '全部' ||
        category(k) === filter ||
        (filter === '剧情' && k === 'sword') ||
        (filter === '战斗' && steps[k].boss)) &&
      (
        title(k) +
        steps[k].name +
        label(k) +
        by[k].short +
        atlas[steps[k].place].name +
        (k === 'sword' ? '拉尼菈妮支线' : k === 'mend' ? '通关' : '')
      ).includes(query.trim()),
  )
  const parse = () => {
    const parsed = readIdea(text, intent)
    if (parsed.errors.length) {
      report('未识别或有冲突 · ' + parsed.errors.join('、') + '。请分开填写或从目标库选择。')
      return
    }
    change({ text: '', intent: parsed.intent })
  }
  const dirty = !!draft || !active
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
              maxLength={26}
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
              <button onClick={sample}>载入月隐示例</button>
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
              <button
                className="openLibrary"
                onClick={() => {
                  search('')
                  categoryFilter('全部')
                  picker.current?.showModal()
                }}
              >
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
                placeholder="拿月隐，完成菈妮支线，少打 Boss 通关"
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
            <div className="targetRows">
              {intent.targets.map(({ key: k, mode }) => (
                <div className={'goal goal-' + mode} key={k} data-target={k}>
                  {mode === 'exclude' ? <X /> : mode === 'must' ? <Flag /> : <MapPin />}
                  <span>{title(k)}</span>
                  <select
                    value={mode}
                    aria-label={label(k) + '目标类型'}
                    onChange={(event) => choose(k, event.target.value as Mode)}
                  >
                    {Object.entries(modes).map(([value, name]) => (
                      <option key={value} value={value}>
                        {name}
                      </option>
                    ))}
                  </select>
                  <button aria-label={'移除目标' + label(k)} title="移除目标" onClick={() => choose(k)}>
                    <X />
                  </button>
                </div>
              ))}
            </div>
            {common.some((k) => !selected(k)) && (
              <div className="quickGoals">
                <small>{intent.targets.length ? '快速添加' : '常用目标'}</small>
                <div>
                  {common
                    .filter((k) => !selected(k))
                    .map((k) => (
                      <button key={k} onClick={() => choose(k, 'must')}>
                        <Plus />
                        {k === 'sword' ? '菈妮支线' : k === 'mend' ? '通关' : label(k)}
                      </button>
                    ))}
                </div>
              </div>
            )}
            {intent.targets.some((t) => t.mode === 'wish') && (
              <small>尽量达成的目标按列表顺序尝试，合计最多增加 3 步，不增加进度路线的 Boss。</small>
            )}
          </section>
          <section className="block goalResult">
            <h2>路线偏好</h2>
            <div className="goalPriorities" role="group" aria-label="路线偏好">
              {(Object.keys(priorities) as Priority[]).map((k) => (
                <button
                  key={k}
                  aria-pressed={intent.priority === k}
                  onClick={() => change({ intent: { ...intent, priority: k } })}
                >
                  {k === 'boss' ? <Swords /> : k === 'steps' ? <Route /> : <MapPin />}
                  {priorities[k]}
                </button>
              ))}
            </div>
            <small>{preferenceNote[intent.priority]}只比较已收录的常规路线，取材战另计。</small>
            <label className="strictBoss">
              <input
                type="checkbox"
                checked={intent.avoid}
                onChange={(ev) => change({ intent: { ...intent, avoid: ev.target.checked } })}
              />
              不打 Boss <small>严格限制</small>
            </label>
            <div className="goalSummary" aria-live="polite">
              {future && counts && result.plan ? (
                <>
                  <div className="routeNumbers">
                    <div>
                      <strong>{counts.steps + future.items.filter((x) => x.gear).length}</strong> 步
                    </div>
                    <div>
                      <strong>{counts.boss}</strong> Boss
                    </div>
                    <div>
                      <strong>{counts.travel}</strong> 次折返
                    </div>
                  </div>
                  <p>
                    {future.seq.includes('lift')
                      ? '亚坛 · 大升降机'
                      : future.seq.includes('cliff')
                        ? '亚坛 · 古遗迹断崖'
                        : future.seq.length
                          ? '起步 · ' + label(future.seq[0])
                          : '开局获取 · 详见执行清单'}
                    {result.plan.via && future.seq.includes(result.plan.via) ? '（沿用手选）' : ''}
                    {future.seq.includes('intel') ? '　/　布莱泽调查' : ''}
                  </p>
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
          已收录 {keys.length} 个进度目标和 1,313
          件装备与法术。文字输入使用本地关键词匹配，选择和草稿只保存在本机。
        </small>
      </div>
      <dialog ref={picker} className="goalPicker" aria-label="选择周目目标">
        <div className="spread">
          <h2>添加目标</h2>
          <button aria-label="关闭目标库" onClick={() => picker.current?.close()}>
            <X />
          </button>
        </div>
        <label className="librarySearch">
          <Search />
          <input
            aria-label="搜索目标"
            placeholder="搜索装备、Boss、任务或区域"
            value={query}
            onChange={(ev) => search(ev.target.value)}
          />
        </label>
        <div className="goalCategories">
          {categories.map((c) => (
            <button aria-pressed={filter === c} key={c} onClick={() => categoryFilter(c)}>
              {c}
            </button>
          ))}
        </div>
        <div className="pickList scroll">
          {choices.map((k) => (
            <button
              key={k}
              aria-pressed={selected(k)}
              onClick={() => choose(k, selected(k) ? undefined : 'must')}
            >
              {selected(k) ? <Check /> : <Plus />}
              <span>{title(k)}</span>
              <small>{atlas[steps[k].place].name}</small>
            </button>
          ))}
          {!choices.length && <p>没有找到，试试其他关键词。</p>}
        </div>
        <div className="spread">
          <small>已选 {intent.targets.length} 项</small>
          <button className="primary" onClick={() => picker.current?.close()}>
            完成选择
          </button>
        </div>
      </dialog>
    </main>
  )
}
