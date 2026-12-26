import { useLayoutEffect, useRef, useState, type MouseEvent } from 'react'
import { X, ScanLine } from 'lucide-react'
import { mapPoints } from './mapPoints'
import { layers } from './mapTiles'
import type { MapLayer } from './projectPosition'
import { SymbolIcon, type MapSettings } from './MapView'
import type { Snapshot } from './useScreenMap'
import {
  toScreen,
  fromScreen,
  fitLandmarks,
  type Placement,
  type Pixel,
  type Anchor,
} from './screenPosition'
import styles from './screen.css?inline'

export function MarkedFrame({
  frame,
  placement,
  layer,
  settings,
  onPick,
  anchors = [],
}: {
  frame: Snapshot
  placement?: Placement
  layer: MapLayer
  settings: MapSettings
  onPick?: (point: Pixel) => void
  anchors?: Anchor[]
}) {
  const ref = useRef<HTMLCanvasElement>(null)
  const { image } = frame
  useLayoutEffect(() => {
    ref.current?.getContext('2d')?.putImageData(image, 0, 0)
  }, [image])
  function pick(e: MouseEvent) {
    const rect = ref.current!.getBoundingClientRect()
    onPick?.({
      x: ((e.clientX - rect.left) * image.width) / rect.width,
      y: ((e.clientY - rect.top) * image.height) / rect.height,
    })
  }
  const position = (p: Pixel) => ({
    left: (p.x / image.width) * 100 + '%',
    top: (p.y / image.height) * 100 + '%',
  })
  const pins = placement
    ? mapPoints
        .filter((p) => p.layer === layer && (!p.collectionId || !settings.completed.has(p.collectionId)))
        .map((pin) => ({
          pin,
          at: toScreen(pin, placement),
        }))
        .filter(
          ({ at }) => at.x > 10 && at.x < image.width - 10 && at.y > 10 && at.y < image.height - 10,
        )
    : []
  const distance = placement && placement.scale < 0.2 ? 28 : 17
  const visible: typeof pins = []
  for (const p of pins) {
    if (
      !visible.some((v) => Math.abs(v.at.x - p.at.x) < distance && Math.abs(v.at.y - p.at.y) < distance)
    )
      visible.push(p)
  }
  return (
    <div className={'markedFrame' + (onPick ? ' calibrating' : '')} onClick={pick}>
      <canvas
        ref={ref}
        width={image.width}
        height={image.height}
        aria-label="仅在本机显示的游戏窗口画面"
      />
      {visible.map(({ pin, at }) => (
        <span
          key={pin.id}
          className="capturePin"
          style={position(at)}
          title={pin.name}
          aria-label={pin.name}
        >
          <SymbolIcon kind={pin.kind} />
        </span>
      ))}
      {anchors.map(({ screen }, i) => (
        <b className="captureAnchor" key={i} style={position(screen)}>
          {i + 1}
        </b>
      ))}
      {placement && frame.icon && <span className="capturePlayer" style={position(frame.icon)} />}
    </div>
  )
}

