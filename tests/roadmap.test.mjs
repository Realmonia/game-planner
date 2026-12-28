import test from 'node:test'
import assert from 'node:assert/strict'
import { existsSync, readFileSync } from 'node:fs'

const roadmap = new URL('../docs/roadmap.md', import.meta.url)
const text = readFileSync(roadmap, 'utf8')
const rows = text
  .split(/\r?\n/)
  .filter((line) => line.startsWith('|'))
  .map((line) =>
    line
      .split('|')
      .slice(1, -1)
      .map((s) => s.trim()),
  )

function criteriaFor(id) {
  const matches = rows.filter(([key]) => key === id)
  assert.equal(matches.length, 1, id + ' 应保留一条交付记录')
  const [, scope, status, criteria] = matches[0]
  assert.ok(scope && status && criteria, id + ' 缺少范围、状态或验收条件')
  for (const [, path] of criteria.matchAll(/\]\((\.\.?\/[^)#]+)(?:#[^)]*)?\)/g))
    assert.ok(existsSync(new URL(path, roadmap)), id + ' 证据链接失效 ' + path)
  return criteria
}

test('P2 through P4 retain status and acceptance criteria for each agreed deliverable', () => {
  assert.match(
    readFileSync(new URL('../README.md', import.meta.url), 'utf8'),
    /docs\/roadmap\.md#p2-status/,
  )
  assert.ok(text.includes('id="p2-status"'))
  assert.ok(text.includes('id="p3-status"'))
  assert.match(
    readFileSync(new URL('../README.md', import.meta.url), 'utf8'),
    /docs\/roadmap\.md#p3-status/,
  )
  for (const id of [
    'P2.1',
    'P2.2a',
    'P2.2b',
    'P2.2c',
    'P2.3',
    'P2.4a',
    'P2.4b',
    'P2.5a',
    'P2.5b',
    'P3.1',
    'P3.2',
    'P3.3',
    'P3.4',
    'P3.5',
    'P3.6',
    'P3.7',
    'P3.8',
    'P3.9',
    'P4.0',
    'P4.1',
    'P4.2',
    'P4.9',
  ])
    criteriaFor(id)
})

function milestone(stage) {
  const anchor = `<a id="p${stage}-status"></a>`
  const section = text.split(anchor)[1]?.split(/<a id="p\d-status"|### 旧编号追踪/)[0]
  assert.ok(section, '缺少里程碑锚点 ' + anchor)
  return section
}

test('P5 through P7 retain every acceptance row in its own milestone', () => {
  for (const [stage, count] of [
    [5, 4],
    [6, 6],
    [7, 4],
  ]) {
    const section = milestone(stage)
    for (let n = 1; n <= count; n++) {
      const id = `P${stage}.${n}`
      criteriaFor(id)
      assert.ok(section.includes('| ' + id + ' |'), id + ' 未列入对应里程碑')
    }
  }
})

test('both the schedule and the CLI section require all four P5 deliverables', () => {
  const gate = '[P5.1–P5.4](#p5-status) 全部验收通过后'
  const schedule = rows.find(([, scope]) => scope?.startsWith('[P6.1–P6.3](#p6-status)'))
  assert.equal(schedule?.[0], gate)
  assert.ok(milestone(6).includes(gate))
})

test('legacy references link to the agreed milestone and item or range', () => {
  const targets = {
    'P2.2b': 'P5.1',
    'P2.2c': 'P5.2',
    'P2.4a': 'P6.1',
    'P2.4b': 'P6.2',
    'P2.5a': 'P6.3',
    'P2.5b': 'P7.4',
    'P3.9 手机端部分': 'P6.4',
    'P5 原范围': 'P5.3–P5.4',
    'P6 原范围': 'P6.5–P6.6',
    'P7 原范围': 'P7.1–P7.3',
  }
  for (const [old, target] of Object.entries(targets)) {
    const stage = target.split('.')[0].toLowerCase()
    const link = `[${target}](#${stage}-status)`
    assert.ok(criteriaFor(old).includes(link), old + ' 应指向 ' + link)
  }
})
