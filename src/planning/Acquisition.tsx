import { line } from './readiness'
import type { View } from './model'
export function Acquisition({
  v,
  at,
  change,
  label = '取得时间',
}: {
  v: View
  at: string
  change?: (value: string) => void
  label?: string
}) {
  const order = line(v)
  return (
    <select
      aria-label={label}
      name="at"
      {...(change ? { value: at, onChange: (e) => change(e.target.value) } : { defaultValue: at })}
    >
      <option value="start">起点持有</option>
      <option value="">尚未安排取得</option>
      {at && at !== 'start' && !order.some((x) => x.id === at.slice(1)) && (
        <option value={at}>原战斗已移出</option>
      )}
      {order.map((x) => (
        <optgroup key={x.id} label={x.name}>
          <option value={'<' + x.id}>{x.name}前取得</option>
          <option value={'>' + x.id}>{x.name}后取得</option>
        </optgroup>
      ))}
    </select>
  )
}
