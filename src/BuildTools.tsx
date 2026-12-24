import { useEffect, useRef, useState } from 'react'
import { Hammer, ChevronRight, X, Check, ChevronDown } from 'lucide-react'
import {
  defaultBuild,
  simulateBuild,
  tiers,
  when,
  fmt,
  type Build,
  type BuildResult,
  type Source,
} from './games/elden-ring/build.ts'
import { steps, type RecordState, type Key } from './games/elden-ring/progress.ts'
import { defaultCampaign, type Campaign } from './games/elden-ring/campaign.ts'
import { Loadout, Funds, Flasks } from './CampaignPanels'
import './build.css'

type Props = {
  history: RecordState[]
  route: Key[]
  build?: Build
  result?: BuildResult
  apply: (b?: Build) => void
}
const bounded = (value: number, max: number) => Math.min(max, Math.max(0, Math.trunc(value) || 0))

export function BuildTools(props: Props) {
  const { build, result } = props
  const [open, toggle] = useState(false)
  return (
    <>
      <button className="buildEntry" aria-label="装备与强化" onClick={() => toggle(true)}>
        <Hammer />
        <span>
          <strong>{build ? '暗月大剑 +' + build.target : '装备与强化'}</strong>
          <small className={result && !result.fulfilled ? 'short' : ''}>
            {result ? result.summary : '武器、属性、卢恩与圣杯'}
          </small>
          {result && build?.campaign && (
            <>
              {build.campaign.side !== 'none' && (
                <small>
                  {result.sideName} +{result.sideLevel} {result.sideIssue && '· ' + result.sideIssue}
                </small>
              )}
              {!build.campaign.boss && result.battle.main && !result.battle.main.ready && (
                <small className="short">{result.battle.main.reasons.join('、')}</small>
              )}
              {result.battle.side && !result.battle.side.ready && (
                <small className="short">过渡 · {result.battle.side.reasons.join('、')}</small>
              )}
              {build.campaign.boss && (
                <small className={result.battle.main?.ready && result.battle.index > 0 ? '' : 'short'}>
                  {steps[build.campaign.boss].name} ·{' '}
                  {result.battle.index === 0
                    ? '起点已过'
                    : result.battle.index < 0
                      ? '未安排'
                      : result.battle.main?.ready
                        ? '主武器战前达标'
                        : result.battle.main?.reasons.join('、')}
                </small>
              )}
            </>
          )}
        </span>
        <ChevronRight />
      </button>
      {open && <Forge {...props} close={() => toggle(false)} />}
    </>
  )
}
function Forge({ history, route, build, apply, close }: Props & { close: () => void }) {
  const [config, edit] = useState(build ?? defaultBuild)
  const [tab, view] = useState(build?.campaign ? '战前配装' : '强化')
  const scroll = useRef<HTMLDivElement>(null)
  const ref = useRef<HTMLDialogElement>(null)
  useEffect(() => {
    ref.current?.showModal()
  }, [])
  const report = simulateBuild(history, config)
  const { rows, cost, level, remaining, needed, gap, completeAt } = report
  const phases = rows.filter((row, i) => row.spentAt >= 0 && row.spentAt !== rows[i + 1]?.spentAt)
  const update = (patch: Partial<Build>) => edit({ ...config, ...patch })
  const c = config.campaign ?? defaultCampaign()
  const change = (patch: Partial<Campaign>) => update({ campaign: { ...c, ...patch } })
  const props = { c, change, report, route, history }
  const setSource = (i: number, s: Source) =>
    update({ sources: config.sources.map((v, j) => (j === i ? s : v)) })
  const setStock = (i: number, n: number) =>
    update({ stock: config.stock.map((v, j) => (j === i ? bounded(n, 999) : v)) })
  const finish = (b?: Build) => {
    apply(b)
    ref.current?.close()
  }
  return (
    <dialog ref={ref} className="forge" aria-label="暗月大剑强化规划" onClose={close}>
      <header>
        <h3>
          <Hammer />
          暗月大剑 <span>装备与强化</span>
          <button aria-label="关闭强化规划" onClick={() => ref.current?.close()}>
            <X />
          </button>
        </h3>
        <div className="forgeControls">
          <label>
            强化目标
            <select
              aria-label="强化目标"
              value={config.target}
              onChange={(e) => update({ target: Number(e.target.value) })}
            >
              {tiers.map((t) => (
                <option key={t.id} value={t.level}>
                  +{t.level}
                </option>
              ))}
            </select>
          </label>
          <label>
            预留卢恩
            <input
              type="number"
              aria-label="预留卢恩"
              min={0}
              max={999999999}
              value={config.budget}
              onFocus={(e) => e.target.select()}
              onChange={(e) => update({ budget: bounded(e.target.valueAsNumber, 999999999) })}
            />
          </label>
          <button onClick={() => update({ budget: cost })}>
            {c.income || c.farm ? '全额预留' : '按需预留'} {fmt(cost)}
          </button>
        </div>
        <div className="forgeTabs">
          {['强化', '战前配装', '卢恩', '圣杯'].map((t) => (
            <button
              key={t}
              aria-pressed={tab === t}
              onClick={() => {
                view(t)
                scroll.current?.scrollTo(0, 0)
              }}
            >
              {t}
            </button>
          ))}
        </div>
      </header>
      <div className="forgeScroll" ref={scroll}>
        {tab === '战前配装' ? (
          <Loadout {...props} />
        ) : tab === '卢恩' ? (
          <Funds {...props} />
        ) : tab === '圣杯' ? (
          <Flasks {...props} />
        ) : (
          <>
            <div className="forgeStats" aria-live="polite">
              <section>
                <small>强化进度</small>
                <strong className={completeAt < 0 ? 'short' : ''}>{report.summary}</strong>
                <div className="forgeTrack">
                  {rows.slice(0, config.target).map((r) => (
                    <span key={r.id} className={r.level <= level ? 'reached' : ''}>
                      {r.level}
                    </span>
                  ))}
                </div>
              </section>
              <section>
                <small>计划总支出 · 卢恩</small>
                <strong>{fmt(cost)}</strong>
                <small>
                  强化 {fmt(cost - report.purchases)}　购石 {fmt(report.purchases)}
                </small>
              </section>
              <section>
                <small>{gap ? '预算缺口' : '结余 · 按已执行步骤'}</small>
                <strong className={gap ? 'short' : ''}>{fmt(gap || remaining.runes)}</strong>
                <small>取剑 · {when(report.weaponAt)}</small>
              </section>
            </div>
            {!!phases.length && (
              <div className="forgePhases">
                {phases.map((row) => (
                  <span key={row.id}>
                    {when(row.spentAt)} ·{' '}
                    {row.spentAt > 0 ? steps[route[row.spentAt - 1]].name + '后' : '起点补访'} → +
                    {row.level}
                  </span>
                ))}
              </div>
            )}
            {needed.length > 0 && (
              <p className="forgeHint">
                缺少路线节点「{needed.map((k) => steps[k].name).join('、')}
                」。应用后可点「自动规划剩余目标」补齐。
              </p>
            )}
            {!!report.missing.length && <p className="forgeHint">{report.missing.join('　')}</p>}
            <div className="forgeActions">
              <span>失色石 · 优先用库存</span>
              <button onClick={() => update({ sources: tiers.map(() => 'field') })}>沿途拾取</button>
              <button
                onClick={() => update({ sources: tiers.map((t) => (t.price ? 'shop' : 'field')) })}
              >
                前四档向伊吉购买
              </button>
            </div>
            <div className="forgeRow forgeLabels">
              <span>材料 / 取材点</span>
              <span>起始库存</span>
              <span>缺料时</span>
              <span>大剑费用</span>
              <span>大剑强化</span>
            </div>
            {rows.map((r, i) => (
              <div className="forgeRow" key={r.id}>
                <div>
                  <b className={!r.obtained || r.deficit ? 'absent' : ''}>{r.material}</b>
                  {c.side === 'veil' && (
                    <small>
                      需 {r.demand} · 已入库 {config.stock[i] + r.taken} · 余 {remaining[r.material]}{' '}
                      {r.sideSpentAt >= 0 ? ' · 月隐 ' + when(r.sideSpentAt) : ''}
                    </small>
                  )}
                  <small>
                    {r.source === 'stock'
                      ? r.obtained
                        ? '使用库存 · 余 ' + remaining[r.material]
                        : '库存不足，未安排补给'
                      : when(r.arrival) +
                        ' · ' +
                        (r.price ? '通往城寨的道路 · 伊吉 ' + fmt(r.price) + ' 卢恩' : r.place)}
                  </small>
                </div>
                <label>
                  <span>库存</span>
                  <input
                    type="number"
                    min={0}
                    max={999}
                    aria-label={r.material + '起始库存'}
                    value={config.stock[i]}
                    onFocus={(e) => e.target.select()}
                    onChange={(e) => setStock(i, e.target.valueAsNumber)}
                  />
                </label>
                <select
                  aria-label={r.material + '补给'}
                  value={config.sources[i]}
                  onChange={(e) => setSource(i, e.target.value as Source)}
                >
                  <option value="field">拾取</option>
                  {i < 4 && <option value="shop">购买</option>}
                  <option value="stock">不补</option>
                </select>
                <span className="forgeFee">{i < config.target ? fmt(r.fee) : '—'}</span>
                <span className={r.spentAt >= 0 ? 'forged' : !r.obtained ? 'short' : ''}>
                  {i >= config.target ? (
                    '仅月隐'
                  ) : r.spentAt >= 0 ? (
                    <>
                      <Check />
                      {when(r.spentAt)}
                    </>
                  ) : !r.obtained ? (
                    r.arrival < 0 ? (
                      '缺 1'
                    ) : (
                      '购石缺款'
                    )
                  ) : r.level === level + 1 && remaining[r.material] === 0 ? (
                    '缺 1'
                  ) : r.level === level + 1 && report.weaponAt >= 0 ? (
                    '强化缺款'
                  ) : (
                    '待强化'
                  )}
                </span>
              </div>
            ))}
          </>
        )}
        <details>
          <summary>
            估算说明与资料来源
            <ChevronDown />
          </summary>
          <p>
            以未强化的暗月大剑为起点，每档消耗 1
            块对应失色石。按草稿节点安排顺路取材，已过的矿点按起点补访。若该点已搜过或商店缺货，请改为「不补」。预留卢恩与过渡武器共用，可另计首周目战利品。假设能回铁匠，伊吉有货。属性只检查单手持握，护符按持有判断。
          </p>
          <p>
            尚未实机核验补丁。
            <a
              href="https://rankedboost.com/elden-ring/dark-moon-greatsword/"
              target="_blank"
              rel="noreferrer"
            >
              强化费用
            </a>{' '}
            ·{' '}
            <a
              href="https://www.powerpyx.com/elden-ring-all-somber-smithing-stone-locations/"
              target="_blank"
              rel="noreferrer"
            >
              伊吉与前五档
            </a>{' '}
            ·{' '}
            <a
              href="https://vgkami.com/elden-ring-where-to-find-somber-smithing-stones/"
              target="_blank"
              rel="noreferrer"
            >
              地下取材
            </a>{' '}
            ·{' '}
            <a
              href="https://www.powerpyx.com/elden-ring-crumbling-faram-azula-walkthrough/"
              target="_blank"
              rel="noreferrer"
            >
              天空城
            </a>
            {' · '}
            <a href="https://rankedboost.com/elden-ring/moonveil/" target="_blank" rel="noreferrer">
              月隐
            </a>
            {' · '}
            <a href="https://rankedboost.com/elden-ring/uchigatana/" target="_blank" rel="noreferrer">
              打刀
            </a>
            {' · '}
            <a href="https://eldenring.wiki.gg/wiki/Runes" target="_blank" rel="noreferrer">
              卢恩
            </a>
            {' · '}
            <a
              href="https://www.powerpyx.com/elden-ring-all-golden-seed-locations/"
              target="_blank"
              rel="noreferrer"
            >
              种子
            </a>
            {' · '}
            <a
              href="https://www.powerpyx.com/elden-ring-all-sacred-tear-locations/"
              target="_blank"
              rel="noreferrer"
            >
              露滴
            </a>
          </p>
        </details>
      </div>
      <footer>
        <small>费用、收入与点位待实机核验</small>
        {build && <button onClick={() => finish()}>移除强化</button>}
        <button className="forgeApply" onClick={() => finish(config)}>
          应用强化计划
        </button>
      </footer>
    </dialog>
  )
}
