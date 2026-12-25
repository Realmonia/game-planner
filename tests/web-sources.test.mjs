import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { auditEvidence, report } from '../scripts/check-evidence.mjs'
import {
  compareSources,
  weapons,
  talismans,
  flaskIds,
  tearIds,
  ancientIds,
} from '../scripts/web-sources.mjs'
import { evidence } from '../docs/p3/evidence.mjs'
import { reference } from '../docs/p3/checks.mjs'

const entry = (id, data) => '  - id: "' + id + '"\n    data: ' + data + '\n'
function fixture() {
  return {
    weapons: JSON.stringify({
      weapons: Object.values(weapons).map(([name, str, dex, int]) => ({
        name,
        requirements: { str, dex, int },
      })),
    }),
    talismans: Object.values(talismans)
      .map(([k, name, n]) => entry(k, name + ' by ' + n))
      .join(''),
    flasks:
      Object.values(flaskIds)
        .flat()
        .map((k) => entry('1_' + k, 'Seed'))
        .join('') +
      Object.values(tearIds)
        .map((k) => entry('2_' + k, 'Church'))
        .join(''),
    ancient_dragon_smithing_stones: Object.values(ancientIds)
      .map((k) => entry(k, 'Stone'))
      .join(''),
    memory_stones_talisman_pouches: ['Margit', 'Enia', 'Godfrey']
      .map((name, i) => entry('1_' + (i + 2), name))
      .join(''),
  }
}

test('pinned data adapter compares fields, flags drift and treats downloaded files as inert text', () => {
  const files = fixture()
  assert.deepEqual(compareSources(files), {
    numericFields: 79,
    seedRows: 30,
    pouchEntries: 3,
    diffs: [],
  })
  const local = reference()
  local['veil.str'] = 999
  assert.deepEqual(compareSources(files, local).diffs, [{ key: 'veil.str', local: 999, upstream: 12 }])
  assert.throws(() => compareSources({ ...files, weapons: 'alert(1)' }), SyntaxError)
  assert.throws(
    () => compareSources({ ...files, flasks: files.flasks + entry('1_3', 'duplicate') }),
    /duplicate source ID/,
  )
  assert.throws(() => compareSources({ ...files, flasks: '' }), /missing checklist entry/)
  assert.throws(
    () => compareSources({ ...files, talismans: files.talismans.replace('Starscourge', 'Other') }),
    /Starscourge/,
  )
})
test('the reviewed ledger covers all active fields and tracks conflicting reports separately', () => {
  const data = auditEvidence()
  assert.equal(data.rows.length, Object.keys(evidence()).length)
  assert.equal(data.rows.find((r) => r.key === 'talisman.20000442.bonus').value, 5)
  assert.equal(data.rows.find((r) => r.key === 'talisman.200004E2.bonus').value, 5)
  assert.equal(data.identifiers, 25)
  assert.equal(data.historical, 113)
  assert.deepEqual(
    data.rows
      .filter((r) => r.conflict)
      .map((r) => r.key)
      .sort(),
    ['site.gael-yellow.count', 'site.lucaria-yellow.count', 'site.sealed-yellow.count'],
  )
  assert.equal(
    report(data),
    readFileSync(new URL('../docs/p3/network.md', import.meta.url), 'utf8').replaceAll('\r', ''),
  )
  assert.throws(() => auditEvidence({ ...reference(), 'site.new.count': 1 }), /缺少核验记录/)
  const rows = evidence()
  rows['site.gael-yellow.count'].tier = -4
  assert.throws(() => auditEvidence(reference(), rows), /档位变更/)
  assert.throws(() => auditEvidence({ ...reference(), 'iji.3.stock': 99 }), /与核验记录不符/)
})
