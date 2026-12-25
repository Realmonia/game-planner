import assert from 'node:assert/strict'
import { test } from 'node:test'
import { readFile } from 'node:fs/promises'
import { runInNewContext } from 'node:vm'

test('file manager helper only reveals completed, marked plan downloads', async () => {
  const shown = []
  let handle
  const sample = {
    url: 'blob:null/123',
    exists: true,
    state: 'complete',
    filename: '/Downloads/星月远征.game-planner.json',
    mime: 'application/vnd.game-planner.reveal+json',
  }
  const files = [
    sample,
    { ...sample, filename: 'C:\\Downloads\\周目.game-planner (2).json' },
    { ...sample, exists: false },
    { ...sample, url: 'https://example.com/plan' },
    { ...sample, mime: 'application/json' },
    { ...sample, filename: 'plan.json' },
    { ...sample, state: 'interrupted' },
  ]
  const downloads = {
    onChanged: { addListener: (listener) => (handle = listener) },
    search: async ({ id }) => [files[id]],
    show: (id) => shown.push(id),
  }
  runInNewContext(await readFile(new URL('../extras/reveal-plan/reveal.js', import.meta.url), 'utf8'), {
    chrome: { downloads },
  })
  await handle({ id: 0, state: { current: 'in_progress' } })
  for (let id = 0; id <= files.length; id++) await handle({ id, state: { current: 'complete' } })
  assert.deepEqual(shown, [0, 1])
})
