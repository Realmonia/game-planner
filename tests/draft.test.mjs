import test from 'node:test'
import assert from 'node:assert/strict'
import { cancelStep, parseTargets, preview } from '../src/games/elden-ring/draft.ts'
import { initial, defaults, snapshot, presets, engine } from '../src/games/elden-ring/progress.ts'

test('Draft prefix stays fixed across assistance and full completion', () => {
  const draft = { base: Object.freeze(initial), route: ['right', 'lift'] }
  const assisted = preview(draft, defaults, false, false).propose('charm')
  assert.equal(assisted.warning, '')
  assert.equal(assisted.plan.at(-1), 'charm')
  const fixed = [...draft.route, ...assisted.plan]
  const automatic = preview({ ...draft, route: fixed }, defaults, false, false).propose()
  const end = [...fixed, ...automatic.plan].reduce(engine.apply, draft.base)
  assert.ok(defaults.every((k) => engine.value(end, k)))
  assert.equal(initial.right, false)
  assert.deepEqual(draft.route, ['right', 'lift'])
})
test('Automatic planning rejects partial success, manual and assisted actions protect tracked goals', () => {
  const draft = { base: snapshot(presets.window), route: [] }
  const a = preview(draft, defaults, false, false)
  assert.match(a.propose('delivered').warning, /魔力对蝎/)
  assert.match(a.propose('doll').warning, /魔力对蝎/)
  assert.equal(preview(draft, ['sword'], false, false).propose('delivered').warning, '')
  const restricted = preview({ base: initial, route: [] }, defaults, true, false).propose()
  assert.ok(restricted.warning)
  assert.deepEqual(restricted.plan, [])
})
test('Local goal matching preserves unsupported clauses for feedback', () => {
  assert.deepEqual(parseTargets('打碎星，拿魔力对蝎和暗月大剑'), {
    goals: ['radahn', 'charm', 'sword'],
    unmatched: [],
  })
  assert.deepEqual(parseTargets('不打碎星，拿暗月大剑，癫火结局').unmatched, ['不打碎星', '癫火结局'])
  assert.deepEqual(parseTargets('拿碎星，打魔力对蝎').goals, [])
})
test('Cancelling only drops invalid steps, retaining the old branch and automatic milestones for comparison', () => {
  const base = Object.freeze({ ...initial, puppets: true })
  const route = Object.freeze(['right', 'lift', 'amber', 'scheme', 'charm', 'academyKey', 'wolf'])
  const edited = cancelStep({ base, route }, 'right', defaults)
  assert.deepEqual(edited.route, ['scheme', 'academyKey', 'wolf'])
  assert.deepEqual(edited.comparison.original, route)
  assert.deepEqual(new Set(edited.comparison.seen), new Set([...route, 'altus']))
  assert.equal(cancelStep({ base, route }, 'left', defaults), null)
  assert.equal(cancelStep({ base, route }, 'moon', defaults), null)
  const second = cancelStep({ base, ...edited }, 'academyKey', defaults)
  assert.deepEqual(second.route, ['scheme'])
  assert.deepEqual(second.comparison.original, route)
  assert.ok(second.comparison.seen.includes('amber'))
  assert.equal(base.right, false)
})
test('Another route to the same area keeps downstream actions legal', () => {
  const route = ['right', 'lift', 'killed', 'cliff', 'amber']
  assert.deepEqual(cancelStep({ base: initial, route }, 'lift', defaults).route, [
    'right',
    'killed',
    'cliff',
    'amber',
  ])
  assert.deepEqual(cancelStep({ base: initial, route }, 'altus', defaults).route, ['right', 'killed'])
})
test('Cancelling a protected reward also removes the handover that would close it', () => {
  const draft = {
    base: snapshot(presets.window),
    route: ['charm', 'delivered', 'ranniPortal', 'doll', 'academyKey'],
  }
  assert.deepEqual(cancelStep(draft, 'charm', defaults).route, ['academyKey'])
  assert.deepEqual(cancelStep(draft, 'charm', ['sword']).route, [
    'delivered',
    'ranniPortal',
    'doll',
    'academyKey',
  ])
})
test('Excluding a planned boss reroutes full and assisted plans without banning its descendants', () => {
  const base = snapshot([])
  const route = ['killed', 'cliff', 'amber', 'academyKey']
  const edit = cancelStep({ base, route }, 'killed', defaults)
  assert.deepEqual(edit.excluded, ['killed'])
  assert.deepEqual(edit.route, ['academyKey'])
  const p = preview({ base, ...edit }, defaults, false, true)
  assert.ok(!p.analysis.available.includes('killed'))
  assert.deepEqual(p.propose('amber').plan, ['left', 'right', 'lift', 'amber'])
  const auto = p.propose()
  assert.equal(auto.warning, '')
  assert.ok(!auto.plan.includes('killed') && auto.plan.includes('lift'))
  const final = auto.plan.reduce(engine.apply, p.state)
  assert.ok(defaults.every((k) => engine.value(final, k) === true))
  assert.equal(p.propose('killed').plan.length, 0)
})
test('Existing exclusions survive cancellation and are captured for restore', () => {
  const original = { base: initial, route: ['right', 'lift'], excluded: ['killed'] }
  const edit = cancelStep(original, 'right', ['altus'])
  assert.deepEqual(edit.comparison.originalExcluded, ['killed'])
  assert.deepEqual(edit.excluded, ['killed', 'right'])
  const p = preview({ ...original, ...edit }, ['altus'], false, false)
  assert.match(p.propose().warning, /排除/)
  assert.deepEqual(p.propose().plan, [])
  assert.equal(p.analysis.status('altus'), 'restricted')
  assert.deepEqual(
    preview({ ...original, ...edit, excluded: ['right'] }, ['altus'], false, false).propose().plan,
    ['killed', 'cliff'],
  )
})
test('Excluding an automatic milestone disables every trigger and respects boss limits', () => {
  const draft = { base: initial, route: [], excluded: ['altus'] }
  const p = preview(draft, ['altus'], false, false)
  assert.equal(p.analysis.status('altus'), 'restricted')
  assert.deepEqual(p.propose().plan, [])
  for (const k of ['lift', 'cliff']) assert.match(p.propose(k).warning, /抵达亚坛高原/)
  assert.deepEqual(preview({ ...draft, excluded: ['lift'] }, ['altus'], true, false).propose().plan, [])
  assert.deepEqual(preview(draft, ['radahn'], false, false).propose().plan, [
    'siofraWell',
    'blaiddStudy',
    'pumpkin',
    'sellenLetter',
    'intel',
    'radahn',
  ])
})
