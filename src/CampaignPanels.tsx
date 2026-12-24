import { useState } from 'react'
import { ChevronDown } from 'lucide-react'
import { steps, engine, type Key, type RecordState } from './games/elden-ring/progress.ts'
import {
  type Campaign,
  stats,
  stops,
  seedCost,
  statGaps,
  weapons,
  bosses,
} from './games/elden-ring/campaign.ts'
import { type BuildResult, fmt, when } from './games/elden-ring/build.ts'

type Props = {
  c: Campaign
  change: (p: Partial<Campaign>) => void
  report: BuildResult
  route: Key[]
  history: RecordState[]
}
function Num({
  label,
  value,
  max = 999,
  min = 0,
  update,
}: {
  label: string
  value: number
  max?: number
  min?: number
  update: (n: number) => void
}) {
  return (
    <label>
      {label}
      <input
        type="number"
        aria-label={label}
        min={min}
        max={max}
        value={value}
        onFocus={(e) => e.target.select()}
        onChange={(e) => update(Math.min(max, Math.max(min, Math.trunc(e.target.valueAsNumber) || 0)))}
      />
    </label>
  )
}
export function Loadout({ c, change, report: r }: Props) {
  const { battle: b } = r
  const side = c.side !== 'none'
  const label = c.boss
    ? b.index > 0
      ? when(b.index) + ' 进场前'
      : b.index === 0
        ? '起点已击败，缺少战前记录'
        : '尚未排入路线 · 暂按当前进度'
    : '草稿末尾'
  return (
    <div className="campaign">
      <div className="squad">
        <div>
          <label>
            目标战斗
            <select
              value={c.boss ?? ''}
              aria-label="目标战斗"
              onChange={(e) => change({ boss: (e.target.value || null) as Campaign['boss'] })}
            >
              <option value="">按路线末尾检查</option>
              {bosses.map((k) => (
                <option value={k} key={k}>
                  {steps[k].name}
                </option>
              ))}
            </select>
          </label>
          <label className="tick">
            <input
              type="checkbox"
              checked={c.charm}
              onChange={(e) => change({ charm: e.target.checked })}
            />
            主武器配魔力对蝎
          </label>
        </div>
        <div>
          <div className="numberLine">
            {stats.map((s, i) => (
              <Num
                key={s}
                label={s}
                value={c.stats[i]}
                min={1}
                max={99}
                update={(n) => change({ stats: c.stats.map((v, j) => (j === i ? n : v)) })}
              />
            ))}
          </div>
          <small>按战前面板与单手持握检查，属性由你填写。</small>
        </div>
      </div>
      <h4>{label}</h4>
      <div className="readiness" aria-live="polite">
        {[b.main, b.side].map(
          (item, i) =>
            item && (
              <section key={i}>
                <strong>
                  {item.name} +{item.desired}
                </strong>
                <b className={item.ready ? 'ok' : 'short'}>
                  {item.ready ? '配装达标' : item.usable ? '能用 · 未达标' : '暂不可用'}
                </b>
                <p>
                  {item.owned ? '已取得 · 当前 +' + item.actual : item.uncertain ? '待确认' : '尚未取得'}{' '}
                  {item.reasons.length ? ' · ' + item.reasons.join('、') : ''}
                </p>
              </section>
            ),
        )}
      </div>
      {b.frame && (
        <small>
          此时余 {fmt(b.frame.balance)} 卢恩 · 圣杯 {b.frame.flask.charges} 次 / +{b.frame.flask.potency}
          。{b.index > 0 ? '不计本战奖励。' : ''}
        </small>
      )}
      <h4>过渡武器与共享库存</h4>
      <a href="#early" target="_blank" rel="noreferrer">
        试算罗蕾塔战前月隐 +4 · 新窗口
      </a>
      <div className="numberLine">
        <label>
          过渡武器
          <select
            aria-label="过渡武器"
            value={c.side}
            onChange={(e) =>
              change({
                side: e.target.value as Campaign['side'],
                sideTarget: Math.min(10, c.sideTarget),
              })
            }
          >
            <option value="none">不设过渡武器</option>
            <option value="veil">名刀月隐 · 盖尔坑道</option>
            <option value="uchi">打刀 · 起始持有</option>
          </select>
        </label>
        {side && (
          <Num
            label="过渡强化目标"
            min={1}
            max={c.side === 'veil' ? 10 : 25}
            value={c.sideTarget}
            update={(sideTarget) => change({ sideTarget })}
          />
        )}
      </div>
      {side && (
        <>
          <p>
            {r.sideName} · {when(r.sideAt)}取得 ·{' '}
            {r.sideCompleteAt >= 0 ? when(r.sideCompleteAt) + ' 达到' : '路线末尾'} +{r.sideLevel}{' '}
            {r.sideIssue && <span className="short"> · {r.sideIssue}</span>}
          </p>
          {c.side === 'veil' ? (
            <>
              <label className="tick">
                <input
                  type="checkbox"
                  checked={c.reserve}
                  onChange={(e) => change({ reserve: e.target.checked })}
                />
                为暗月大剑逐档预留一块失色石
              </label>
              <small>
                关闭后优先强化月隐。只有一处拾取时，两把武器不能各用一次。可到「强化」补库存或选伊吉购买。卢恩按实际消费顺序扣除。
              </small>
            </>
          ) : (
            <>
              <label className="tick">
                <input
                  type="checkbox"
                  checked={c.tunnel}
                  onChange={(e) => change({ tunnel: e.target.checked })}
                />
                开局去宁姆格福坑道拾取 8 块锻造石 [1]
              </label>
              <div className="normalGrid">
                {r.regular.map(
                  (row, i) =>
                    row.demand > 0 && (
                      <section key={i}>
                        <Num
                          label={row.material + '库存'}
                          value={c.regular[i]}
                          update={(n) => change({ regular: c.regular.map((v, j) => (i === j ? n : v)) })}
                        />
                        <small className={row.demand > row.supply ? 'short' : ''}>
                          供应 {row.supply} / 需 {row.demand} · 余 {r.remaining[row.material]}
                        </small>
                      </section>
                    ),
                )}
              </div>
              <small>
                假设已有 +0 打刀。每档按 2、4、6 消耗，第 25 级用 1 块古龙岩锻造石。其他来源请填入库存。
              </small>
            </>
          )}
        </>
      )}
      <h4>单手需求 · 力气 / 灵巧 / 智力</h4>
      {(['sword', ...(c.side === 'none' ? [] : [c.side])] as (keyof typeof weapons)[]).map((k) => (
        <p key={k}>
          {weapons[k].name}　{weapons[k].requires.join(' / ')}　
          {statGaps(k, c.stats).join('、') || '属性满足'}
        </p>
      ))}
      <small>战前缺口按上方所选战斗单独计算。自动续排保留已排步骤，不会追溯改变已经打过的战斗。</small>
    </div>
  )
}

