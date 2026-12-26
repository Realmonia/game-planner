import { useEffect, useRef, useState } from 'react'
import Reader from './mapReader.worker?worker&inline'
import { mapReference } from './mapReference'
import type { MapSource } from './mapTiles'
import type { MapLayer, MapPosition } from './projectPosition'
import { fromScreen, sameLocation, type Reading } from './screenPosition'

type Fix = MapPosition & { time: string; corrected: boolean }
export type Snapshot = Reading & { image: ImageData; time: string }
type State = {
  phase: 'off' | 'asking' | 'loading' | 'on'
  status: string
  layer?: MapLayer
  current?: Snapshot
  fix?: Fix
  partial?: boolean
  paused?: boolean
}
type Session = {
  control: AbortController
  paused: boolean
  sequence: number
  previous?: MapPosition
}

const off: State = { phase: 'off', status: '画面识别已关闭' }
const now = () => new Date().toLocaleTimeString('zh-CN', { hour12: false })

export function useScreenMap(source?: MapSource) {
  const session = useRef<Session | undefined>(undefined)
  const [state, set] = useState(off)
  function stop(status = off.status) {
    const active = session.current
    session.current = undefined
    active?.control.abort()
    set({ ...off, status })
  }
  useEffect(() => {
    const close = () => stop()
    window.addEventListener('pagehide', close)
    return () => {
      window.removeEventListener('pagehide', close)
      close()
    }
  }, [source])

  function invalidate() {
    const active = session.current
    if (!active) return
    active.previous = undefined
    active.sequence++
    set((s) => ({
      ...s,
      fix: undefined,
      current: s.paused ? s.current : undefined,
      status: s.paused ? '已读取新存档，仍处于暂停状态' : '已读取新存档，等待地图画面',
    }))
  }
  function pause(paused: boolean) {
    const active = session.current
    if (!active) return
    active.paused = paused
    active.previous = undefined
    active.sequence++
    set((s) => ({ ...s, paused, status: paused ? '已暂停识别，仍在共享窗口' : '等待新的地图画面' }))
  }
  function correct(position: MapPosition) {
    if (!session.current?.paused) return
    set((s) => ({
      ...s,
      fix: { ...position, time: s.current?.time ?? now(), corrected: true },
      status: '已按点选位置校准',
    }))
  }

  async function start(layer: MapLayer) {
    if (!source || session.current) return
    if (!navigator.mediaDevices?.getDisplayMedia)
      return stop('此浏览器无法共享窗口，请用桌面版 Chrome 或 Edge 打开。')
    const active: Session = { control: new AbortController(), paused: false, sequence: 0 }
    session.current = active
    const { signal } = active.control
    const end = (reason: string) => {
      if (session.current === active) stop(reason)
    }
    set({ layer, phase: 'asking', status: '请在浏览器中选择游戏窗口' })
    try {
      const options: DisplayMediaStreamOptions & {
        monitorTypeSurfaces: string
        selfBrowserSurface: string
        surfaceSwitching: string
      } = {
        audio: false,
        video: { displaySurface: 'window', frameRate: { ideal: 2, max: 4 } },
        monitorTypeSurfaces: 'exclude',
        selfBrowserSurface: 'exclude',
        surfaceSwitching: 'exclude',
      }
      const stream = await navigator.mediaDevices.getDisplayMedia(options)
      const release = () => stream.getTracks().forEach((track) => track.stop())
      if (signal.aborted) return release()
      signal.addEventListener('abort', release, { once: true })
      const track = stream.getVideoTracks()[0]
      if (!track || track.readyState !== 'live' || track.getSettings().displaySurface !== 'window') {
        return end('请只选游戏窗口。标签页、整个屏幕和无法确认的来源不会被读取。')
      }
      track.addEventListener('ended', () => end('窗口共享已结束'), { signal })
      track.addEventListener('mute', () => end('画面中断，已停止共享。请重新选择游戏窗口。'), { signal })
      const video = document.createElement('video')
      video.muted = true
      video.playsInline = true
      video.srcObject = stream
      signal.addEventListener(
        'abort',
        () => {
          video.pause()
          video.srcObject = null
        },
        { once: true },
      )
      set({ layer, phase: 'loading', status: '正在准备地图和游戏窗口' })
      const ready = await Promise.all([mapReference(source, layer, signal), video.play()])
      if (signal.aborted) return
      const reference = ready[0]
      const worker = new Reader()
      let timeout = 0
      signal.addEventListener(
        'abort',
        () => {
          worker.terminate()
          clearTimeout(timeout)
        },
        { once: true },
      )
      worker.onerror = () => end('识别无法运行，已停止共享。请使用桌面版 Chrome 或 Edge。')
      if (reference) worker.postMessage({ reference: reference.image }, [reference.image.data.buffer])
      const canvas = document.createElement('canvas')
      const context = canvas.getContext('2d', { willReadFrequently: true })!
      canvas.height = 540
      const partial = !reference || reference.partial
      set({ layer, phase: 'on', status: '等待地图画面', partial })
      const schedule = () => {
        if (!signal.aborted) timeout = window.setTimeout(sample, 700)
      }
      function sample() {
        if (signal.aborted) return
        if (active.paused || video.readyState < 2) return schedule()
        if (track.getSettings().displaySurface !== 'window' || track.readyState !== 'live')
          return end('共享来源变化，已停止识别。')
        try {
          const width = Math.round((video.videoWidth * 540) / video.videoHeight)
          if (width < 300 || width > 2000) return end('窗口比例不适合识别，请选择游戏窗口。')
          if (canvas.width !== width) canvas.width = width
          context.drawImage(video, 0, 0, width, 540)
          const image = context.getImageData(0, 0, width, 540)
          const sequence = active.sequence
          const time = now()
          worker.onmessage = ({ data }: MessageEvent<Reading>) => {
            if (signal.aborted) return
            if (active.paused || sequence !== active.sequence) return schedule()
            const point = data.placement && data.icon && fromScreen(data.icon, data.placement, layer)
            const confirmed = point && sameLocation(active.previous, point)
            active.previous = point
            const status = confirmed
              ? '已识别角色位置'
              : point
                ? '正在复核角色位置'
                : data.placement
                  ? '地图已对齐，未确认角色图标'
                  : '等待游戏大地图'
            set((s) => ({
              ...s,
              current: { ...data, image, time },
              status,
              fix: confirmed ? { ...point, time, corrected: false } : s.fix,
            }))
            schedule()
          }
          worker.postMessage({ frame: image })
        } catch {
          end('无法读取所选窗口，已停止共享。')
        }
      }
      sample()
    } catch (e) {
      end(
        e instanceof DOMException && ['NotAllowedError', 'AbortError'].includes(e.name)
          ? '已取消或未授权，画面识别仍关闭。'
          : '未能读取游戏窗口或底图，已停止共享。',
      )
    }
  }
  return { ...state, start, stop, pause, correct, invalidate }
}
export type ScreenMap = ReturnType<typeof useScreenMap>
