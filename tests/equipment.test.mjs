import test from 'node:test'
import assert from 'node:assert/strict'
import {
  emptyOutfit,
  changeSlot,
  validOutfit,
  inspectOutfit,
  choices,
  itemsById,
  armId,
  equipment,
} from '../src/games/elden-ring/equipment.ts'
import { blank, project, restore, prepared } from '../src/journey/model.ts'
import { derive, emptyIntent } from '../src/journey/goals.ts'
import { freshStart } from '../src/games/elden-ring/progress.ts'
import { assign, forStorage, setup } from '../src/planning/arsenal.ts'
import { validWorkspace } from '../src/storage/workspace.ts'
import { makePlan, loadPlan, readPlan } from '../src/storage/plans.ts'
const item = (name) => {
  let t = equipment.find((t) => t.name === name)
  assert.ok(t, name)
  return t
}
const kit = (parts) =>
  Object.entries(parts).reduce((o, [s, n]) => changeSlot(o, s, item(n)), emptyOutfit())
const plan = (outfit, goal, base = blank()) =>
  derive(
    base,
    { ...emptyIntent(), targets: goal ? [{ mode: 'must', key: goal }] : [], outfit },
    base.order,
  )
const row = (j, id) => j.battles.find((b) => b.id === id).sheet.frame
test('each base item can be planned individually and survives restoration', () => {
  const counts = {}
  assert.equal(itemsById.size, equipment.length)
  for (const t of equipment) {
    counts[t.kind] = (counts[t.kind] ?? 0) + 1
    const slot =
      { weapon: 'right', shield: 'left', spell: 'spell1', ash: 'ash-right', charm: 'charm1' }[t.kind] ??
      t.kind
    assert.ok(t.name && t.note && t.group && t.en, t.id)
    assert.ok(!t.note.includes('undefined'))
    assert.ok(!t.req || (t.req.length === 5 && t.req.every(Number.isInteger)), t.name)
    if (t.kind === 'ash')
      assert.ok(
        equipment.some((w) => w.allow?.includes(t.id)),
        t.name,
      )
    for (const id of t.allow ?? []) assert.equal(itemsById.get(id).kind, 'ash')
    const o = changeSlot(emptyOutfit(), slot, t)
    assert.ok(validOutfit(o))
    const result = plan(o)
    assert.ok(result.plan, t.name + ' ' + result.warning)
    const restored = restore(JSON.parse(JSON.stringify(result.plan)))
    assert.ok(
      project(restored).items.some((v) => v.gear && v.label.includes(t.name)),
      t.name,
    )
  }
  assert.deepEqual(counts, {
    weapon: 308,
    shield: 69,
    head: 164,
    body: 201,
    arms: 90,
    legs: 104,
    charm: 115,
    spell: 171,
    ash: 91,
  })
})
test('each source can drive a battle check, including alternate routes and conditional pickups', () => {
  let sources = 0
  for (const t of equipment) {
    const slot =
      { weapon: 'right', shield: 'left', charm: 'charm1', spell: 'spell1', ash: 'ash-right' }[t.kind] ??
      t.kind
    const o = changeSlot(emptyOutfit(), slot, t)
    o.by = 'wolf'
    for (const path of choices(t)) {
      const result = plan(o)
      assert.ok(result.plan, path.id)
      assert.ok(validWorkspace(result.plan.workspace), path.id)
      const j = project(result.plan)
      const check = row(j, 'wolf').outfit.entries[0]
      assert.equal(check.source.id, path.id)
      if (path.conditional) assert.ok(check.missing, path.id)
      assert.ok(
        j.items.some((v) => v.gear && v.id === 'gear-' + path.id),
        path.id,
      )
      o.excluded.push(path.id)
      sources++
    }
  }
  assert.equal(sources, 1351)
})

