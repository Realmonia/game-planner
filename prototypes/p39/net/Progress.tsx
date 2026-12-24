import { useState, type ReactNode } from 'react'
import { Check, Compass, Flag, GitBranch, Network, Undo2, X } from 'lucide-react'
import { Terrain } from '../../../src/art'
import {
  analyze,
  defaults,
  engine,
  initial,
  presets,
  snapshot,
  type RecordState,
} from '../../../src/games/elden-ring/progress'
import { atlas, sources } from '../../../src/games/elden-ring/world'
import { keys, steps, rules, label, type Sheet, type Key } from '../model'
const statuses = {
  ready: '可执行',
  done: '已完成',
  later: '可推进',
  lost: '已错过',
  restricted: '受限制',
  unknown: '待核对',
}
export function Progress({ begin }: { begin: (d: Sheet) => void }) {
  const [history, record] = useState<RecordState[]>([initial])
  const [goals, update] = useState<Key[]>(defaults)
  const [focus, pick] = useState<Key>('altus')
  const [merged, setMerged] = useState(false)
  const [all, expand] = useState(false)
  const [avoid, limit] = useState(false)
  const [blade, prefer] = useState(false)
  const facts = history.at(-1)!
  const a = analyze(facts, goals, avoid, blade)
  const done = keys.filter((k) => facts[k] === true)
  const choices = (all || !goals.length ? a.available : a.useful)
    .slice()
    .sort((x, y) => Number(y === a.next) - Number(x === a.next))
  const inspect = (k: Key) => {
    pick(k)
    setMerged(false)
  }
  const track = (k: Key) => {
    update([...goals, k])
    inspect(k)
  }
  const complete = (k: Key) => {
    const effect = a.impact(k, goals)
    const risk = effect.closes.length
      ? '将错过' + effect.closes.map(label).join('、')
      : k === 'delivered' && !facts.charm
        ? '交刀后无法再拿魔力对蝎'
        : ''
    if (!risk || confirm(risk + '。确认已在游戏里完成？')) record([...history, effect.after])
  }
  function node(k: Key, n?: number) {
    return (
      <details key={k} className="milestone">
        <summary>
          <span>
            {n ? n + ' · ' : ''}
            {steps[k].name}
          </span>
          <small className={a.status(k) === 'ready' ? 'good' : a.status(k) === 'lost' ? 'bad' : ''}>
            {statuses[a.status(k)]}
          </small>
        </summary>
        <div>
          <p>{steps[k].detail}</p>
          <div className="spread">
            <a href={sources[steps[k].source]} target="_blank" rel="noreferrer">
              {atlas[steps[k].place].name} · 联网资料
            </a>
            {!goals.includes(k) && <button onClick={() => track(k)}>追踪</button>}
          </div>
        </div>
      </details>
    )
  }
  function tree(k: Key, path: Key[] = []): ReactNode {
    const from = a.status(k) === 'done' || path.includes(k) ? [] : engine.parents(facts, k)
    return (
      <div className="branch" key={k}>
        {node(k)}
        {from.length > 0 && (
          <>
            <small>{rules[k].oneOf ? '任选其一' : from.length > 1 ? '全部需要' : '前置'}</small>
            <div className={path.length === 0 && from.length === 2 ? 'fork' : 'sub'}>
              {from.map((x) => tree(x, [...path, k]))}
            </div>
          </>
        )}
      </div>
    )
  }
  return (
    <div className="progress">
      <div className="progressMain">
        <Terrain />
        <div className="spread">
          <h2>
            <Flag />
            周目目标{' '}
            <small>
              {goals.filter((k) => a.status(k) === 'done').length} / {goals.length} 已完成
            </small>
          </h2>
          <select aria-label="添加实玩目标" value="" onChange={(e) => track(e.target.value as Key)}>
            <option value="" disabled>
              ＋ 添加目标
            </option>
            {keys
              .filter((k) => !goals.includes(k))
              .map((k) => (
                <option key={k} value={k}>
                  {steps[k].name}
                </option>
              ))}
          </select>
        </div>
        <div className="goals">
          {goals.map((k) => (
            <div key={k}>
              <button aria-pressed={!merged && k === focus} onClick={() => inspect(k)}>
                {label(k)}
              </button>
              <button
                aria-label={'移除' + label(k)}
                onClick={() => {
                  const other = goals.filter((n) => n !== k)
                  update(other)
                  if (focus === k && other.length) inspect(other[0])
                }}
              >
                <X />
              </button>
            </div>
          ))}
        </div>
        <div className="tabs">
          <button aria-pressed={!merged} onClick={() => setMerged(false)}>
            <GitBranch />
            前置关系
          </button>
          <button aria-pressed={merged} onClick={() => setMerged(true)}>
            合并路线 · {a.active.length} 步
          </button>
          <button
            className="primary"
            onClick={() => begin({ goals, base: facts, route: [], avoid, blade, excluded: [] })}
          >
            <Network />
            以此进度打开全网
          </button>
        </div>
        {goals.includes('charm') && !facts.charm && a.active.includes('delivered') && (
          <p className="attention">
            {a.active.includes('charm') ? '先领魔力对蝎，再向菈妮交刀。' : '留意交刀后会错过魔力对蝎。'}
          </p>
        )}
        {a.partial && <p className="bad">部分目标受限或已错过，合并路线仅显示可推进部分。</p>}
        {merged ? (
          a.active.length ? (
            a.active.map((k, i) => node(k, i + 1))
          ) : (
            <p>当前没有待推进的合并步骤。</p>
          )
        ) : (
          tree(focus)
        )}
      </div>
      <div className="livePanel">
        <div className="spread">
          <h3>
            <Compass />
            实际进度 · {done.length} 项
          </h3>
          <button disabled={history.length < 2} onClick={() => record(history.slice(0, -1))}>
            <Undo2 />
            撤销记录
          </button>
        </div>
        <details className="prefs">
          <summary>
            已确认进度与偏好{avoid ? ' · 禁止 Boss' : ''}
            {blade ? ' · 偏好断崖' : ''}
          </summary>
          <p>{done.map(label).join('、') || '还没有进度'}</p>
          <select
            aria-label="载入示例进度"
            value=""
            onChange={(e) =>
              record([...history, snapshot(presets[e.target.value as keyof typeof presets])])
            }
          >
            <option value="" disabled>
              更换示例进度
            </option>
            <option value="empty">空白开局</option>
            <option value="lake">湖区</option>
            <option value="window">交刀前</option>
          </select>
          <label>
            <input type="checkbox" checked={avoid} onChange={(e) => limit(e.target.checked)} />
            不再打 Boss
          </label>
          <label>
            <input type="checkbox" checked={blade} onChange={(e) => prefer(e.target.checked)} />
            顺路拿蛇神弯刀
          </label>
        </details>
        <div className="spread">
          <h3>当前可执行</h3>
          <button onClick={() => expand(!all)}>{all ? '只看相关' : '查看全部'}</button>
        </div>
        {!choices.length && <p>当前没有相关行动，可查看全部。</p>}
        {choices.map((k) => {
          const effect = a.impact(k, goals)
          return (
            <details key={k} open={k === a.next} className="action">
              <summary>
                {steps[k].name}
                <small>{k === a.next ? '建议下一步' : atlas[steps[k].place].name}</small>
              </summary>
              <p>{steps[k].detail}</p>
              <small>
                关联 ·{' '}
                {a.dependencies
                  .filter((g) => g.chain.has(k))
                  .map((g) => label(g.g))
                  .join('、') || '自由探索'}
              </small>
              {effect.unlocks.length > 0 && <small>解锁 · {effect.unlocks.map(label).join('、')}</small>}
              {effect.closes.length > 0 && (
                <p className="bad">将错过{effect.closes.map(label).join('、')}</p>
              )}
              <div className="spread">
                <button onClick={() => inspect(k)}>查看前置</button>
                <button
                  className="primary"
                  aria-label={'记录完成' + steps[k].name}
                  onClick={() => complete(k)}
                >
                  <Check />
                  记录完成
                </button>
              </div>
            </details>
          )
        })}
        <small>示例记录仅留在本页。试排不会勾选完成。</small>
      </div>
    </div>
  )
}
