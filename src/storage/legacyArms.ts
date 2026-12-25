// Formats 1–4 and the single material track in v5. Keep the wire identifiers
// here. In a multi-weapon rack, ownership and grip are always evaluated per item.
import type { Session, Rack, Arm } from '../planning/arsenal.ts'
import type { Key } from '../games/elden-ring/progress.ts'
import { steps } from '../games/elden-ring/progress.ts'
import { isSomber } from '../games/elden-ring/equipment.ts'
import { newPrep, type Prep } from '../games/elden-ring/preparation.ts'
import { defaultCampaign } from '../games/elden-ring/campaign.ts'
import { tiers, defaultBuild } from '../games/elden-ring/build.ts'
export function materialTrack(old: Rack, r: Rack, current: Prep): Prep['weapon'] {
  const hasGlaive = Object.values(r.goals).some((row) => row.glaive != null)
  const weapon = hasGlaive
    ? 'glaive'
    : Object.values(old.goals).some((row) => row.glaive != null) &&
        Object.values(r.goals).some((row) => row.veil != null)
      ? 'veil'
      : current.weapon
  return weapon
}
export const bonusGoal = (r: Rack, id: string) =>
  r.charm === id && r.goals[id]?.sword != null ? 'charm' : undefined
export function upgradeRack(d: Session, catalog: Arm[]): Rack {
  const b = d.build,
    preset = b?.campaign
  const p = d.prep ?? { ...newPrep(), checks: [] }
  const side = preset?.side ?? 'none'
  const names = !b
    ? [p.weapon]
    : side === 'none'
      ? ['sword']
      : preset?.reserve
        ? ['sword', side]
        : [side, 'sword']
  const goals: Rack['goals'] = {}
  for (const c of d.prep?.checks ?? []) goals[c.boss] = { [p.weapon]: c.target }
  const checkpoint = preset?.boss ?? [...d.route].reverse().find((k) => steps[k].boss) ?? 'beast'
  if (b)
    goals[checkpoint] = {
      sword: b.target,
      ...(side === 'none' ? {} : { [side]: preset!.sideTarget }),
    }

  const r: Rack = {
    list: names.map((id) => catalog.find((x) => x.id === id)!),
    goals,
    stock: [...(isSomber(p.weapon) ? p.stock : (b ?? defaultBuild()).stock)],
    normal: [...(preset?.regular ?? (isSomber(p.weapon) ? Array(9).fill(0) : p.stock))],
    sources: b ? [...b.sources] : tiers.map((t) => (t.price == null ? 'field' : 'shop')),
    cash: 0,
    flask: preset ?? { ...defaultCampaign(), income: false },
    pins: {},
    next: 1,
    preference: {
      ...p,
      level: preset ? 55 : p.level,
      stats: preset?.stats ?? (b ? [16, 11, 38] : p.stats),
    },
    ...(preset?.charm ? { charm: checkpoint } : {}),
  }
  return r
}
