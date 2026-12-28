import assert from 'node:assert/strict'
import test from 'node:test'
import { inspect, resolve, search } from '../src/assistant/catalog.ts'

const ids = (entries) => entries.map(({ id }) => id)
const details = (q, kind) => inspect(resolve(q, kind))

test('编号、全名、英文和网页别名可查，区域搜索有序且不把地名识别成目标', () => {
  assert.equal(resolve('菈妮支线').id, 'sword')
  assert.equal(resolve('Ranni').id, 'sword')
  assert.equal(resolve('群星结局').id, 'endStars')
  assert.equal(resolve('葛瑞克').id, 'godrick')
  assert.equal(resolve('008a3ea0').name, '名刀月隐')
  assert.equal(resolve('Moonveil').id, '008A3EA0')
  assert.equal(resolve('名刀月隐').id, '008A3EA0')
  assert.equal(resolve('名刀月隐', 'goal').id, 'veil')
  assert.equal(resolve('月隐', 'item').id, '008A3EA0')
  assert.deepEqual(ids(search('名刀月隐', 2).matches), ['008A3EA0', 'veil'])
  const { total, matches } = search('史东薇尔城', 4, 'goal')
  assert.ok(total > matches.length)
  assert.equal(matches.length, 4)
  assert.ok(matches.every((m) => m.kind === 'goal' && m.area === '史东薇尔城'))
  assert.ok(ids(search('Stormveil Castle').matches).includes('godrick'))
  assert.throws(
    () => resolve('史东薇尔城'),
    (e) => e.code === 'NOT_FOUND' && e.candidates.length > 0,
  )
})

test('同名、不同结局、跨类型和不明确的文字必须先消歧', () => {
  for (const [query, expected] of [
    ['贵族长裤', ['1008177C', '100B4BCC']],
    ['米莉森支线', ['aid-millicent', 'duel-millicent']],
    ['月隐', ['veil', '008A3EA0']],
    ['蒙格', ['blood-lord', 'omen']],
  ]) {
    assert.throws(
      () => resolve(query),
      (e) => {
        assert.equal(e.code, 'AMBIGUOUS')
        assert.deepEqual(ids(e.candidates).sort(), expected.sort())
        return true
      },
    )
  }
  for (const query of [
    '__proto__',
    'constructor',
    'toString',
    '名刀',
    '不打葛瑞克',
    '葛瑞克和葛瑞克',
    '未知目标',
  ]) {
    assert.throws(
      () => resolve(query),
      (e) => e.code === 'NOT_FOUND' && Array.isArray(e.candidates),
    )
  }
  assert.throws(() => resolve('夜与火之剑', 'goal'), { code: 'NOT_FOUND' })
})

test('前置、任选入口、自动达成和数量门槛保留不同含义', () => {
  const info = details('进入王城')
  assert.deepEqual(ids(info.needs), ['audience'])
  assert.deepEqual(ids(info.via), ['sentinel', 'champions'])
  assert.equal(info.count.min, 2)
  assert.deepEqual(ids(info.count.of), ['godrick', 'queen', 'radahn', 'rykard', 'blood-lord'])
  assert.deepEqual(ids(details('亚坛高原').oneOf), ['lift', 'cliff'])
  assert.deepEqual(ids(details('葛瑞克').needs), ['iron'])
  assert.deepEqual(ids(details('大升降机').needs), ['left', 'right'])
  assert.equal(details('stormArmory').cost.type, '石剑钥匙')
})

test('可错过的先后顺序与互斥分支分开显示，临时中断保留恢复条件', () => {
  assert.ok(ids(details('bolt').before).includes('maliketh'))
  assert.ok(ids(details('maliketh').closes).includes('bolt'))
  assert.ok(!ids(details('bolt').excludes).includes('maliketh'))
  assert.ok(ids(details('aid-millicent').excludes).includes('duel-millicent'))
  assert.ok(ids(details('killYura').excludes).includes('yuraSword'))
  assert.ok(!ids(details('killYura').excludes).includes('yuraArt'))
  const stars = details('群星结局')
  assert.ok(stars.terminal)
  assert.ok(ids(stars.excludes).includes('mend'))
  assert.deepEqual(ids([stars.pause.from, stars.pause.until]), ['frenzy', 'cure'])
})

test('装备按每种来源列出各自的前置和待核对条件，复用三条已有走法', () => {
  const blade = details('长牙')
  assert.deepEqual(
    blade.paths.map((p) => ids(p.needs)),
    [['yuraSword'], ['killYura']],
  )
  assert.ok(blade.paths.every((p) => p.conditional))
  assert.deepEqual(ids(details('名刀月隐').paths[0].needs), ['veil'])
  for (const [item, start] of [
    ['夜与火之剑', '城寨下部'],
    ['拉达冈的糜烂烙印', '法洛斯要塞'],
    ['陨石杖', '艾奥尼亚沼泽岸边'],
  ]) {
    const { entity, walkthrough } = JSON.parse(JSON.stringify(details(item)))
    assert.equal(walkthrough.start.name, start)
    assert.equal(walkthrough.end.collectionId, entity.id)
    assert.equal(walkthrough.steps.length, 4)
  }
  assert.equal(details('名刀月隐').walkthrough, undefined)
})
