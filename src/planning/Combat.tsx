import { isSomber } from '../games/elden-ring/equipment'
import { SupplyReason } from './SupplyReason'
import { useState, useLayoutEffect, useRef } from 'react'
import { ArrowRight, Ban, ChevronRight, Flag, GitFork, Swords, Undo2 } from 'lucide-react'
import { createPortal } from 'react-dom'
import { paths, type PrepReport, type Prep } from '../games/elden-ring/preparation'
import { sources } from '../games/elden-ring/world'
import { byId, steps, keys, label, toggle, track, links, type Key } from './model'
import { site, setSource, type Desk } from './logic'
import { Loadout, Stones, StoneHelp, SupplyAction } from './Weapons'
import { group } from './ledger'
import { rack, configure } from './arsenal'
import { fight, results } from './readiness'
import { shortIssue, supplyLabels } from './trial'
import { FlaskSupplies } from './FlaskSupplies'
import { title } from './plan'
import { supplyOffers } from './supplyHelp'

const usedBy = (report: PrepReport | undefined, id: string) =>
  report?.stages.find((s) => s.events.some((e) => e.source === id))
export function SupplyPoint({ desk, id }: { desk: Desk; id: string }) {
  const p = desk.v.d.prep ?? rack(desk.v.d).preference
  const old = usedBy(desk.base.supply, id),
    now = usedBy(desk.v.supply, id)
  const off = p.excluded.includes(id),
    src = byId.get(id)!
  const state = off
    ? '已排除'
    : !now
      ? '备选'
      : old && old.boss !== now.boss
        ? '原在' + title(old.boss) + '前'
        : !old && desk.base.supply
          ? '新增'
          : '取用'
  const name = supplyLabels[id] ?? site(id)
  const text = (off ? '恢复' : '排除') + name
  return (
    <button
      className={'supplyPoint ' + (off ? 'off' : now ? 'on' : '')}
      aria-label={text}
      title={text + ' · ' + src.detail}
      onClick={() => desk.edit(setSource(p, id), text)}
    >
      <span>
        {off && <Ban />}
        {name}
      </span>
      <small>
        {state}
        {src.tier === 7 && ' · 石 [7] ×' + src.qty}
      </small>
    </button>
  )
}
const ids = Array.from(byId.values())
  .filter((s) => s.boss && !s.place)
  .map((s) => s.id)
