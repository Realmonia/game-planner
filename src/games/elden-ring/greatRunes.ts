// Great Runes obtainable before Leyndell on the base-game, ordinary route.
export const runeSources: ('godrick' | 'queen' | 'radahn' | 'rykard' | 'blood-lord')[] = [
  'godrick',
  'queen',
  'radahn',
  'rykard',
  'blood-lord',
]
export const runeGate = 'capital' as const
export const requiredRunes = 2
export const isRuneEdge = (from: string, to: string) =>
  to === runeGate && runeSources.some((id) => id === from)

export function capitalRunes(items: readonly { id: string }[]) {
  const order = items.map((t) => t.id)
  const city = order.indexOf(runeGate)
  const status = (id: string) => {
    const i = order.indexOf(id)
    if (i < 0) return 'absent'
    if (city < 0) return 'pending'
    return i < city ? 'before' : 'late'
  }
  const eligible = runeSources.filter((id) => status(id) === 'before')
  return { eligible, status, scheduled: city >= 0 }
}
