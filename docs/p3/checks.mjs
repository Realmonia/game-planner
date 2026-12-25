import { armItem } from '../../src/games/elden-ring/equipment.ts'
import { charms } from '../../src/planning/attributes.ts'
// Developer reference checks. These observations are never loaded by the planner.
import { readFileSync } from 'node:fs'
import { pathToFileURL } from 'node:url'
import { tiers } from '../../src/games/elden-ring/build.ts'
import { sites, prices, ijiStock } from '../../src/games/elden-ring/sources.ts'
import { glaiveFees, levelFee } from '../../src/games/elden-ring/preparation.ts'
import {
  normalRecipe,
  normalName,
  rewards,
  stops,
  veilFees,
  weapons,
} from '../../src/games/elden-ring/campaign.ts'

export function reference() {
  const values = {}
  for (const t of charms) {
    const bonuses = new Set(Object.values(t.effects))
    if (bonuses.size !== 1) throw Error('需按属性分别提供护符对照 ' + t.id)
    values['talisman.' + t.id + '.bonus'] = [...bonuses][0]
  }
  values['glaive.str'] = armItem('glaive').req[0]
  values['glaive.dex'] = armItem('glaive').req[1]
  glaiveFees.forEach((fee, i) => {
    values['glaive.' + (i + 1) + '.fee'] = fee
  })
  prices.forEach((price, i) => {
    values['normal.' + (i + 1) + '.price'] = price
  })
  for (const n of [1, 9, 11, 12, 20, 50, 100]) values['level.' + n + '.next'] = levelFee(n)
  ijiStock.forEach((n, i) => {
    if (Number.isFinite(n)) values['iji.' + (i + 1) + '.stock'] = n
  })
  for (const s of sites) {
    if (s.somberDrop) values['site.' + s.id + '.somber' + s.somberDrop] = 1
    if (s.qty) values['site.' + s.id + '.count'] = s.qty
    if (s.income) values['site.' + s.id + '.runes'] = s.income
  }
  for (const [key, weapon] of Object.entries(weapons)) {
    values[key + '.id'] = weapon.id
    weapon.requires.forEach((n, i) => {
      values[key + '.' + ['str', 'dex', 'int'][i]] = n
    })
  }
  values['charm.id'] = 0x200007d0
  values['goldenSeed.id'] = 0x4000271a
  values['sacredTear.id'] = 0x40002724
  for (const row of tiers) {
    const n = row.level
    values['somber.' + n + '.id'] = n === 9 ? 0x400027d8 : n === 10 ? 0x400027b8 : 0x400027b0 + n - 1
    values['sword.' + n + '.fee'] = row.fee
    values['veil.' + n + '.fee'] = veilFees[n - 1]
    if (row.price) values['iji.' + n + '.price'] = row.price
    values['site.' + row.id + '.count'] = 1
  }
  for (let i = 0; i < 9; i++) {
    values['normal.' + (i + 1) + '.id'] = i === 8 ? 0x4000279c : 0x40002774 + i
    values['normal.' + (i + 1) + '.total'] = normalRecipe
      .filter((t) => t.material === normalName(i))
      .reduce((sum, t) => sum + t.amount, 0)
  }
  for (const r of normalRecipe) {
    values['uchi.' + r.level + '.fee'] = r.fee
    values['uchi.' + r.level + '.count'] = r.amount
  }
  for (const [key, amount] of Object.entries(rewards)) values['boss.' + key + '.runes'] = amount
  for (const s of stops) values['site.' + s.id + '.' + s.kind] = s.qty
  return values
}
export function compare(record) {
  if (
    !record ||
    !['platform', 'app', 'regulation', 'dlc', 'mode', 'evidence'].every(
      (k) => typeof record[k] === 'string' && record[k].trim(),
    )
  )
    throw Error('缺少平台、版本、DLC、模式或证据')
  if (!record.observed || typeof record.observed !== 'object' || Array.isArray(record.observed))
    throw Error('缺少观测值')
  const refs = reference()
  const diff = []
  let checked = 0
  for (const [key, value] of Object.entries(record.observed)) {
    if (!Object.hasOwn(refs, key)) throw Error('未知检查项 ' + key)
    if (value === null) continue
    if (!Number.isSafeInteger(value) || value < 0) throw Error('无效观测值 ' + key)
    checked++
    if (value !== refs[key]) diff.push({ key, reference: refs[key], observed: value })
  }
  if ('before' in record || 'after' in record) {
    const { before, after } = record
    if (
      !Number.isSafeInteger(before) ||
      before < 0 ||
      !Number.isSafeInteger(after) ||
      after < before ||
      checked !== 1 ||
      Object.values(record.observed).find((n) => n !== null) !== after - before
    )
      throw Error('前后读数和变化量不一致')
  }
  if (!checked) throw Error('未录入观测值')
  return { checked, pending: Object.keys(refs).length - checked, diff }
}
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const file = process.argv[2]
  if (file === '--blank') {
    console.log(
      JSON.stringify(
        {
          platform: '',
          app: '',
          regulation: '',
          dlc: '',
          mode: '',
          evidence: '',
          observed: Object.fromEntries(Object.keys(reference()).map((k) => [k, null])),
        },
        null,
        2,
      ),
    )
  } else if (file) {
    const result = compare(JSON.parse(readFileSync(file, 'utf8').replace(/^\uFEFF/, '')))
    console.log(JSON.stringify(result, null, 2))
    if (result.diff.length) process.exitCode = 1
  } else console.log(JSON.stringify(reference(), null, 2))
}
