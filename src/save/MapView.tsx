import { useLayoutEffect, useRef, useState, type CSSProperties, type RefObject } from 'react'
import { Flame, Gem, Map as MapIcon, Minus, Plus, UserRound, X } from 'lucide-react'
import { localTiles, tileRoot, visibleTiles, type MapSource } from './mapTiles'
import type { MapPosition } from './projectPosition'
import type { MapPoint } from './mapPoints'
import type { ScreenMap } from './useScreenMap'

export type MapCenter = MapPosition & { kind: 'save' | 'grace' | 'manual' | 'screen'; label: string }
export type MapDisplay = {
  source?: MapSource
  setSource: (source?: MapSource) => void
  center?: MapCenter
  completed: ReadonlySet<string>
}
export type MapSettings = MapDisplay & {
  screen: ScreenMap
  saved?: MapCenter
  setManual: (point?: MapPosition) => void
  sync: boolean
  error: boolean
  readAt: string
}

export function useSize(ref: RefObject<HTMLElement | null>, visible = true) {
  const [size, resize] = useState({ width: 0, height: 0 })
  useLayoutEffect(() => {
    const node = ref.current
    if (!node) return
    const update = () => resize({ width: node.clientWidth, height: node.clientHeight })
    update()
    const observer = new ResizeObserver(update)
    observer.observe(node)
    return () => observer.disconnect()
  }, [ref, visible])
  return size
}

export function MapSourcePicker({
  setSource,
  compact,
}: {
  setSource: MapDisplay['setSource']
  compact?: boolean
}) {
  return (
    <div className="mapSource">
      {!compact && (
        <>
          <MapIcon size={32} />
          <h3>选择地图来源</h3>
        </>
      )}
      <p>在线底图来自 Elden Ring Compass。GitHub 可从图块请求推断查看区域。存档不会上传。</p>
      <button className="mapPrimary" onClick={() => setSource('online')}>
        加载在线底图
      </button>
      <LocalMapPicker setSource={setSource} />
    </div>
  )
}

export function LocalMapPicker({ setSource }: { setSource: MapDisplay['setSource'] }) {
  const input = useRef<HTMLInputElement>(null)
  const [error, warn] = useState('')
  return (
    <>
      <button onClick={() => input.current?.click()}>选择本地地图目录</button>
      <input
        hidden
        type="file"
        aria-label="本地地图目录"
        ref={input}
        {...{ webkitdirectory: '' }}
        multiple
        onChange={(e) => {
          const files = e.currentTarget.files
          if (!files?.length) return
          const tiles = localTiles(files)
          if (tiles.size) setSource(tiles)
          else warn('未找到地图。请选择含 M00、M01 或 M10 子目录的 map-tiles 文件夹。')
          e.currentTarget.value = ''
        }}
      />
      {error && <p role="alert">{error}</p>}
    </>
  )
}

function Tile({
  file,
  path,
  style,
}: {
  file: File | undefined | 'online'
  path: string
  style: CSSProperties
}) {
  const [failed, fail] = useState(false)
  const image = useRef<HTMLImageElement>(null)
  useLayoutEffect(() => {
    fail(false)
    if (!file || !image.current) return
    const url = file === 'online' ? tileRoot + path : URL.createObjectURL(file)
    image.current.src = url
    return () => {
      if (file !== 'online') URL.revokeObjectURL(url)
    }
  }, [file, path])
  return (
    <img
      aria-hidden="true"
      alt=""
      draggable={false}
      className="worldTile"
      style={style}
      data-tile={path}
      hidden={!file || failed}
      ref={image}
      referrerPolicy="no-referrer"
      crossOrigin="anonymous"
      onError={() => fail(true)}
    />
  )
}

const icons = { npc: UserRound, item: Gem, grace: Flame }
export const kinds = { npc: '人物', item: '物品', grace: '赐福' }
export function SymbolIcon({ kind }: { kind: MapPoint['kind'] }) {
  const Icon = icons[kind]
  return <Icon className={'pinIcon ' + kind} size={14} strokeWidth={2.4} />
}

