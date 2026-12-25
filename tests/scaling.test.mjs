import test from 'node:test'
import assert from 'node:assert/strict'
import { equipment } from '../src/games/elden-ring/equipment.ts'
import { coefficients } from '../src/save/scalingData.ts'
import { scalingWeapons, scalingProfile, rating } from '../src/save/scaling.ts'

const find = (name) => equipment.find((x) => x.name === name)
const example = [25, 45, 60, 50, 50]

test('未质变单手武器按分项计算，合计后取整，只有相关属性起作用', () => {
  const p = scalingProfile(find('尸山血海'), 10, example)
  assert.equal(p.base.total, 654)
  assert.deepEqual(p.options[4].affects, ['物理', '火'])
  assert.deepEqual(p.options[1].affects, ['物理'])
  assert.equal(p.options[1].at(46).components[1].value, p.base.components[1].value)
  assert.equal(p.options[2].at(80).exact, p.base.exact)
  assert.equal(p.options[4].at(51).total, 655)
  assert.equal(scalingProfile(find('暗月大剑'), 10, example).base.total, 784)
  assert.equal(rating(find('夜与火之剑'), 10, example).components.length, 3)
  assert.equal(rating(find('打刀'), 25, example).total, 475)
})

test('名刀月隐未达智力需求时先提示补足，试穿可以补差额，属性封顶', () => {
  const stats = [12, 18, 20, 10, 10]
  const sword = find('名刀月隐')
  assert.equal(rating(sword, 10, stats), undefined)
  const missing = scalingProfile(sword, 10, stats)
  assert.equal(missing.start[2], 23)
  assert.equal(missing.current[2], 20)
  const preview = scalingProfile(sword, 10, stats, find('女王弯月冠'))
  assert.equal(preview.base.total, 539)
  assert.equal(preview.current[2], 23)
  assert.deepEqual(stats, [12, 18, 20, 10, 10])
  const cap = scalingProfile(sword, 10, [99, 99, 98, 99, 99], find('女王弯月冠'))
  assert.equal(cap.current[2], 99)
  assert.equal(cap.best.gain, 0)
})

test('以实际武器曲线判断收益变化，施法工具按魔法或祷告加成计算', () => {
  const p = scalingProfile(find('名刀月隐'), 10, [12, 18, 40, 12, 10])
  const intelligence = p.options[2]
  assert.equal(intelligence.next.value, 50)
  assert.ok(intelligence.next.after < intelligence.next.before)
  assert.deepEqual(intelligence.affects, ['魔力'])
  const staff = scalingProfile(find('卡利亚权杖'), 10, example)
  assert.deepEqual(staff.options[2].affects, ['魔法加成'])
  assert.equal(staff.base.total, 287)
  assert.equal(staff.options[2].at(61).total, 291)
  assert.equal(staff.options[2].next.value, 80)
  const seal = scalingProfile(find('爪痕圣印记'), 25, example)
  assert.deepEqual(seal.options[0].affects, ['祷告加成'])
  assert.equal(seal.options[0].next.value, 30)
  assert.equal(seal.base.total, 241)
})

test('拒绝强化越界、未知武器和异常属性', () => {
  const sword = find('名刀月隐')
  for (const n of [11, 2.5, -1, NaN]) assert.equal(rating(sword, n, example), undefined)
  assert.equal(rating(find('陨石杖'), 1, example), undefined)
  assert.equal(rating(find('长弓'), 1, example), undefined)
  for (const stats of [[], [45, 45, 45, 45, 100], [50, 50, 50, 0, 50], [25, 45, 60, NaN, 50]])
    assert.equal(scalingProfile(sword, 0, stats), undefined)
})

test('覆盖本体目录内所有近战武器、火把、法杖与圣印记，强化与属性上限结果有限', () => {
  const groups = ['小弓', '弓', '大弓', '弩', '弩炮']
  const supported = equipment.filter((t) => t.kind === 'weapon' && !groups.includes(t.group))
  assert.equal(supported.length, 283)
  assert.deepEqual(scalingWeapons, supported)
  assert.equal(Object.keys(coefficients).length, supported.length)
  for (const item of supported) {
    const start = item.req.map((r) => Math.max(1, r))
    const full = Array(5).fill(99)
    const lower = rating(item, 0, start)
    const upper = rating(item, item.mat, full)
    assert.ok(lower.total > 0 && Number.isFinite(upper.exact) && lower.exact <= upper.exact, item.name)
    for (const key of scalingProfile(item, item.mat, full).options) {
      assert.equal(key.gain, 0)
      assert.equal(key.next, undefined)
      assert.ok(key.at(key.min).exact <= upper.exact)
    }
  }
})
