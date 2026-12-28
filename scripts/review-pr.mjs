import { appendFileSync } from 'node:fs'
import { pathToFileURL } from 'node:url'
import { isDeepStrictEqual, parseArgs } from 'node:util'
import { changeTypes, classifyTitle, git, nextVersion, resolveRef, titleType } from './release-plan.mjs'

// These paths identify review topics. They do not authorize changes to a milestone.
const topics = [
  [
    /^docs\/(roadmap|product|architecture|decisions)\.md$/,
    '计划与架构有修改。对照目标分支的原决定，单列范围变动。',
  ],
  [/^src\/(storage|planning)\//, '检查旧方案兼容、重排及原方案保留。涉及实玩调整时对照 P5。'],
  [/^src\/save\//, '分开评估 P5 的进度重算和 P7 的可选读档，验证不提供存档时的基本流程。', 'scope'],
  [
    /^src\/.*(?:screen|overlay|capture|window)/i,
    '核对外部窗口、授权、停止及离线回退是否受影响。',
    'scope',
  ],
  [/^src\/.*(?:mapview|worldmap|maptiles)/i, '对照 P7 精细地图范围，检查地图来源与离线体验。', 'scope'],
  [/^src\/games\//, '检查游戏专属数据、来源和前置条件，补可达与不可达用例。'],
  [/^src\/journey\//, '检查周目目标、路线与清单是否保持一致，并复核桌面交互。'],
  [
    /^(?:(?:AGENTS|CLAUDE|GEMINI)\.md$|\.github\/copilot-instructions\.md$|\.github\/workflows\/|\.agents\/skills\/)/,
    '复核自动化权限与评审指令，避免向未受信任的分支授予写权限。',
  ],
]
const releaseTitle = /^chore\(release\): v(\S+)$/
const supportedVersion = /^(0|[1-9]\d*)\.(0|[1-9]\d*)\.(0|[1-9]\d*)(?:-(alpha|beta|rc)\.([1-9]\d*))?$/

function versionOrder(v) {
  const [, major, minor, patch, stage, iteration] = supportedVersion.exec(v)
  return [major, minor, patch, ['alpha', 'beta', 'rc', undefined].indexOf(stage), iteration ?? 0].map(
    BigInt,
  )
}

function isNewer(v, base) {
  const old = versionOrder(base)
  const delta = versionOrder(v)
    .map((x, i) => x - old[i])
    .find((x) => x !== 0n)
  return delta !== undefined && delta > 0n
}

function readRelease(ref) {
  const pkg = JSON.parse(git('cat-file', 'blob', ref + ':package.json'))
  const lock = JSON.parse(git('cat-file', 'blob', ref + ':package-lock.json'))
  const log = git('cat-file', 'blob', ref + ':CHANGELOG.md').match(/^## \[([^\]]+)\]/m)?.[1]
  const versions = [pkg.version, lock.version, lock.packages?.['']?.version, log]
  if (!versions.every((v) => typeof v === 'string' && supportedVersion.test(v) && v === pkg.version)) {
    throw new Error('请统一 package.json、锁文件两处根版本和 CHANGELOG 首个版本标题。')
  }
  const version = pkg.version
  delete pkg.version
  delete lock.version
  delete lock.packages[''].version
  return { version, pkg, lock }
}

export function reviewChange({ base, head, title, branch, files, before, after, current }) {
  const release = releaseTitle.exec(title)
  const impact = classifyTitle(title)
  const matched = topics.filter(([pattern]) => files.some((f) => pattern.test(f)))
  const notes = matched.map(([, text]) => text)
  const scopeCheck = impact === 'breaking' || matched.some(([, , kind]) => kind === 'scope')
  if (branch !== undefined) {
    const type = /^([a-z]+)\/[a-z0-9]+(?:-[a-z0-9]+)*$/.exec(branch)?.[1]
    if (!changeTypes.has(type))
      notes.push(
        '新分支请按贡献指南使用 类型/短主题，例如 feat/route-map、fix/reset-filter。已有 PR 可沿用。',
      )
    else if (changeTypes.has(titleType(title)) && type !== titleType(title))
      notes.push('分支类型和标题不同，请核对主要改动。版本影响按最终 Squash 标题判断。')
  }
  const errors = []
  if (
    !isDeepStrictEqual(before.pkg.dependencies, after.pkg.dependencies) ||
    !isDeepStrictEqual(before.pkg.devDependencies, after.pkg.devDependencies) ||
    !isDeepStrictEqual(before.lock, after.lock)
  )
    notes.push('依赖或锁文件有变化，请核对用途、许可及离线构建。')
  if (release) {
    if (
      release[1] !== after.version ||
      !isNewer(after.version, current) ||
      before.version === after.version
    )
      errors.push('发布 PR 标题须与新版本一致，且版本必须高于目标分支。')
    if (
      files.some(
        (f) =>
          ![
            'package.json',
            'package-lock.json',
            'CHANGELOG.md',
            'README.md',
            'docs/roadmap.md',
          ].includes(f),
      ) ||
      !isDeepStrictEqual(before.pkg, after.pkg) ||
      !isDeepStrictEqual(before.lock, after.lock)
    )
      errors.push('请把实现、脚本和依赖修改移到普通 PR。发布 PR 只修改版本与发布说明。')
  } else {
    if (before.version !== after.version)
      errors.push('普通 PR 请保留原版本，独立发布时使用 chore(release): vX.Y.Z。')
    if (impact === 'review') notes.push('标题无法推断版本影响，请在合并时核对 Squash 标题。')
    if (impact === 'breaking') notes.push('包含不兼容变更，请说明迁移与回退。')
    if (impact === 'minor' && !files.includes('docs/roadmap.md'))
      notes.push('新能力请注明已有阶段或待评估范围。无需单独建 Issue。')
  }
  if (before.version !== current) notes.push('主干已升版，请同步后复核版本和兼容性。')
  return {
    base,
    head,
    files: files.length,
    current,
    version: after.version,
    release: !!release,
    scopeCheck,
    impact,
    notes,
    errors,
  }
}

export function inspect({ base = 'origin/main', head = 'HEAD', title, branch }) {
  const target = resolveRef(base)
  const tip = resolveRef(head)
  let fork
  try {
    fork = git('merge-base', target, tip).trim()
  } catch {
    throw new Error('没有可用的共同祖先。请取回完整历史，或改用从当前主干派生的分支。')
  }
  const files = git('diff', '--no-renames', '--no-ext-diff', '--name-only', '-z', fork, tip, '--')
    .split('\0')
    .filter(Boolean)
  const before = readRelease(fork)
  return reviewChange({
    base: target.slice(0, 12),
    head: tip.slice(0, 12),
    branch,
    files,
    before,
    after: readRelease(tip),
    current: fork === target ? before.version : readRelease(target).version,
    title: title ?? git('log', '-1', '--no-show-signature', '--format=%s', tip, '--').trim(),
  })
}

export function report(r) {
  const suggestion = nextVersion(r.current, r.impact)
  const label = {
    none: '无需单独升版',
    patch: '修复',
    minor: '新增能力',
    breaking: '不兼容变更',
    review: '待人工判断',
  }
  const proposed = suggestion ? '，单独发布时可考虑 v' + suggestion : ''
  const summary = r.release ? '发布候选 v' + r.version : label[r.impact] + proposed
  return [
    '## ' + (r.errors.length ? '请先修正发布文件' : '版本检查通过') + ' · ' + r.files + ' 个差异文件',
    '',
    ...(r.scopeCheck ? ['**优先核对产品边界** · 对照已确认范围，只有未决取舍才请维护者决定。', ''] : []),
    '目标 ' + r.base + ' · 分支 ' + r.head + ' · 主干 v' + r.current + ' · 分支 v' + r.version,
    '',
    '版本影响 · ' + summary,
    '',
    ...r.errors.map((s) => '- **需修正** ' + s),
    ...r.notes.map((s) => '- ' + s),
    '',
    '自动初筛只提供线索。产品预审请对照目标分支和维护者决定，参见 CONTRIBUTING.md。',
  ].join('\n')
}

if (process.argv[1] && pathToFileURL(process.argv[1]).href === import.meta.url) {
  try {
    const { values } = parseArgs({
      options: {
        base: { type: 'string' },
        head: { type: 'string' },
        title: { type: 'string' },
        branch: { type: 'string' },
      },
    })
    const result = inspect(values)
    const text = report(result)
    console.log(text)
    if (process.env.GITHUB_STEP_SUMMARY) appendFileSync(process.env.GITHUB_STEP_SUMMARY, text + '\n')
    if (result.errors.length) process.exitCode = 1
  } catch (error) {
    const message =
      error instanceof SyntaxError
        ? '无法读取版本清单，请检查 JSON 格式。'
        : /^[\u4e00-\u9fff]/.test(error.message)
          ? error.message
          : '初筛失败，请检查 --base、--head、--title 和仓库文件。'
    console.error(message)
    process.exitCode = 1
  }
}
