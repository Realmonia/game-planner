// Triage, not a denylist. Names such as 'left', 'ring' and 'start' also have
// legitimate UI meanings. Keep fixtures visible, but separate from runtime.
import { readFileSync, readdirSync, statSync } from 'node:fs'
import ts from 'typescript'
import { keys, steps } from '../src/games/elden-ring/progress.ts'
import { equipment } from '../src/games/elden-ring/equipment.ts'
import { sites } from '../src/games/elden-ring/sources.ts'
import { atlas } from '../src/games/elden-ring/world.ts'

// Audit the same source trees in a checkout and in a source-only release snapshot.
const files = ['src', 'scripts', 'tests', 'docs'].flatMap((root) =>
  readdirSync(root, { recursive: true })
    .map((name) => root + '/' + name.replaceAll('\\', '/'))
    .filter(
      (file) =>
        !file.startsWith('docs/local/') && !file.includes('/offline/') && statSync(file).isFile(),
    ),
)
const groups = new Map()
const ids = new Set([
  ...keys,
  ...sites.map((s) => s.id),
  ...Object.keys(atlas),
  ...equipment.flatMap((i) => [i.id, ...i.paths.map((_, j) => i.id + '/' + j)]),
])
const names = new Set(
  [...Object.values(steps), ...equipment, ...sites]
    .flatMap((x) => [x.name, x.en])
    .filter((n) => n && n.length >= 3),
)
const details = process.argv.includes('--details')
const totals = [
  equipment.length,
  keys.length + sites.filter((s) => s.boss && !keys.includes(s.id)).length,
  equipment.reduce((n, t) => n + t.paths.length, 0),
]
const counts = new Set(totals.flatMap((n) => [String(n), n.toLocaleString('en-US')]))
function group(path) {
  if (path.startsWith('src/')) return path.split('/').length === 2 ? 'src' : path.split('/')[1]
  if (path.startsWith('tests/') || path.includes('test.mjs')) return 'tests'
  if (path.startsWith('scripts/')) return 'scripts'
  return 'other'
}
for (const file of files) {
  const scope = group(file)
  if (!groups.has(scope))
    groups.set(scope, {
      files: 0,
      parsed: 0,
      branch: 0,
      reference: 0,
      display: 0,
      limit: 0,
      count: 0,
      numeric: 0,
      prefix: 0,
    })
  const summary = groups.get(scope)
  summary.files++
  if (!/\.[mc]?[tj]sx?$/.test(file)) continue
  summary.parsed++
  const source = ts.createSourceFile(file, readFileSync(file, 'utf8'), ts.ScriptTarget.Latest, true)
  function hit(n, reason) {
    summary[reason]++
    if (details)
      console.log(
        file + ':' + (source.getLineAndCharacterOfPosition(n.getStart()).line + 1),
        reason,
        n.getText().slice(0, 90),
      )
  }
  function visit(n) {
    if (ts.isTypeNode(n)) return
    if (
      ts.isNumericLiteral(n) &&
      ts.isBinaryExpression(n.parent) &&
      [
        ts.SyntaxKind.LessThanToken,
        ts.SyntaxKind.GreaterThanToken,
        ts.SyntaxKind.GreaterThanEqualsToken,
        ts.SyntaxKind.LessThanEqualsToken,
        ts.SyntaxKind.EqualsEqualsEqualsToken,
        ts.SyntaxKind.ExclamationEqualsEqualsToken,
      ].includes(n.parent.operatorToken.kind)
    )
      hit(n, 'numeric')
    if (
      ts.isCallExpression(n) &&
      ts.isPropertyAccessExpression(n.expression) &&
      ['startsWith', 'endsWith'].includes(n.expression.name.text) &&
      n.arguments[0] &&
      ts.isStringLiteralLike(n.arguments[0])
    )
      hit(n, 'prefix')
    if (
      ts.isCallExpression(n) &&
      ts.isPropertyAccessExpression(n.expression) &&
      ['slice', 'substring', 'substr'].includes(n.expression.name.text) &&
      n.arguments[1] &&
      ts.isNumericLiteral(n.arguments[1])
    )
      hit(n, 'limit')
    if (
      ts.isStringLiteralLike(n) ||
      ts.isJsxText(n) ||
      ts.isNumericLiteral(n) ||
      ts.isTemplateMiddle(n) ||
      ts.isTemplateHead(n) ||
      ts.isTemplateTail(n)
    ) {
      const text = n.text.trim()
      if (ids.has(text)) {
        let p = n.parent
        while (
          ts.isArrayLiteralExpression(p) ||
          ts.isParenthesizedExpression(p) ||
          ts.isPropertyAccessExpression(p)
        )
          p = p.parent
        const decision =
          ts.isBinaryExpression(p) ||
          ts.isConditionalExpression(p) ||
          ts.isCaseClause(p) ||
          (ts.isCallExpression(p) &&
            /\.(?:includes|has|get|startsWith|endsWith|indexOf)$/.test(p.expression.getText()))
        hit(n, decision ? 'branch' : 'reference')
      } else if (names.has(text)) hit(n, 'display')
      if (text.match(/[\d,]+/g)?.some((s) => counts.has(s))) hit(n, 'count')
    }
    if (
      ts.isPropertyAccessExpression(n) &&
      ids.has(n.name.text) &&
      /^(?:rules|steps|by|atlas|weapons|sites|goals|req|state)$/.test(n.expression.getText())
    )
      hit(n, 'reference')
    ts.forEachChild(n, visit)
  }
  visit(source)
}
console.table(Object.fromEntries(groups))
console.log(
  'Use --details for candidate locations. Counts include legitimate data, examples and false positives.',
)
// The generic rule engine may not choose a particular game's branch.
if (!groups.get('core')?.parsed || groups.get('core').branch) process.exitCode = 1
// A saved fixture must never become a second set of application defaults.
for (const file of files.filter((p) => p.startsWith('src/') && /\.tsx?$/.test(p))) {
  const body = readFileSync(file, 'utf8')
  if (/(?:tests\/fixtures|prototypes\/|examples\/(?!showcase\.json))/.test(body))
    throw Error('Non-production import in ' + file)
}
