import { useLayoutEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { FileInput, PictureInPicture2, X } from 'lucide-react'
import { localHandle, openSave, readOnce, watchSave, type Selection } from './watch.ts'
import styles from './controls.css?inline'
import { useWalk, WalkSteps } from './WalkGuide'
import { MiniMap } from './MiniMap'
import type { MapSettings } from './MapView'

const browser = window as Window & {
  showOpenFilePicker?: (options: {
    types: { description: string; accept: Record<string, string[]> }[]
    multiple: false
  }) => Promise<FileSystemFileHandle[]>
  documentPictureInPicture?: {
    requestWindow: (size: { width: number; height: number }) => Promise<Window>
  }
}
const key =
  location.protocol === 'http:' &&
  location.hostname === '127.0.0.1' &&
  document.querySelector<HTMLMetaElement>('meta[name="save-source"]')?.content
const local = key ? localHandle(key) : undefined

type FileProps = {
  active: boolean
  onFile: (bytes: Uint8Array, automatic: boolean) => void
  onClear: () => void
  onSyncChange?: (enabled: boolean) => void
  onError?: (message: string) => void
}
function describeError(reason: unknown) {
  if (reason instanceof DOMException) {
    if (reason.name === 'NotFoundError') return '找不到原存档，请重新选择文件。'
    if (reason.name === 'NotAllowedError' || reason.name === 'SecurityError')
      return '无法读取所选文件。请重新授权或选择单次读取。'
    return '暂时无法读取存档，请等游戏保存完毕后重试。'
  }
  return reason instanceof Error ? reason.message : '无法读取该存档，请重新选择。'
}

export function SaveFileControl(props: FileProps) {
  const { active, onClear } = props
  const input = useRef<HTMLInputElement>(null)
  const source = useRef<Selection | undefined>(undefined)
  const reading = useRef<AbortController | undefined>(undefined)
  const watching = useRef<(() => void) | undefined>(undefined)
  const callbacks = useRef(props)
  const [automatic, setAutomatic] = useState(false)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [lastRead, setLastRead] = useState('')
  const canPick = !!local || typeof browser.showOpenFilePicker === 'function'
  function message(text: string) {
    setError(text)
    callbacks.current.onError?.(text)
  }
  function stop() {
    if (!watching.current) return
    watching.current()
    watching.current = undefined
    setAutomatic(false)
    callbacks.current.onSyncChange?.(false)
  }
  function accept(bytes: Uint8Array, next: Selection | undefined, auto: boolean) {
    callbacks.current.onFile(bytes, auto)
    source.current = next
    setLastRead(new Date().toLocaleTimeString('zh-CN', { hour12: false }))
    message('')
  }
  function toggle() {
    if (watching.current) return stop()
    if (!source.current || !active || reading.current) return
    message('')
    watching.current = watchSave(
      source.current,
      (bytes, next) => accept(bytes, next, true),
      (reason) => {
        stop()
        message('自动同步已停止。' + describeError(reason))
      },
    )
    setAutomatic(true)
    callbacks.current.onSyncChange?.(true)
  }
  function reset() {
    stop()
    reading.current?.abort()
    source.current = undefined
    reading.current = undefined
    setLastRead('')
    setBusy(false)
    message('')
    onClear()
  }
  useLayoutEffect(() => {
    callbacks.current = props
    if (!active) stop()
  })
  useLayoutEffect(
    () => () => {
      reading.current?.abort()
      watching.current?.()
      source.current = undefined
    },
    [],
  )
  async function choose(single?: File) {
    stop()
    if (!single && !canPick) return input.current?.click()
    const task = new AbortController()
    reading.current = task
    setBusy(true)
    try {
      if (single) {
        const bytes = await readOnce(single)
        if (!task.signal.aborted) accept(bytes, undefined, false)
      } else {
        const handle =
          local ??
          (
            await browser.showOpenFilePicker!({
              types: [
                { description: '艾尔登法环存档', accept: { 'application/octet-stream': ['.sl2'] } },
              ],
              multiple: false,
            })
          )[0]
        if (task.signal.aborted) return
        const { bytes, selection } = await openSave(handle, task.signal)
        if (!task.signal.aborted) accept(bytes, selection, false)
      }
    } catch (reason) {
      if (!task.signal.aborted && !(reason instanceof DOMException && reason.name === 'AbortError'))
        message(describeError(reason))
    } finally {
      if (!task.signal.aborted) {
        reading.current = undefined
        setBusy(false)
      }
    }
  }
  return (
    <div className="saveFileControl">
      <style>{styles}</style>
      <div className="saveFileChoices">
        <input
          ref={input}
          hidden
          type="file"
          accept=".sl2"
          aria-label="选择单次读取的存档"
          disabled={busy}
          onChange={(e) => {
            const file = e.currentTarget.files?.[0]
            e.currentTarget.value = ''
            if (file) void choose(file)
          }}
        />
        <button className="primary" type="button" disabled={busy} onClick={() => choose()}>
          <FileInput />
          {busy ? '读取中…' : local ? '读取指定存档' : '选择游戏存档'}
        </button>
        {canPick && !local && (
          <button
            type="button"
            disabled={busy}
            onClick={() => {
              stop()
              input.current?.click()
            }}
          >
            单次读取
          </button>
        )}
        {(lastRead || busy || active) && (
          <button type="button" onClick={reset}>
            清除存档进度
          </button>
        )}
      </div>
      <div className="saveSync">
        <label>
          <input
            type="checkbox"
            checked={automatic}
            disabled={!active || busy || !source.current}
            onChange={toggle}
          />
          自动同步
        </label>
        {lastRead && <small>上次读取 {lastRead}</small>}
      </div>
      {local && (
        <small>仅连接本机指定的文件。新网址与原页面的方案分开保存。结束前请导出要保留的方案。</small>
      )}
      <small>
        {!canPick
          ? '此浏览器仅支持单次读取。'
          : !source.current && lastRead
            ? '如需自动同步，请使用「选择游戏存档」重新选择文件。'
            : automatic
              ? '关闭面板后继续同步。取消勾选或刷新页面即可停止。'
              : '选择存档和角色后可开启。约每 2 秒检查一次，仅在存档变化时重新读取。'}
        只在本机读取，不修改或上传存档。
      </small>
      {error && (
        <p role="alert" className="warn">
          {error}
        </p>
      )}
    </div>
  )
}

type Guide = { popup: Window; body: HTMLElement; pinned: boolean }
export function FloatingGuide({
  title,
  lines,
  settings,
}: {
  title: string
  lines: string[]
  settings: MapSettings
}) {
  const [guide, setGuide] = useState<Guide>()
  const { walk } = useWalk()
  const [route, showRoute] = useState(false)
  const [opening, setOpening] = useState(false)
  const [blocked, setBlocked] = useState(false)
  const current = useRef<Window | null>(null)
  const mounted = useRef(false)
  useLayoutEffect(() => {
    mounted.current = true
    const close = () => current.current?.close()
    window.addEventListener('pagehide', close)
    return () => {
      mounted.current = false
      window.removeEventListener('pagehide', close)
      close()
    }
  }, [])
  async function toggleGuide() {
    if (current.current) return current.current.close()
    const size = { width: 342, height: 402 }
    showRoute(false)
    setOpening(true)
    let popup: Window | null = null
    let pinned = false
    try {
      if (!blocked && browser.documentPictureInPicture?.requestWindow) {
        try {
          popup = await browser.documentPictureInPicture.requestWindow(size)
          pinned = true
        } catch {
          // 浏览器可能只允许打开普通小窗。
        }
      }
      if (!mounted.current) return popup?.close()
      if (!popup) {
        popup = window.open('', '_blank', 'popup,width=' + size.width + ',height=' + size.height)
        if (popup) popup.opener = null
      }
      if (!popup || popup.closed) return setBlocked(true)
      const doc = popup.document
      doc.title = '周边小地图'
      doc.documentElement.lang = 'zh-CN'
      doc.body.style.margin = '0'
      current.current = popup
      popup.addEventListener(
        'pagehide',
        () => {
          if (current.current !== popup) return
          current.current = null
          if (mounted.current) setGuide(undefined)
        },
        { once: true },
      )
      setGuide({ popup, body: doc.body, pinned })
      setBlocked(false)
    } catch {
      popup?.close()
      if (mounted.current) setBlocked(true)
    } finally {
      if (mounted.current) setOpening(false)
    }
  }
  const label = guide ? '关闭攻略浮窗' : '打开攻略浮窗'
  return (
    <>
      <button
        type="button"
        className="guideToggle"
        title={label}
        aria-label={label}
        aria-pressed={!!guide}
        disabled={opening}
        onClick={toggleGuide}
      >
        <PictureInPicture2 />
        <span>浮窗</span>
      </button>
      {blocked && (
        <button type="button" className="guideBlocked" onClick={() => setBlocked(false)} role="alert">
          请允许弹出窗口，再试一次。点此关闭提示。
        </button>
      )}
      {guide &&
        createPortal(
          <div className="guideSheet">
            <style>{styles}</style>
            <div>
              <strong>{route ? walk?.route.end.name || title || '路线提示' : '周边小地图'}</strong>
              <small>{guide.pinned ? '置顶' : '普通窗口 · 不置顶'}</small>
              {!route && settings.source === 'online' && (
                <button
                  type="button"
                  aria-label="关闭在线底图"
                  title="关闭在线底图"
                  onClick={() => settings.setSource(undefined)}
                >
                  在线 ×
                </button>
              )}
              <button type="button" onClick={() => showRoute(!route)}>
                {route ? '小地图' : '路线'}
              </button>
              <button type="button" aria-label="关闭攻略浮窗" onClick={() => guide.popup.close()}>
                <X />
              </button>
            </div>
            {!route ? (
              <MiniMap settings={settings} />
            ) : walk ? (
              <WalkSteps compact done={settings.completed.has(walk.route.end.collectionId!)} />
            ) : (
              <article aria-live="polite">
                <p>{lines[0] || '请先生成路线'}</p>
                {lines.length > 1 && (
                  <ol>
                    {lines.slice(1).map((line, index) => (
                      <li key={index}>{line}</li>
                    ))}
                  </ol>
                )}
              </article>
            )}
          </div>,
          guide.body,
        )}
    </>
  )
}
