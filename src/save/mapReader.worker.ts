import { alignMap, type Pixels } from './alignMap'
import { playerIcon } from './playerIcon'
import { compassDirection } from './compass'
import type { Reading } from './screenPosition'

let reference: Pixels | undefined
self.onmessage = ({ data }: { data: { reference?: Pixels; frame?: Pixels } }) => {
  if (data.reference) reference = data.reference
  if (!data.frame) return
  const match = reference && alignMap(data.frame, reference)
  const result: Reading = match
    ? {
        placement: { scale: match.scale / 8, left: match.left, top: match.top },
        icon: playerIcon(data.frame),
      }
    : { direction: compassDirection(data.frame) }
  self.postMessage(result)
}
