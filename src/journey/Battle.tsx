import { armItem } from '../games/elden-ring/equipment'
import { useEffect, useState, useLayoutEffect, useRef } from 'react'
import { Star } from 'lucide-react'
import { BattlePreparation, Branches } from '../planning/Combat'
import { SourceNode } from '../planning/SourceNode'
import { Trial } from '../planning/BattleTrial'
import { styles } from '../planning/styles'
import { configure } from '../planning/arsenal'
import { validWorkspace } from '../storage/workspace'
import { validMinima } from '../planning/plan'
import { check, toggle, type Sheet, type Key } from '../planning/model'
import type { Desk } from '../planning/logic'
import { by, prepared, type Plan, type Journey, type Node } from './model'

function battleChanges(before: Journey, after: Journey) {
  const previous = new Map(before.battles.map((b) => [b.source?.id ?? b.id, b.host]))
  const added: string[] = []
  const moved: string[] = []
  for (const b of after.battles) {
    const old = previous.get(b.source?.id ?? b.id)
    if (!old) added.push(b.name)
    else if (b.source && old !== b.host) moved.push(b.name + '改至' + by[b.host].short + '前')
  }
  return [
    added.length
      ? '已排入 ' +
        added.slice(0, 3).join('、') +
        (added.length > 3 ? ' 等 ' + added.length + ' 场' : '')
      : '',
    moved.length > 1 ? '已调整 ' + moved.length + ' 场补给战' : moved[0],
  ]
    .filter(Boolean)
    .join(' · ')
}

