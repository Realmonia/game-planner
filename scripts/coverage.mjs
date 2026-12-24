import { readFileSync, writeFileSync } from 'node:fs'
import { sites, veins } from '../src/games/elden-ring/sources.ts'
import { stops } from '../src/games/elden-ring/campaign.ts'
import { atlas, ids } from '../src/games/elden-ring/world.ts'
import { steps } from '../src/games/elden-ring/progress.ts'
import { placeOf, locationOf } from '../src/journey/model.ts'
import { enemy } from '../src/planning/supplyReplay.ts'
import { auditData } from './check-data.mjs'
import assert from 'node:assert/strict'

const data = auditData()
const report = [
  '# P3 本体覆盖清单',
  '',
  '由 `npm run coverage:write` 从正式数据生成。下表按执行清单所用的逻辑地区汇总，列出候选资料，数量和分歧见[网络核验](network.md)。空项表示当前没有独立记录。',
  '',
  '共 ' +
    data.sources +
    ' 条来源，其中 ' +
    data.supplyBattles +
    ' 场独立战斗。另有 ' +
    data.flaskStops +
    ' 处圣杯补给。重复的材料档位在同一地区只显示一次。战利品与战斗可指向同一条记录，不能按列累加。',
  '',
  '| 地区 | 独立战斗 | 普通石档位 | 失色石档位 | 其他行动 | 种子 / 露滴 |',
  '| --- | --- | --- | --- | --- | --- |',
]
const map = new Map(sites.map((s) => [s.id, placeOf[s.id] ?? locationOf(s)]))
for (const [id, region] of map) assert.ok(ids.includes(region), id + ' 缺少区域')
for (const id of ids) {
  const rows = sites.filter((s) => map.get(s.id) === id)
  const flask = stops.filter(
    (s) => (s.region ?? (s.id === 'bellum' ? 'lake' : steps[s.anchor].place)) === id,
  )
  const tier = (somber) =>
    [
      ...new Set(
        rows.flatMap((s) =>
          somber && s.somberDrop ? [s.somberDrop] : s.tier && !!s.somber === somber ? [s.tier] : [],
        ),
      ),
    ]
      .sort((a, b) => a - b)
      .join('、') || '—'
  const count = (kind) => flask.filter((s) => s.kind === kind).reduce((n, s) => n + s.qty, 0)
  report.push(
    '| ' +
      [
        atlas[id].name,
        rows
          .filter((s) => s.boss)
          .map((s) => enemy[s.id])
          .join('、') || '—',
        tier(false),
        tier(true),
        rows
          .filter((s) => !s.tier && (!s.boss || s.trade))
          .map((s) => s.name)
          .join('、') || '—',
        count('seeds') + ' / ' + count('tears'),
      ].join(' | ') +
      ' |',
  )
}
report.push('', '## 可部分采集的坑道', '')
for (const [id, list] of Object.entries(veins))
  report.push('- ' + sites.find((s) => s.id === id).name + ' · ' + list.length + ' 块')
report.push(
  '',
  '## 仍需核验',
  '',
  '各地战斗的出入条件和跳过方式、商店与 NPC 状态、矿脉的逐块地标、全部地下城和未收录掉落尚未逐一核对。主线战斗另见[剧情基线](../p4/data.md)。[数据出处和范围](early.md) · [可选实机记录](verification.md)',
  '',
)
const out = new URL('../docs/p3/coverage.md', import.meta.url)
if (process.argv.includes('--write')) writeFileSync(out, report.join('\n'))
else
  assert.equal(
    readFileSync(out, 'utf8').replaceAll('\r', ''),
    report.join('\n'),
    '请执行 npm run coverage:write 更新地区清单',
  )
