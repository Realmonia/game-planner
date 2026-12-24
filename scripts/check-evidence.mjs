import assert from 'node:assert/strict'
import { readFileSync, writeFileSync } from 'node:fs'
import { pathToFileURL } from 'node:url'
import { reference } from '../docs/p3/checks.mjs'
import { evidence } from '../docs/p3/evidence.mjs'
import { sites } from '../src/games/elden-ring/sources.ts'
import { charms } from '../src/planning/attributes.ts'
import { stops, weapons, normalName, normalRecipe } from '../src/games/elden-ring/campaign.ts'

const stones = new Map(sites.filter((s) => s.qty).map((s) => ['site.' + s.id + '.count', s]))
const flasks = new Map(stops.map((s) => ['site.' + s.id + '.' + s.kind, s]))
const labels = new Map()
for (const [id, weapon] of Object.entries({ ...weapons, glaive: { name: '黑夜骑兵剑刃戟' } })) {
  for (const [stat, name] of Object.entries({ str: '力气', dex: '灵巧', int: '智力' }))
    labels.set(id + '.' + stat, weapon.name + ' · ' + name)
}
for (const charm of charms) labels.set('talisman.' + charm.id + '.bonus', charm.name + ' · 每项属性加成')
for (const row of normalRecipe)
  labels.set('uchi.' + row.level + '.count', '普通武器 +' + row.level + ' · ' + row.material)
for (let i = 1; i <= 9; i++) labels.set('normal.' + i + '.total', normalName(i - 1) + ' · 升满用量')
for (const n of [3, 4]) labels.set('iji.' + n + '.stock', '伊吉 · 失色 [' + n + '] 限购')
for (const site of sites)
  if (site.somberDrop)
    labels.set(
      'site.' + site.id + '.somber' + site.somberDrop,
      '失色 [' + site.somberDrop + '] · ' + site.name,
    )

export function auditEvidence(values = reference(), reviewed = evidence()) {
  const rows = []
  let historical = 0,
    identifiers = 0
  for (const [key, actual] of Object.entries(values)) {
    if (key.endsWith('.id')) {
      identifiers++
      continue
    }
    if (/\.(runes|fee|price|next)$/.test(key)) {
      historical++
      continue
    }
    const fact = reviewed[key]
    assert.ok(fact && fact.key === key, '缺少核验记录 ' + key)
    assert.equal(actual, fact.value, '与核验记录不符 ' + key)
    assert.ok(
      fact.refs.length && fact.refs.every((ref) => new URL(ref).protocol === 'https:'),
      '缺少来源 ' + key,
    )
    const site = stones.get(key)
    const flask = flasks.get(key)
    if (site) assert.equal(site.qty, actual, '实际拾取数量变更 ' + key)
    assert.equal(fact.tier, site ? (site.somber ? -site.tier : site.tier) : '', '档位变更 ' + key)
    const material = site
      ? (site.somber
          ? site.tier === 10
            ? '古龙岩失色锻造石'
            : '失色 [' + site.tier + ']'
          : normalName(site.tier - 1)) +
        ' · ' +
        site.name
      : flask
        ? (flask.kind === 'seeds' ? '黄金种子' : '圣杯露滴') + ' · ' + flask.place
        : labels.get(key)
    assert.ok(material, '缺少字段说明 ' + key)
    rows.push({ ...fact, material, conflict: fact.note.startsWith('分歧') })
  }
  assert.equal(rows.length, Object.keys(reviewed).length, '存在过时的核验记录')
  return { rows, historical, identifiers }
}

export function report({ rows, historical, identifiers } = auditEvidence()) {
  const references = new Map()
  const cite = (url) => {
    if (!references.has(url)) references.set(url, references.size + 1)
    const id = references.get(url)
    return '[' + new URL(url).hostname.replace(/^www\./, '') + '][ref' + id + ']'
  }
  const conflicts = rows.filter((r) => r.conflict)
  const single = rows.filter((r) => r.refs.length === 1)
  const out = [
    '# P3.5 · 战前规划的网络证据',
    '',
    '[核验方法和来源选择](verification.md) · [按地区查补给](coverage.md) · [字段与资料映射](evidence.mjs)',
    '',
    '## 读这张表',
    '',
    '本轮检查 ' +
      rows.length +
      ' 个会影响战前规划的数值字段。其中 ' +
      conflicts.length +
      ' 项有数量或采集范围分歧，' +
      single.length +
      ' 项只列一个资料入口。另有 ' +
      identifiers +
      ' 个内部编号和 ' +
      historical +
      ' 个历史经济字段，均不计入本轮。多个链接可能共用来源，也可能只补充地点信息。',
    '',
    '武器要求、护符加成、圣杯和21 处古龙岩可用 `npm run data:web` 复查固定提交。点位按人工映射的清单行计数。矿点与路线说明由人工核对。数值一致无法证明每条路线都能到达，亦不代表特定补丁的实测结果。',
    '',
    '## 影响规划的改动',
    '',
    '- 伊吉的失色 [3] 和 [4] 每档各限购 3 块。规划从完整库存开始，多把武器共享。售罄后可以安排野外拾取。开局前已购买的数量仍未知。',
    '- 亚坛和瑟利亚的坠星兽分别附带失色 [5] 和 [6] 各一块。须先赢下取材战，不能拿本场掉落做本场准备。',
    '- 湖区失色 [4] 改走谷底赐福西侧，保留旧计划中的来源键。矿脉只按本路线保守可取的数量计算。',
    '',
    '## 分歧与暂用值',
    '',
    ...conflicts.map(
      (r) =>
        '- ' +
        r.material +
        ' ×' +
        r.value +
        '。' +
        r.note.replace(/^分歧 · /, '') +
        ' ' +
        r.refs.map(cite).join(' '),
    ),
    '',
    '## 逐项依据',
    '',
    '按 `npm run evidence:write` 生成。数值来自已审阅的记录，生成前与程序实际引用的数值和石材档位比较。最后一列中的数字也可用于定位上游清单行。',
    '',
    '| 字段 | 取值 | 项目或材料 | 资料 | 备注 |',
    '| --- | ---: | --- | --- | --- |',
    ...rows.map(
      (r) =>
        '| `' +
        r.key +
        '` | ' +
        r.value +
        ' | ' +
        r.material +
        ' | ' +
        r.refs.map(cite).join(' ') +
        ' | ' +
        r.note +
        ' |',
    ),
    '',
    ...Array.from(references, ([url, id]) => '[ref' + id + ']: ' + url),
    '',
  ]
  return out.join('\n')
}
if (process.argv[1] && pathToFileURL(process.argv[1]).href === import.meta.url) {
  const data = auditEvidence()
  const file = new URL('../docs/p3/network.md', import.meta.url)
  const doc = report(data)
  if (process.argv.includes('--write')) writeFileSync(file, doc)
  else
    assert.ok(
      readFileSync(file, 'utf8').replaceAll('\r', '') === doc,
      '网络核验清单过期，请先复核再运行 npm run evidence:write',
    )
  console.log(
    '网络核验记录 ' +
      data.rows.length +
      ' 项，保留分歧 ' +
      data.rows.filter((r) => r.conflict).length +
      ' 项',
  )
}
