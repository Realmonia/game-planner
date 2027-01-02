import test from 'node:test'
import assert from 'node:assert/strict'
import {
  equipment,
  fits,
  armId,
  searchEquipment,
  choices,
  emptyOutfit,
  changeSlot,
} from '../src/games/elden-ring/equipment.ts'
import { capitalRunes, runeSources } from '../src/games/elden-ring/greatRunes.ts'
import { blank, project, prepared, restore, by } from '../src/journey/model.ts'
import { derive, emptyIntent } from '../src/journey/goals.ts'
import { addBattleArm, rack, place, quickPlace } from '../src/planning/arsenal.ts'
import { supplyOffers } from '../src/planning/supplyHelp.ts'
import { pouchLimit } from '../src/planning/charmAccess.ts'
import { freshStart } from '../src/games/elden-ring/progress.ts'
import { validWorkspace } from '../src/storage/workspace.ts'
import { connections, neighborhood } from '../src/journey/geography.ts'

const intent = { ...emptyIntent(), targets: [{ mode: 'must', key: 'mend' }] }
const { plan } = derive(blank(), intent, [])
const d = project(plan).v.d
const library = equipment.filter((t) => fits('right', t))
const item = (name) => library.find((i) => i.name === name)
const reload = (p) => project(restore(JSON.parse(JSON.stringify(p))))
const giant = (j) => j.battles.find((b) => b.id === 'giant')

test('all hand equipment shares identity, stats, enhancement and valid saved paths with the goal library', () => {
  assert.deepEqual(library, equipment.filter((t) => t.kind === 'weapon' || t.kind === 'shield'))
  assert.equal(new Set(library.map((t) => armId(t.id))).size, library.length)
  assert.equal(searchEquipment(library, 'Rivers of Blood', '')[0], item('尸山血海'))
  for (const t of library) {
    for (const [i, path] of choices(t).entries()) {
      const sheet = addBattleArm(d, 'giant', t, i)
      const arm = rack(sheet).list.find((w) => w.id === armId(t.id))
      assert.equal(arm.pickup, path.id)
      assert.equal(!!arm.fixed, t.mat === 0)
      assert.equal(validWorkspace(prepared(plan, sheet).workspace), true, t.name)
      assert.equal(rack(sheet).goals.giant?.[arm.id], arm.fixed ? undefined : 1)
      const j = reload(prepared(plan, sheet))
      assert.equal(giant(j).sheet.frame.weapons[arm.id].pickup.source.id, path.id)
    }
  }
})

test('a fight-only weapon uses real loot, conditional confirmations and the original outfit', () => {
  const river = item('尸山血海')
  const o = changeSlot(emptyOutfit(), 'right', item('打刀'))
  const p = derive(blank(), { ...intent, outfit: o }, []).plan
  const sheet = addBattleArm(project(p).v.d, 'giant', river)
  const j = reload(prepared(p, sheet))
  const before = giant(j)
  const id = armId(river.id)
  assert.equal(before.sheet.frame.weapons[id].owned, false)
  assert.ok(!j.items.some((v) => v.id === 'gear-' + river.id + '/0'))
  assert.ok(before.issues.some((s) => s.includes('感应')))
  const fix = supplyOffers(j.v, before).find((x) => x.weaponId === id)
  assert.ok(fix.next)
  const after = reload(prepared(p, fix.next))
  assert.equal(giant(after).sheet.frame.weapons[id].owned, true)
  assert.deepEqual(after.v.d.outfit, JSON.parse(JSON.stringify(o)))
  assert.equal(after.battles.find((b) => b.source?.id === 'okina').sheet.frame.weapons[id].owned, false)
  const order = after.items.map((t) => t.id)
  const pickup = order.indexOf('gear-' + river.id + '/0')
  assert.ok(pickup > order.indexOf('okina') && pickup < order.indexOf('giant'))
  assert.equal(after.items[pickup].focus, 'giant')
  const twice = addBattleArm(fix.next, 'loux', river)
  assert.equal(rack(twice).list.filter((a) => a.id === id).length, 1)
  const fang = item('猎犬长牙')
  const pending = reload(prepared(p, addBattleArm(twice, 'giant', fang)))
  const offer = supplyOffers(pending.v, giant(pending)).find((x) => x.weaponId === armId(fang.id))
  assert.match(offer.action, /安排/)
  const got = reload(prepared(p, offer.next))
  assert.ok(got.position('darriwil') < got.position('giant') && got.seq.includes('darriwil'))
  assert.ok(giant(got).sheet.frame.weapons[armId(fang.id)].owned)
  assert.deepEqual(got.v.d.outfit, JSON.parse(JSON.stringify(o)))
})

test('catalog weapons respect self drops, gates, path identity and fixed staff stats', () => {
  const river = item('尸山血海')
  const j = reload(prepared(plan, addBattleArm(d, 'morgott', river)))
  const offer = supplyOffers(
    j.v,
    j.battles.find((b) => b.id === 'morgott'),
  ).find((x) => x.weaponId === armId(river.id))
  assert.ok(!offer.next)
  assert.match(offer.reason, /洛德/)
  const staff = item('陨石杖')
  const s = addBattleArm(d, 'giant', staff)
  assert.equal(rack(s).list.find((w) => w.id === armId(staff.id)).catalyst, '法杖')
  const invalid = structuredClone(prepared(plan, s).workspace)
  invalid.rack.list.find((w) => w.id === armId(staff.id)).pickup = choices(river)[0].id
  assert.equal(validWorkspace(invalid), false)
})

test('five Rune candidates connect to Leyndell, only pre-entry victories count', () => {
  assert.deepEqual(
    connections.filter((e) => e.rune).map((e) => e.from),
    runeSources,
  )
  assert.ok(neighborhood('rykard', 1).has('capital'))
  assert.ok(neighborhood('capital', 1).has('blood-lord'))
  assert.ok(by.capital.parents.includes('sentinel'))
  assert.equal(connections.find((e) => e.from === 'sentinel' && e.to === 'capital').rune, false)
  const early = reload(prepared(plan, quickPlace(project(plan).v, 'rykard')))
  assert.equal(capitalRunes(early.items).status('rykard'), 'before')
  assert.equal(capitalRunes(early.items).eligible.length, 3)
  const late = reload(prepared(plan, place(d, 'rykard', 'giant')))
  assert.equal(capitalRunes(late.items).status('rykard'), 'late')
  assert.equal(capitalRunes(late.items).eligible.length, 2)
  assert.equal(pouchLimit(freshStart, new Set(['godrick', 'rykard'])).enia, true)
  assert.equal(pouchLimit(freshStart, new Set(['godrick', 'omen'])).enia, false)
})
