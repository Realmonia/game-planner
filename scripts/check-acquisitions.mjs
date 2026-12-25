import { encounterIndex } from './encounter-index.mjs'
import { by } from '../src/journey/model.ts'
import { rules, keys, engine, freshStart, steps } from '../src/games/elden-ring/progress.ts'
import { equipment, choices, pickupIssue } from '../src/games/elden-ring/equipment.ts'
import { acquisitionGates } from '../src/games/elden-ring/acquisitionGates.ts'
import { sites } from '../src/games/elden-ring/sources.ts'
import { atlas, ids } from '../src/games/elden-ring/world.ts'
import { readFileSync, writeFileSync } from 'node:fs'
import assert from 'node:assert/strict'

// Keep the external denominator independent of the pack and of merged phases.
export function auditAcquisitions() {
  assert.equal(encounterIndex.length, 242)
  const unique = new Set(encounterIndex)
  assert.deepEqual(
    encounterIndex.filter((id, i) => encounterIndex.indexOf(id) !== i),
    ['rykard', 'beast'],
  )
  for (const id of unique) assert.ok(by[id]?.fight, id + ' 未接入战斗')
  const seen = new Set(),
    rows = [],
    localRows = []
  const battleRows = encounterIndex.map((id, i) => [
    i + 1,
    id,
    by[id].name,
    by[id].parents.join('、') || (by[id].night ? '夜间' : '当地行动'),
  ])
  const paths = equipment.flatMap(choices)
  const local = {
    farm: '当地刷取',
    condition: '当地条件待确认',
    pickup: '当地拾取',
    trade: '当地交易',
    drop: '当地固定掉落',
    start: '起点持有待确认',
  }

  for (const item of equipment)
    for (const path of choices(item)) {
      const { gate, boss, id, conditional, random } = path
      assert.ok(!seen.has(id), id)
      seen.add(id)
      if (acquisitionGates.has(id)) assert.equal(gate, acquisitionGates.get(id), id)
      if (!gate && !boss) {
        assert.ok(Object.hasOwn(local, path.local), id + ' 未归类的无门槛来源')
        assert.equal(!!random, path.local === 'farm', id)
        const check = ['farm', 'condition', 'start'].includes(path.local)
        assert.equal(!!conditional, check, id)
        assert.equal(!!pickupIssue(path, false, freshStart, new Set()), check, id)
        assert.equal(pickupIssue(path, true, freshStart, new Set()), '', id)
        assert.ok(ids.includes(path.place), id + ' 未知地区')
        localRows.push({ name: item.name, path })
      } else assert.equal(path.local, undefined, id + ' 同时声明了前置和无门槛')
      if (gate) {
        assert.ok(keys.includes(gate), id)
        assert.equal(pickupIssue(path, true, freshStart, new Set(boss ? [boss] : [])), '进度未到', id)
        const route = engine.solve(freshStart, [gate])
        assert.ok(route?.length, id)
        const before = route.slice(0, -1).reduce(engine.apply, freshStart)
        assert.equal(pickupIssue(path, true, before, new Set(boss ? [boss] : [])), '进度未到', id)
        const state = route.reduce(engine.apply, freshStart)
        if (boss) assert.equal(pickupIssue(path, true, state, new Set()), '前置战未完成', id)
        assert.equal(pickupIssue(path, true, state, new Set(boss ? [boss] : [])), '', id)
      }
      if (boss) {
        assert.ok(by[boss]?.fight, id)
        if (!gate) {
          assert.equal(pickupIssue(path, true, freshStart, new Set()), '前置战未完成', id)
          assert.equal(pickupIssue(path, true, freshStart, new Set([boss])), '', id)
        }
      }
      // A change to the catalog must not quietly turn a quest or boss drop into a walk-up pickup.
      if (/^【(支线|协战|委托|红符|入侵|追忆|兑换)】|战后找恩雅|【购买】交付|Boss/i.test(path.note))
        assert.ok(gate || boss, id + ' ' + item.name + ' 只有文字')
      const required = [...new Set([gate, boss].filter(Boolean))]
      const access = required.map((k) => (k === gate ? steps[k].name : by[k].name)).join(' + ')
      const type = access || local[path.local]
      rows.push([
        id,
        item.name,
        required.join(' + ') || '—',
        type,
        random ? '刷取确认' : conditional ? '条件确认' : '按步骤',
      ])
    }
  for (const key of acquisitionGates.keys()) assert.ok(seen.has(key), '失效装备路径 ' + key)
  for (const site of sites.filter((s) => s.conditional))
    assert.ok(site.gate && rules[site.gate], site.id)
  const lines = [
    '# P4.9 · 逐件获取与地区战斗索引',
    '',
    '[分区报告](coverage.md) · [数据来源与分支](model.md) · [当地路径复核依据](local-review.md)',
    '',
    '表中行动是当前规划器检查的条件。完整前置可在规划网点选节点查看。相同装备的多个来源分别列出。无 ID 表示未设独立剧情或战斗前置，仍需执行拾取、交易或刷取。',
    '',
  ]
  lines.push(
    '没有独立前置的路径逐条注明类型。' +
      Object.entries(local)
        .map(([id, label]) => label + ' ' + paths.filter((p) => p.local === id).length + ' 条')
        .join('、') +
      '。已核对的地点、各组依据和待核差异见复核记录。',
    '',
  )
  function table(headers, entries) {
    for (const row of [headers, headers.map(() => '---'), ...entries])
      lines.push('| ' + row.join(' | ') + ' |')
    lines.push('')
  }
  const kinds = [
    ['武器', 'weapon'],
    ['盾牌', 'shield'],
    ['战灰', 'ash'],
    ['法术', 'spell'],
    ['防具', 'head', 'body', 'arms', 'legs'],
    ['护符', 'charm'],
    ['合计'],
  ]
  const catalog = equipment.map((item) => ({ kind: item.kind, sources: choices(item) }))
  const gated = (p) => p.gate || p.boss
  const confirm = (p) => p.conditional || p.random
  lines.push(
    '## 物品统计',
    '',
    '同一物品只计一次。首选统计第一条路径，任一统计所有候选中至少有一条匹配的物品。带前置和需确认可以重叠，刷取需要确认。',
    '',
  )
  table(
    ['类别', '物品', '多来源', '首选带前置', '首选需确认', '任一带前置', '任一需确认', '含刷取'],
    kinds.map(([name, ...group]) => {
      const items = catalog.filter((i) => !group.length || group.includes(i.kind))
      return [
        name,
        items.length,
        items.filter((i) => i.sources.length > 1).length,
        items.filter((i) => gated(i.sources[0])).length,
        items.filter((i) => confirm(i.sources[0])).length,
        items.filter((i) => i.sources.some(gated)).length,
        items.filter((i) => i.sources.some(confirm)).length,
        items.filter((i) => i.sources.some((p) => p.random)).length,
      ]
    }),
  )
  lines.push(
    '## 当地来源复核',
    '',
    '下列来源没有独立的剧情或战斗前置。按地区和取得方式列出，编号对应下方的获取路径。固定掉落来自指定的当地敌人，随机掉落需要确认结果。起点持有由玩家自行填写。见[验收办法](readiness.md#结束-p4-还需要什么)。',
    '',
  )
  for (const kind of ['condition', 'trade', 'pickup', 'farm', 'drop', 'start']) {
    const entries = localRows.filter(({ path }) => path.local === kind)
    lines.push('### ' + local[kind], '', entries.length + ' 条。', '')
    if (['condition', 'drop', 'start'].includes(kind)) {
      table(
        ['路径', '地区', '物品', '当前获取提示'],
        entries.map(({ name, path }) => [
          path.id,
          atlas[path.place].name,
          name,
          path.note.replaceAll('|', '\\|'),
        ]),
      )
    } else {
      for (const region of ids) {
        const group = entries.filter(({ path }) => path.place === region)
        if (!group.length) continue
        lines.push(
          '<details>',
          '<summary>' + atlas[region].name + ' · ' + group.length + ' 条</summary>',
          '',
        )
        table(
          ['路径', '物品'],
          group.map(({ name, path }) => [path.id, name]),
        )
        lines.push('</details>', '')
      }
    }
  }
  lines.push('## 获取路径', '')
  table(['路径', '物品', '条件 ID', '取得前置', '领取方式'], rows)
  lines.push(
    '## 地区战斗对照',
    '',
    '按 [Roundtable 的本体条目](https://roundtablehold.net/checklists/bosses.html) 顺序列出本地 ID。拉卡德与最终战各合并两个阶段。候选父节点包括任选、计数等条件，不能直接当成全都要打。',
    '',
  )
  table(['序号', '战斗 ID', '本地行动', '候选前置'], battleRows)
  const output = lines.join('\n')
  const file = new URL('../docs/p4/acquisitions.md', import.meta.url)
  if (process.argv.includes('--write')) writeFileSync(file, output)
  else
    assert.equal(
      readFileSync(file, 'utf8').replaceAll('\r', ''),
      output,
      '装备与战斗对照已变化，请运行 npm run coverage:write',
    )
  return {
    matched: unique.size,
    indexed: encounterIndex.length,
    explicit: paths.filter((p) => p.gate || p.boss).length,
    gates: paths.filter((p) => p.gate).length,
    additions: acquisitionGates.size,
  }
}
