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
import { giantPlan, maleniaPlan, sword as river } from './giant-fixture.mjs'
import { supplyOffers } from '../src/planning/supplyHelp.ts'
import { assign, configure, place, forStorage, setup } from '../src/planning/arsenal.ts'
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
      const proposals = offerAt(j, 'wolf')
      if (check.missing) {
        assert.ok(proposals.length, path.id)
        for (const opt of proposals) {
          if (!opt.next) assert.ok(opt.reason, path.id)
          else {
            const fixed = project(restore(JSON.parse(JSON.stringify(prepared(result.plan, opt.next)))))
            assert.equal(row(fixed, 'wolf').outfit.entries[0].missing, '', path.id)
          }
        }
      } else assert.deepEqual(proposals, [], path.id)
      assert.ok(
        j.items.some((v) => v.gear && v.id === 'gear-' + path.id),
        path.id,
      )
      o.excluded.push(path.id)
      sources++
    }
  }
  assert.equal(sources, 1353)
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

const offerAt = (j, id) =>
  supplyOffers(
    j.v,
    j.battles.find((b) => b.id === id),
  )
test('repair a beta.1 Giant plan without granting Okina his own weapon or changing the target battle', () => {
  for (const legacy of [true, false]) {
    let p = giantPlan(legacy)
    let j = project(p)
    assert.equal(row(j, 'giant').values[8], 15)
    const [seal, blade] = offerAt(j, 'giant')
    assert.match(seal.effect, /感应 15 → 20/)
    assert.match(seal.detail, /老将尼奥.*圣树骑士罗蕾塔/)
    assert.match(blade.detail, /安歇教堂/)
    assert.ok(blade.next)
    assert.deepEqual(offerAt(j, 'wolf'), [])
    p = prepared(p, seal.next)
    j = project(p)
    assert.equal(row(j, 'giant').values[8], 20)
    assert.equal(row(j, 'giant').weapons[armId(river.id)].owned, false)
    p = prepared(p, offerAt(j, 'giant')[0].next)
    j = project(restore(JSON.parse(JSON.stringify(p))))
    assert.deepEqual(j.battles.find((b) => b.id === 'giant').issues, [])
    assert.equal(row(j, 'giant').weapons[armId(river.id)].actual, 1)
    assert.equal(row(j, 'site/okina').weapons[armId(river.id)].owned, false)
    assert.equal(j.items.filter((e) => e.id === 'okina').length, 1)
    assert.equal(p.intent.outfit.by, 'beast')
    assert.deepEqual(offerAt(j, 'giant'), [])
  }
})
test('manual exclusions and a fight required for its own drop block the proposal', () => {
  const p = giantPlan()
  const d = project(p).v.d
  const excluded = configure(d, { preference: { ...d.rack.preference, excluded: ['okina', 'niall'] } })
  const blocked = offerAt(project(prepared(p, excluded)), 'giant')
  assert.equal(blocked.length, 2)
  for (const opt of blocked) {
    assert.equal(opt.next, undefined)
    assert.match(opt.reason, /已排除/)
  }
  const self = assign(place(d, 'okina', 'giant'), 'site/okina', armId(river.id), 1)
  const [cannot] = offerAt(project(prepared(p, self)), 'site/okina')
  assert.equal(cannot.next, undefined)
  assert.match(cannot.reason, /本场或其后续/)
})
test('a random shield waits for explicit confirmation, retained on the goals page', () => {
  const o = { ...kit({ left: '黄铜盾' }), by: 'wolf' }
  const p = plan(o, 'queen').plan
  const j = project(p)
  const [fix] = offerAt(j, 'wolf')
  assert.match(fix.action, /确认已刷到/)
  assert.equal(row(j, 'wolf').outfit.entries[0].missing, '刷取待确认')
  const after = prepared(p, fix.next)
  assert.deepEqual(after.intent.outfit.confirmed, after.workspace.outfit.confirmed)
  assert.equal(row(project(after), 'wolf').outfit.entries[0].missing, '')
})

test('the weapon for Malenia must be collected before her, not merely before the Fire Giant', () => {
  for (const late of [false, true]) {
    const p = maleniaPlan(late)
    const j = project(p)
    const [fix] = offerAt(j, 'site/malenia')
    assert.equal(offerAt(j, 'giant').length, 0)
    assert.ok(fix.next, fix.reason)
    assert.match(fix.detail, /安歇教堂/)
    assert.match(fix.timing, /第 12 步.*洛德符节/)
    assert.match(fix.timing, late ? /排在.*之后/ : /未安排/)
    const fixed = project(restore(JSON.parse(JSON.stringify(prepared(p, fix.next)))))
    assert.deepEqual(fixed.seq, j.seq)
    assert.deepEqual(
      fixed.battles.filter((x) => x.source && x.host === 'giant').map((x) => x.source.id),
      ['niall', 'tree-knight', 'okina', 'malenia'],
    )
    assert.equal(row(fixed, 'site/okina').weapons[armId(river.id)].owned, false)
    assert.equal(row(fixed, 'site/malenia').weapons[armId(river.id)].actual, 1)
    assert.deepEqual(fixed.battles.find((x) => x.id === 'site/malenia').issues, [])
    const ids = fixed.items.map((v) => v.id)
    const pickup = ids.findIndex((id) => id.startsWith('gear-' + river.id + '/'))
    assert.ok(ids.indexOf('okina') < pickup && pickup < ids.indexOf('malenia'))
    assert.equal(ids.filter((id) => id === 'okina').length, 1)
    const added = place(fixed.v.d, 'agheel', 'giant')
    const more = project(prepared(p, added))
    assert.equal(row(more, 'site/malenia').weapons[armId(river.id)].actual, 1)
  }
})

test('Rivers of Blood before Morgott is blocked by the Rold Medallion', () => {
  const p = giantPlan()
  const d = assign(project(p).v.d, 'morgott', armId(river.id), 1)
  const [blocked] = offerAt(project(prepared(p, d)), 'morgott')
  assert.match(blocked.detail, /安歇教堂/)
  assert.match(blocked.reason, /本场前无法完成.*洛德符节/)
  assert.equal(blocked.next, undefined)
})
