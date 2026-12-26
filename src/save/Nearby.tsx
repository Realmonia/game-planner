import { useState } from 'react'
import { ChevronRight } from 'lucide-react'
import { kinds, SymbolIcon, type MapCenter } from './MapView'
import type { MapPoint } from './mapPoints'
import { layers } from './mapTiles'
import { nearbyPoints } from './nearby.ts'
import styles from './nearby.css?inline'

type Props = {
  center?: MapCenter
  completed: ReadonlySet<string>
  openMap: (point: MapPoint) => void
}

export function Nearby({ center, completed, openMap }: Props) {
  const [kind, filter] = useState<MapPoint['kind']>()
  const rows = nearbyPoints(center, completed, kind)
  return (
    <section className="nearby" aria-label="周边标记">
      <style>{styles}</style>
      <div className="nearbyHeading">
        <h3>周边标记</h3>
        <small>{center ? layers[center.layer] + ' · ' + center.label : '尚未定位'}</small>
        {center && (
          <div role="group" aria-label="筛选周边标记">
            {([undefined, 'item', 'grace', 'npc'] as const).map((key) => (
              <button key={key ?? 'all'} aria-pressed={key === kind} onClick={() => filter(key)}>
                {key ? kinds[key] : '全部'}
              </button>
            ))}
          </div>
        )}
      </div>
      {!center ? (
        <small>读取有位置记录的存档，或在地图上手动选点，即可查看附近的标记。</small>
      ) : !rows.length ? (
        <small>本图层暂无符合筛选条件的标记。</small>
      ) : (
        <>
          <div className="nearbyCards">
            {rows.map(({ point, direction }) => (
              <button
                key={point.id}
                onClick={() => openMap(point)}
                aria-label={'在地图上查看' + point.name}
                title={point.name + ' · 在地图上查看'}
              >
                <SymbolIcon kind={point.kind} />
                <span>
                  <strong>{point.name}</strong>
                  <small>
                    {direction} · {kinds[point.kind]}
                    {point.kind === 'npc' ? '可能出现' : point.collectionId ? '未确认' : '位置参考'}
                  </small>
                </span>
                <ChevronRight />
              </button>
            ))}
          </div>
          <small>按图上直线距离排序，楼层和任务进度会影响实际路线。</small>
        </>
      )}
    </section>
  )
}
