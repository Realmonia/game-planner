import test from 'node:test'
import assert from 'node:assert/strict'
import { execute } from '../src/assistant/planner.ts'
import { readPlan } from '../src/storage/plans.ts'
import { project } from '../src/journey/model.ts'
import { openJourney } from '../src/journey/files.ts'

test('同名目标给出候选，未知条件与矛盾条件不生成方案', () => {
  const ambiguous = execute('plan', { must: ['米莉森支线'] })
  assert.equal(ambiguous.error.code, 'AMBIGUOUS')
  assert.equal(ambiguous.error.candidates.length, 2)
  const pair = execute('plan', { must: ambiguous.error.candidates.map((x) => x.id) })
  assert.equal(pair.error.code, 'UNREACHABLE')
  assert.match(pair.error.message, /互斥/)
  for (const choice of ambiguous.error.candidates) assert.ok(pair.error.message.includes(choice.name))
  for (const [request, code] of [
    [{ must: ['史东薇尔城'] }, 'NOT_FOUND'],
    [{ items: ['贵族长裤'] }, 'AMBIGUOUS'],
    [{ must: ['godrick'], exclude: ['葛瑞克'] }, 'CONFLICT'],
    [{ must: ['godrick'], exclude: ['iron'] }, 'UNREACHABLE'],
    [{ items: ['名刀月隐'], exclude: ['veil'] }, 'UNREACHABLE'],
    [{ must: ['endStars', 'endFlame'] }, 'UNREACHABLE'],
    [{ must: ['godrick'], wish: ['godrick'] }, 'CONFLICT'],
  ]) {
    const failed = execute('plan', request)
    assert.equal(failed.ok, false)
    assert.equal(failed.error.code, code)
    assert.ok(!('plan' in failed))
  }
})

test('软偏好和硬排除分开，必经战斗、未完成心愿与截止步骤能复核', () => {
  const result = execute('plan', {
    must: ['godrick', '葛瑞克'],
    wish: ['endStars'],
    avoid: ['iron'],
    fewBosses: true,
  })
  assert.ok(result.ok)
  assert.deepEqual(result.plan.goals, ['godrick'])
  assert.deepEqual(
    result.summary.notAvoided.map((x) => x.id),
    ['iron'],
  )
  assert.deepEqual(
    result.summary.missedWishes.map((x) => x.id),
    ['endStars'],
  )
  assert.ok(result.plan.journey.avoid)
  const other = execute('plan', { must: ['群星结局'], exclude: ['godrick'], items: ['夜与火之剑'] })
  assert.ok(other.ok)
  assert.ok(!other.plan.route.includes('godrick'))
  const deadline = other.summary.deadlines.find((d) => d.before.id === 'delivered')
  assert.ok(deadline.closing.some((k) => k.id === 'charm'))
  const note = (id) => other.summary.steps.find((s) => s.id === id).note
  assert.match(note('lakeRot'), /菈妮|深根/)
  assert.doesNotMatch(note('capital'), /葛瑞克/)
  assert.match(note('capital'), /满月/)
  assert.match(note('capital'), /碎星/)
  const reopened = project(openJourney(readPlan(JSON.stringify(other.plan))))
  assert.deepEqual(
    other.summary.steps.map((x) => x.id),
    reopened.items.map((v) => v.id),
  )
  assert.equal(other.summary.bosses, reopened.bosses)
})

test('长牙可按明确的目标或具体途径规划，不擅自替玩家选择支线', () => {
  for (const must of [
    ['killYura', 'yuraSword'],
    ['yuraSword', 'killYura'],
  ]) {
    const conflict = execute('plan', { must, items: ['长牙'] })
    assert.equal(conflict.error.code, 'UNREACHABLE')
    assert.match(conflict.error.message, /互斥/)
  }
  const choice = execute('plan', { items: ['长牙'] })
  assert.equal(choice.error.code, 'SOURCE_REQUIRED')
  assert.equal(choice.error.candidates.length, 2)
  const second = choice.error.candidates[1].id
  for (const input of [{ must: ['killYura'], items: ['长牙'] }, { items: [second] }]) {
    const p = execute('plan', input)
    assert.ok(p.ok)
    assert.ok(p.plan.route.includes('killYura'))
    assert.ok(p.summary.steps.some((s) => s.id === 'gear-' + second))
    assert.deepEqual(execute('validate', { plan: p.plan }).summary, p.summary)
  }
  assert.equal(execute('plan', { items: ['00897B50/99'] }).error.code, 'INVALID_INPUT')
  assert.equal(
    execute('plan', { items: choice.error.candidates.map((c) => c.id) }).error.code,
    'CONFLICT',
  )
})

test('纯拾取路线可以没有主线步骤，随机掉落会标记为待确认', () => {
  const { plan, summary } = execute('plan', { items: ['夜与火之剑', '君王军直剑'] })
  assert.equal(summary.progressSteps, 0)
  assert.equal(summary.steps.length, 2)
  assert.deepEqual(
    summary.steps.filter((s) => s.pending).map((s) => s.name),
    ['待刷取 · 君王军直剑'],
  )
  assert.deepEqual(execute('validate', { plan }).summary, summary)
  assert.equal(
    execute('validate', { plan: { ...plan, checked: ['godrick'] } }).error.code,
    'INVALID_PLAN',
  )
  assert.equal(execute('validate', { plan: { ...plan, start: 'current' } }).error.code, 'INVALID_PLAN')
})

test('共享接口拒绝未知参数、过长输入、错误类型与缺少必达目标的请求', () => {
  for (const input of [
    null,
    [],
    {},
    { wish: ['godrick'] },
    { must: ['godrick'], extra: 1 },
    { must: [4] },
    { must: 'godrick' },
    { must: Array(21).fill('godrick') },
    { items: ['  '] },
    { items: ['a'.repeat(101)] },
    { must: ['queen'], name: 'a'.repeat(65) },
    { must: ['queen'], fewBosses: 'true' },
  ]) {
    assert.equal(execute('plan', input).error.code, 'INVALID_INPUT')
  }
  for (const input of [
    { query: 'a', kind: 'npc' },
    { query: '' },
    { query: 'a', limit: 31 },
    { query: 'a', limit: 1.5 },
  ]) {
    assert.equal(execute('search', input).error.code, 'INVALID_INPUT')
  }
  assert.equal(execute('inspect', { query: 'capital', limit: 1 }).error.code, 'INVALID_INPUT')
  assert.equal(execute('validate', { plan: {} }).error.code, 'INVALID_PLAN')
  assert.equal(execute('validate', { path: 'my.json' }).error.code, 'INVALID_INPUT')
})
