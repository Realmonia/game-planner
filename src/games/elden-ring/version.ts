export const packVersion = 'base-7' as const
// Target of the planning rules. A source can have an older or unknown evidence version.
export const gameVersion = {
  app: '1.17.2',
  regulation: '1.17.3',
  checked: '2026-12-25',
  source: 'https://en.bandainamcoent.eu/elden-ring/news/elden-ring-patch-notes-version-1172',
} as const

export const targetPatch = `${gameVersion.app}/${gameVersion.regulation}` as const
export const patchLabel = `App ${gameVersion.app} · Regulation ${gameVersion.regulation}`