const sharedStyles = '@scope (.journeyG6) {' + styles.replaceAll(':root', ':scope') + '}'
type Props = {
  p: Plan
  j: Journey
  selected: Node
  branches: boolean
  show: (open: boolean) => void
  pickup?: string
  apply: (p: Plan) => void
  look: (id: string) => void
}
export function useBattleTools(
  { p, j, selected: n, apply, look }: Omit<Props, 'branches' | 'pickup' | 'show'>,
  show: Props['show'],
) {
  const { v } = j
  const [trial, setTrial] = useState<{ seed: Sheet; source?: string; focus?: Key }>()
  const modal = useRef<HTMLDialogElement>(null)
  const start = (seed: Sheet, source?: string) => setTrial({ seed, source })
  const gaps = j.battles.filter((b) => b.issues.length)
  const openOrder = () => {
    const first = gaps[0]
    setTrial({ seed: v.d, source: first?.source?.id, focus: first?.host })
  }
  const [error, report] = useState('')
  const [receipt, setReceipt] = useState<{ workspace: Plan['workspace']; before: Journey }>()
  useEffect(() => {
    if (!receipt) return
    const timer = window.setTimeout(() => setReceipt(undefined), 5500)
    return () => window.clearTimeout(timer)
  }, [receipt])
  const save = (sheet: Sheet) => {
    const next = prepared(p, sheet)
    const problem = check(sheet)
    if (problem || !validWorkspace(next.workspace) || (sheet.prep && !validMinima(sheet.prep))) {
      report(problem?.message ?? '请核对面板和装备配置')
      return false
    }
    if (sheet.route !== v.d.route || next.workspace.rack.pins !== p.workspace.rack.pins)
      setReceipt({ workspace: next.workspace, before: j })
    report('')
    apply(next)
    return true
  }
  const select = (key: Key) => {
    show(false)
    look(key)
  }
  const entry =
    n.site || j.battles.some((b) => b.source?.id === n.id)
      ? j.battles.find((x) => x.source?.id === n.id)
      : undefined
  const selected =
    n.site || j.battles.some((b) => b.source?.id === n.id)
      ? (entry?.host ?? j.battles[0]?.host ?? j.seq[0])
      : (n.id as Key)
  const desk: Desk = {
    v,
    base: v,
    selected,
    select,
    locate: select,
    apply: save,
    edit: (prep) => save(configure({ ...v.d, prep }, { preference: prep })),
  }
  useLayoutEffect(() => {
    if (trial) modal.current?.showModal()
    else modal.current?.close()
  }, [trial])
  useLayoutEffect(() => report(''), [n.id])
  const dialog = (
    <div className="journeyG6" style={{ display: 'contents' }}>
      <style>{sharedStyles}</style>
      <dialog
        className="battlePreview"
        ref={modal}
        aria-label="战斗试排"
        onCancel={() => setTrial(undefined)}
      >
        {trial && error && (
          <p role="alert" className="trialError">
            {error}
          </p>
        )}
        {trial && (
          <Trial
            desk={trial.focus ? { ...desk, selected: trial.focus } : desk}
            seed={trial.seed}
            firstSource={trial.source}
            cancel={() => setTrial(undefined)}
            commit={(next) => {
              if (save(next)) setTrial(undefined)
            }}
          />
        )}
      </dialog>
    </div>
  )
  const confirmation = receipt?.workspace === p.workspace ? battleChanges(receipt.before, j) : undefined
  return { desk, start, openOrder, gapCount: gaps.length, dialog, error, confirmation, active: !!trial }
}
export default function Battle({
  p,
  j,
  selected: n,
  apply,
  branches,
  show,
  pickup,
  tools,
}: Props & { tools: ReturnType<typeof useBattleTools> }) {
  const reward = p.workspace.rack.list
    .map((w) => armItem(w.id))
    .find((t) => t?.paths.some((path) => path.gate === n.id || path.boss === n.id))
  const { start, error } = tools
  const desk = { ...tools.desk, base: useRef(j.v).current }
  const { selected } = desk
  const panel = useRef<HTMLDivElement>(null)
  const kit = j.battles.find((b) => (b.source?.id ?? b.id) === n.id)?.sheet.frame?.outfit
  const marked = p.workspace.stars.includes(selected)
  useLayoutEffect(() => {
    panel.current?.closest('.details')?.scrollTo(0, 0)
  }, [branches])
  return (
    <div className="journeyG6" ref={panel}>
      <div className="fusion">
        <div className="content">
          {error && !tools.active && (
            <p role="alert" className="bad">
              {error}
            </p>
          )}
          {!branches && kit && p.workspace.outfit?.by === n.id && (
            <details className="kitBattle" open>
              <summary>本场成型目标 · {kit.warnings.length ? '查看缺口' : '条件满足'}</summary>
              <small>
                重量 {kit.weight.toFixed(1)} · {kit.load} · 记忆 {kit.memory}/{kit.maxMemory}
              </small>
              <p>
                {kit.entries
                  .filter((x) => !kit.manualCharms || x.item.kind !== 'charm')
                  .map((x) => x.item.name)
                  .join('、')}
              </p>
              {kit.manualCharms && <small>本场按「人物」中手选的护符计算。</small>}
              {kit.warnings.map((w, i) => (
                <p key={i} className="warn">
                  {w}
                </p>
              ))}
            </details>
          )}
          {branches ? (
            <Branches
              fromRoute={!n.fight}
              source={n.site || j.battles.some((b) => b.source?.id === n.id) ? n.id : undefined}
              pickup={pickup}
              desk={desk}
              trial={start}
              thread={false}
            />
          ) : n.site || j.battles.some((b) => b.source?.id === n.id) ? (
            <SourceNode branches={() => show(true)} desk={desk} trial={start} id={n.id} />
          ) : (
            <>
              <div className="spread">
                <h2>{n.name}</h2>
                <button
                  aria-label={marked ? '取消重点战斗' : '标为重点战斗'}
                  aria-pressed={marked}
                  onClick={() =>
                    apply({
                      ...p,
                      workspace: { ...p.workspace, stars: toggle(p.workspace.stars, selected) },
                    })
                  }
                >
                  <Star fill={marked ? 'currentColor' : 'none'} />
                </button>
              </div>
              {reward && <small>战后才取得{reward.name}。可在本场武器中添加开局装备。</small>}
              <BattlePreparation desk={desk} branches={() => show(true)} trial={start} />
            </>
          )}
        </div>
      </div>
    </div>
  )
}
