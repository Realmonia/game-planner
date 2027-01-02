import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'

const text = readFileSync(new URL('../docs/roadmap.md', import.meta.url), 'utf8')
const rows = text
  .split(/\r?\n/)
  .filter((line) => line.startsWith('|'))
  .map((line) =>
    line
      .slice(1)
      .trim()
      .split(/\s*\|\s*/),
  )

test('agreed roadmap IDs keep one record and migrated work points to its destination', () => {
  const agreed = [
    'P2.1 P2.2a P2.3',
    'P3.1 P3.2 P3.3 P3.4 P3.5 P3.6 P3.7 P3.8 P3.9',
    'P4.0 P4.1 P4.2 P4.9',
    'P5.1 P5.2 P5.3 P5.4',
    'P6.1 P6.2 P6.3 P6.4 P6.5 P6.6',
    'P7.1 P7.2 P7.3 P7.4',
  ]
  const migrations = {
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
  for (const id of [...agreed.join(' ').split(' '), ...Object.keys(migrations)]) {
    const matches = rows.filter(([key]) => key === id)
    assert.equal(matches.length, 1, id)
    const target = migrations[id]
    if (target) {
      const stage = target.split('.')[0].toLowerCase()
      assert.ok(matches[0][3]?.includes(`[${target}](#${stage}-status)`), `${id} → ${target}`)
    }
  }
})

test('the schedule and CLI entry both require acceptance of all four P5 items', () => {
  const schedule = rows.find(([, scope]) => scope?.includes('[P6.1'))
  const section = text.split(/^## P6\b/m)[1]?.split(/^## /m)[0]
  const cli = section?.split(/\r?\n/).find((line) => line.includes('P6.1'))
  const allP5 = /\[P5\.1[–-]P5\.4\]\(#p5-status\)\s*(?:全部|均|都)(?:验收)?通过/
  assert.match(schedule?.[0] ?? '', allP5, '总表应在 P5 全部验收后接入对外接口')
  assert.match(cli ?? '', allP5, 'P6.1 规划器 CLI 需要 P5 全部验收')
})