export function Zoom({
  zoom,
  scale,
  mini,
}: {
  zoom: (value: number) => void
  scale: number
  mini?: boolean
}) {
  return (
    <div className="mapZoom">
      <button aria-label="放大地图" disabled={scale >= 2} onClick={() => zoom(Math.min(2, scale * 2))}>
        <Plus size={17} />
      </button>
      {!mini && (
        <button aria-label="原图比例" onClick={() => zoom(1)}>
          1:1
        </button>
      )}
      <button
        aria-label="缩小地图"
        disabled={scale <= (mini ? 0.25 : 0.03125)}
        onClick={() => zoom(Math.max(mini ? 0.25 : 0.03125, scale / 2))}
      >
        <Minus size={17} />
      </button>
    </div>
  )
}

export function MapView({
  settings,
  focus,
  scale,
  points,
  width,
  height,
  selected,
  choose,
  mini,
}: {
  settings: MapDisplay
  focus: MapPosition
  scale: number
  points: readonly MapPoint[]
  width: number
  height: number
  selected?: MapPoint
  choose: (points: MapPoint[]) => void
  mini?: boolean
}) {
  const { source, center, completed } = settings
  const [attempt, retry] = useState(0)
  if (!source || !width || !height || !scale) return null
  const tiles = visibleTiles(focus, scale, width, height)
  const relative = (p: MapPosition) => ({
    left: width / 2 + (p.x - focus.x) * scale,
    top: height / 2 + (p.y - focus.y) * scale,
  })
  const groups: { left: number; top: number; members: MapPoint[] }[] = []
  const gap = scale < 0.25 ? 39 : mini ? 21 : 26
  for (const point of points) {
    if (point.layer !== focus.layer) continue
    const { left, top } = relative(point)
    if (left < 0 || left > width || top < 0 || top > height) continue
    if (mini && Math.hypot(left - width / 2, top - height / 2) > width / 2 - 10) continue
    const group = groups.find((g) => Math.abs(left - g.left) < gap && Math.abs(top - g.top) < gap)
    if (group) group.members.push(point)
    else groups.push({ left, top, members: [point] })
  }
  return (
    <>
      {tiles.map(({ path, style }) => (
        <Tile
          key={path + attempt}
          file={source === 'online' ? source : source.get(path)}
          path={path}
          style={style}
        />
      ))}
      {!tiles.length && <span className="mapBlank">此处没有地图</span>}
      {groups.map(({ members }) => {
        const active = members.find((p) => p.id === selected?.id)
        const pin = active ?? members[0]
        const title =
          members
            .slice(0, 5)
            .map((p) => p.name)
            .join(' · ') + (members.length > 5 ? ' 等 ' + members.length + ' 处' : '')
        const cluster = members.length > 1 && scale < 0.25 && !active
        const done = members.every((p) => p.collectionId && completed.has(p.collectionId))
        return (
          <button
            key={members[0].id}
            className={
              'worldPin ' +
              pin.kind +
              (done ? ' collected' : '') +
              (active ? ' focused' : '') +
              (cluster ? ' grouped' : '')
            }
            style={relative(pin)}
            data-point={pin.id}
            title={title}
            aria-label={title}
            onClick={() => choose(members)}
          >
            {cluster ? (
              members.length
            ) : (
              <>
                <SymbolIcon kind={pin.kind} />
                {members.length > 1 && <b>{members.length}</b>}
              </>
            )}
          </button>
        )
      })}
      {center?.layer === focus.layer && (
        <span
          className={'mapCenter ' + center.kind}
          style={relative(center)}
          data-center={center.kind}
          aria-label={center.label}
        />
      )}
      <span className="mapNorth" aria-hidden="true">
        N
      </span>
      <div className="mapFailure" role="status">
        <span>部分底图未加载</span>
        <button onClick={() => retry(attempt + 1)}>重试</button>
        <button aria-label="关闭底图" onClick={() => settings.setSource(undefined)}>
          <X size={14} />
        </button>
      </div>
    </>
  )
}