export function ScreenPanel({
  settings,
  initial,
  close,
}: {
  settings: MapSettings
  initial: MapLayer
  close: () => void
}) {
  const screen = settings.screen
  const dialog = useRef<HTMLDialogElement>(null)
  const [chosen, choose] = useState(screen.layer ?? initial)
  const layer = screen.layer ?? chosen
  const active = screen.phase !== 'off'
  const [mark, setMark] = useState('')
  const [anchors, setAnchors] = useState<Anchor[]>([])
  const [message, say] = useState('')
  const [manual, adjust] = useState(false)
  const frame = screen.current
  const paused = screen.paused
  const graces = mapPoints.filter((p) => p.layer === layer && p.kind === 'grace')
  const placement =
    paused && manual
      ? anchors.length === 2
        ? fitLandmarks(anchors[0], anchors[1])
        : undefined
      : frame?.placement
  useLayoutEffect(() => {
    const node = dialog.current!
    node.showModal()
    return () => node.close()
  }, [])
  function reset() {
    setAnchors([])
    setMark('')
    say('')
    adjust(false)
  }
  useLayoutEffect(() => {
    if (!paused) reset()
  }, [paused])
  function click(p: Pixel) {
    if (!paused) return
    if (placement) {
      const position = fromScreen(p, placement, layer)
      if (!position) return say('所选位置超出地图，请重新点选。')
      screen.correct(position)
      say('已校准，继续识别后可在下次开图时更新。')
      return
    }
    const map = graces.find((g) => g.id === mark)
    if (!map) return say('请先选择一个画面中可见的赐福。')
    const anchor = { map, screen: p }
    if (anchors.length && !fitLandmarks(anchors[0], anchor))
      return say('两点的距离或方向不符。请核对赐福，并选间隔更远的两点。')
    adjust(true)
    setAnchors([...anchors, anchor])
    setMark('')
    say('')
  }
  return (
    <dialog
      ref={dialog}
      className="screenPanel"
      aria-label="画面识别设置"
      onCancel={(e) => {
        e.stopPropagation()
        close()
      }}
    >
      <style>{styles}</style>
      <div className="screenTitle">
        <ScanLine size={20} />
        <h2>画面识别</h2>
        <button aria-label="关闭识别设置" onClick={close}>
          <X size={18} />
        </button>
      </div>
      <div className="screenContent">
        <p>
          只选择《艾尔登法环》窗口。画面在本机分析，不录音、不保存、不上传。关闭设置后继续识别，点「停止识别」或浏览器的停止共享可结束。
        </p>
        {settings.source === 'online' && (
          <p>在线底图会向 GitHub 请求图块，可能透露你查看的区域。可改用本地底图。</p>
        )}
        <div className="screenBar">
          <label>
            游戏地图{' '}
            <select disabled={active} value={layer} onChange={(e) => choose(e.target.value as MapLayer)}>
              {Object.entries(layers).map(([k, v]) => (
                <option value={k} key={k}>
                  {v}
                </option>
              ))}
            </select>
          </label>
          {active ? (
            <button className="endScreen" onClick={() => screen.stop()}>
              停止识别
            </button>
          ) : (
            <button
              className="mapPrimary"
              disabled={!settings.source}
              onClick={() => screen.start(chosen)}
            >
              选择游戏窗口并开启
            </button>
          )}
          {frame && (
            <button onClick={() => screen.pause(!paused)}>{paused ? '继续识别' : '暂停并校准'}</button>
          )}
          <span role="status">{screen.status}</span>
        </div>
        {!settings.source && <p>请先返回世界地图，加载在线底图或选择本地地图目录。</p>}
        {screen.partial && <p>部分或全部缩略图缺失，自动对齐范围受限。可以暂停后手动校准。</p>}
        {settings.center?.kind === 'manual' && (
          <button onClick={() => settings.setManual(undefined)}>浮窗已固定 · 恢复跟随定位</button>
        )}
        {frame ? (
          <>
            <div className="capturePreview">
              <MarkedFrame
                {...{ settings, frame, layer, placement }}
                anchors={paused ? anchors : []}
                onPick={paused ? click : undefined}
              />
            </div>
            {paused ? (
              <div className="screenBar">
                {placement ? (
                  <>
                    <span>请点画面中的角色图标，校准浮窗位置。</span>
                    <button
                      onClick={() => {
                        reset()
                        adjust(true)
                      }}
                    >
                      重新对齐地形
                    </button>
                  </>
                ) : (
                  <>
                    <span>选择第 {anchors.length + 1} 个赐福，再点画面中对应的位置。共需两处。</span>
                    <select
                      value={mark}
                      aria-label="校准赐福"
                      onChange={(e) => {
                        setMark(e.target.value)
                        say('')
                      }}
                    >
                      <option value="">选择可见的赐福</option>
                      {graces.map((p) => (
                        <option key={p.id} value={p.id}>
                          {p.name}
                        </option>
                      ))}
                    </select>
                    {anchors.length > 0 && <button onClick={reset}>重新选择</button>}
                  </>
                )}
                {message && <span role="status">{message}</span>}
              </div>
            ) : (
              <p>
                打开游戏大地图并停留片刻。地形匹配后显示部分未确认地点，鼠标悬停可看名称。
                {frame.direction ? '罗盘方向约为' + frame.direction + '。' : ''}
              </p>
            )}
          </>
        ) : (
          <div className="screenGuide">
            <h3>把攻略标到游戏地图画面上</h3>
            <p>
              选对图层，打开游戏里的大地图并停留几秒。识别到角色后，小地图随之更新。换图层时请先停止识别，再重新选择。
            </p>
            <p>
              正常跑图时只能参考最近的定位和可辨认的罗盘方向。建议用完整的 16∶9
              画面。地图有遮挡或放得太大时，试试缩小一级，或暂停后点选两个赐福和角色位置。
            </p>
          </div>
        )}
      </div>
    </dialog>
  )
}
