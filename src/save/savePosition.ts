export type SavePosition = {
  mapId: string
  x: number
  y: number
  z: number
}

// 事件标志结束后，依次跳过区域、敌人、两组场景物件和地面痕迹。见 docs/save-position.md。
export function readSavePosition(data: DataView, start: number): SavePosition | undefined {
  let pos = start
  for (let i = 0; i < 5; i++) {
    if (pos + 4 > data.byteLength) return
    const size = data.getUint32(pos, true)
    pos += 4 + size
  }

  // 只读角色坐标段中的第一组坐标。后一组用于联机，复活点则单独记录。
  if (pos + 61 > data.byteLength) return
  const map = pos + 12
  if (data.getUint32(map, true) !== data.getUint32(4, true)) return
  const parts = [3, 2, 1, 0].map((offset) => data.getUint8(map + offset))
  if (parts[0] === 0 || parts.some((n) => n > 99)) return
  const mapId = 'm' + parts.map((n) => String(n).padStart(2, '0')).join('_')
  const x = data.getFloat32(pos, true)
  const y = data.getFloat32(pos + 4, true)
  const z = data.getFloat32(pos + 8, true)
  if (![x, y, z].every(Number.isFinite) || (x === 0 && y === 0 && z === 0)) return
  return { mapId, x, y, z }
}
