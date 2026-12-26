import { useRef, useState } from 'react'
import { mapPoints } from './mapPoints'
import { layers } from './mapTiles'
import { MapSourcePicker, MapView, useSize, Zoom, type MapSettings } from './MapView'
import styles from './worldMap.css?inline'

export function MiniMap({ settings }: { settings: MapSettings }) {
  const ref = useRef<HTMLDivElement>(null)
  const { center, source, sync, error, readAt } = settings
  const { width, height } = useSize(ref, !!(source && center))
  const [scale, zoom] = useState(1)
  const [detail, describe] = useState<{ key: string; names: string }>()
  const key = [center?.layer, center?.x, center?.y, scale].join('/')
  const points = mapPoints.filter((p) => !p.collectionId || !settings.completed.has(p.collectionId))
  return (
    <section className="miniMap">
      <style>{styles}</style>
      {!center ? (
        <p>请先读取可定位的角色，或在「世界地图」选定浮窗中心。</p>
      ) : !source ? (
        <MapSourcePicker setSource={settings.setSource} compact />
      ) : (
        <>
          <div
            className="miniFrame"
            ref={ref}
            data-layer={center.layer}
            data-x={center.x}
            data-y={center.y}
            data-scale={scale}
          >
            <MapView
              mini
              settings={settings}
              focus={center}
              {...{ points, scale, width, height }}
              choose={(pins) => describe({ key, names: pins.map((p) => p.name).join(' · ') })}
            />
          </div>
          <Zoom mini scale={scale} zoom={zoom} />
          <div className="miniInfo" role="status">
            {detail?.key === key ? (
              <button onClick={() => describe(undefined)}>{detail.names} ×</button>
            ) : (
              <span>
                {layers[center.layer]} · {center.label}
              </span>
            )}
            <span>
              {error ? (
                '读取异常，保留上次位置'
              ) : center.kind === 'manual' ? (
                settings.saved ? (
                  <button onClick={() => settings.setManual(undefined)}>跟随存档</button>
                ) : (
                  '已固定中心'
                )
              ) : (
                (sync ? '同步中' : '手动读取') + ' · ' + readAt
              )}
            </span>
          </div>
        </>
      )}
    </section>
  )
}