// A single temporary link follows the selected or hovered supply branch.
function Thread({ boss }: { boss: Key }) {
  const svg = useRef<SVGSVGElement>(null)
  const workspace = document.querySelector('.workspace')!
  useLayoutEffect(() => {
    const target = workspace.querySelector('[data-node="' + boss + '"]')!
    const hub = workspace.querySelector('[data-branch="' + boss + '"] .hub')
    const aside = workspace.querySelector('aside')!
    const el = svg.current!
    if (!hub) return
    function paint() {
      const a = target.getBoundingClientRect(),
        b = hub!.getBoundingClientRect(),
        frame = workspace.getBoundingClientRect()
      const x = a.right - frame.left + 4,
        y = a.top + a.height / 2 - frame.top,
        u = b.left - frame.left - 4,
        w = b.top + b.height / 2 - frame.top
      const visible = x > 0 && x < u - 10 && y > 0 && y < frame.height && w > 50 && w < frame.height
      el.style.visibility = visible ? 'visible' : 'hidden'
      // Route through the nearest empty gap and the outer gutter.
      const row = target.parentElement!.getBoundingClientRect()
      const cells = [...target.parentElement!.querySelectorAll('.orb')]
        .filter((other) => other !== target)
        .map((other) => other.getBoundingClientRect())
      const clear =
        cells.filter((r) => r.left > a.right && r.top < a.bottom && r.bottom > a.top).length === 0
      const gutter = u - 13
      const bend = clear ? y : y + ((w > y ? 1 : -1) * row.height * 47) / 1232
      const far = x + Math.min(5, (gutter - x) / 2)
      el.querySelector('path')!.setAttribute(
        'd',
        'M' + x + ' ' + y + ' H' + far + ' V' + bend + ' H' + gutter + ' V' + w + ' H' + u,
      )
      const dot = el.querySelector('circle')!
      dot.setAttribute('cx', String(u))
      dot.setAttribute('cy', String(w))
    }
    paint()
    const observer = new ResizeObserver(paint)
    observer.observe(workspace)
    observer.observe(aside.querySelector('.content')!)
    observer.observe(target)
    workspace.addEventListener('scroll', paint, true)
    return () => {
      observer.disconnect()
      workspace.removeEventListener('scroll', paint, true)
    }
  })
  return createPortal(
    <svg className="thread" aria-hidden="true" ref={svg}>
      <path />
      <circle r="3" />
    </svg>,
    workspace,
  )
}
export function BranchLink({ open }: { open: () => void }) {
  return (
    <button className="branchLink" aria-label="补给支线" onClick={open}>
      <GitFork />
      补给支线<small>装备 · 取材 · 圣杯</small>
      <ChevronRight />
    </button>
  )
}
type BranchProps = {
  thread?: boolean
  desk: Desk
  trial: (d: Desk['v']['d'], source?: string) => void
  source?: string
  fromRoute?: boolean
  pickup?: string
}
export function Branches(props: BranchProps) {
  const { desk, source, fromRoute, pickup } = props
  const all = results(desk.v)
  const host = source
    ? all.find((x) => x.source?.id === source)?.host
    : fromRoute
      ? undefined
      : desk.selected
  const [flasks, show] = useState(!!pickup)
  const hasBattles = all.some((x) => !x.source)
  const active = flasks || !hasBattles
  return (
    <>
      <div className="branchTabs" role="group" aria-label="补给类型">
        <button aria-pressed={!active} disabled={!hasBattles} onClick={() => show(false)}>
          战斗取材
        </button>
        <button aria-pressed={active} onClick={() => show(true)}>
          圣杯补给
        </button>
      </div>
      {active ? (
        <FlaskSupplies desk={desk} host={host} source={source} pickup={pickup} />
      ) : (
        <BattleSupplies {...props} host={host} />
      )}
    </>
  )
}
function BattleSupplies({ thread = true, desk, trial, host, source }: BranchProps & { host?: Key }) {
  const { v, base } = desk,
    report = v.supply,
    p = v.d.prep ?? rack(v.d).preference
  const [over, hover] = useState<Key>()
  const focus = over ?? host
  const all = results(v)
  const row = all.find((x) => x.host === host && x.source?.id === source)
  const stages = all.filter((x) => !x.source && (x.host === host || x.planned || group(v, x.host)))
  const examined = all.filter((x) => !x.source)
  const change = (prep: Prep, msg: string) =>
    desk.apply(configure({ ...v.d, prep }, { preference: prep }), msg)
  const points = (list: string[]) => (
    <div className="supplies">
      {list.map((id) => {
        const entry = all.find((x) => x.source?.id === id)
        if (!entry) return <SupplyPoint desk={{ ...desk, edit: change }} id={id} key={id} />
        const name = supplyLabels[id] ?? site(id)
        const old = usedBy(base.supply, id)
        const note = old && old.boss !== entry.host ? '原在' + title(old.boss) + '前' : '战前准备'
        return (
          <div className="encounterJump" key={id}>
            <button aria-label={'规划' + entry.name} onClick={() => trial(v.d, id)}>
              <span>{entry.name}</span>
              <small className={entry.issues.length ? 'bad' : ''}>
                {entry.issues.length ? '有缺口' : note}
                <ChevronRight />
              </small>
            </button>
            <SupplyReason v={v} f={entry.source!} />
            <button
              aria-label={'排除' + name}
              title={'排除' + name}
              onClick={() => change(setSource(p, id), '排除' + name)}
            >
              <Ban />
            </button>
          </div>
        )
      })}
    </div>
  )
  const spare = ids.filter(
    (id) =>
      !all.some((x) => x.source?.id === id) &&
      !p.excluded.includes(id) &&
      (!byId.get(id)?.extended || p.extended),
  )
  const removed = ids.filter((id) => p.excluded.includes(id))
  return (
    <>
      {row && <FightSupplies desk={desk} row={row} />}
      {host &&
        !source &&
        all
          .filter((x) => x.host === host && x.source && x.issues.length)
          .map((x) => <FightSupplies key={x.id} desk={desk} row={x} />)}
      <div className="spread">
        {report && <small>取材偏好</small>}
        {report && (
          <select
            aria-label="取材偏好"
            value={p.path}
            onChange={(e) => desk.edit({ ...p, path: e.target.value as Prep['path'] }, '按取材偏好重算')}
          >
            {Object.entries(paths)
              .filter(([k]) => k !== (isSomber(p.weapon) ? 'thrift' : 'road'))
              .map(([k, t]) => (
                <option key={k} value={k}>
                  {k === 'thrift' ? '优先野外采集' : t}
                </option>
              ))}
          </select>
        )}
      </div>
      {thread && focus && stages.some((x) => x.host === focus) && <Thread boss={focus} />}
      <button className="trialLink" onClick={() => trial(v.d)}>
        <Swords />
        试排战斗顺序
        <ChevronRight />
      </button>
      <small>点战斗查看能力与库存。每段列出进场前新增的取材与购买。</small>
      {stages.map((row, i) => {
        const k = row.host
        const list = all.flatMap((x) => (x.host === k && x.source ? [x.source.id] : []))
        const start = i ? examined.indexOf(stages[i - 1]) + 1 : 0
        const sources = examined
          .slice(start, examined.indexOf(row) + 1)
          .flatMap((x) =>
            x.sheet.frame!.events.filter((e) => !e.boss && (e.source || e.label.includes(' · 购入'))),
          )
        const arms = row.slots.filter((x) => x.chosen)
        const label =
          arms.length === 1
            ? arms[0].owned
              ? '+' + arms[0].actual
              : '未取得'
            : arms.length
              ? arms.length + ' 把武器'
              : '取材'
        return (
          <section
            className={'branch ' + (focus === k ? 'focused' : '')}
            key={k}
            data-branch={k}
            onMouseEnter={() => hover(k)}
            onMouseLeave={() => hover(undefined)}
          >
            <button className="hub" onClick={() => desk.locate(k)}>
              <span>
                <Swords />
                {title(k)}前 · {label}
              </span>
              <small>{row.issues.length ? '有缺口' : row.planned ? '已就绪' : ''}</small>
            </button>
            {arms.length > 0 && (
              <small>
                {arms.map((w) => w.name + ' ' + (w.owned ? '+' + w.actual : '未取得')).join(' / ')}
              </small>
            )}
            {!!row.issues.length && <small className="bad">{shortIssue(row.issues[0])}</small>}
            {list.length ? points(list) : !sources.length && <small>此战前没有新增关键来源</small>}
            {sources.length > 0 && (
              <details>
                <summary>沿途取材与购买 · {sources.length} 笔</summary>
                {sources.map((e, j) => (
                  <p key={j}>
                    <small>{e.label}</small>
                  </p>
                ))}
              </details>
            )}
          </section>
        )
      })}
      {removed.length > 0 && (
        <>
          <h4>已排除 · 点选恢复</h4>
          {points(removed)}
        </>
      )}
      {report && spare.length > 0 && (
        <>
          <h4>备选来源 · 未排入</h4>
          {points(spare)}
        </>
      )}
      <p>
        <small>{thread && '虚线表示补给归属。'}其他采集点在各场战斗的取材与库存中查看。</small>
      </p>
    </>
  )
}
type PreparationProps = {
  desk: Desk
  branches: () => void
  trial: (d: Desk['v']['d'], source?: string) => void
}
function SideGap({
  desk,
  row,
  trial,
}: Pick<PreparationProps, 'desk' | 'trial'> & { row: ReturnType<typeof results>[number] }) {
  const [open, show] = useState(false)
  return (
    <div className="sideGap">
      <button className="bad supportGap" aria-expanded={open} onClick={() => show(!open)}>
        <span>
          {row.name} · {row.issues[0]}
        </span>
        <span>
          {open ? '收起' : '怎么补'}
          <ChevronRight />
        </span>
      </button>
      {open && (
        <>
          <FightSupplies desk={desk} row={row} />
          <button className="jump" onClick={() => trial(desk.v.d, row.source!.id)}>
            调整{row.name}战前准备
            <ChevronRight />
          </button>
        </>
      )}
    </div>
  )
}
export function BattlePreparation({ desk, branches, trial }: PreparationProps) {
  const { v, selected: k } = desk,
    { d } = v
  const all = results(v)
  return (
    <>
      {all
        .filter((x) => x.host === k && x.source && x.issues.length)
        .map((x) => (
          <SideGap key={x.id} desk={desk} row={x} trial={trial} />
        ))}
      <Loadout desk={desk} a={fight(k)} trial={trial} />
      {d.route.includes(k) && <BranchLink open={branches} />}
      <Stones desk={desk} a={fight(k)} />
    </>
  )
}
export function Combat({
  desk,
  append,
  exclude,
  branches,
  trial,
}: PreparationProps & {
  append: (k: Key) => void
  exclude: (k: Key) => void
}) {
  const { v, selected: k, apply } = desk,
    { d } = v
  const proposal = v.propose(k)
  const i = d.route.indexOf(k)
  const atRisk = v.ready(k)
    ? v.analysis.impact(
        k,
        keys.filter((a) => !v.done(a) && !v.losses(a)),
      ).closes
    : []
  return (
    <>
      <h2>{fight(k).name}</h2>
      {atRisk.length > 0 && (
        <p className="titleRisk bad">现在挑战会错过{atRisk.map(label).join('、')}</p>
      )}
      <BattlePreparation desk={desk} branches={branches} trial={trial} />
      {!v.done(k) &&
        !v.excluded(k) &&
        (proposal.warning ? (
          <p className="bad">{proposal.warning}</p>
        ) : (
          proposal.plan.length > 0 && (
            <div className="addStep">
              {proposal.plan.length > 1 && (
                <details>
                  <summary>查看补齐路径</summary>
                  <p>{track(proposal.plan)}</p>
                </details>
              )}
              <button className="primary" onClick={() => append(k)}>
                {v.ready(k) ? '加入下一步' : '补齐到这里 · ' + proposal.plan.length + ' 步'}
                <ArrowRight />
              </button>
            </div>
          )
        ))}
      <details>
        <summary>前置、后续与资料</summary>
        <p>{steps[k].detail}</p>
        {v.parents(k).length > 0 && <h4>需要先完成</h4>}
        {v.parents(k).map((a) => (
          <button className="jump" key={a} onClick={() => desk.locate(a)}>
            {label(a)}
            <small>{v.note(a)}</small>
            <ChevronRight />
          </button>
        ))}
        <h4>后续通往</h4>
        {links(k).map((a) => (
          <button key={a} className="jump" onClick={() => desk.locate(a)}>
            {label(a)}
            <ChevronRight />
          </button>
        ))}
        <p>
          <a href={sources[steps[k].source]} target="_blank" rel="noreferrer">
            查阅资料（需联网）
          </a>
        </p>
        <small>本体首周目估算 · 版本待实测</small>
      </details>
      <div className="nodeActions">
        <button onClick={() => apply({ ...d, goals: toggle(d.goals, k) }, '已更新手选目标')}>
          <Flag />
          {d.goals.includes(k) ? '取消追踪' : '追踪目标'}
        </button>
        <button onClick={() => exclude(k)}>
          <Ban />
          {v.excluded(k) ? '解除排除' : '排除节点'}
        </button>
        {i >= 0 && i < d.route.length - 1 && (
          <button
            onClick={() =>
              apply({ ...d, route: d.route.slice(0, i + 1) }, '已截取前 ' + (i + 1) + ' 步')
            }
          >
            <Undo2 />
            回到此步
          </button>
        )}
      </div>
    </>
  )
}

