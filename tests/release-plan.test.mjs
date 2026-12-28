import test from 'node:test'
import assert from 'node:assert/strict'
import { fixture } from './helpers/review-repo.mjs'
import { mkdirSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { classifyTitle, nextVersion } from '../scripts/release-plan.mjs'

const script = fileURLToPath(new URL('../scripts/release-plan.mjs', import.meta.url))

test('commit prefixes set the minimum release impact', () => {
  assert.equal(classifyTitle('feat(planner): add a route'), 'minor')
  assert.equal(classifyTitle('FIX: handle an old save'), 'patch')
  assert.equal(classifyTitle('perf: reduce planner latency'), 'patch')
  assert.equal(classifyTitle('feat!: change the default'), 'breaking')
  assert.equal(classifyTitle('refactor(storage)!: remove the old format'), 'breaking')
  for (const type of ['docs', 'chore', 'ci', 'test', 'refactor', 'style', 'build']) {
    assert.equal(classifyTitle(`${type}: update a file`), 'none')
  }
  assert.equal(classifyTitle('revert: bring back the old solver'), 'review')
  assert.equal(classifyTitle('fix:missing separator'), 'review')
  assert.equal(classifyTitle('Write a release plan'), 'review')
  assert.equal(classifyTitle('feat: '), 'review')
})

test('version suggestions follow stable SemVer and the 0.x compatibility policy', () => {
  assert.equal(nextVersion('0.4.3', 'patch'), '0.4.4')
  assert.equal(nextVersion('0.4.3', 'minor'), '0.5.0')
  assert.equal(nextVersion('0.4.3', 'breaking'), '0.5.0')
  assert.equal(nextVersion('1.4.3', 'breaking'), '2.0.0')
  assert.equal(nextVersion('1.4.3+build.1', 'minor'), '1.5.0')
  assert.equal(nextVersion('1.0.9007199254740992', 'patch'), '1.0.9007199254740993')
  assert.equal(nextVersion('0.4.3', 'none'), null)
  assert.equal(nextVersion('0.4.3', 'review'), null)
  assert.equal(nextVersion('0.4.3-rc.2', 'patch'), null)
  assert.equal(nextVersion('0.04.3', 'patch'), null)
})

function history(t) {
  const { cwd, git, run } = fixture(t, script)
  const commit = (title, version) => {
    if (version)
      writeFileSync(join(cwd, 'package.json'), JSON.stringify({ version, description: title }))
    writeFileSync(join(cwd, 'change.txt'), title)
    git('add', '--', 'package.json', 'change.txt')
    git('commit', '--quiet', '-m', title)
    return git('rev-parse', 'HEAD')
  }
  const plan = (...args) => {
    const result = run(cwd, args)
    assert.equal(result.status, 0, result.stderr)
    return result.stdout
  }
  return { cwd, git, commit, run, plan }
}

test('plans read the first-parent version boundary with zero release tags', (t) => {
  const { cwd, git, commit, run, plan } = history(t)
  const initial = commit('feat: add the old planner', '0.3.2')
  assert.match(plan(), /缺少可验证的上一次版本变化/)

  git('switch', '-c', 'release')
  commit('feat: add already released work', '0.4.0')
  git('switch', 'main')
  git('merge', '--quiet', '--no-ff', '-m', 'chore(release): v0.4.0', 'release')
  const release = git('rev-parse', 'HEAD')
  assert.equal(git('tag', '--list'), '')
  assert.match(plan(), /其后共检查 0 个提交/)

  const docs = commit('docs: update wrapped package description', '0.4.0')
  const docsPlan = plan()
  assert.ok(docsPlan.includes(`版本基线 \`${release.slice(0, 12)}\`，其后共检查 1 个提交。`))
  assert.match(docsPlan, /无需升版/)
  assert.doesNotMatch(docsPlan, /发布 PR 标题|already released work/)

  commit('Investigate planner behavior')
  const unknownPlan = plan()
  assert.match(unknownPlan, /暂无建议版本/)
  assert.match(unknownPlan, /Investigate planner behavior/)

  const fix = commit('fix(planner): retain the selected route')
  assert.match(plan(), /发布 PR 标题 `chore\(release\): v0\.4\.1`/)
  const subject = 'feat: 验证 ``[图片](https://example.test)`` <img src=x> @someone #123\u001b'
  commit(subject)
  commit('maintenance: inspect changes')
  writeFileSync(join(cwd, 'package.json'), '{"version":"9.9.9"}')
  const status = git('status', '--porcelain=v1')
  const refs = git('show-ref')

  const featurePlan = plan('--ref', 'main')
  assert.match(featurePlan, /发布 PR 标题 `chore\(release\): v0\.5\.0`/)
  assert.match(featurePlan, /## \[0\.5\.0\]/)
  assert.ok(featurePlan.includes(`- \`\`\` ${subject.slice(0, -1)} \`\`\``))
  assert.doesNotMatch(featurePlan, /\u001b|already released work|9\.9\.9/)
  assert.match(
    featurePlan,
    /请确认以下提交的发布影响。\n  - `[a-f0-9]+` ` maintenance: inspect changes `/,
  )
  assert.doesNotMatch(plan('--ref', fix), /already released work|inspect changes/)
  assert.match(plan('--ref', docs), /无需升版/)
  assert.match(plan('--ref', initial), /缺少可验证的上一次版本变化/)

  assert.equal(run(cwd, ['--ref', '--help']).status, 1)
  const badRef = run(cwd, ['--ref', 'no-commit^{tree}'])
  assert.equal(badRef.status, 1)
  assert.match(badRef.stderr, /无法将指定引用解析为本地 Git 提交/)
  assert.doesNotMatch(badRef.stderr, /no-commit/)
  assert.equal(git('show-ref'), refs)
  assert.equal(git('status', '--porcelain=v1'), status)

  const nested = join(cwd, 'nested')
  mkdirSync(nested)
  const nestedPlan = run(nested, ['--ref', 'main'])
  assert.equal(nestedPlan.status, 0, nestedPlan.stderr)
  assert.equal(nestedPlan.stdout, featurePlan)
})

test('prerelease and shallow history leave a pending decision', (t) => {
  const { cwd, git, commit, plan } = history(t)
  commit('feat: add the planner', '0.4.0')
  commit('chore(release): prepare the preview', '0.5.0-beta.1')
  const fix = commit('fix: keep the setting visible')
  commit('docs: describe the setting')

  const prerelease = plan()
  assert.match(prerelease, /当前为预发布版本/)
  assert.match(prerelease, /## \[待定\]/)
  assert.doesNotMatch(prerelease, /发布 PR 标题/)

  writeFileSync(join(cwd, '.git', 'shallow'), `${fix}\n`)
  assert.equal(git('rev-parse', '--is-shallow-repository'), 'true')
  assert.equal(git('rev-list', '--count', 'HEAD'), '2')
  const partial = plan()
  assert.match(partial, /缺少可验证的上一次版本变化/)
  assert.doesNotMatch(partial, /发布 PR 标题|keep the setting visible/)
})
