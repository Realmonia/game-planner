import { md5 } from '@noble/hashes/legacy.js'
import { readFlag } from './binaryFlags.ts'
import { readSavePosition, type SavePosition } from './savePosition.ts'

export type SaveItem = {
  id: number
  kind: 'weapon' | 'armor' | 'talisman' | 'goods' | 'ash'
  quantity: number
  upgrade: number
  stored: boolean
}

export type SaveSlot = {
  slot: number
  name: string
  version: number
  level: number
  seconds: number
  cycle: number
  stats: number[]
  deaths: number
  lastGrace: number
  position?: SavePosition
  items: SaveItem[]
  flag: (id: number) => boolean | null
}

// 仅支持 PC 原版。各段长度、版本和来源说明见 docs/save-reader.md。
export const saveSize = 0x1ba03d0
const profileSize = 0x24c
const slotSize = 0x280000
const flagsSize = 0x1bf99f
const kinds = ['weapon', 'armor', 'talisman', 'goods', 'ash'] as const
const decoder = new TextDecoder('utf-16le')

function check(ok: boolean, issue = '存档内容不完整或版本不支持。') {
  if (!ok) throw new Error(issue)
}

function view(bytes: Uint8Array) {
  return new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength)
}

// MD5 只用于核对原文件记录的校验值，防止把游戏写到一半的内容用于改线。
function section(bytes: Uint8Array, index: number, length: number) {
  const head = view(bytes)
  const entry = 0x40 + index * 32
  const offset = 0x300 + index * (slotSize + 16)
  check(head.getUint32(entry + 8, true) === length + 16 && head.getUint32(entry + 16, true) === offset)
  const body = bytes.subarray(offset + 16, offset + 16 + length)
  check(
    md5(body).every((byte, i) => bytes[offset + i] === byte),
    '存档校验未通过，请等游戏保存完成后重试。',
  )
  return body
}

function nameAt(bytes: Uint8Array, offset: number) {
  return decoder.decode(bytes.subarray(offset, offset + 32)).split('\0')[0]
}

function readSlot(
  bytes: Uint8Array,
  slot: number,
  name: string,
  level: number,
  seconds: number,
): SaveSlot {
  const data = view(bytes)
  const word = (p: number) => data.getUint32(p, true)
  let pos = 0
  function take(length: number) {
    const start = pos
    pos += length
    check(pos <= slotSize)
    return start
  }
  const next = () => word(take(4))
  const version = next()
  check(version >= 81 && version <= 251, '尚不支持此角色的存档格式版本。')
  take(28)
  const equipment = new Map<number, number>()
  // 武器、防具和战灰以实例编号引用。其余物品直接用编号的低 28 位。
  for (let i = 0; i < (version === 81 ? 0x13fe : 0x1400); i++) {
    const handle = next()
    const id = next()
    if (!handle) continue
    const type = handle >>> 28
    check(type === 8 || type === 9 || type === 12)
    equipment.set(handle, id & 0x0fffffff)
    if (type === 8) take(13)
    if (type === 9) take(8)
  }

  const player = take(0x1b0)
  check(
    name.length > 0 &&
      nameAt(bytes, player + 0x94) === name &&
      level >= 1 &&
      level <= 713 &&
      word(player + 0x60) === level,
    '角色资料与存档不一致，请重新读取。',
  )
  const stats = Array.from({ length: 8 }, (_, i) => word(player + 0x34 + 4 * i))
  check(stats.every((n) => n >= 1 && n <= 99))
  take(13 * 16 + 3 * 0x58 + 28) // 临时效果与当前装备栏
  const items: SaveItem[] = []
  function bag(capacity: number, stored: boolean) {
    const count = next()
    check(count <= capacity)
    // 消耗过的关键道具可能留下空格。数量字段表示占用格数，不能用作末位下标。
    let seen = 0
    for (let i = 0; i < capacity; i++) {
      const handle = next()
      const quantity = next()
      take(4)
      if (!handle || handle === 0xffffffff || !quantity) continue
      seen++
      const type = handle >>> 28
      const kind = kinds[type - 8]
      const raw = type === 10 || type === 11 ? handle & 0x0fffffff : equipment.get(handle)
      if (!kind || !raw || (kind === 'weapon' && raw === 110000)) continue
      const upgrade = kind === 'weapon' ? raw % 100 : 0
      if (upgrade > 25) continue
      items.push({ id: raw - upgrade, kind, upgrade, quantity, stored })
    }
    check(seen === count, '背包或仓库条目不完整，请等游戏保存完成后重试。')
  }
  bag(0xa80, false)
  bag(0x180, false)
  take(8 + 14 * 8 + 4 + 10 * 8 + 4 + 6 * 8 + 8 + 24) // 法术、快捷栏和动作
  take(8 * next()) // 已登记补充的弹药
  take(0x9c + 12 + 0x12f) // 穿戴记录、灵药和外观
  bag(0x780, true)
  bag(0x80, true)
  take(8 + 64 * 4)
  take(4 * next()) // 已开启区域
  take(40 + 1 + 68) // 坐骑和血迹
  const cycle = next() + 1
  check(cycle <= 10000)
  take(8)
  take(next()) // 角色菜单
  take(0x34 + 8 + 7000 * 16 + 4) // 奖杯、物品记录和教学标题
  const size = next()
  const tutorials = next()
  if (tutorials > 0) {
    check(size >= 4)
    take(size - 4)
  }
  take(3)
  const deaths = next()
  take(5)
  const online = next()
  const lastGrace = next()
  take(9)
  check(online === 0 || online === 8)
  const start = take(flagsSize)
  check(bytes[take(1)] === 0)
  // 只保留该角色的事件区，避免长期持有原文件和账号字段。
  const flags = Uint8Array.from(bytes.subarray(start, pos - 1))
  return {
    slot,
    name,
    version,
    level,
    seconds,
    cycle,
    stats,
    deaths,
    lastGrace,
    position: readSavePosition(data, pos),
    items,
    flag: readFlag.bind(null, flags),
  }
}

export function readSave(bytes: Uint8Array): SaveSlot[] {
  check(
    bytes.length === saveSize &&
      view(bytes).getUint32(0) === 0x424e4434 &&
      view(bytes).getUint32(12, true) === 12,
    '请选择完整的 PC 原版 ER0000.sl2 存档。',
  )
  const profiles = section(bytes, 10, 0x60000)
  const data = view(profiles)
  const catalog = data.getUint32(0, true)
  check(catalog >= 21 && catalog <= 251, '尚不支持此存档的角色目录版本。')
  const active = 0x154 + data.getUint32(0x150, true)
  check(active + 10 + 10 * profileSize <= profiles.length)
  const slots: SaveSlot[] = []
  for (let index = 0; index < 10; index++) {
    if (!profiles[active + index]) continue
    check(profiles[active + index] === 1)
    const p = active + 10 + profileSize * index
    slots.push(
      readSlot(
        section(bytes, index, slotSize),
        index,
        nameAt(profiles, p),
        data.getUint32(p + 0x22, true),
        data.getUint32(p + 0x26, true),
      ),
    )
  }
  check(slots.length > 0, '存档中没有可用角色。')
  return slots
}
