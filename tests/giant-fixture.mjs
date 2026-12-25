import { initial } from './fixtures/legacyJourney.mjs'
import { project, blank, prepared } from '../src/journey/model.ts'
import { emptyIntent, derive } from '../src/journey/goals.ts'
import { equipment, armId, changeSlot, emptyOutfit } from '../src/games/elden-ring/equipment.ts'
import { addBattleArm, assign, place } from '../src/planning/arsenal.ts'
import { record } from '../src/planning/readiness.ts'

export const sword = equipment.find((t) => t.name === '尸山血海')
export function giantPlan(legacy = true) {
  const outfit = { ...changeSlot(emptyOutfit(), 'right', sword), by: 'beast' }
  const { plan } = derive(
    blank(),
    { ...emptyIntent(), targets: [{ mode: 'must', key: 'mend' }], outfit },
    [],
  )
  let d = assign(project(plan).v.d, 'giant', armId(sword.id), 1)
  if (legacy) {
    // In beta.1 the invader was a note without a scheduled fight.
    d = place(d, 'okina')
    delete d.autoGear
  }
  d = record(d, {
    panels: { giant: [null, 11, 14, 14, null, null, null, null, 15] },
    accessories: { giant: { slots: 2, ids: ['marika-sore', 'radagon-sore'] } },
    obtained: { 'marika-sore': '<giant', 'radagon-sore': '<giant' },
  })
  return prepared(plan, d)
}

export function maleniaPlan(late = false, level = 1) {
  const p = giantPlan()
  // The ring is due after the Giant. Keep the player's cliff route and the 32-step order.
  p.intent.targets.push({ mode: 'must', key: 'ring' })
  p.cliff = true
  p.order =
    'killed cliff grace sentinel academyKey wolf queen radahn hold audience capital shade morgott rold giant loretta joined nokron mimic knife delivered ranniPortal doll shadow ring forge duo maliketh gideon loux beast mend'.split(
      ' ',
    )
  const id = armId(sword.id)
  let d = assign(project(p).v.d, 'giant', id, undefined)
  d = place(d, 'malenia', 'giant')
  if (late) d = place(d, 'okina', 'giant')
  d = assign(d, 'site/malenia', id, level)
  d = record(d, {
    panels: { 'site/malenia': [null, 12, 18, 14, null, null, null, null, 20] },
    accessories: {},
    obtained: {},
  })
  return prepared(p, d)
}

// A saved example with the academy, Sentinel and an already scheduled late invader.
export function radahnPlan() {
  const d = project(initial).v.d
  const earlier = ['academyKey', 'wolf', 'queen', 'sentinel']
  const route = d.route.filter((k) => !earlier.includes(k))
  route.splice(route.indexOf('radahn'), 0, ...earlier)
  return prepared(initial, place(addBattleArm({ ...d, route }, 'radahn', sword), 'okina', 'giant'))
}
