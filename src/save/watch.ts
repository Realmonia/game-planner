type Stamp = Pick<File, 'lastModified' | 'size'>
type SourceFile = Stamp & Pick<File, 'arrayBuffer'>
type Handle = { getFile: (signal?: AbortSignal) => Promise<SourceFile> }
export type Selection = { handle: Handle; stamp: Stamp }

// 仅在玩家自己启动的本机页面使用。检查修改时间时不传输存档内容。
export function localHandle(key: string): Handle {
  async function request(signal?: AbortSignal, stamp?: string) {
    const headers = new Headers({ 'X-Save-Key': key })
    if (stamp) headers.set('X-Save-Time', stamp)
    const response = await fetch('/save', {
      method: stamp ? 'GET' : 'HEAD',
      headers,
      signal,
      cache: 'no-store',
      mode: 'same-origin',
      redirect: 'error',
      credentials: 'omit',
    }).catch(() => {
      throw Error('已与本机读取程序断开。请重新启动程序，打开新的本机网址。')
    })
    if (response.status === 409) throw Error('存档正在写入或格式不符，请稍后重试。')
    if (!response.ok) throw Error('无法读取指定存档，请检查文件和本机网址。')
    return response
  }
  return {
    async getFile(signal) {
      const response = await request(signal)
      const stamp = response.headers.get('X-Save-Time')
      if (!stamp) throw Error('无法取得存档修改时间。')
      return {
        size: Number(response.headers.get('Content-Length')),
        lastModified: Number(stamp),
        arrayBuffer: async () => (await request(signal, stamp)).arrayBuffer(),
      }
    },
  }
}

function matches(a: Stamp, b: Stamp) {
  return a.size === b.size && a.lastModified === b.lastModified
}

export async function readOnce(file: SourceFile) {
  if (!file.size || file.size > 64 * 1024 * 1024) throw Error('请选取电脑原版游戏的 .sl2 存档。')
  return new Uint8Array(await file.arrayBuffer())
}

// 检查文件是否还在写入。游戏保存期间延后读取，读完再次核对，避免发布混合的进度。
async function changed(handle: Handle, stamp: Stamp | undefined, signal: AbortSignal) {
  const first = await handle.getFile(signal)
  if (stamp && matches(first, stamp)) return
  signal.throwIfAborted()
  await new Promise<void>((resolve) => {
    const stop = () => {
      clearTimeout(timer)
      resolve()
    }
    const timer = setTimeout(() => {
      signal.removeEventListener('abort', stop)
      resolve()
    }, 600)
    signal.addEventListener('abort', stop, { once: true })
  })
  signal.throwIfAborted()
  const file = await handle.getFile(signal)
  signal.throwIfAborted()
  if (!matches(file, first)) return
  const bytes = await readOnce(file)
  signal.throwIfAborted()
  if (!matches(file, await handle.getFile(signal))) return
  return { bytes, selection: { handle, stamp: { size: file.size, lastModified: file.lastModified } } }
}

export async function openSave(handle: Handle, signal: AbortSignal) {
  const read = await changed(handle, undefined, signal)
  if (!read) throw Error('存档正在变化，请稍后重新选择。')
  return read
}

export function watchSave(
  selection: Selection,
  update: (bytes: Uint8Array, next: Selection) => void,
  failed: (reason: unknown) => void,
) {
  const task = new AbortController()
  const { signal } = task
  let timer: ReturnType<typeof setTimeout>
  let last = selection.stamp
  async function check() {
    try {
      const read = await changed(selection.handle, last, signal)
      if (read && !signal.aborted) {
        update(read.bytes, read.selection)
        last = read.selection.stamp
      }
    } catch (reason) {
      if (!signal.aborted) failed(reason)
      return
    }
    if (!signal.aborted) timer = setTimeout(check, 10000)
  }
  void check()
  return () => {
    task.abort()
    clearTimeout(timer)
  }
}
