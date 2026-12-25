import test from 'node:test'
import assert from 'node:assert/strict'
import { existsSync, readFileSync } from 'node:fs'

test('P2 through P4 retain status and acceptance criteria for each agreed deliverable', () => {
  const roadmap = new URL('../docs/roadmap.md', import.meta.url)
  const text = readFileSync(roadmap, 'utf8')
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
  const rows = text
    .split(/\r?\n/)
    .filter((line) => /^\|\s*P[234]\./.test(line))
    .map((line) =>
      line
        .split('|')
        .slice(1, -1)
        .map((s) => s.trim()),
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
  ]) {
    const matches = rows.filter(([key]) => key === id)
    assert.equal(matches.length, 1, id + ' 应保留一条交付记录')
    const [, scope, status, criteria] = matches[0]
    assert.ok(scope && status && criteria, id + ' 缺少范围、状态或验收条件')
    for (const [, path] of criteria.matchAll(/\]\((\.\.?\/[^)#]+)(?:#[^)]*)?\)/g))
      assert.ok(existsSync(new URL(path, roadmap)), id + ' 证据链接失效 ' + path)
  }
})
