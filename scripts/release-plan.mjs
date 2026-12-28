import { execFileSync } from 'node:child_process'
import { pathToFileURL } from 'node:url'

const conventionalTitle = /^([a-z]+)(?:\([^()\r\n]+\))?(!)?: (?=\S)/i
const versionPattern =
  /^(0|[1-9]\d*)\.(0|[1-9]\d*)\.(0|[1-9]\d*)(?:-([0-9A-Za-z-]+(?:\.[0-9A-Za-z-]+)*))?(?:\+[0-9A-Za-z-]+(?:\.[0-9A-Za-z-]+)*)?$/
const impacts = ['patch', 'minor', 'breaking']
export const changeTypes = new Map([
  ['feat', 'minor'],
  ['fix', 'patch'],
  ['perf', 'patch'],
  ...['docs', 'chore', 'ci', 'test', 'refactor', 'style', 'build'].map((type) => [type, 'none']),
])

export function titleType(title) {
  return conventionalTitle.exec(title)?.[1].toLowerCase()
}

export function classifyTitle(title) {
  const match = conventionalTitle.exec(title)
  if (!match) return 'review'
  if (match[2]) return 'breaking'
  return changeTypes.get(match[1].toLowerCase()) ?? 'review'
}

function parseVersion(version) {
  if (typeof version !== 'string') return null
  const match = versionPattern.exec(version)
  if (match?.[4]?.split('.').some((id) => /^0\d+$/.test(id))) return null
  return match
}

export function nextVersion(current, impact) {
  const version = parseVersion(current)
  if (!version || version[4] || !impacts.includes(impact)) return null

  const [, major, minor, patch] = version
  if (impact === 'breaking' && major !== '0') return `${BigInt(major) + 1n}.0.0`
  if (impact === 'breaking' || impact === 'minor') return `${major}.${BigInt(minor) + 1n}.0`
  return `${major}.${minor}.${BigInt(patch) + 1n}`
}

export function git(...args) {
  try {
    return execFileSync('git', ['--no-pager', '--no-replace-objects', ...args], {
      encoding: 'utf8',
      env: {
        ...process.env,
        GIT_ALLOW_PROTOCOL: '',
        GIT_NO_LAZY_FETCH: '1',
        GIT_OPTIONAL_LOCKS: '0',
      },
      maxBuffer: 16 * 1024 * 1024,
      stdio: ['ignore', 'pipe', 'pipe'],
    })
  } catch {
    throw new Error('无法读取本地 Git 历史。')
  }
}

export function resolveRef(ref) {
  try {
    const commit = git('rev-parse', '--verify', '--end-of-options', `${ref}^{commit}`).trim()
    if (/^(?:[a-f0-9]{40}|[a-f0-9]{64})$/.test(commit)) return commit
  } catch {
    // Git 的错误可能含有用户输入，使用固定提示。
  }
  throw new Error('无法将指定引用解析为本地 Git 提交。')
}

function versionAt(commit) {
  try {
    const { version } = JSON.parse(git('cat-file', 'blob', `${commit}:package.json`))
    return parseVersion(version) ? version : null
  } catch {
    return null
  }
}

function findBaseline(commit, current) {
  // 只检查 package.json 有变化的快照。只改包配置时，版本边界仍继续向前找。
  const snapshots = git(
    'log',
    '--first-parent',
    '--full-history',
    '--no-show-signature',
    '--no-notes',
    '--format=%H',
    commit,
    '--',
    ':(top,literal)package.json',
  )
  let baseline = null
  for (const snapshot of snapshots.trim().split(/\r?\n/).filter(Boolean)) {
    const version = versionAt(snapshot)
    if (!version) return null
    if (version !== current) return baseline
    baseline = snapshot
  }
  return null
}

function readChanges(baseline, commit) {
  const log = git(
    'log',
    '--first-parent',
    '--no-show-signature',
    '--no-notes',
    '--encoding=UTF-8',
    '-z',
    '--format=%H%x00%s',
    `${baseline}..${commit}`,
    '--',
  )
  const fields = log.split('\0').slice(0, -1)
  const changes = []
  for (let index = 0; index < fields.length; index += 2) {
    const hash = fields[index]
    const title = fields[index + 1]
    changes.push({ hash, title, impact: classifyTitle(title) })
  }
  return changes
}

function inlineCode(value) {
  const clean = value.replace(/[\p{Cc}\p{Bidi_Control}\u2028\u2029]/gu, ' ').trim() || '（无标题）'
  const fence = '`'.repeat(
    [...clean.matchAll(/`+/g)].reduce((max, run) => Math.max(max, run[0].length), 0) + 1,
  )
  return `${fence} ${clean} ${fence}`
}

function releasePlan(ref) {
  const commit = resolveRef(ref)
  const current = versionAt(commit)
  if (!current) throw new Error('无法从指定提交读取有效的 package.json 版本。')

  const baseline = findBaseline(commit, current)
  const changes = baseline ? readChanges(baseline, commit) : []
  const impact = impacts.findLast((level) => changes.some((change) => change.impact === level))
  const suggested = nextVersion(current, impact)
  const review = changes.filter((change) => change.impact === 'review')
  const notes = []
  if (!baseline) notes.push('- 可见的第一父提交链缺少可验证的上一次版本变化，请核对本地历史和发布基线。')
  if (parseVersion(current)[4]) notes.push('- 当前为预发布版本，请确认转为正式版的时机和目标版本。')
  if (changes.some((change) => change.impact === 'breaking'))
    notes.push('- 有破坏性变更，请补充兼容影响及迁移说明。')
  if (review.length) {
    notes.push('- 请确认以下提交的发布影响。')
    for (const { hash, title } of review) notes.push(`  - \`${hash.slice(0, 12)}\` ${inlineCode(title)}`)
  }

  const lines = ['# 发布计划', '', `当前版本 \`v${current}\`，检查提交 \`${commit.slice(0, 12)}\`。`]
  if (baseline)
    lines.push(`版本基线 \`${baseline.slice(0, 12)}\`，其后共检查 ${changes.length} 个提交。`)
  lines.push('', '## 建议版本', '')
  if (suggested) {
    lines.push(`建议版本 \`v${suggested}\`。`, `发布 PR 标题 \`chore(release): v${suggested}\`。`)
  } else if (baseline && !notes.length) {
    lines.push('无需升版。')
  } else {
    lines.push('暂无建议版本，请先完成待核对项。')
  }
  lines.push('', '## 待核对项', '', ...(notes.length ? notes : ['无。']), '', '## 版本日志草稿', '')

  const draft = changes.filter((change) => impacts.includes(change.impact))
  if (draft.length) {
    lines.push(`## [${suggested ?? '待定'}]`, '')
    for (const { title } of draft) lines.push(`- ${inlineCode(title)}`)
  } else {
    lines.push('暂无功能、修复、性能或破坏性变更可纳入草稿。')
  }
  return lines.join('\n')
}

if (process.argv[1] && pathToFileURL(process.argv[1]).href === import.meta.url) {
  const args = process.argv.slice(2)
  if (
    args.length &&
    !(args.length === 2 && args[0] === '--ref' && args[1] && !args[1].startsWith('-'))
  ) {
    console.error('用法 `node scripts/release-plan.mjs [--ref <ref>]`')
    process.exitCode = 1
  } else {
    try {
      console.log(releasePlan(args[1] ?? 'HEAD'))
    } catch (error) {
      console.error(error.message)
      process.exitCode = 1
    }
  }
}