export function Funds({ c, change, report: r, route }: Props) {
  return (
    <div className="campaign">
      <div className="cashCards">
        {(
          [
            ['固定入账', r.income],
            ['可选刷取', r.farmed],
            ['已支出', r.spent],
            ['路线结余', r.remaining.runes],
          ] as const
        ).map(([n, v]) => (
          <section key={n}>
            <small>{n}</small>
            <strong>{fmt(v)}</strong>
          </section>
        ))}
      </div>
      <label className="tick">
        <input
          type="checkbox"
          checked={c.income}
          onChange={(e) => change({ income: e.target.checked })}
        />
        计入路线中的首周目 Boss 基础奖励
      </label>
      <small>
        只计入新击败的已收录 Boss。预留卢恩视为期初余额，不含升级人物、死亡损失与倍率。刷取额由你估算。
      </small>
      <div className="numberLine">
        <label>
          刷取时点
          <select
            aria-label="刷取时点"
            value={c.farmAt}
            onChange={(e) => change({ farmAt: e.target.value as Key })}
          >
            {!route.includes(c.farmAt) && (
              <option value={c.farmAt}>未安排 · {steps[c.farmAt].name}</option>
            )}
            {route.map((k, i) => (
              <option key={k} value={k}>
                {i + 1} · {steps[k].name}后
              </option>
            ))}
          </select>
        </label>
        <Num label="额外刷取卢恩" value={c.farm} max={999999999} update={(farm) => change({ farm })} />
      </div>
      {c.farm > 0 && !route.includes(c.farmAt) && (
        <p className="short">该步骤不在草稿中，刷取未入账。</p>
      )}
      <h4>逐步流水 · 卢恩</h4>
      <div className="cashRow">
        <span>路线节点</span>
        <span>入账</span>
        <span>支出</span>
        <span>结余</span>
      </div>
      {r.timeline
        .filter((t) => !t.index || t.boss || t.farm || t.out)
        .map((t) => (
          <div className="cashRow" key={t.index}>
            <span>
              {!t.index ? '起点 · 预留' : t.index + ' · ' + steps[route[t.index - 1]].name}
              {t.farm > 0 ? '（含刷取）' : ''}
            </span>
            <span className="ok">
              {fmt(!t.index ? t.balance + t.out : (t.boss?.runes ?? 0) + t.farm)}
            </span>
            <span>{fmt(t.out)}</span>
            <span>{fmt(t.balance)}</span>
          </div>
        ))}
      <small>
        余额不足会暂缓强化和购买，之后有收入时再试。若未到取材点或材料不足，即使有结余也可能无法达标。
      </small>
    </div>
  )
}

