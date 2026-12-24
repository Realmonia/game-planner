import { useEffect, useRef, useState } from 'react'
import { ChevronDown, ChevronRight, Milestone, X, Ban, Check, Coins, Swords } from 'lucide-react'
import { projected, type RouteData } from './games/elden-ring/draft.ts'
import { steps, type Key } from './games/elden-ring/progress.ts'
import { bosses, stats } from './games/elden-ring/campaign.ts'
import { fmt } from './games/elden-ring/build.ts'
import { byId, sites, routes } from './games/elden-ring/sources.ts'
import {
  affinities,
  origins,
  paths,
  newPrep,
  prepare,
  weaponTitle,
  material,
  type Prep,
  type PrepReport,
  type Stage,
} from './games/elden-ring/preparation.ts'
import './preparation.css'

type Props = {
  draft: RouteData
  goals: Key[]
  report?: PrepReport
  apply: (prep: Prep | undefined, route: Key[]) => void
}
const short = (boss: Key) =>
  steps[boss].name.replace(/^击败/, '').replace('盖尔坑道熔岩土龙取得名刀月隐', '盖尔土龙')
const toggle = (p: Prep, id: string) => ({
  ...p,
  excluded: p.excluded.includes(id) ? p.excluded.filter((k) => k !== id) : [...p.excluded, id],
})
export function StageActions({ stage, exclude }: { stage: Stage; exclude: (id: string) => void }) {
  return (
    <div className="sActions">
      {stage.events.map((e, i) => (
        <div className="sLine" key={i}>
          <span title={e.source ? byId.get(e.source)?.detail : undefined}>
            {e.boss ? '⚔ ' : ''}
            {e.label}
          </span>
          <b className={e.delta > 0 ? 'gain' : ''}>
            {e.delta ? (e.delta > 0 ? '+' : '−') + fmt(Math.abs(e.delta)) : ''}
          </b>
          {e.source && (
            <button
              aria-label={'排除来源 ' + e.label}
              title="排除此来源并重新推算"
              onClick={() => exclude(e.source!)}
            >
              <Ban />
            </button>
          )}
        </div>
      ))}
      {stage.issues.map((s) => (
        <div key={s} className="sIssue">
          {s}
        </div>
      ))}
    </div>
  )
}
export function Preparation(props: Props) {
  const { draft, report } = props
  const [open, setOpen] = useState(location.hash === '#supply')
  return (
    <>
      <button className="buildEntry prepEntry" aria-label="战前路线" onClick={() => setOpen(true)}>
        <Milestone />
        <span>
          <strong>{draft.prep ? weaponTitle(draft.prep) + ' · 战前路线' : '战前路线'}</strong>
          {draft.prep && report ? (
            <>
              <small>
                {draft.prep.checks.map((x) => short(x.boss) + '前 +' + x.target).join(' → ')}
              </small>
              <small className={report.ready ? '' : 'short'}>
                {report.ready
                  ? '各阶段达标 · 支出 ' + fmt(report.total) + ' 卢恩'
                  : (report.first?.issues[0] ?? report.warnings[0])}
              </small>
            </>
          ) : (
            <small>剑刃戟与月隐 · 提前取材、升级、改线</small>
          )}
        </span>
        <ChevronRight />
      </button>
      {open && <PreparationEditor {...props} close={() => setOpen(false)} />}
    </>
  )
}
function PreparationEditor({ draft, goals, report: old, apply, close }: Props & { close: () => void }) {
  const [cfg, set] = useState(draft.prep ?? newPrep())
  const [tab, view] = useState<'目标' | '角色' | '来源'>('目标')
  const [search, filter] = useState('')
  const [region, area] = useState('')
  const [fill, auto] = useState(true)
  const ref = useRef<HTMLDialogElement>(null)
  useEffect(() => {
    ref.current?.showModal()
  }, [])
  const edit = (partial: Partial<Prep>) => set({ ...cfg, ...partial })
  const exclude = (id: string) => set(toggle(cfg, id))
  const moon = cfg.weapon === 'veil'
  const plan = fill ? projected(draft, goals, cfg) : { route: draft.route, warning: '' }
  const additions = plan.route.filter((k) => !draft.route.includes(k))
  const replay = (p: Prep) => prepare(p, draft.base, plan.route, draft.avoid)
  const r = replay(cfg)
  const first = r.first
  const changed =
    old && (old.total !== r.total || old.balance !== r.balance || old.fights.length !== r.fights.length)
  const change = (i: number, next: Partial<Prep['checks'][number]>) => {
    const n = next.target ?? cfg.checks[i].target
    edit({
      checks: cfg.checks.map((v, j) =>
        j === i
          ? { ...v, ...next }
          : { ...v, target: j < i ? Math.min(v.target, n) : Math.max(v.target, n) },
      ),
    })
  }
  const submit = (p?: Prep) => {
    apply(p, p ? plan.route : draft.route)
    ref.current?.close()
  }
  const num = (
    label: string,
    value: number,
    onChange: (v: number) => void,
    max = 999999999,
    min = 0,
  ) => (
    <label>
      {label}
      <input
        aria-label={label}
        type="number"
        min={min}
        max={max}
        value={value}
        onChange={(e) => onChange(Math.min(max, Math.max(min, Math.trunc(+e.target.value) || 0)))}
      />
    </label>
  )
  const flag = (label: string, value: boolean, onChange: (v: boolean) => void) => (
    <label className="sFlag">
      <input type="checkbox" checked={value} onChange={(e) => onChange(e.target.checked)} />
      {label}
    </label>
  )
  const excludeBox = (id: string, label: string) => (
    <button
      key={id}
      className="sBan"
      aria-pressed={cfg.excluded.includes(id)}
      onClick={() => exclude(id)}
    >
      {cfg.excluded.includes(id) ? '已排除' : '允许'} · {label}
    </button>
  )
  const alt = moon
    ? (['trap', 'road', 'buy', 'gather'] as const)
    : (['gather', 'buy', 'trap', 'thrift'] as const)
  return (
    <dialog ref={ref} onClose={close} className="prepDialog" aria-label="战前路线规划">
      <header>
        <h3>
          <Milestone />
          战前路线 <small>本体 · 首周目 · 数据待实测</small>
          <button aria-label="关闭战前路线" onClick={() => ref.current?.close()}>
            <X />
          </button>
        </h3>
      </header>
      <div className="sBody">
        <div className="sControls">
          <div className="sTabs">
            {(['目标', '角色', '来源'] as const).map((t) => (
              <button key={t} aria-pressed={tab === t} onClick={() => view(t)}>
                {t}
                {t === '来源' && cfg.excluded.length ? ' · ' + cfg.excluded.length : ''}
              </button>
            ))}
          </div>
          {tab === '目标' && (
            <>
              <label>
                主武器
                <select
                  aria-label="路线主武器"
                  value={cfg.weapon}
                  onChange={(e) =>
                    set({ ...newPrep(e.target.value as Prep['weapon']), excluded: cfg.excluded })
                  }
                >
                  <option value="glaive">黑夜骑兵剑刃戟</option>
                  <option value="veil">名刀月隐</option>
                </select>
              </label>
              <small>切换武器会重置试算，保留已排除来源。</small>
              {!moon && (
                <label>
                  质变
                  <select
                    aria-label="质变方案"
                    value={cfg.affinity}
                    onChange={(e) => edit({ affinity: e.target.value as Prep['affinity'] })}
                  >
                    {Object.entries(affinities).map(([k, v]) => (
                      <option key={k} value={k}>
                        {v}
                      </option>
                    ))}
                  </select>
                </label>
              )}
              <h4>按战斗先后设置强化下限</h4>
              {cfg.checks.map((v, i) => (
                <div key={i} className="sCheck">
                  <select
                    aria-label={'战斗 ' + (i + 1)}
                    value={v.boss}
                    onChange={(e) => change(i, { boss: e.target.value as Key })}
                  >
                    {bosses.map((b) => (
                      <option
                        value={b}
                        key={b}
                        disabled={b !== v.boss && cfg.checks.some((c) => c.boss === b)}
                      >
                        {short(b)}前
                      </option>
                    ))}
                  </select>
                  <select
                    aria-label={'战前强化 ' + (i + 1)}
                    value={v.target}
                    onChange={(e) => change(i, { target: +e.target.value })}
                  >
                    {Array.from({ length: moon ? 10 : 25 }, (_, k) => (
                      <option key={k} value={k + 1}>
                        +{k + 1}
                      </option>
                    ))}
                  </select>
                  <button
                    aria-label={'移除阶段 ' + (i + 1)}
                    disabled={cfg.checks.length === 1}
                    onClick={() => edit({ checks: cfg.checks.filter((_, j) => j !== i) })}
                  >
                    <X />
                  </button>
                </div>
              ))}
              {cfg.checks.length < 4 && (
                <button
                  className="sAdd"
                  onClick={() =>
                    edit({
                      checks: [
                        ...cfg.checks,
                        {
                          boss: (['morgott', 'giant', 'duo', 'beast'] as Key[]).find(
                            (b) => !cfg.checks.some((c) => c.boss === b),
                          )!,
                          target: cfg.checks.at(-1)!.target,
                        },
                      ],
                    })
                  }
                >
                  ＋ 添加战斗
                </button>
              )}
              {flag('补齐前置并续排剩余目标', fill, auto)}
              {flag('允许夜战', cfg.night, (night) => edit({ night }))}
              {flag('缺钱时追加战斗补足卢恩', cfg.funding, (funding) => edit({ funding }))}
              {!moon &&
                flag('允许梵雷、深根及腐败湖长支线', cfg.extended, (extended) => edit({ extended }))}
              {!moon && cfg.extended && (
                <small>红狼前 +21 会尝试提前交刀。需梵雷在场，包含马格纳斯入侵与双石像鬼战。</small>
              )}
              <div className="sChips">
                {excludeBox('greyoll', '桂奥尔')}
                {excludeBox('trap', '传送陷阱')}
                {!moon && excludeBox('bridge', '龙墓骑兵')}
              </div>
              <small>仅结算一次桂奥尔本体。禁用重复刷龙和坠崖。选择「来源」可排除任一矿点。</small>
            </>
          )}
          {tab === '角色' && (
            <>
              <h4>起点面板</h4>
              <div className="sChips">
                {Object.values(origins).map((o) => (
                  <button key={o.name} onClick={() => edit({ stats: [...o.stats], level: o.level })}>
                    {o.name}
                  </button>
                ))}
              </div>
              <div className="sNumbers">
                {num('当前等级', cfg.level, (level) => edit({ level }), 713, 1)}
                {stats.map((label, i) => (
                  <div key={label}>
                    {num(
                      label,
                      cfg.stats[i],
                      (n) => edit({ stats: cfg.stats.map((v, j) => (i === j ? n : v)) }),
                      99,
                      1,
                    )}
                  </div>
                ))}
              </div>
              {flag('双手持握 · 只折算力气', cfg.twoHand, (twoHand) => edit({ twoHand }))}
              {num('额外升级点数', cfg.extra, (extra) => edit({ extra }), 99)}
              <small>先补到持握要求，再为生命力等其他属性付费。</small>
              {num('起始卢恩', cfg.runes, (runes) => edit({ runes }))}
              {num('不动用的卢恩', cfg.keep, (keep) => edit({ keep }))}
              <h4>已有{moon ? '失色' : ''}锻造石</h4>
              <div className="sNumbers">
                {cfg.stock.map((v, i) => (
                  <div key={i}>
                    {num(
                      i === cfg.stock.length - 1 ? '古龙岩' : '[' + (i + 1) + ']',
                      v,
                      (n) => edit({ stock: cfg.stock.map((x, j) => (i === j ? n : x)) }),
                      999,
                    )}
                  </div>
                ))}
              </div>
              <small>起点均按武器 +0。库存来自已经捡过的点时，请在来源里把它排除。</small>
            </>
          )}
          {tab === '来源' && (
            <>
              <input
                aria-label="搜索来源"
                value={search}
                placeholder="输入地名、铃珠或 [5]"
                onChange={(e) => filter(e.target.value)}
              />
              <select aria-label="来源区域" value={region} onChange={(e) => area(e.target.value)}>
                <option value="">所有区域</option>
                {[...new Set(sites.map((s) => s.region))].map((x) => (
                  <option key={x}>{x}</option>
                ))}
              </select>
              {region && (
                <div className="sChips">
                  <button
                    onClick={() =>
                      edit({
                        excluded: [
                          ...new Set([
                            ...cfg.excluded,
                            ...sites.filter((s) => s.region === region).map((s) => s.id),
                          ]),
                        ],
                      })
                    }
                  >
                    排除{region}全部来源
                  </button>
                  <button
                    onClick={() =>
                      edit({ excluded: cfg.excluded.filter((id) => byId.get(id)?.region !== region) })
                    }
                  >
                    恢复{region}全部来源
                  </button>
                </div>
              )}
              <div className="sChips">
                {Object.entries(routes).map(([id, label]) => excludeBox(id, label))}
              </div>
              <small>
                取消勾选即排除。只限制这里的取材与补钱，不会禁用规划网里的通行或任务。矿洞按一次完整搜集计算。
              </small>
              {sites
                .filter(
                  (s) =>
                    (!region || s.region === region) &&
                    [
                      s.name,
                      s.region,
                      s.detail,
                      s.tier ? material({ ...cfg, weapon: s.somber ? 'veil' : 'glaive' }, s.tier) : '',
                    ]
                      .join(' ')
                      .includes(search.trim()),
                )
                .map((s) => (
                  <div className="sSite" key={s.id}>
                    {flag(s.name, !cfg.excluded.includes(s.id), () => exclude(s.id))}
                    <small>
                      {r.used.has(s.id) && '● 已排 · '}
                      {s.region}
                      {s.tier
                        ? ' · ' +
                          material({ ...cfg, weapon: s.somber ? 'veil' : 'glaive' }, s.tier) +
                          ' ×' +
                          s.qty
                        : ''}
                      {s.income ? ' · +' + fmt(s.income) : ''}
                      {s.gate ? ' · 需' + steps[s.gate].name : ''}
                    </small>
                    <small>{s.detail}</small>
                  </div>
                ))}
            </>
          )}
        </div>
        <div className="sResult">
          <div className="sSummary">
            <strong>{weaponTitle(cfg)}</strong>
            <b className={r.ready && !plan.warning ? 'gain' : 'sIssue'}>
              {plan.warning ? '路线受限' : r.ready ? '各阶段达标' : '尚有缺口'}
            </b>
          </div>
          <div className="sStats">
            <div>
              追加战斗
              <strong>
                <Swords /> {r.fights.length} 场
              </strong>
            </div>
            <div>
              实际支出<strong>{fmt(r.total)}</strong>
            </div>
            <div>
              末步战后
              <strong>
                <Coins /> {fmt(r.balance)}
              </strong>
            </div>
          </div>
          <p>
            力 / 敏 / 智至少 {r.person.req.join(' / ')} · {r.person.labels.join('、') || '无需加点'} ·
            升级 {fmt(r.person.fee)} 卢恩
          </p>
          {old && changed && (
            <small>
              已应用方案 · 追加 {old.fights.length} 战 / 支出 {fmt(old.total)} / 战后余{' '}
              {fmt(old.balance)}
            </small>
          )}
          {plan.warning && <p className="sIssue">{plan.warning}</p>}
          {additions.length > 0 && (
            <p>
              将补入 {additions.length} 步 · {additions.map((k) => steps[k].name).join(' → ')}
            </p>
          )}
          {first && (
            <p className="sIssue">
              {short(first.boss)}前 · {first.issues.join('、')}
            </p>
          )}
          {r.warnings.map((s) => (
            <p key={s} className="sIssue">
              {s}
            </p>
          ))}
          <h4>
            取材方案 <small>同一进度下比较 · 费用为实际扣款</small>
          </h4>
          <div className="sOptions">
            {alt.map((path) => {
              const result = replay({ ...cfg, path })
              const disabled = (path === 'trap' || path === 'road') && cfg.excluded.includes(path)
              return (
                <button
                  key={path}
                  aria-pressed={cfg.path === path}
                  disabled={disabled}
                  onClick={() => edit({ path })}
                >
                  {paths[path]}
                  <strong>{disabled ? '已排除' : fmt(result.total)}</strong>
                  <small>
                    {disabled
                      ? ''
                      : result.ready
                        ? result.fights.length + ' 战 · 达标'
                        : result.first?.missing
                          ? '缺 ' + fmt(result.first.missing)
                          : '未达标'}
                  </small>
                </button>
              )
            })}
          </div>
          {cfg.excluded.includes(cfg.path) && (
            <small className="sIssue">所选入口已排除，改用可用入口或商店。</small>
          )}
          <small>已用 {r.used.size} 项来源与入口。</small>
          {r.stages.map((s) => {
            const prior = old?.report.get(s.boss)
            if (!prior) return null
            const difference = (a: Stage, b: Stage) =>
              a.events
                .filter((e) => e.boss && !b.events.some((x) => x.source === e.source))
                .map((e) => byId.get(e.source!)?.name)
                .join('、')
            const plus = difference(s, prior),
              minus = difference(prior, s)
            if (!plus && !minus && prior.closing === s.closing) return null
            return (
              <small key={s.boss}>
                {short(s.boss)}前余款 {fmt(prior.closing)} → {fmt(s.closing)}
                {plus && ' · 增加 ' + plus}
                {minus && ' · 减少 ' + minus}
              </small>
            )
          })}
          <small>
            {moon
              ? '陷阱或正门取失色 [4]，前三档找伊吉。沿途采集也会尝试湖区矿点。'
              : '商店未开售的档位会补采。多跑省钱会额外绕行湖区凉亭和盖利德矿点。'}
          </small>
          {r.stages.map((s, i) => (
            <section key={s.boss} className="sStage">
              <div className="sSummary">
                <strong>
                  {i + 1} · {short(s.boss)}前
                </strong>
                <b className={s.issues.length ? 'sIssue' : 'gain'}>
                  +{s.level} / +{s.target}
                </b>
              </div>
              <p>
                {s.owned ? '已取得' : '未取得'} · {s.equipped ? '可持握' : '持握未达标'}
                {s.heavy ? ' · 厚重' : ''} · 进场余 {fmt(s.closing)} 卢恩
              </p>
              <small>
                {fmt(s.opening)} 起 + {fmt(s.income)} 绕行 − {fmt(s.cost)} 支出 · 不含本场奖励
              </small>
              <details>
                <summary>
                  材料缺口与采购 <ChevronDown />
                </summary>
                {s.bills.map((b) => (
                  <small key={b}>{b}</small>
                ))}
              </details>
              <details open={i === 0}>
                <summary>
                  战前行动 · {s.events.length} 项 <ChevronDown />
                </summary>
                <StageActions stage={s} exclude={exclude} />
              </details>
            </section>
          ))}
          <small>
            收支按首周目单人估算。来源按资料顺序匹配，未计算耗时和死亡损失。绕行会改变世界状态，尚未检查全部支线。
          </small>
        </div>
      </div>
      <footer>
        {draft.prep && <button onClick={() => submit()}>移除战前路线</button>}
        <small>
          {draft.build
            ? '应用会替换暗月大剑强化设置。'
            : plan.warning
              ? '请先调整顺序或关闭续排。'
              : '仅修改草稿，可撤销。'}
        </small>
        <button className="sApply" disabled={!!plan.warning} onClick={() => submit(cfg)}>
          <Check />
          {r.ready ? '应用战前路线' : '带缺口应用'}
        </button>
      </footer>
    </dialog>
  )
}
