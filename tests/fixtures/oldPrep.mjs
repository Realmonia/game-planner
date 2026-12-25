import { newPrep } from '../../src/games/elden-ring/preparation.ts'
// Checkpoints from the old single-weapon format, used only for its regression suite.
export function oldPrep(weapon = 'glaive') {
  return {
    ...newPrep(weapon),
    checks:
      weapon === 'veil'
        ? [{ boss: 'loretta', target: 4 }]
        : [
            { boss: 'radahn', target: 16 },
            { boss: 'wolf', target: 20 },
          ],
  }
}
