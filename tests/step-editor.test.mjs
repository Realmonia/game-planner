import test from 'node:test'
import assert from 'node:assert/strict'
import { blank, project, prepared, restore } from '../src/journey/model.ts'
import { derive, emptyIntent } from '../src/journey/goals.ts'
import { moveStep, reviewOrder } from '../src/journey/stepOrder.ts'
import { historyLimit, remember, reviewSnapshot, validHistory } from '../src/journey/runHistory.ts'
import { place } from '../src/planning/arsenal.ts'
import { changeSlot, emptyOutfit, equipment } from '../src/games/elden-ring/equipment.ts'
import { check } from '../src/planning/model.ts'

const make = (...keys) =>
  derive(
    blank(),
    {
      ...emptyIntent(),
      targets: keys.map((key) => ({ mode: 'must', key })),
    },
    [],
  ).plan

test('手排跨越战斗与非战斗，保留其他步骤、配置和勾选，重载不变', () => {
  const p = make('hold', 'wolf', 'queen')
  const plan = prepared(p, place(project(p).v.d, 'agheel', 'wolf'))
  plan.checked = ['hold', 'agheel']
  const j = project(plan)
  const original = structuredClone(plan)
  const order = moveStep(j.seq, 'hold', 3)
  assert.deepEqual(order, ['academyKey', 'wolf', 'queen', 'hold'])
  const result = reviewOrder(plan, j, order)
  assert.ok(result.plan, result.error)
  assert.deepEqual(result.plan, { ...plan, order })
  assert.deepEqual(plan, original)
  const next = restore(JSON.parse(JSON.stringify(result.plan)))
  assert.deepEqual(next.checked, plan.checked)
  assert.deepEqual(project(next).seq, order)
  assert.equal(project(next).battles.find((b) => b.id === 'site/agheel').host, 'wolf')
})

test('移位只接受完整排列，进度规则返回第一处冲突，原路线不变', () => {
  const p = make('hold', 'wolf', 'queen')
  const j = project(p)
  const original = structuredClone(p)
  assert.equal(moveStep(j.seq, 'hold', -1), j.seq)
  assert.equal(moveStep(j.seq, 'hold', 4), j.seq)
  assert.equal(moveStep(j.seq, 'hold', 0), j.seq)
  assert.equal(reviewOrder(p, j, j.seq.slice(1)).plan, undefined)
  assert.equal(reviewOrder(p, j, ['hold', 'wolf', 'queen', 'queen']).plan, undefined)
  const problem = reviewOrder(p, j, moveStep(j.seq, 'academyKey', 3))
  assert.equal(problem.index, 1)
  assert.match(problem.error, /第 2 步.*红狼.*需先完成.*辉石钥匙/)
  assert.equal(problem.plan, undefined)
  assert.deepEqual(p, original)
})

test('进度门槛通过仍检查魔石剑钥匙，不能用之后的宝箱开之前的门', () => {
  const p = make('belfryNok', 'belfrySky')
  const j = project(p)
  const order = moveStep(j.seq, 'selliaSeal', 2)
  assert.equal(check({ ...j.v.d, route: order }), null)
  const result = reviewOrder(p, j, order)
  assert.match(result.error, /第 2 步.*魔石剑钥匙.*瑟利亚/)
  assert.equal(result.plan, undefined)
  assert.ok(reviewOrder(p, j, moveStep(j.seq, 'selliaSeal', 0)).plan)
})

test('不能把进度入口移到手排补给战后，仍保留原宿主和试排顺序', () => {
  const p = make('lift', 'wolf', 'queen')
  const d = place(place(project(p).v.d, 'altus-beast', 'wolf'), 'agheel', 'wolf')
  const plan = prepared(p, { ...d, support: { orders: { wolf: ['agheel', 'altus-beast'] } } })
  const j = project(plan)
  const original = structuredClone(plan)
  const order = moveStep(j.seq, 'lift', 4)
  assert.equal(check({ ...j.v.d, route: order }), null)
  assert.match(reviewOrder(plan, j, order).error, /亚坛坠星兽/)
  assert.deepEqual(plan, original)
  const ok = reviewOrder(plan, j, moveStep(j.seq, 'left', 1))
  assert.ok(ok.plan, ok.error)
  assert.deepEqual(
    project(ok.plan).battles.map((b) => b.id),
    ['site/agheel', 'site/altus-beast', 'wolf', 'queen'],
  )
})

test('单独移动路线战不能把战前配装拖到战后', () => {
  const veil = equipment.find((item) => item.name === '名刀月隐')
  const outfit = { ...changeSlot(emptyOutfit(), 'right', veil), by: 'wolf' }
  const { plan } = derive(
    blank(),
    {
      ...emptyIntent(),
      outfit,
      targets: [{ mode: 'must', key: 'wolf' }],
    },
    [],
  )
  const j = project(plan)
  const order = moveStep(j.seq, 'veil', j.seq.indexOf('wolf'))
  assert.equal(check({ ...j.v.d, route: order }), null)
  assert.match(reviewOrder(plan, j, order).error, /红狼前需取得名刀月隐/)
})

test('回退按行动 ID 预览差异，未排入或尚未核对的勾选不能部分恢复', () => {
  const j = project(make('hold', 'wolf'))
  const history = remember([], ['hold'], '勾选')
  const first = history[0]
  const current = ['wolf']
  const diff = reviewSnapshot(j, current, first)
  assert.deepEqual(
    diff.added.map((v) => v.id),
    ['hold'],
  )
  assert.deepEqual(
    diff.removed.map((v) => v.id),
    ['wolf'],
  )
  assert.ok(diff.canRestore)
  assert.ok(!reviewSnapshot(j, ['hold'], first).canRestore)
  const missing = reviewSnapshot(project(make('wolf')), current, first)
  assert.deepEqual(missing.missing, ['hold'])
  assert.ok(!missing.canRestore)
  const blocked = { ...j, items: j.items.map((v) => ({ ...v, needsCasting: v.id === 'hold' })) }
  assert.ok(!reviewSnapshot(blocked, current, first).canRestore)
  assert.deepEqual(current, ['wolf'])
})

test('本机快照有容量上限，重载先校验结构', () => {
  let history = []
  for (let i = 0; i < 55; i++) history = remember(history, ['hold'], String(i))
  assert.ok(validHistory(JSON.parse(JSON.stringify(history))))
  assert.equal(history.length, historyLimit)
  assert.equal(history[0].action, '54')
  assert.ok(!validHistory([...history, history[0]]))
  assert.ok(!validHistory([{ ...history[0], checked: ['hold', 'hold'] }]))
  assert.ok(!validHistory([{ ...history[0], checked: [123] }]))
  assert.ok(!validHistory([{ ...history[0], at: 'invalid' }]))
})
