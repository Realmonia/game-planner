import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import pkg from '../package.json' with { type: 'json' }
const { version } = pkg
const read = (file) => readFileSync(new URL('../' + file, import.meta.url), 'utf8')
const html = read('dist/index.html')
assert.ok(html.includes('<meta name="game-planner-version" content="' + version + '">'))
for (const name of [
  'LICENSE',
  'THIRD_PARTY_NOTICES.md',
  ...Object.entries(JSON.parse(read('package-lock.json')).packages)
    .filter(([name, p]) => name && !p.dev)
    .map(([name]) => name + '/LICENSE'),
]) {
  const normalized = (s) => s.replaceAll('\r\n', '\n').replaceAll('--', '—').trim()
  assert.ok(normalized(html).includes(normalized(read(name))), name)
}
assert.doesNotMatch(
  html,
  /<script[^>]+\bsrc=|<link[^>]+rel="stylesheet"|sourceMappingURL=|[A-Z]:[\\/]Users[\\/]|docs\/local\/|AGENTS(?:\.override)?\.md|\.test-output\//i,
)
console.log(
  'Offline desktop v' + version + ' · embedded scripts, styles, licenses and file paths checked',
)
