import test from 'node:test'
import assert from 'node:assert/strict'
import { changeSlot, emptyOutfit, equipment, armId } from '../src/games/elden-ring/equipment.ts'
import { blank, project, prepared, restore } from '../src/journey/model.ts'
import { derive, emptyIntent } from '../src/journey/goals.ts'
import { assign, place, setup } from '../src/planning/arsenal.ts'
import { initial } from './fixtures/compat.mjs'
import { inspectPlan } from '../src/planning/plan.ts'
import { atFight, book } from '../src/planning/ledger.ts'
import { line } from '../src/planning/readiness.ts'
import { linkedFights, moveFights, regionalDefault, visits } from '../src/planning/trialOrder.ts'
import { maleniaPlan, giantPlan } from './giant-fixture.mjs'

const onyx = equipment.find((t) => t.name === '黑王大剑')
function route(by) {
  const outfit = by ? { ...changeSlot(emptyOutfit(), 'right', onyx), by } : undefined
  return derive(blank(), { ...emptyIntent(), targets: [{ mode: 'must', key: 'mend' }], outfit }, []).plan
}
const plan = route()
const seed = project(plan).v.d
const ids = (v) => line(v).map((x) => x.id)
const reload = (p, d) => project(restore(JSON.parse(JSON.stringify(prepared(p, d))))).v

test('连续到访才合组，跨区后回到巨人山顶保留第二段', () => {
  const groups = visits(project(maleniaPlan()).battles)
  const start = groups.findIndex((x) => x.id === 'peak')
  assert.deepEqual(
    groups.slice(start, start + 3).map((x) => [x.id, x.visit, x.rows.map((r) => r.id)]),
    [
      ['peak', 1, ['site/niall']],
      ['halig', 1, ['site/tree-knight', 'site/malenia']],
      ['peak', 2, ['giant']],
    ],
  )
})

test('默认只移动系统安排的补给战，保留手排和成型时限，采用后重载稳定', () => {
  const p = route('wolf')
  const d = project(p).v.d
  const before = structuredClone(d)
  assert.equal(d.autoGear.onyx, 'wolf')
  const grouped = regionalDefault(d)
  assert.equal(grouped.d.rack.pins.onyx, 'sentinel')
  assert.equal(grouped.d.autoGear.onyx, 'sentinel')
  const v = reload(p, grouped.d)
  assert.deepEqual(ids(v).slice(0, 3), ['site/onyx', 'sentinel', 'wolf'])
  assert.equal(regionalDefault(v.d), undefined)
  assert.equal(regionalDefault({ ...d, autoGear: undefined }), undefined)
  assert.equal(regionalDefault({ ...d, support: { orders: { wolf: ['onyx'] } } }), undefined)
  assert.match(moveFights(v, ['site/onyx'], 'wolf', 'after').error, /红狼前.*黑王/)
  assert.deepEqual(d, before)
  const early = moveFights(v, ['wolf'], 'sentinel', 'before')
  assert.match(early.message, /联动.*黑王/)
  assert.deepEqual(ids(reload(p, early.next)).slice(0, 3), ['site/onyx', 'wolf', 'sentinel'])
})

test('拖主战仅带走独享的自动补给，手排与共享来源保持原相对顺序', () => {
  const p = route('sentinel')
  const d = place(project(p).v.d, 'agheel', 'sentinel')
  const moved = moveFights(inspectPlan(d), ['sentinel'], 'radahn', 'after')
  assert.match(moved.message, /联动.*黑王.*留在原位.*亚基尔/)
  assert.deepEqual(ids(reload(p, moved.next)).slice(0, 6), [
    'site/agheel',
    'wolf',
    'queen',
    'radahn',
    'site/onyx',
    'sentinel',
  ])
  assert.equal(moved.next.rack.pins.agheel, 'wolf')
  const shared = assign(d, 'wolf', armId(onyx.id), 1)
  const held = moveFights(inspectPlan(shared), ['sentinel'], 'radahn', 'after')
  assert.deepEqual(ids(reload(p, held.next)).slice(0, 6), [
    'site/onyx',
    'site/agheel',
    'wolf',
    'queen',
    'radahn',
    'sentinel',
  ])
  assert.doesNotMatch(held.message, /联动/)
  assert.equal(held.next.autoGear.onyx, 'wolf')
  assert.deepEqual(
    linkedFights(project(giantPlan(false)).v)(['beast']).map((x) => x.id),
    ['beast'],
  )
})

test('显式改排后转为手动，拖主战不再联动，不能越过已满足的取材时限', () => {
  const p = route('wolf')
  const v = project(p).v
  const m = moveFights(v, ['site/onyx'], 'sentinel', 'before')
  assert.equal(m.next.autoGear, undefined)
  const restored = reload(p, m.next)
  assert.equal(regionalDefault(restored.d), undefined)
  const moved = moveFights(restored, ['wolf'], 'site/onyx', 'before')
  assert.match(moved.error, /红狼前.*黑王/)
  assert.equal(moved.next, undefined)
})

test('跨区混选按原顺序插入，不按点选顺序，整批前置失败无副作用', () => {
  const d = place(place(seed, 'agheel', 'sentinel'), 'smarag', 'wolf')
  const v = inspectPlan(d)
  const before = structuredClone(d)
  const changed = moveFights(v, ['site/smarag', 'sentinel', 'site/agheel'], 'radahn', 'after')
  assert.deepEqual(ids(reload(plan, changed.next)).slice(0, 6), [
    'wolf',
    'queen',
    'radahn',
    'site/agheel',
    'sentinel',
    'site/smarag',
  ])
  const blocked = moveFights(v, ['site/agheel', 'sentinel'], 'shade', 'after')
  assert.match(blocked.error, /双卢恩进王城/)
  assert.equal(blocked.next, undefined)
  assert.match(moveFights(v, ['site/agheel'], 'beast', 'after').error, /路线战之前/)
  assert.deepEqual(d, before)
})

test('整组移动保持内部前置，回放不允许越过洛德符节或先打女武神', () => {
  const p = maleniaPlan()
  const v = project(p).v
  const group = ['site/tree-knight', 'site/malenia']
  assert.match(moveFights(v, group, 'morgott', 'before').error, /洛德符节|老将尼奥/)
  assert.match(moveFights(v, ['site/malenia'], 'site/tree-knight', 'before').error, /圣树骑士/)
  const moved = moveFights(v, group, 'giant', 'after')
  const after = reload(p, moved.next)
  const i = ids(after).indexOf('giant')
  assert.deepEqual(ids(after).slice(i - 1, i + 4), ['site/niall', 'giant', ...group, 'loretta'])
  assert.deepEqual(book(after).invalid, [])
})

test('自动取材可跨窗口提前，回放整段只结算一次，禁止延后越过需求', () => {
  const d = setup(initial('supply'))
  const v = inspectPlan(d)
  const m = moveFights(v, ['site/altus-beast'], 'radahn', 'before')
  const after = inspectPlan(m.next)
  assert.equal(line(after).find((x) => x.id === 'site/altus-beast').host, 'radahn')
  const logs = ['radahn', 'wolf'].flatMap((k) => atFight(after, k).events)
  assert.equal(logs.filter((e) => e.source === 'altus-beast').length, 1)
  assert.equal(atFight(after, 'wolf').weapons.glaive.actual, atFight(v, 'wolf').weapons.glaive.actual)
  assert.match(moveFights(v, ['site/bellum'], 'radahn', 'after').error, /时限|剑刃戟/)
  assert.equal(line(v).find((x) => x.id === 'site/altus-beast').host, 'wolf')
})
