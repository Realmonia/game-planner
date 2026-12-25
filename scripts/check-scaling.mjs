// 可选的在线数值核对。只读取公开 JSON，既不加载存档，也不执行远程脚本。
import assert from 'node:assert/strict'
import { rating, scalingWeapons } from '../src/save/scaling.ts'
const pin = '3539d87e446f3b9d5b94157f8a2023e28ffea7d2'
const response = await fetch(
  'https://raw.githubusercontent.com/ThomasJClark/elden-ring-weapon-calculator/' +
    pin +
    '/public/regulation-vanilla-v1.17.js',
  { signal: AbortSignal.timeout(30000) },
)
assert.ok(response.ok, '无法读取固定版本的公开武器参数')
const { weapons, reinforceTypes, calcCorrectGraphs, attackElementCorrects } = await response.json()
const stats = ['str', 'dex', 'int', 'fai', 'arc']
const normalize = (name) => name.normalize('NFD').replace(/\p{M}/gu, '')
// 按公开表逐段累加，以核对本地曲线插值。
function contribution(curve, n) {
  const rows = calcCorrectGraphs[curve]
  let value = 0
  for (const [i, target] of rows.slice(1).entries()) {
    const from = rows[i]
    if (n <= from.maxVal) break
    const step = Math.min(1, (n - from.maxVal) / (target.maxVal - from.maxVal))
    const power = from.adjPt
    const weight = power < 0 ? 1 - (1 - step) ** -power : step ** power
    value += weight * (target.maxGrowVal - from.maxGrowVal)
  }
  return value
}
let comparisons = 0
for (const item of scalingWeapons) {
  const matches = weapons.filter(
    (w) => !w.dlc && w.affinityId <= 0 && normalize(w.name) === normalize(item.en),
  )
  assert.equal(matches.length, 1, item.name)
  const [row] = matches
  const upgrades = reinforceTypes[row.reinforceTypeId]
  const check = row.sorceryTool || row.incantationTool ? [[0, 100]] : row.attack
  assert.equal(upgrades.length, item.mat + 1, item.name)
  assert.deepEqual(
    stats.map((s) => row.requirements[s] ?? 0),
    item.req,
    item.name,
  )
  for (const [level, upgrade] of upgrades.entries()) {
    for (const values of [
      [1, 5, 10, 15, 20],
      [17, 23, 29, 41, 49],
      [45, 50, 61, 75, 79],
      [80, 81, 83, 95, 99],
      [99, 99, 99, 99, 99],
    ]) {
      const attrs = values.map((n, i) => Math.max(n, item.req[i]))
      const result = rating(item, level, attrs)
      assert.equal(result.components.length, check.length)
      for (const [i, [type, n]] of check.entries()) {
        const base = row.sorceryTool || row.incantationTool ? 100 : n * upgrade.attack[type]
        let value = base
        const follows = attackElementCorrects[row.attackElementCorrectId][type]
        for (const [stat, coefficient] of row.attributeScaling) {
          if (!follows[stat]) continue
          assert.equal(follows[stat], true)
          const scale = contribution(row.calcCorrectGraphIds[type] ?? 0, attrs[stats.indexOf(stat)])
          value += base * scale * coefficient * upgrade.attributeScaling[stat]
        }
        assert.ok(
          Math.abs(result.components[i].value - value) < 1e-8,
          item.name + ' +' + level + ' 第 ' + (i + 1) + ' 项不一致',
        )
        comparisons++
      }
    }
  }
}
console.log(
  '已核对 ' + scalingWeapons.length + ' 件装备的全部强化等级，共 ' + comparisons + ' 个面板分项。',
)
