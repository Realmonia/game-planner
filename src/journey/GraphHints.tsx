import { melinaLeft } from '../games/elden-ring/itinerary'
import { rules, type Key, engine } from '../games/elden-ring/progress'
import { runeGate, runeSources, capitalRunes, requiredRunes } from '../games/elden-ring/greatRunes'
import { useEffect, useLayoutEffect, useRef, type ReactNode } from 'react'
import { ArrowRight, Ban, Check, CircleHelp, Layers, Minus, Plus, X } from 'lucide-react'
import { by, type Journey, type Node } from './model'
import { connections, planeOf, type Point } from './geography'
import type { Command } from './graphActions'

export const planeNames = { surface: '地上', underground: '地下' }
const cross = connections.filter((e) => planeOf(by[e.from]) !== planeOf(by[e.to]))
export const portals = new Set(cross.flatMap((e) => [e.from, e.to]))

// Direction and order are different relationships. Keep preparation out of the dependency arrows.
export function GraphRelations({
  j,
  node,
  choose,
}: {
  j: Journey
  node: Node
  choose: (id: string) => void
}) {
  const edges = node.id === runeGate ? [] : cross.filter((e) => e.from === node.id || e.to === node.id)
  const battle = j.battles.find((b) => (b.source?.id ?? b.id) === node.id)
  const sources = battle ? j.battles.filter((b) => b.source && b.host === battle.host) : []
  const isSource = runeSources.some((id) => id === node.id)
  const city = node.id === runeGate
  const runes = capitalRunes(j.items)
  const timing = { before: '进城前', late: '进城后 · 不计入', absent: '未排入', pending: '未安排进城' }
  const key = node.id as Key
  const rule = rules[key]
  const at = j.seq.indexOf(key)
  const state = at < 0 ? j.v.state : j.v.history[at]
  const count = rule?.count && engine.count(state, key)
  const prerequisites = rule?.needs ?? rule?.oneOf ?? []
  const closed = rule?.before?.filter((k) => j.seq.includes(k)) ?? []
  const groups: [string, readonly Key[]][] = []
  if (!city && rule) {
    if (prerequisites.length) groups.push([rule.oneOf ? '任选一条' : '行动前置', prerequisites])
    if (rule.via) groups.push(['任选一个入口', rule.via])
    if (count) groups.push(['任选 ' + count.min + ' 项 · 已排 ' + count.have.length + ' 项', count.of])
    if (
      rule.pause &&
      engine.value(state, rule.pause.from) === true &&
      engine.value(state, rule.pause.until) !== true
    )
      groups.push(['暂停中 · 需先完成', [rule.pause.until]])
    if (rule.before?.length) groups.push(['须先于这些行动', rule.before])
  }
  const ending = rule?.terminal
  const flame = state.frenzy ? (state.cure ? '癫火已解除' : '癫火锁定') : '未继承癫火'
  const loss =
    rule && !j.position(key) && j.seq.length
      ? engine.lossCauses(j.v.history[j.seq.length - (rules[j.seq.at(-1)!]?.terminal ? 1 : 0)], key)
      : []
  if (!city && !isSource && !edges.length && !sources.length && !groups.length && !ending) return null
  return (
    <div className="graphRelations">
      {ending && (
        <div className="runeGate">
          <strong>
            {at >= 0 ? '本周目结局 · ' + node.short : '候选结局'}
            <small>{flame}</small>
          </strong>
          <small>
            {melinaLeft(j.seq)
              ? '继承癫火后梅琳娜离开，解除也不会回归。'
              : '按点火时的状态判断梅琳娜去向。'}
          </small>
        </div>
      )}
      {!!loss.length && (
        <p className="warn">
          按当前顺序已错过 · {loss.map((k) => by[k].short).join('、')}。需改排更早的步骤。
        </p>
      )}
      {groups.length > 0 && (
        <details className="runeGate conditions" open={!node.fight && !ending}>
          <summary>进度条件 {closed.length && at < 0 ? '· 有冲突' : ''}</summary>
          {groups.map(([name, ids]) => (
            <div key={name}>
              <strong>{name}</strong>
              {ids.map((id) => (
                <button key={id} onClick={() => choose(id)}>
                  {by[id].short}
                  <small>
                    {j.position(id) ? '第 ' + j.position(id) + ' 步' : '未排入'} <ArrowRight />
                  </small>
                </button>
              ))}
            </div>
          ))}
        </details>
      )}
      {city && (
        <div className="runeGate">
          {prerequisites.map((id) => (
            <button key={id} onClick={() => choose(id)} data-jump={id}>
              前置 · {by[id].short}
              <small>
                {state[id] ? '已排入' : '查看'} <ArrowRight />
              </small>
            </button>
          ))}
          <strong>进城入口 · 任选一条</strong>
          {rules.capital.via!.map((key) => (
            <button key={key} className="guardGate" onClick={() => choose(key)} data-jump={key}>
              {by[key].short}
              {planeOf(by[key]) !== planeOf(node) ? ' · 地下传送门' : ''}{' '}
              <small>
                {j.position(key) && (!j.position(node.id) || j.position(key) < j.position(node.id))
                  ? '已排入'
                  : '查看'}{' '}
                <ArrowRight />
              </small>
            </button>
          ))}
          <strong>
            大卢恩 · 任取 {requiredRunes} 枚{' '}
            <small>
              {runes.scheduled ? '进城前已排 ' + runes.eligible.length + ' 枚' : '进城时间未定'}
            </small>
          </strong>
          {runeSources.map((id) => (
            <button
              key={id}
              data-rune-source={id}
              data-jump={planeOf(by[id]) !== planeOf(node) ? id : undefined}
              onClick={() => choose(id)}
            >
              {by[id].short}
              {planeOf(by[id]) !== planeOf(node) && ' · 地下'}
              <small data-timing={runes.status(id)}>{timing[runes.status(id)]}</small>
            </button>
          ))}
          <small>只计算进城前取得的大卢恩。右键移出或排除某场，按剩余来源重新推导。</small>
        </div>
      )}
      {isSource && !edges.some((e) => e.to === runeGate) && (
        <button className="runeLink" onClick={() => choose(runeGate)}>
          大卢恩 · {timing[runes.status(node.id)]}
          <ArrowRight />
          王城
        </button>
      )}
      {edges.length > 0 && (
        <div className="crossLinks">
          <strong>
            <Layers />
            跨层关系 <small>前置 → 后续</small>
          </strong>
          {edges.map(({ from, to }) => {
            const other = from === node.id ? to : from
            const endpoint = (id: string) => (
              <span className={id === other ? 'destination' : ''}>
                <small>
                  {planeNames[planeOf(by[id])]}
                  {to === runeGate && id === from && runeSources.some((k) => k === id)
                    ? ' · 大卢恩'
                    : ''}
                </small>
                {by[id].short}
              </span>
            )
            return (
              <button
                key={other}
                data-jump={other}
                onClick={() => choose(other)}
                title={'查看' + planeNames[planeOf(by[other])] + '的' + by[other].short}
              >
                {endpoint(from)}
                <ArrowRight />
                {endpoint(to)}
              </button>
            )
          })}
        </div>
      )}
      {battle && sources.length > 0 && (
        <details className="supplySequence">
          <summary>
            {by[battle.host].short}前 · 补给战顺序
            <small>
              {battle.source
                ? '第 ' + (sources.indexOf(battle) + 1) + ' / ' + sources.length + ' 场'
                : '共 ' + sources.length + ' 场'}
            </small>
          </summary>
          {sources.map((b, i) => {
            const t = by[b.source!.id]
            return (
              <button key={t.id} aria-current={node.id === t.id} onClick={() => choose(t.id)}>
                <b>{i + 1}</b>
                {t.short}
                <small>{planeNames[planeOf(t)]}</small>
              </button>
            )
          })}
          {battle.source && (
            <button onClick={() => choose(battle.host)}>
              查看{by[battle.host].short} <ArrowRight />
            </button>
          )}
        </details>
      )}
    </div>
  )
}

