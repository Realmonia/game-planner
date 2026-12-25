import test from 'node:test'
import assert from 'node:assert/strict'
import { check } from '../src/planning/model.ts'
import { project, blank, prepared, restore } from '../src/journey/model.ts'
import { maleniaPlan } from './giant-fixture.mjs'
import { emptyIntent, derive } from '../src/journey/goals.ts'
import { battles, moveBattle } from '../src/planning/trial.ts'
import { place } from '../src/planning/arsenal.ts'
const { plan } = derive(blank(), { ...emptyIntent(), targets: [{ mode: 'must', key: 'mend' }] }, [])
const d = project(plan).v.d

test('32 步古遗迹断崖路线采用换序后保留圣树支线与尸山血海缺口', () => {
  const original = maleniaPlan()
  const { next } = moveBattle(project(original).v.d, 'sentinel', 'radahn')
  const result = project(restore(prepared(original, next)))
  assert.equal(result.seq.length, 32)
  assert.deepEqual(result.seq.slice(0, 3), ['killed', 'cliff', 'grace'])
  assert.deepEqual(result.seq.filter((k) => !['audience', 'hold'].includes(k)).slice(6, 9), [
    'radahn',
    'sentinel',
    'capital',
  ])
  const group = result.battles.filter((row) => row.host === 'giant')
  assert.deepEqual(
    group.map((row) => row.id),
    ['site/niall', 'site/tree-knight', 'site/malenia', 'giant'],
  )
  assert.ok(group[2].issues.includes('未取得尸山血海'))
})

test('一次把龙装大树守卫移到碎星后，只改变这一场的位置，沿用角色与取材配置', () => {
  const original = place(d, 'agheel', 'wolf')
  const copy = structuredClone(original)
  const { next } = moveBattle(original, 'sentinel', 'radahn')
  assert.deepEqual(original, copy)
  assert.deepEqual(battles(next).slice(0, 4), ['wolf', 'queen', 'radahn', 'sentinel'])
  const others = (s) => s.route.filter((k) => k !== 'sentinel')
  assert.deepEqual(others(next), others(original))
  assert.ok(!check(next))
  const j = project(prepared(plan, next))
  assert.deepEqual(j.v.d.route, next.route)
  assert.equal(j.battles.find((x) => x.id === 'site/agheel').host, 'wolf')
})
test('跨场提前碎星时保留前置，其他战斗相对顺序不变', () => {
  const { next } = moveBattle(d, 'radahn', 'sentinel')
  assert.deepEqual(battles(next), ['radahn', ...battles(d).filter((k) => k !== 'radahn')])
  assert.ok(!check(next))
  assert.ok(next.route.indexOf('grace') < next.route.indexOf('radahn'))
})
test('前几场能跨过但最后一场有主线前置时，整次拖动都不生效', () => {
  const copy = structuredClone(d)
  const blocked = moveBattle(d, 'sentinel', 'shade')
  assert.match(blocked.error, /双卢恩进王城/)
  assert.equal(blocked.next, undefined)
  assert.match(moveBattle(d, 'queen', 'sentinel').error, /红狼/)
  assert.equal(moveBattle(d, 'loretta', 'wolf').next, undefined)
  assert.deepEqual(d, copy)
})
