import test from 'node:test'
import assert from 'node:assert/strict'
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { reviewChange, report } from '../scripts/review-pr.mjs'
import { fixture } from './helpers/review-repo.mjs'

const script = fileURLToPath(new URL('../scripts/review-pr.mjs', import.meta.url))
const version = '0.4.0'
const baseline = { version, pkg: {}, lock: {} }
const check = (options = {}) =>
  reviewChange({
    current: version,
    before: baseline,
    after: baseline,
    files: ['src/journey/app.tsx'],
    title: 'fix: repair the prompt',
    ...options,
  })

test('a PR needs no issue or milestone, and scope signals are advisory', () => {
  const result = check()
  assert.deepEqual(result.errors, [])
  assert.match(report(result), /v0\.4\.1/)
  const proposal = check({
    files: ['src/save/reader.ts', 'docs/roadmap.md'],
    title: 'feat: import progress',
  })
  assert.deepEqual(proposal.errors, [])
  assert.match(report(proposal), /P5.*P7/)
  assert.match(report(proposal), /目标分支/)
  assert.equal(check({ title: '未确定的提案' }).impact, 'review')
  assert.equal(check({ title: 'docs: clarify steps', files: ['README.md'] }).notes.length, 0)
})

const aiGuides = ['AGENTS.md', 'CLAUDE.md', 'GEMINI.md', '.github/copilot-instructions.md']
for (const file of aiGuides) {
  test(`editing only ${file} prompts review without blocking the PR`, () => {
    const result = check({ title: 'docs: revise AI instructions', files: [file] })
    assert.deepEqual(result.errors, [])
    assert.match(report(result), /评审指令/)
  })
}

test('editing several AI guides together produces a single review reminder', () => {
  const result = check({ title: 'docs: revise AI instructions', files: aiGuides })
  assert.deepEqual(result.errors, [])
  assert.equal(result.notes.length, 1)
  assert.match(result.notes[0], /评审指令/)
})

test('branch names are advisory and never decide the release impact or echo input', () => {
  for (const type of [
    'feat',
    'fix',
    'perf',
    'chore',
    'docs',
    'test',
    'refactor',
    'ci',
    'build',
    'style',
  ]) {
    const options = { title: type + '(planner): change', files: ['README.md'] }
    assert.deepEqual(check({ ...options, branch: type + '/route-2' }), check(options))
  }
  for (const branch of [
    'feature/demo',
    'bugfix/a',
    'chore/',
    'fix/a/b',
    'fix/Two',
    'fix/$(untrusted)',
  ]) {
    const result = check({ branch })
    assert.deepEqual(result.errors, [])
    assert.match(report(result), /类型\/短主题/)
    assert.doesNotMatch(report(result), /untrusted/)
  }
  const mismatch = check({ branch: 'feat/route' })
  assert.match(report(mismatch), /分支类型和标题不同/)
  assert.equal(mismatch.impact, 'patch')
})

test('scope cues are independent of branch naming and do not turn into approval or failure', () => {
  for (const options of [
    { files: ['src/save/reader.ts'], title: 'chore: sync', branch: 'chore/sync' },
    { files: ['src/map/ScreenCapture.tsx'] },
    { files: ['src/map/WorldMap.tsx'] },
    { title: 'fix(storage)!: replace format' },
  ]) {
    const result = check(options)
    assert.equal(result.scopeCheck, true)
    assert.match(report(result), /优先核对产品边界/)
    assert.deepEqual(result.errors, [])
  }
  assert.equal(
    check({ files: ['docs/roadmap.md', '.agents/skills/planner-pr/SKILL.md'] }).scopeCheck,
    false,
  )
  assert.equal(check({ title: 'feat: planned change' }).scopeCheck, false)
})

test('version changes are reserved for isolated release PRs', () => {
  const after = { ...baseline, version: '0.5.0' }
  const files = ['package.json', 'package-lock.json', 'CHANGELOG.md']
  const release = { files, after, title: 'chore(release): v0.5.0' }
  assert.deepEqual(check(release).errors, [])
  for (const overrides of [
    { title: 'feat: beta' },
    { title: 'chore(release): v0.5.1' },
    { files: [...files, 'src/save/reader.ts'] },
    { after: { ...after, pkg: { scripts: { build: 'modified' } } } },
    { after: { ...after, lock: { dependencies: { extra: '1.0.0' } } } },
    { current: '0.5.0' },
    { current: '1.0.0' },
    { before: after },
  ])
    assert.ok(check({ ...release, ...overrides }).errors.length)
  const advance = (current, v) =>
    check({
      current,
      before: { ...baseline, version: current },
      files,
      after: { ...after, version: v },
      title: 'chore(release): v' + v,
    }).errors.length === 0
  assert.equal(advance('0.5.0-beta.2', '0.5.0-beta.10'), true)
  assert.equal(advance('0.5.0-beta.2', '0.5.0-alpha.3'), false)
  assert.equal(advance('0.5.0-rc.1', '0.5.0'), true)
  assert.equal(advance('0.5.0', '0.5.0-rc.2'), false)
})

test('CLI uses the common ancestor, ignores PR prose and does not run code from the head', (t) => {
  const { cwd, git, run, summary } = fixture(t, script)
  const write = (name, body) => writeFileSync(join(cwd, name), body)
  const manifest = (v) => {
    write('package.json', JSON.stringify({ version: v }))
    write('package-lock.json', JSON.stringify({ version: v, packages: { '': { version: v } } }))
    write('CHANGELOG.md', '## [' + v + ']')
  }
  const commit = (title) => {
    git('add', '--all')
    git('commit', '--quiet', '-m', title)
  }
  manifest(version)
  commit('chore: base')
  git('switch', '-c', 'feature')
  mkdirSync(join(cwd, 'src'))
  write('src/entry.mjs', 'throw Error("do not run")')
  commit('feat: new entry')
  git('switch', 'main')
  manifest('0.4.1')
  commit('chore(release): v0.4.1')
  const inspect = (...args) => run(cwd, ['--base', 'main', '--head', 'feature', ...args])
  const first = inspect('--title', 'fix: <img src=untrusted> $(echo x)', '--branch=feature/untrusted')
  assert.equal(first.status, 0, first.stderr)
  assert.match(first.stdout, /1 个差异文件/)
  assert.match(first.stdout, /v0\.4\.2/)
  assert.match(first.stdout, /类型\/短主题/)
  assert.doesNotMatch(first.stdout, /untrusted|echo x/)
  assert.equal(readFileSync(summary, 'utf8').trim(), first.stdout.trim())
  git('switch', 'feature')
  manifest('0.5.0')
  commit('feat: prematurely bump the version')
  assert.equal(inspect().status, 1)
  assert.match(inspect('--title', 'chore(release): v0.5.0').stdout, /移到普通 PR/)
  write(
    'package-lock.json',
    JSON.stringify({ version: '0.5.0', packages: { '': { version: '0.4.0' } } }),
  )
  commit('fix: stale lock root')
  const stale = inspect()
  assert.equal(stale.status, 1)
  assert.match(stale.stderr, /锁文件/)
  assert.equal(run(cwd, ['--base', 'missing-branch']).status, 1)
  assert.equal(git('status', '--porcelain'), '')
})