export type MenuAction = { id: Command; reason?: string; run: () => void }
const labels = { add: '加入路线', remove: '移出路线', exclude: '排除此节点', restore: '取消排除' }
const symbols = { add: Plus, remove: Minus, exclude: Ban, restore: Check }

// Shared dismissal behavior for pointer, keyboard and trackpad users.
function Popup({
  close,
  point,
  children,
  name,
}: {
  close: () => void
  point?: Point
  children: ReactNode
  name: string
}) {
  const ref = useRef<HTMLDivElement>(null)
  useLayoutEffect(() => {
    const el = ref.current!
    if (point) {
      const frame = el.offsetParent!.getBoundingClientRect()
      el.style.left =
        Math.max(6, Math.min(point.x - frame.left, frame.width - el.offsetWidth - 6)) + 'px'
      el.style.top =
        Math.max(6, Math.min(point.y - frame.top, frame.height - el.offsetHeight - 6)) + 'px'
    }
    el.querySelector<HTMLButtonElement>('button:enabled')?.focus({ preventScroll: true })
  }, [point])
  useEffect(() => {
    const outside = (e: Event) => {
      const target = e.target as HTMLElement
      if (!ref.current?.contains(target) && !target.closest('.graphGuideButton')) close()
    }
    const dismiss = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.stopPropagation()
        e.preventDefault()
        close()
      }
    }
    document.addEventListener('pointerdown', outside, true)
    document.addEventListener('keydown', dismiss, true)
    document.addEventListener('wheel', outside, true)
    return () => {
      document.removeEventListener('pointerdown', outside, true)
      document.removeEventListener('keydown', dismiss, true)
      document.removeEventListener('wheel', outside, true)
    }
  }, [close])
  return (
    <div
      ref={ref}
      role={point ? 'menu' : 'dialog'}
      aria-label={name}
      className={'graphPopup ' + (point ? 'nodeMenu' : 'graphGuide')}
      onContextMenu={(e) => e.preventDefault()}
    >
      {children}
    </div>
  )
}

