import { line, pickupWindow } from './readiness'
import type { View } from './model'
export function Acquisition({
  v,
  at,
  change,
  deadline,
  label = '取得时间',
}: {
  v: View
  at: string
  deadline?: string
  change?: (value: string) => void
  label?: string
}) {
  const pickupTimes = deadline ? pickupWindow(v, deadline) : undefined
  const order = pickupTimes?.choices ?? line(v)
  const invalid = pickupTimes && !pickupTimes.dates.has(at)
  const value = invalid ? 'invalid' : at
  return (
    <select
      aria-label={label}
      name="at"
      {...(change ? { value, onChange: (e) => change(e.target.value) } : { defaultValue: value })}
    >
      <option value="start">起点持有</option>
      <option value="">尚未安排取得</option>
      {invalid && (
        <option disabled value="invalid">
          原取得时间不可用
        </option>
      )}
      {!deadline && at && at !== 'start' && !order.some((x) => x.id === at.slice(1)) && (
        <option value={at}>原战斗已移出</option>
      )}
      {order.map((x) => (
        <optgroup key={x.id} label={x.name}>
          <option value={'<' + x.id}>{x.name}前取得</option>
          {x.id !== deadline && <option value={'>' + x.id}>{x.name}后取得</option>}
        </optgroup>
      ))}
    </select>
  )
}
