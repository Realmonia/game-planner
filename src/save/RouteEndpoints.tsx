import type { MapPosition } from './projectPosition.ts'
import type { Walkthrough } from './walkthroughs.ts'
import styles from './routeEndpoints.css?inline'

export function RouteEndpoints({
  route,
  focus,
  scale,
  width,
  height,
}: {
  route: Walkthrough
  focus: MapPosition
  scale: number
  width: number
  height: number
}) {
  if (!width || !height || !scale) return null
  const { start, end } = route
  // 高度不够时把文字放在左右两侧，避开上下的地图控件。
  const sideways = height - Math.abs(start.y - end.y) * scale < 202
  const startFirst = sideways ? start.x <= end.x : start.y <= end.y
  function marker(point: Walkthrough['start'], letter: 'A' | 'B', first: boolean) {
    const left = width / 2 + (point.x - focus.x) * scale
    const top = height / 2 + (point.y - focus.y) * scale
    if (point.layer !== focus.layer || left < 0 || left > width || top < 0 || top > height) return null
    const side = sideways ? (first ? 'left' : 'right') : first ? 'above' : 'below'
    const room = sideways
      ? (first ? left : width - left - (top < 140 ? 52 : 0)) - 26
      : 2 * (Math.min(left, width - left) - 6)
    const label = letter === 'A' ? '起点' : '终点'
    return (
      <span
        className={'routeEndpoint ' + side}
        data-endpoint={letter}
        style={{ left, top }}
        role="img"
        aria-label={letter + ' ' + label + ' ' + point.name}
      >
        <span className="routeEndpointLabel">
          <b>{letter}</b>
          {room >= 64 && <span>{label}</span>}
          {room >= 76 + point.name.length * 13 && <span>{point.name}</span>}
        </span>
      </span>
    )
  }
  return (
    <>
      <style>{styles}</style>
      {marker(start, 'A', startFirst)}
      {marker(end, 'B', !startFirst)}
    </>
  )
}