export function NodeMenu({
  point,
  name,
  actions,
  close,
}: {
  point: Point
  name: string
  actions: MenuAction[]
  close: () => void
}) {
  const why = [
    ...new Set(
      actions.flatMap((a) =>
        a.reason && a.reason !== '已在路线中。' && a.reason !== '尚未加入路线。' ? [a.reason] : [],
      ),
    ),
  ]
  return (
    <Popup name="节点操作" point={point} close={close}>
      <strong>{name}</strong>
      {actions.map((a) => {
        const Icon = symbols[a.id]
        return (
          <button
            role="menuitem"
            key={a.id}
            disabled={!!a.reason}
            title={a.reason}
            onClick={() => {
              close()
              a.run()
            }}
          >
            <Icon />
            {labels[a.id]}
          </button>
        )
      })}
      {why.map((r) => (
        <small key={r}>{r}</small>
      ))}
    </Popup>
  )
}

export function GraphKey({
  open,
  toggle,
  close,
}: {
  open: boolean
  toggle: () => void
  close: () => void
}) {
  return (
    <>
      <div className="graphLegend">
        <small className="graphKey">
          <i />
          已排入
          <i />
          待选<b>→</b>前置关系
        </small>
        <small className="graphKey">
          <i className="layerSample" />
          跨层
        </small>
        <small className="graphKey">
          <b className="orderSample">1</b>补给战顺序
        </small>
        <button className="graphGuideButton" aria-expanded={open} onClick={toggle}>
          <CircleHelp />
          操作指南
        </button>
      </div>
      {open && (
        <Popup name="操作指南" close={close}>
          <div className="guideTitle">
            操作指南
            <button aria-label="关闭操作指南" onClick={close}>
              <X />
            </button>
          </div>
          <dl>
            <dt>关键节点</dt>
            <dd>
              保留当前路线、目标、装备来源和直接前置。搜索可临时显示隐藏节点。「全部节点」展开全图，「局部」查看附近的所有分支。切换视图不改路线。
            </dd>
            <dt>单击</dt>
            <dd>查看节点详情，保留原路线。</dd>
            <dt>双击</dt>
            <dd>加入节点，补齐可用前置。若需移除其他行动，先预览改线。</dd>
            <dt>右键</dt>
            <dd>加入、移出或排除。移出只改这次路线，排除会限制后续推导。右键可取消排除。</dd>
            <dt>箭头</dt>
            <dd>
              从前置指向后续。金色高亮当前关系，橙色描边提示战前缺口。王城的点线表示大卢恩候选，五选二。
            </dd>
            <dt>虚线圈</dt>
            <dd>有跨层关系。单击后在详情里沿箭头切换地上和地下，或点「局部」同屏看两层。</dd>
            <dt>数字</dt>
            <dd>同一场主战前补给战的先后顺序，每组从 1 开始。展开详情中的「补给战顺序」查看整组。</dd>
            <dt>画布</dt>
            <dd>拖动平移，滚轮缩放，点百分比复位。按 / 搜索，Esc 关闭。</dd>
          </dl>
        </Popup>
      )}
    </>
  )
}
