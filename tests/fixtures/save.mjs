import { createHash } from 'node:crypto'

// 只拼出读取器需要的测试字段。文件目录、账号、地图和其他游戏数据均无效。
const blocks = {
  10000: 11067,
  10010: 11076,
  11000: 11103,
  11050: 11112,
  12010: 11166,
  12020: 11175,
  12027: 11181,
  12030: 11184,
  12040: 11193,
  12050: 11202,
  12080: 11229,
  12090: 11238,
  13000: 11247,
  14000: 11274,
  15000: 11301,
  16000: 11328,
  18000: 11382,
  19000: 11409,
  32070: 12381,
  35000: 11436,
  39200: 11463,
  1034509: 3121,
  1035425: 3342,
  1035500: 3395,
  1042360: 5257,
  1043360: 5537,
  1043370: 5544,
  1045520: 6209,
  1051570: 7924,
  1052520: 8169,
  1252380: 13686,
  1252520: 13983,
}

export function saveFixture(slots = [{}]) {
  const bytes = Buffer.alloc(0x1ba03d0)
  bytes.write('BND4')
  bytes.writeUInt32LE(12, 12)
  function region(i, length, fill) {
    const start = 0x300 + i * 0x280010
    bytes.writeUInt32LE(length + 16, 0x48 + i * 32)
    bytes.writeUInt32LE(start, 0x50 + i * 32)
    const data = bytes.subarray(start + 16, start + 16 + length)
    fill(data)
    createHash('md5').update(data).digest().copy(bytes, start)
  }

  region(10, 0x60000, (catalog) => {
    catalog.writeUInt32LE(251)
    catalog.writeUInt32LE(6144, 0x150)
    slots.forEach((options, i) => {
      const { slot = i, name = '测试角色', level = 11, seconds = 300 } = options
      catalog[0x1954 + slot] = 1
      const row = 0x195e + slot * 0x24c
      catalog.write(name, row, 32, 'utf16le')
      catalog.writeUInt32LE(level, row + 34)
      catalog.writeUInt32LE(seconds, row + 38)
      region(slot, 0x280000, (body) => character(body, { name, level, seconds, ...options }))
    })
  })
  return bytes
}

function character(
  body,
  {
    version = 251,
    name,
    level,
    seconds,
    cycle = 1,
    deaths = 7,
    lastGrace = 0,
    mapId = 0,
    worldData,
    items = [],
    flags = [],
    stats = [12, 12, 12, 11, 11, 11, 11, 10],
    inventoryCount,
  },
) {
  const put = (offset, value) => body.writeUInt32LE(value, offset)
  put(0, version)
  put(4, mapId)
  body.writeBigUInt64LE(BigInt(seconds) * 1000n, 8)
  let index = 32,
    extra = 0
  const rows = items.map(({ id, kind, upgrade = 0, quantity = 1, stored = false, key = false }, i) => {
    const type = { weapon: 8, armor: 9, talisman: 10, goods: 11, ash: 12 }[kind]
    const handle = type * 0x10000000 + ([10, 11].includes(type) ? id : i + 1)
    if ([8, 9, 12].includes(type)) {
      put(index, handle)
      put(index + 4, id + upgrade + { weapon: 0, armor: 0x10000000, ash: 0x80000000 }[kind])
      const n = type === 8 ? 13 : type === 9 ? 8 : 0
      index += 8 + n
      extra += n
    }
    return { handle, quantity, stored, key }
  })
  const player = 32 + (version === 81 ? 5118 : 5120) * 8 + extra
  stats.forEach((n, i) => put(player + 52 + i * 4, n))
  put(player + 96, level)
  body.write(name, player + 148, 32, 'utf16le')
  function bag(offset, stored, key) {
    const entries = rows.filter((r) => r.stored === stored && r.key === key)
    put(offset, entries.length)
    entries.forEach(({ handle, quantity }, i) => {
      // 刻意保留第一格为空，测试含空位的背包。
      put(offset + 16 + i * 12, handle)
      put(offset + 20 + i * 12, quantity)
    })
  }
  bag(player + 932, false, false)
  if (inventoryCount !== undefined) put(player + 932, inventoryCount)
  bag(player + 33192, false, true)
  put(player + 38092, 2)
  bag(player + 38583, true, false)
  bag(player + 61627, true, true)
  put(player + 63431, 3)
  put(player + 63556, cycle - 1)
  put(player + 63568, 4096)
  put(player + 179732, 1024)
  put(player + 179736, 3)
  put(player + 180763, deaths)
  put(player + 180772, 8)
  put(player + 180776, lastGrace)
  worldData?.copy(body, player + 180789 + 0x1bf99f + 1)
  for (const id of flags) {
    const group = Math.floor(id / 1000)
    const block =
      group < 10
        ? group
        : group >= 60 && group < 100
          ? group - 50
          : group >= 100 && group < 1000 && group % 10 === 0
            ? 40 + group / 10
            : blocks[group]
    if (block === undefined) throw Error('请补充合成样例的独立组号 ' + group)
    body[player + 180789 + block * 125 + Math.floor((id % 1000) / 8)] |= 128 >> (id % 8)
  }
}
