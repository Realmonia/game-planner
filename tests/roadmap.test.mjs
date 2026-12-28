import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'

test('agreed roadmap IDs keep one delivery or migration record', () => {
  const text = readFileSync(new URL('../docs/roadmap.md', import.meta.url), 'utf8')
  const rows = text.split(/\r?\n/).map((line) => line.split('|')[1]?.trim())
  const agreed = [
    'P2.1 P2.2a P2.2b P2.2c P2.3 P2.4a P2.4b P2.5a P2.5b',
    'P3.1 P3.2 P3.3 P3.4 P3.5 P3.6 P3.7 P3.8 P3.9',
    'P4.0 P4.1 P4.2 P4.9',
    'P5.1 P5.2 P5.3 P5.4',
    'P6.1 P6.2 P6.3 P6.4 P6.5 P6.6',
    'P7.1 P7.2 P7.3 P7.4',
  ]
  for (const id of agreed.join(' ').split(' ')) {
    assert.equal(rows.filter((key) => key === id).length, 1, id)
  }
})
