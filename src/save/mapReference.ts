import { visibleTiles, tileRoot, type MapSource } from './mapTiles'
import { MAP_SIZE, type MapLayer } from './projectPosition'

// 取当前图层的第三级缩略图。每个像素横纵各对应八个原始地图单位。
export async function mapReference(source: MapSource, layer: MapLayer, signal: AbortSignal) {
  const canvas = document.createElement('canvas')
  const side = MAP_SIZE / 8
  canvas.width = canvas.height = side
  const context = canvas.getContext('2d')!
  const tiles = visibleTiles({ layer, x: MAP_SIZE / 2, y: MAP_SIZE / 2 }, 1 / 8, side, side)
  let loaded = 0
  await Promise.all(
    tiles.map(async ({ path, style }) => {
      const file = source === 'online' ? undefined : source.get(path)
      if (!file && source !== 'online') return
      const image = new Image()
      image.referrerPolicy = 'no-referrer'
      image.crossOrigin = 'anonymous'
      const url = file ? URL.createObjectURL(file) : tileRoot + path
      const cancel = () => image.removeAttribute('src')
      const timeout = window.setTimeout(cancel, 10000)
      signal.addEventListener('abort', cancel, { once: true })
      try {
        image.src = url
        await image.decode()
        if (signal.aborted || image.naturalWidth !== 256 || image.naturalHeight !== 256) return
        context.drawImage(image, style.left, style.top)
        loaded++
      } catch {
        // 有些本地目录只含部分区域，空缺处不参与匹配。
      } finally {
        clearTimeout(timeout)
        signal.removeEventListener('abort', cancel)
        if (file) URL.revokeObjectURL(url)
      }
    }),
  )
  signal.throwIfAborted()
  return loaded
    ? { image: context.getImageData(0, 0, side, side), partial: loaded < tiles.length }
    : undefined
}