export function Flasks({ c, change, report: r, history }: Props) {
  const [unplanned, show] = useState(false)
  const f = r.timeline.at(-1)!.flask
  const options = stops
    .map((s) => ({ ...s, index: history.findIndex((h) => engine.value(h, s.anchor) === true) }))
    .sort((a, b) => (a.index > 0 ? a.index : 999) - (b.index > 0 ? b.index : 999))
  return (
    <div className="campaign">
      <div className="cashCards">
        <section>
          <small>路线末尾</small>
          <strong>
            {f.charges} 次 / +{f.potency}
          </strong>
        </section>
        <section>
          <small>剩余种子</small>
          <strong>{f.seeds}</strong>
        </section>
        <section>
          <small>再加一次</small>
          <strong>{f.charges === 14 ? '已满' : '缺 ' + (seedCost(f.charges) - f.seeds) + ' 颗'}</strong>
        </section>
        <section>
          <small>剩余露滴</small>
          <strong>{f.tears}</strong>
        </section>
      </div>
      <div className="numberLine">
        <Num
          label="起始次数"
          value={c.charges}
          min={4}
          max={14}
          update={(charges) => change({ charges })}
        />
        <Num label="起始强化" value={c.potency} max={12} update={(potency) => change({ potency })} />
        <Num label="已有种子" value={c.seeds} max={99} update={(seeds) => change({ seeds })} />
        <Num label="已有露滴" value={c.tears} max={99} update={(tears) => change({ tears })} />
      </div>
      <small>
        已有数量只填未使用的库存。假设每次可返回赐福，够用就升级。次数上限 14，露滴强化上限 +12。
      </small>
      <div className="forgeActions">
        <span>顺路取材 · 已选 {c.pickups.length} 处</span>
        <button onClick={() => change({ pickups: options.filter((s) => s.index > 0).map((s) => s.id) })}>
          选中本路线点位
        </button>
        <button onClick={() => change({ pickups: [] })}>清空取材</button>
      </div>
      {options.map(
        (s) =>
          s.index > 0 && (
            <label className="stopRow" key={s.id}>
              <input
                type="checkbox"
                checked={c.pickups.includes(s.id)}
                onChange={(e) =>
                  change({
                    pickups: e.target.checked
                      ? [...c.pickups, s.id]
                      : c.pickups.filter((id) => id !== s.id),
                  })
                }
              />
              <span>
                {when(s.index)} · {s.place}
              </span>
              <span>
                {s.kind === 'seeds' ? '黄金种子' : '圣杯露滴'} ×{s.qty}
              </span>
            </label>
          ),
      )}
      <details open={unplanned} onToggle={(e) => show(e.currentTarget.open)}>
        <summary>
          未计入 · {options.filter((s) => s.index <= 0).length} 处<ChevronDown />
        </summary>
        {options.map(
          (s) =>
            s.index <= 0 && (
              <p key={s.id}>
                {s.place} · {steps[s.anchor].name}（{s.index === 0 ? '起点已过' : '未安排'}）
                {c.pickups.includes(s.id) ? ' · 保留选择' : ''}
              </p>
            ),
        )}
      </details>
      <small>点位只代表建议绕行，按关联步骤入账一次。回退后缺少相应步骤的点位不计入。</small>
    </div>
  )
}
