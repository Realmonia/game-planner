// Historical input shapes for regression tests. No runtime imports from this directory.
import { readFileSync } from 'node:fs'
import { readPlan, loadPlan } from '../../src/storage/plans.ts'
import { freshStart, snapshot } from '../../src/games/elden-ring/progress.ts'
import { start, check } from '../../src/planning/model.ts'
import { setup, configure, catalog } from '../../src/planning/arsenal.ts'
function seed(scene) {
  if (scene === 'fresh') return start('fresh')
  const name = { supply: 'glaive-checkpoints', run: 'altus-ranni-finale', gear: 'moonveil-morgott' }[
    scene
  ]
  const file = readPlan(readFileSync(new URL('./imports/' + name + '.json', import.meta.url), 'utf8'))
  return { ...loadPlan(file, freshStart), goals: file.goals }
}
export const preset = ['wolf', 'radahn', 'morgott', 'giant', 'maliketh', 'beast']
export function initial(scene) {
  if (scene !== 'many') return seed(scene)
  const d = {
    ...seed('supply'),
    base: snapshot(['right']),
    goals: [
      'altus',
      'charm',
      'sword',
      'right',
      'killed',
      'scheme',
      'intel',
      'nokron',
      'duo',
      'mend',
      'radahn',
      'wolf',
    ],
    route: [
      'killed',
      'cliff',
      'loretta',
      'joined',
      'hold',
      'blaidPotion',
      'discardPotion',
      'selShop',
      'potionCellar',
      'puppets',
      'scheme',
      'amber',
      'charm',
      'siofraWell',
      'blaiddStudy',
      'pumpkin',
      'sellenLetter',
      'intel',
      'radahn',
      'academyKey',
      'wolf',
      'queen',
      'nokron',
      'mimic',
      'knife',
      'delivered',
      'ranniPortal',
      'doll',
      'shadow',
      'ring',
      'lakeRot',
      'waterfall',
      'astel',
      'moon',
      'sword',
      'sentinel',
      'audience',
      'capital',
      'shade',
      'morgott',
      'rold',
      'giant',
      'forge',
      'duo',
    ],
  }
  if (check(d)) throw Error(check(d).message)
  return d
}
export function magicExample(d) {
  return {
    ...d,

    hero: {
      values: [55, 16, 18, 38, null, null, null, null, null],
      items: [
        { kind: '魔法', name: '辉石魔砾', at: 'start', needed: ['wolf'] },
        { kind: '法杖', name: '陨石杖', at: '>loretta', needed: ['wolf'] },
      ],
    },
  }
}

export function loadFixture(sheet, kind) {
  const d = setup(sheet)
  if (kind === 'magic') return configure(d, { goals: { ...d.rack.goals, wolf: { veil: 3 } } })
  const target = sheet.build.campaign.boss
  return configure(d, {
    list: ['veil', 'sword', 'glaive'].map((id) => catalog.find((w) => w.id === id)),
    goals: { ...d.rack.goals, [target]: { sword: sheet.build.target, veil: 5, glaive: 16 } },
  })
}
