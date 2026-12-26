import { useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { X } from 'lucide-react'
import log from '../../CHANGELOG.md?raw'

// 只显示版本标题和列表的文字。离线应用没有仓库内的相对链接。
const versions = log
  .split(/^## \[/m)
  .slice(1)
  .map((section) => {
    const [heading, ...lines] = section.split(/\r?\n/)
    const [version, title] = heading.split('] · ')
    const changes = lines
      .filter((line) => line.startsWith('- '))
      .map((line) =>
        line
          .slice(2)
          .replace(/\[([^\]]+)\]\([^)]+\)/g, '$1')
          .replace(/[`*]/g, ''),
      )
    return { version, title, changes }
  })

export function ReleaseNotes() {
  const ref = useRef<HTMLDialogElement>(null)
  const [open, show] = useState(false)
  return (
    <>
      <div className="releaseLink">
        <small>交界地手札</small>
        <button
          onClick={() => {
            show(true)
            ref.current?.showModal()
          }}
          aria-haspopup="dialog"
          title={'当前版本 ' + versions[0].version}
        >
          更新说明
        </button>
      </div>
      {createPortal(
        <dialog className="releaseNotes" ref={ref} aria-label="更新说明" onClose={() => show(false)}>
          <div>
            <h2>更新说明</h2>
            <button aria-label="关闭更新说明" onClick={() => ref.current?.close()}>
              <X />
            </button>
          </div>
          {open && (
            <div className="releaseList">
              {versions.map(({ version, title, changes }, index) => (
                <details key={version} open={index === 0}>
                  <summary>
                    v{version}　{index === 0 && <strong>当前版本　</strong>}
                    <span>{title}</span>
                  </summary>
                  <ul>
                    {changes.map((line, i) => (
                      <li key={i}>{line}</li>
                    ))}
                  </ul>
                </details>
              ))}
            </div>
          )}
        </dialog>,
        document.body,
      )}
    </>
  )
}
