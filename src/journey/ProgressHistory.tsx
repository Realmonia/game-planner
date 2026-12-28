import { useRef, useState } from 'react'
import { History, X } from 'lucide-react'
import type { Journey } from './model'
import { historyLimit, reviewSnapshot, type RunSnapshot } from './runHistory'

export default function ProgressHistory({
  j,
  checked,
  history,
  restore,
}: {
  j: Journey
  checked: string[]
  history: RunSnapshot[]
  restore: (snapshot: RunSnapshot) => void
}) {
  const dialog = useRef<HTMLDialogElement>(null)
  const [index, select] = useState(0)
  const snapshot = history[index] ?? history[0]
  const diff = snapshot && reviewSnapshot(j, checked, snapshot)
  return (
    <>
      <button
        className="openHistory"
        aria-haspopup="dialog"
        onClick={() => {
          select(0)
          dialog.current?.showModal()
        }}
      >
        <History />
        进度回退
      </button>
      <dialog className="stepDialog historyDialog" ref={dialog} aria-label="进度回退">
        <div className="spread">
          <h2>进度回退</h2>
          <button aria-label="关闭进度回退" onClick={() => dialog.current?.close()}>
            <X />
          </button>
        </div>
        <p>仅恢复本周目的执行勾选。路线和配装保持不变。</p>
        <small>本机草稿保留最近 {historyLimit} 次变更前的快照，另存和导出不含记录。</small>
        {snapshot && diff ? (
          <>
            <div className="historyList scroll">
              {history.map((row, i) => (
                <button key={i} aria-pressed={row === snapshot} onClick={() => select(i)}>
                  <small>{new Date(row.at).toLocaleString('zh-CN', { hour12: false })}</small>
                  <span>{row.action}前</span>
                  <small>已勾选 {row.checked.length} 项</small>
                </button>
              ))}
            </div>
            <div className="historyDiff scroll" aria-live="polite">
              {diff.missing.length > 0 ? (
                <p className="warn">
                  有 {diff.missing.length} 项已移出或需重新核对，无法完整恢复此快照。
                </p>
              ) : !diff.canRestore ? (
                <p>和当前勾选相同。</p>
              ) : null}
              {!!diff.added.length && (
                <p className="good">恢复勾选 · {diff.added.map((v) => v.label).join('、')}</p>
              )}
              {!!diff.removed.length && <p>取消勾选 · {diff.removed.map((v) => v.label).join('、')}</p>}
            </div>
            <div className="buttons">
              <button onClick={() => dialog.current?.close()}>取消</button>
              <button
                className="primary"
                disabled={!diff.canRestore}
                onClick={() => {
                  if (!diff.canRestore) return
                  dialog.current?.close()
                  restore(snapshot)
                }}
              >
                恢复勾选
              </button>
            </div>
          </>
        ) : (
          <p className="emptyHistory">还没有记录。勾选或取消勾选后，可在这里回退。</p>
        )}
      </dialog>
    </>
  )
}
