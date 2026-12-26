import { useLayoutEffect, useRef, useState, type PointerEvent } from 'react'
import { Crosshair, MapPin, Search, X } from 'lucide-react'
import { mapPoints, type MapPoint } from './mapPoints'
import { layers, overview } from './mapTiles'
import { kinds, MapView, SymbolIcon, useSize, Zoom, type MapSettings } from './MapView'
import { MAP_SIZE, type MapPosition } from './projectPosition'
import { pickupHint, type Collection } from './collection'
import { outstanding } from './collectionRoute'
import styles from './worldMap.css?inline'
import { ScreenPanel } from './ScreenPanel'

const layerName = (p: MapPosition) => layers[p.layer]
const fallback = { layer: 'M00', x: 4864, y: 4608 } as const
const clamp = (n: number) => Math.max(0, Math.min(MAP_SIZE, n))

export function WorldMap({
  settings,
  initial,
  close,
  catalog,
  marked,
  canPlan,
  generate,
}: {
  settings: MapSettings
  initial?: MapPoint
  close: () => void
  catalog?: Collection
  marked: ReadonlySet<string>
  canPlan: boolean
  generate: (ids: string[], title: string) => void
}) {
  const dialog = useRef<HTMLDialogElement>(null)
  const frame = useRef<HTMLDivElement>(null)
  const drag = useRef<{ id: number; x: number; y: number; start: MapPosition } | undefined>(undefined)
  const { width, height } = useSize(frame)
  const [view, setView] = useState<MapPosition | undefined>(initial)
  const [ratio, zoom] = useState<number | undefined>(initial ? 1 : settings.center ? 0.5 : undefined)
  const [selected, select] = useState<MapPoint | undefined>(initial)
  const [group, setGroup] = useState<MapPoint[]>([])
  const [query, search] = useState('')
  const [hidden, hide] = useState(new Set<MapPoint['kind']>())
  const [remaining, showRemaining] = useState(false)
  const [panel, openPanel] = useState(false)
  const focus = view ?? settings.center ?? fallback
  const scale = ratio ?? overview(focus.layer, width, height).scale
  const active = catalog?.rows.find((r) => r.id === selected?.collectionId)
  const hint =
    active?.detail ??
    (selected?.kind === 'item' && selected.collectionId ? pickupHint(selected.collectionId) : undefined)
  const entryDone = !!selected?.collectionId && settings.completed.has(selected.collectionId)
  const term = query.trim().toLowerCase()
  const points = mapPoints.filter(
    (p) =>
      !hidden.has(p.kind) &&
      (!term || p.name.toLowerCase().includes(term)) &&
      !(remaining && p.collectionId && settings.completed.has(p.collectionId)),
  )
  const nearby = points.filter(
    (p) =>
      term ||
      (p.layer === focus.layer &&
        Math.abs(p.x - focus.x) * scale <= width / 2 &&
        Math.abs(p.y - focus.y) * scale <= height / 2),
  )
  const list = group.length ? group : nearby
  useLayoutEffect(() => {
    const d = dialog.current!
    d.showModal()
    return () => d.close()
  }, [])
  function clear() {
    select(undefined)
    setGroup([])
  }
  function changeLayer(layer: keyof typeof layers) {
    clear()
    search('')
    setView(overview(layer, width, height))
    zoom(undefined)
  }
  function visit(point: MapPoint) {
    select(point)
    setView(point)
    zoom(1)
  }
  function pan(start: MapPosition, dx: number, dy: number) {
    setView({ layer: start.layer, x: clamp(start.x + dx), y: clamp(start.y + dy) })
  }
  function startDrag(e: PointerEvent<HTMLDivElement>) {
    if (!settings.source || e.button !== 0 || (e.target as HTMLElement).closest('button')) return
    e.currentTarget.setPointerCapture(e.pointerId)
    drag.current = { id: e.pointerId, x: e.clientX, y: e.clientY, start: focus }
  }
  useLayoutEffect(() => {
    const node = frame.current!
    function scroll(e: WheelEvent) {
      if (!settings.source || !scale) return
      e.preventDefault()
      const rect = node.getBoundingClientRect()
      const next = Math.max(0.03125, Math.min(2, scale * (e.deltaY < 0 ? Math.SQRT2 : 1 / Math.SQRT2)))
      const delta = 1 / scale - 1 / next
      pan(
        focus,
        (e.clientX - rect.left - width / 2) * delta,
        (e.clientY - rect.top - height / 2) * delta,
      )
      zoom(next)
    }
    node.addEventListener('wheel', scroll, { passive: false })
    return () => node.removeEventListener('wheel', scroll)
  }, [settings.source, scale, focus, width, height])
  return (
    <dialog ref={dialog} className="worldMap" aria-label="世界地图" onCancel={close}>
      <style>{styles}</style>
      <header>
        <h2>世界地图</h2>
        {Object.entries(layers).map(([id, label]) => (
          <button
            key={id}
            aria-pressed={focus.layer === id}
            onClick={() => changeLayer(id as keyof typeof layers)}
          >
            {label}
          </button>
        ))}
        <span className="mapSpacer" />
        <button
          className="openScreen"
          aria-haspopup="dialog"
          aria-label="画面识别"
          onClick={() => openPanel(true)}
        >
          {settings.screen.phase === 'off' ? '画面识别' : '识别中 · 设置'}
        </button>
        {settings.source && (
          <button onClick={() => settings.setSource(undefined)}>
            {settings.source === 'online' ? '关闭在线底图' : '移除本地底图'}
          </button>
        )}
        <button aria-label="关闭世界地图" onClick={close}>
          <X size={19} />
        </button>
      </header>
      <div className="mapLayout">
        <div
          className="mapFrame"
          ref={frame}
          tabIndex={0}
          role="region"
          aria-label="地图视野"
          data-layer={focus.layer}
          data-x={focus.x}
          data-y={focus.y}
          data-scale={scale}
          onPointerDown={startDrag}
          onLostPointerCapture={() => {
            drag.current = undefined
          }}
          onPointerMove={(e) => {
            const d = drag.current
            if (d?.id === e.pointerId) pan(d.start, (d.x - e.clientX) / scale, (d.y - e.clientY) / scale)
          }}
          onKeyDown={(e) => {
            if (!settings.source || !scale) return
            const dx = Number(e.key === 'ArrowRight') - Number(e.key === 'ArrowLeft')
            const dy = Number(e.key === 'ArrowDown') - Number(e.key === 'ArrowUp')
            if (dx || dy) {
              e.preventDefault()
              pan(focus, (dx * 90) / scale, (dy * 90) / scale)
            }
          }}
        >
          <MapView
            {...{ width, height, settings, focus, scale, points, selected }}
            choose={(pins) => {
              setGroup(pins.length > 1 ? pins : [])
              if (scale < 0.25 && pins.length > 1) {
                select(undefined)
                setView(pins[0])
                zoom(Math.min(1, scale * 4))
              } else select(pins[0])
            }}
          />
          {settings.source && (
            <>
              <Zoom scale={scale} zoom={zoom} />
              <span className="mapCross" aria-hidden="true" />
              <div className="mapActions">
                <button onClick={() => changeLayer(focus.layer)}>全图</button>
                <button
                  onClick={() => {
                    settings.setManual(focus)
                    setView(undefined)
                  }}
                >
                  <MapPin size={15} />
                  浮窗看这里
                </button>
                {(settings.saved || settings.screen.fix) && (
                  <button
                    onClick={() => {
                      clear()
                      search('')
                      settings.setManual(undefined)
                      setView(undefined)
                      zoom(1)
                    }}
                  >
                    <Crosshair size={16} />
                    {settings.screen.fix ? '跟随定位' : '跟随存档'}
                  </button>
                )}
              </div>
            </>
          )}
        </div>
        <aside>
          <label className="mapSearch">
            <Search size={17} />
            <input
              type="search"
              value={query}
              aria-label="查找地图标记"
              placeholder="搜人物、物品或赐福"
              onChange={(e) => {
                search(e.target.value)
                clear()
              }}
            />
          </label>
          <div className="mapKinds">
            {Object.entries(kinds).map(([k, label]) => {
              const kind = k as MapPoint['kind']
              return (
                <button
                  key={k}
                  aria-pressed={!hidden.has(kind)}
                  onClick={() => {
                    const next = new Set(hidden)
                    if (!next.delete(kind)) next.add(kind)
                    hide(next)
                    clear()
                  }}
                >
                  <SymbolIcon kind={kind} />
                  {label}
                </button>
              )
            })}
          </div>
          {catalog && (
            <label>
              <input
                type="checkbox"
                checked={remaining}
                onChange={(e) => {
                  showRemaining(e.target.checked)
                  clear()
                }}
              />
              隐藏已收集和已激活的标记
            </label>
          )}
          {selected && (
            <section className="mapDetail">
              <button onClick={clear} aria-label="关闭标记详情">
                <X size={16} />
              </button>
              <h3>{selected.name}</h3>
              <small>
                {layerName(selected)} · {kinds[selected.kind]}
                {entryDone ? ' · 已确认' : ''}
              </small>
              {selected.kind === 'npc' && <p>这是可能出现的地点，人物会随任务进度移动。</p>}
              {selected.hint && <p>{selected.hint}</p>}
              {hint && <p>{hint}</p>}
              {active && !entryDone && <p>{active.reason}</p>}
              {canPlan && active && outstanding(active, marked) && (
                <button
                  className="mapPrimary"
                  onClick={() => {
                    generate([active.id], active.name)
                    close()
                  }}
                >
                  为此目标生成路线
                </button>
              )}
            </section>
          )}
          <div className="mapListTitle">
            {group.length ? '此处标记' : term ? '全部地图的结果' : '视野内标记'} · {list.length}
            {group.length > 0 && <button onClick={clear}>返回列表</button>}
          </div>
          <div className="mapList">
            {list.map((p) => (
              <button key={p.id} aria-pressed={selected?.id === p.id} onClick={() => visit(p)}>
                <SymbolIcon kind={p.kind} />
                <span>{p.name}</span>
                <small>{layerName(p)}</small>
              </button>
            ))}
            {!list.length && <p>没有匹配的标记。可缩小地图或更换筛选条件。</p>}
          </div>
        </aside>
      </div>
      <footer>
        <span>
          {settings.error ? '读取异常 · ' : ''}
          {settings.center?.label ?? '未定位 · 拖动地图后可手动指定浮窗中心'}
          {settings.center?.kind !== 'manual' && settings.readAt ? ' · ' + settings.readAt : ''}
        </span>
        <span>地图仅标部分地点 · 室内不分楼层</span>
        {settings.source && (
          <span>
            {Math.round(scale * 100)}% ·{' '}
            {settings.source === 'online' ? 'Elden Ring Compass' : '本地底图'}
          </span>
        )}
      </footer>
      {panel && <ScreenPanel initial={focus.layer} settings={settings} close={() => openPanel(false)} />}
    </dialog>
  )
}
