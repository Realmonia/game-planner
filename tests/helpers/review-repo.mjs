import assert from 'node:assert/strict'
import { execFileSync, spawnSync } from 'node:child_process'
import { mkdirSync, mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join, dirname, resolve } from 'node:path'

export function fixture(t, script) {
  const temp = resolve(tmpdir())
  const scratch = mkdtempSync(join(temp, 'elden-release-plan-'))
  t.after(() => {
    assert.equal(dirname(resolve(scratch)), temp)
    rmSync(scratch, { recursive: true, force: true })
  })
  const cwd = join(scratch, 'repo')
  mkdirSync(cwd)
  const env = {
    ...process.env,
    GIT_CONFIG_NOSYSTEM: '1',
    GIT_CONFIG_GLOBAL: join(scratch, 'no-global-gitconfig'),
    GIT_CONFIG_COUNT: '0',
    GITHUB_STEP_SUMMARY: join(scratch, 'summary.md'),
    GIT_AUTHOR_NAME: 'Release fixture',
    GIT_AUTHOR_EMAIL: 'release@example.test',
    GIT_COMMITTER_NAME: 'Release fixture',
    GIT_COMMITTER_EMAIL: 'release@example.test',
  }
  const git = (...args) =>
    execFileSync('git', args, { cwd, env, encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] }).trim()
  git('init', '--quiet', '--template=', '--initial-branch=main')
  const run = (dir, args) =>
    spawnSync(process.execPath, [script, ...args], { cwd: dir, env, encoding: 'utf8' })
  return { cwd, git, run, summary: env.GITHUB_STEP_SUMMARY }
}
