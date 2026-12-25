import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { auditData } from '../scripts/check-data.mjs'
const read = (path) => readFileSync(new URL('../' + path, import.meta.url), 'utf8')
test('SemVer, lockfile, release notes and GitHub release ref match', () => {
  const pkg = JSON.parse(read('package.json'))
  const lock = JSON.parse(read('package-lock.json'))
  assert.match(
    pkg.version,
    /^(0|[1-9]\d*)\.(0|[1-9]\d*)\.(0|[1-9]\d*)(?:-(?:alpha|beta|rc)\.[1-9]\d*)?$/,
  )
  assert.equal(pkg.version, lock.version)
  assert.equal(pkg.version, lock.packages[''].version)
  assert.equal(pkg.license, 'MIT')
  assert.equal(pkg.license, lock.packages[''].license)
  assert.equal(read('CHANGELOG.md').match(/^## \[([^\]]+)\]/m)?.[1], pkg.version)
  if (process.env.GITHUB_REF_TYPE === 'tag') assert.equal(process.env.GITHUB_REF_NAME, 'v' + pkg.version)
})
test('all locked runtime packages have distribution notices', () => {
  const config = read('vite.config.ts')
  for (const [key, p] of Object.entries(JSON.parse(read('package-lock.json')).packages)) {
    if (!key || p.dev) continue
    assert.ok(['MIT', 'ISC'].includes(p.license), key)
    assert.ok(config.includes("'" + key.split('node_modules/').at(-1) + "'"), key)
  }
})
test('release coverage and targeted game patch stay consistent', () => {
  const data = auditData()
  assert.equal(data.patch, '1.17.2/1.17.3')
  for (const doc of ['docs/roadmap.md', 'docs/p3/verification.md', 'docs/p4/data.md'])
    assert.ok(read(doc).includes(String(data.referenceValues)), doc)
  assert.ok(read('README.md').includes(data.sources + ' 条来源'))
  assert.ok(read('README.md').includes(data.flaskStops + ' 处圣杯'))
})
