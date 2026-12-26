import { useRef, useState } from 'react'
import { mapPoints } from './mapPoints'
import { layers } from './mapTiles'
import { MapSourcePicker, MapView, useSize, Zoom, type MapSettings } from './MapView'
import styles from './worldMap.css?inline'
import captureStyles from './screen.css?inline'
import { MarkedFrame } from './ScreenPanel'

export function MiniMap({ settings }: { settings: MapSettings }) {
  const ref = useRef<HTMLDivElement>(null)
  const { center, source, sync, error, readAt, screen } = settings
  const [overlay, showFrame] = useState(false)
  const frame = screen.current?.placement ? screen.current : undefined
  const { width, height } = useSize(ref, !!(source && center && !(overlay && frame)))
  const [scale, zoom] = useState(1)
  const [detail, describe] = useState<{ key: string; names: string }>()
  const key = [center?.layer, center?.x, center?.y, scale].join('/')
  const points = mapPoints.filter((p) => !p.collectionId || !settings.completed.has(p.collectionId))
  return (
    <section className="miniMap">
      <style>{styles + captureStyles}</style>
      {frame && (
        <button className="switchImage" onClick={() => showFrame(!overlay)}>
          {overlay ? '小地图' : '原图标记'}
        </button>
      )}
      {overlay && frame && screen.layer ? (
        <>
          <MarkedFrame
            frame={frame}
            placement={frame.placement}
            layer={screen.layer}
            settings={settings}
          />
          <span>
            {layers[screen.layer]} · {screen.paused ? '已暂停' : '游戏地图画面'} · {frame.time}
          </span>
        </>
      ) : !center ? (
        <p>
          {screen.phase === 'off'
            ? '请先读取可定位的角色，或在「世界地图」选定浮窗中心。'
            : '请在游戏里打开大地图并停留几秒，也可以在画面识别设置里手动校准。'}
        </p>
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
              {error && center.kind !== 'screen' ? (
                '读取异常，保留上次位置'
              ) : center.kind === 'manual' ? (
                settings.saved || screen.fix ? (
                  <button onClick={() => settings.setManual(undefined)}>
                    {screen.fix ? '跟随定位' : '跟随存档'}
                  </button>
                ) : (
                  '已固定中心'
                )
              ) : (
                (center.kind === 'screen' ? '画面' : sync ? '同步中' : '手动读取') + ' · ' + readAt
              )}
            </span>
          </div>
        </>
      )}
      {screen.phase !== 'off' && (
        <div className="captureState">
          <span>
            {screen.paused
              ? '已暂停 · 仍共享'
              : screen.current?.direction
                ? '罗盘约朝' + screen.current.direction
                : screen.status}
          </span>
          <button onClick={() => screen.stop()}>停止识别</button>
        </div>
      )}
    </section>
  )
}
