import { useRef, useState } from 'react'
import { Download } from 'lucide-react'
import { readSave, saveSize } from './reader'

// 只在明确选择备份文件时短暂读取原始数据，不把整个存档放进浏览器存储。
export function SaveBackup() {
  const input = useRef<HTMLInputElement>(null)
  const [busy, setBusy] = useState(false)
  const [notice, setNotice] = useState('')
  async function copy(file: File) {
    setBusy(true)
    setNotice('')
    try {
      if (file.size !== saveSize) throw Error('文件大小不符合电脑原版存档。')
      const raw = await file.arrayBuffer()
      const count = readSave(new Uint8Array(raw)).length
      if (!input.current) return
      const date = new Date(file.lastModified).toISOString().replace(/[:.]/g, '-')
      const link = document.createElement('a')
      link.download = 'ER0000-' + date + '.sl2'
      link.href = URL.createObjectURL(new Blob([raw], { type: 'application/octet-stream' }))
      try {
        link.click()
        setNotice('已请求下载完整副本，含 ' + count + ' 个角色。请在下载目录确认文件。')
      } finally {
        setTimeout(() => URL.revokeObjectURL(link.href), 5000)
      }
    } catch (error) {
      setNotice(
        '未能备份。' +
          (error instanceof DOMException ? '文件可能正在保存，请稍后重试。' : (error as Error).message),
      )
    } finally {
      setBusy(false)
    }
  }
  return (
    <section className="saveWelcome">
      <h3>手动备份</h3>
      <p>
        等游戏保存完毕，再单独选择要备份的原版存档。副本包含所有角色和账号信息，请保存在自己的电脑上。
      </p>
      <button className="primary" onClick={() => input.current?.click()} disabled={busy}>
        <Download />
        {busy ? '正在检查文件…' : '选择存档并下载副本'}
      </button>
      <input
        ref={input}
        type="file"
        aria-label="选择备份源文件"
        accept=".sl2"
        hidden
        disabled={busy}
        onChange={(e) => {
          const file = e.currentTarget.files?.[0]
          e.currentTarget.value = ''
          if (file) void copy(file)
        }}
      />
      {notice && <p role="status">{notice}</p>}
      <p>可用「单次读取」核对副本。规划器不会自动还原或覆盖游戏存档。</p>
    </section>
  )
}