function FightSupplies({ desk, row }: { desk: Desk; row: ReturnType<typeof results>[number] }) {
  const options = supplyOffers(desk.v, row)
  const gaps = row.slots.flatMap((w) => {
    const gap = row.sheet.frame?.weapons[w.id]?.gap
    return w.chosen && gap ? [{ w, gap }] : []
  })
  const [changed, setChanged] = useState(false)
  const other = [...new Set(row.issues)].filter(
    (s) =>
      !options.some((x) => s.includes(x.name) || x.resolved?.includes(s)) &&
      !gaps.some(({ gap }) => s.includes(gap.name)),
  )
  if (!options.length && !gaps.length && !changed && !row.issues.length) return null
  return (
    <section aria-label="本场补给建议" className="fightSupplies">
      <b>
        {row.name}前 · {row.issues.length ? '补齐缺口' : '已按路线重算'}
      </b>
      {options.map((offer) => (
        <div key={offer.name}>
          <b>{offer.name}</b>
          <SupplyAction
            offer={offer}
            apply={(next, message) => {
              desk.apply(next, message)
              setChanged(true)
            }}
          />
        </div>
      ))}
      {gaps.map(({ w, gap }) => (
        <div key={w.id}>
          <b>
            {w.name} +{w.target}
          </b>
          <StoneHelp desk={desk} a={row} w={w} gap={gap} v={desk.v} pending={false} />
        </div>
      ))}
      {other.length > 0 && (
        <small>
          {other.join('、')}。{options.length ? '安排后重新检查。' : ''}
          {other.some((x) => /力气|感应|信仰|智力|灵巧/.test(x)) && '属性和持握可在本场「人物」调整。'}
        </small>
      )}
      {!row.issues.length && !options.length && !gaps.length && (
        <small className="good" role="status">
          本场已设置的战前条件均满足。
        </small>
      )}
    </section>
  )
}