test('a deadline brings in Moonveil before the wolf and never credits the boss itself', () => {
  const outfit = { ...kit({ right: '名刀月隐', head: '双贤辉石头罩' }), by: 'wolf' }
  const j = project(plan(outfit, 'mend').plan)
  assert.ok(j.seq.indexOf('veil') < j.seq.indexOf('wolf'))
  assert.equal(row(j, 'veil').weapons.veil.owned, false)
  assert.equal(row(j, 'wolf').weapons.veil.owned, true)
  const late = project(plan({ ...kit({ right: '暗月大剑' }), by: 'wolf' }, 'mend').plan)
  assert.ok(row(late, 'wolf').outfit.warnings.some((s) => s.includes('进度未到')))
})
test('a conditional item requires confirmation, its gate cannot be bypassed, and alternate sources survive exclusions', () => {
  const o = kit({ right: '打刀' })
  const [one, two] = choices(item('打刀'))
  o.excluded = [one.id]
  assert.ok(project(plan(o).plan).items.some((v) => v.id === 'gear-' + two.id))
  o.excluded.push(two.id)
  assert.match(plan(o).warning, /排除/)
  const r = { ...kit({ right: '熔岩刀' }), by: 'wolf' }
  const j = project(plan(r).plan)
  assert.match(row(j, 'wolf').outfit.warnings.join(' '), /刷取/)
  r.confirmed = [choices(item('熔岩刀'))[0].id]
  const next = project(plan(r).plan)
  assert.ok(!row(next, 'wolf').outfit.warnings.some((s) => s.includes('刷取')))
  assert.ok(
    inspectOutfit(r, Array(9).fill(20), {
      state: freshStart,
      seen: new Set(),
      manual: false,
      limit: 1,
      both: [],
    }).warnings.some((s) => s.includes('进度未到')),
  )
})
test('gear checks combine armor, manual priority, load, spell slots, tools and infusion compatibility', () => {
  const o = kit({
    right: '名刀月隐',
    left: '陨石杖',
    head: '双贤辉石头罩',
    charm1: '拉达冈的糜烂烙印',
    charm2: '拉达冈的烙印',
    spell1: '彗星亚兹勒',
    'ash-right': '战灰：居合',
  })
  o.owned = Object.values(o.parts)
  const stats = [10, 11, 15, 17, 10, 10, 8, 9, 8]
  const ctx = { state: freshStart, seen: new Set(), manual: false, limit: 2, both: [] }
  const result = inspectOutfit(o, stats, ctx)
  assert.deepEqual(result.values.slice(1, 4), [16, 20, 23])
  assert.equal(result.weight, 17.7)
  assert.match(result.warnings.join(' '), /互斥/)
  assert.match(result.warnings.join(' '), /不适配/)
  assert.match(result.warnings.join(' '), /记忆空格/)
  assert.doesNotMatch(result.warnings.join(' '), /缺可用法杖/)
  const stripped = inspectOutfit(changeSlot(changeSlot(o, 'left'), 'head'), stats, {
    ...ctx,
    manual: true,
  })
  assert.deepEqual(stripped.values, stats)
  assert.match(stripped.warnings.join(' '), /缺可用法杖/)
  assert.match(stripped.warnings.join(' '), /名刀月隐/)
  assert.equal(stripped.weight, item('名刀月隐').kg)
  assert.equal(validOutfit({ ...o, confirmed: [o.parts.right + '/999'] }), false)
  assert.equal(validOutfit({ ...o, parts: { body: o.parts.right } }), false)
  assert.equal(validOutfit({ ...o, parts: { ...o.parts, right2: o.parts.right } }), false)
})
test('goal edits preserve manual upgrades, workspace export and weapon priority', () => {
  const o = { ...kit({ right: '长剑', left: '黄铜盾' }), by: 'wolf' }
  o.owned = Object.values(o.parts)
  const initial = plan(o, 'queen').plan
  const weapon = armId(o.parts.right)
  const d = assign(project(initial).v.d, 'wolf', weapon, 3)
  const before = prepared(initial, d)
  const after = plan(changeSlot(o, 'head', item('铁头盔')), 'mend', before).plan
  const saved = makePlan(forStorage(project(after).v.d, []), ['mend'], '装备', true)
  const copy = setup(loadPlan(readPlan(JSON.stringify(saved)), freshStart))
  assert.equal(copy.rack.goals.wolf[weapon], 3)
  assert.equal(copy.outfit.parts.head, item('铁头盔').id)
  assert.deepEqual(
    copy.rack.list.map((w) => w.id),
    after.workspace.rack.list.map((w) => w.id),
  )
})
