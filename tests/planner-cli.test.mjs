import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import { mkdtempSync, readFileSync, readdirSync, rmdirSync, unlinkSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import test from 'node:test'
import { fileURLToPath } from 'node:url'

const entry = fileURLToPath(new URL('../scripts/planner.mjs', import.meta.url))
function cli(args, status = 0, input = '', cwd) {
  const child = spawnSync(process.execPath, [entry, ...args], { cwd, input, encoding: 'utf8' })
  assert.ifError(child.error)
  assert.equal(child.status, status, child.stderr || child.stdout.slice(0, 300))
  assert.equal(child.stdout.trim().split('\n').length, 1)
  const result = JSON.parse(child.stdout)
  assert.equal(result.ok, status === 0)
  if (status !== 0) {
    assert.ok(result.error.code)
    assert.match(result.error.message, /\p{Script=Han}/u)
  }
  return result
}
function tempFolder(t) {
  const dir = mkdtempSync(join(tmpdir(), 'planner-cli-'))
  t.after(() => {
    for (const name of readdirSync(dir)) unlinkSync(join(dir, name))
    rmdirSync(dir)
  })
  return dir
}

test('命令行输出单行 JSON，支持中文查询和按编号查前置', () => {
  assert.match(cli(['--help']).help.join(' '), /--must endStars/)
  const { matches } = cli(['search', '夜与火之剑', '--kind', 'item', '--limit', '1'])
  assert.equal(matches.length, 1)
  assert.equal(matches[0].id, '0020A760')
  assert.equal(cli(['inspect', 'endStars', '--kind', 'goal']).entity.id, 'endStars')
  assert.equal(cli(['inspect', '没有这个目标'], 1).error.code, 'NOT_FOUND')
})

test('配合网页导出和复核，失败时不写入，拒绝覆盖旧文件和自动创建目录', (t) => {
  const dir = tempFolder(t)
  const path = '群星 与剑.json'
  const args = ['plan', '--must', 'endStars', '--item', '0020A760', '--name', '群星 与剑', '--out', path]
  const { plan, summary } = cli(args, 0, '', dir)
  assert.equal(plan.name, '群星 与剑')
  assert.ok(plan.goals.includes('endStars'))
  assert.ok(plan.workspace.outfit.obtain.includes('0020A760'))
  const saved = readFileSync(join(dir, path), 'utf8')
  assert.deepEqual(JSON.parse(saved), plan)
  assert.deepEqual(cli(['validate', path], 0, '', dir).summary, summary)
  assert.deepEqual(cli(['validate', '-'], 0, '\uFEFF' + saved).summary, summary)
  cli(['validate', '-'], 1, JSON.stringify({ ...plan, route: [] }))
  assert.equal(cli(args, 2, '', dir).error.code, 'OUTPUT_EXISTS')
  assert.equal(readFileSync(join(dir, path), 'utf8'), saved)
  const goals = JSON.stringify({ must: ['endStars'], items: ['0020A760'], name: plan.name })
  assert.deepEqual(cli(['plan', '--input', '-'], 0, goals).summary, summary)
  cli(['plan', '--must', 'endStars', '--exclude', 'endStars', '--out', '失败.json'], 1, '', dir)
  assert.equal(
    cli(['plan', '--input', '-', '--out', join('没有目录', '方案.json')], 2, goals, dir).error.code,
    'WRITE_ERROR',
  )
  assert.deepEqual(readdirSync(dir), [path])
})

test('可重复指定目标，按字节限制文件与标准输入，拒绝损坏的 UTF-8 或 JSON', (t) => {
  const dir = tempFolder(t)
  const args = [
    'plan',
    '--must',
    'queen',
    '--must',
    'godrick',
    '--item',
    '夜与火之剑',
    '--item',
    '陨石杖',
    '--few-bosses',
    '--avoid',
    'sentinel',
    '--wish',
    'beast',
    '--exclude',
    'endStars',
  ]
  const { plan } = cli(args)
  assert.ok(['queen', 'godrick'].every((key) => plan.goals.includes(key)))
  assert.equal(plan.workspace.outfit.obtain.length, 2)
  assert.equal(plan.journey.avoid, true)
  assert.deepEqual(plan.journey.avoidKeys, ['sentinel'])
  assert.ok(plan.journey.targets.some((t) => t.key === 'beast' && t.mode === 'wish'))
  assert.ok(plan.excluded.includes('endStars'))
  const body = '\uFEFF' + JSON.stringify({ name: '我的周目', must: ['queen'] })
  const exact = body + ' '.repeat(64000 - Buffer.byteLength(body))
  writeFileSync(join(dir, '参数.json'), exact)
  assert.equal(cli(['plan', '--input', '参数.json'], 0, '', dir).plan.name, '我的周目')
  writeFileSync(join(dir, '超限.json'), exact + ' ')
  assert.equal(cli(['plan', '--input', '超限.json'], 2, '', dir).error.code, 'INPUT_TOO_LARGE')
  assert.equal(cli(['plan', '--input', '-'], 2, exact + ' ').error.code, 'INPUT_TOO_LARGE')
  assert.equal(cli(['validate', '不存在.json'], 2, '', dir).error.code, 'READ_ERROR')
  assert.equal(cli(['validate', '-'], 2, '{').error.code, 'INVALID_JSON')
  assert.equal(cli(['validate', '-'], 2, Buffer.from([34, 255, 34])).error.code, 'INVALID_JSON')
})

test('命令行可按获取途径编号生成并确认实际执行步骤', () => {
  const found = cli(['plan', '--item', '长牙'], 1)
  assert.equal(found.error.code, 'SOURCE_REQUIRED')
  const source = found.error.candidates[0].id
  const result = cli(['plan', '--item', source])
  assert.ok(result.summary.steps.some((s) => s.id === 'gear-' + source))
})

test('拒绝无值、重复、未知或混用的选项', (t) => {
  const dir = tempFolder(t)
  for (const args of [
    ['plan', '--must'],
    ['inspect', '菈妮', '--kind='],
    ['search', '葛瑞克', '--limit', '1.2'],
    ['plan', '--must', '--item', '0020A760'],
    ['plan', '--few-bosses', '--few-bosses'],
    ['plan', '--input', '-', '--must', 'queen'],
    ['plan', '--input', '-', '--input', '-'],
    ['plan', '--must', 'queen', '--out', 'a', '--out', 'b'],
    ['plan', '--bogus'],
    ['validate'],
    ['search', 'aa', 'bb'],
    ['__proto__'],
  ])
    assert.equal(cli(args, 2, '', dir).error.code, 'USAGE')
  assert.deepEqual(readdirSync(dir), [])
})
