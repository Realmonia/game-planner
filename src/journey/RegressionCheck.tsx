import { useState } from 'react'
import { checkRegression, type RegressionSetup } from '../games/elden-ring/npcCasting'
import type { Plan } from './model'

// A temporary swap at a story event must not change any battle's stats.
export function RegressionCheck({ plan, apply }: { plan: Plan; apply: (p: Plan) => void }) {
  const saved = plan.workspace.regression
  const [draft, set] = useState<RegressionSetup>(
    () =>
      saved ?? {
        intelligence: plan.workspace.rack.preference.stats[2],
        temporaryIntelligence: 0,
        fp: 0,
        memorized: false,
        seal: false,
      },
  )
  const { ready, missing, intelligence } = checkRegression(draft)
  const fields = [
    ['intelligence', '基础智力'],
    ['temporaryIntelligence', '临时增加智力'],
    ['fp', '施法时可用 FP'],
  ] as const
  return (
    <form
      className="castingCheck"
      onSubmit={(e) => {
        e.preventDefault()
        apply({ ...plan, workspace: { ...plan.workspace, regression: draft } })
      }}
    >
      <b>雕像前的临时配装</b>
      <small>只影响本次施法。核对智力 37 和 55 FP，换装后可改回原配装。</small>
      {fields.map(([k, name]) => (
        <label key={k}>
          {name}
          <input
            type="number"
            required
            min={k === 'intelligence' ? 1 : 0}
            max={k === 'fp' ? 999 : 99}
            value={Number.isNaN(draft[k]) ? '' : draft[k]}
            onChange={(e) => set({ ...draft, [k]: e.currentTarget.valueAsNumber })}
          />
        </label>
      ))}
      {(
        [
          ['seal', '已手持可用圣印记'],
          ['memorized', '已记忆回归性原理（1 格）'],
        ] as const
      ).map(([k, name]) => (
        <label className="castingFlag" key={k}>
          <input
            type="checkbox"
            checked={draft[k]}
            onChange={(e) => set({ ...draft, [k]: e.currentTarget.checked })}
          />
          {name}
        </label>
      ))}
      <small role="status" className={ready ? 'good' : 'bad'}>
        {ready ? '已满足 · 智力 ' + intelligence : missing.join('、')}
      </small>
      <button className="primary" disabled={saved === draft}>
        {' '}
        {saved === draft ? '已记录' : '记录本次配装'}{' '}
      </button>
    </form>
  )
}
