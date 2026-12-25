import { useId, useState } from 'react'
import { CircleHelp } from 'lucide-react'
import type { View } from './model'
import { enemy, type Encounter } from './supplyReplay'
import { supplyReason, removalEffect } from './explainSupply'

export function SupplyReason({ v, f }: { v: View; f: Encounter }) {
  const [open, show] = useState(false)
  const id = useId()
  const why = supplyReason(v, f)
  return (
    <div className="supplyReason">
      <button
        type="button"
        aria-label={'为什么安排' + enemy[f.id]}
        aria-expanded={open}
        aria-controls={id}
        onClick={() => show(!open)}
      >
        <CircleHelp aria-hidden="true" />
        <span>{why.summary}</span>
      </button>
      <div id={id} hidden={!open}>
        {open && (
          <>
            <strong>排在{why.placement}</strong>
            {why.context.length > 0 && <p>前置 · {why.context.join('、')}</p>}
            {why.chains.map((c) => (
              <p key={c}>{c}</p>
            ))}
            <p>{why.detail}</p>
            <p className="withoutSource">若排除此战 · {removalEffect(v, f)}</p>
          </>
        )}
      </div>
    </div>
  )
}
