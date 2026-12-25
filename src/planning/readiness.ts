import type { Kit } from './attributes.ts'
import { isBattle, type Key, type Sheet, type View } from './model.ts'
import { title } from './plan.ts'
import { breakdown, enemy, type Encounter } from './supplyReplay.ts'
import {
  rack,
  assign,
  limit,
  setPanel,
  usesBothHands,
  somber,
  type Session as PlanSheet,
} from './arsenal.ts'
import { atFight, group } from './ledger.ts'
export const fields = ['等级', '力气', '灵巧', '智力', '生命力', '集中力', '耐力', '信仰', '感应']
export type PanelValues = (number | null)[]
export type Possession = {
  kind: '魔法' | '祷告' | '法杖' | '圣印记'
  name: string
  at: string
  needed: string[]
}
export type Profile = {
  values?: PanelValues
  goals?: Record<string, PanelValues> // Legacy minima are never treated as measured values.
  panels?: Record<string, PanelValues>
  accessories?: Record<string, Kit>
  obtained?: Record<string, string>
  items?: Possession[]
}
type Session = Sheet & { hero?: Profile }
export const hero = (d: Session) => d.hero ?? {}
export const record = (d: Session, patch: Profile): Session => ({ ...d, hero: { ...d.hero, ...patch } })
export function origin(d: Session): PanelValues {
  const manual = d.hero?.values
  const p = d.prep ?? rack(d).preference
  return [p.level, ...p.stats, ...(manual?.slice(4) ?? Array(5).fill(null))]
}
export function setOrigin(d: Session, values: PanelValues) {
  return record(setPanel(d, values[0]!, values.slice(1, 4) as number[]), { values })
}
// Player-defined dates and panel values for the interactive comparison, not game prerequisites.
export function magicExample(d: Sheet): Session {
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
export type Fight = { id: string; host: Key; name: string; source?: Encounter }
export const fight = (k: Key, f?: Encounter): Fight =>
  f
    ? { id: 'site/' + f.id, name: enemy[f.id] ?? f.id, host: k, source: f }
    : { id: k, name: title(k), host: k }
export function line(v: View): Fight[] {
  return v.d.route.filter(isBattle).flatMap((k) => {
    const s = group(v, k)
    return [...(s ? breakdown(s).rows.map((f) => fight(k, f)) : []), fight(k)]
  })
}
// A supply encounter has its own entry boundary even when several fights share a host.
export function pickupWindow(v: View, deadline: string) {
  const order = line(v)
  const end = order.findIndex((f) => f.id === deadline)
  const choices = order.slice(0, end + 1)
  const dates = new Set([
    'start',
    '',
    ...choices.flatMap((f) => (f.id === deadline ? ['<' + f.id] : ['<' + f.id, '>' + f.id])),
  ])
  return { choices, dates, defaultAt: end >= 0 ? '<' + deadline : '' }
}
function position(item: Possession, here: number, order: Fight[]) {
  if (item.at === 'start') return { owned: true, when: '起点持有' }
  if (!item.at) return { owned: false, when: '取得时间未定' }
  const id = item.at.slice(1)
  const at = order.findIndex((x) => x.id === id)
  if (at < 0) return { owned: false, when: '取得所依赖的战斗已移出' }
  const after = item.at.startsWith('>')
  return {
    owned: here >= 0 && (at < here || (at === here && !after)),
    when: order[at].name + (after ? '后' : '前') + '取得',
  }
}
export function person(v: View, a: Fight, order = line(v)) {
  const { d, supply } = v
  const start = origin(d)
  const stage = supply?.report.get(a.host)
  const frame = atFight(v, a.id)
  const cfg = hero(d)
  const panel = cfg.panels?.[a.id] ?? fields.map(() => null)
  const values = frame?.values ?? panel.map((n, i) => n ?? start[i])
  const gaps = frame?.unavailable ?? []
  const here = order.findIndex((x) => x.id === a.id)
  const items = (cfg.items ?? [])
    .filter((x) => x.kind === '魔法' || x.kind === '祷告')
    .map((x) => ({
      ...x,
      ...position(x, here, order),
      required: x.needed.includes(a.id),
    }))
  const missing = items.filter((x) => x.required && !x.owned)
  const catalysts = rack(d).list.filter((w) => w.catalyst)
  const missingTools = (['法杖', '圣印记'] as const).filter((kind) => {
    const spell = kind === '法杖' ? '魔法' : '祷告'
    return (
      !!frame &&
      items.some((x) => x.kind === spell && x.required) &&
      !catalysts.some((w) => w.catalyst === kind && frame.weapons[w.id].owned)
    )
  })
  return {
    start,
    values,
    panel,
    items,
    missing,
    missingTools,
    gaps,
    base: frame?.base ?? values,
    frame,
    stage,
    scheduled: !!frame,
  }
}

// Each module supplies the same single-weapon contract. No renderer depends on a preset.
export type Weapon = {
  id: string
  name: string
  max: number
  target: number
  chosen: boolean
  suggestion: number
  actual?: number
  owned: boolean
  issues: string[]
  hint: string
  change: (n: number) => Sheet
  clearable: boolean
}
export function modules(v: View, a: Fight): Weapon[] {
  const d = v.d,
    r = rack(d),
    frame = atFight(v, a.id)
  return r.list
    .filter((w) => !w.fixed)
    .map((w) => {
      const n = r.goals[a.id]?.[w.id]
      const entry = frame?.weapons[w.id]
      const suggestion = Math.max(
        entry?.actual ?? 0,
        w.id === 'glaive' && !a.source ? (a.id === 'wolf' ? 20 : a.id === 'radahn' ? 16 : 1) : 1,
      )
      const issues = entry?.issues ?? []
      const both = usesBothHands(w, d.prep ?? r.preference)
      const hint = !entry
        ? '排入草稿后计算实得'
        : !entry.owned
          ? '尚未取得'
          : w.custom && !w.minimum
            ? '手填武器 · 未核对持握'
            : w.id === 'glaive'
              ? (frame!.heavy ? '厚重 · ' : '') +
                (entry.issues.some((i) => i.includes('力气缺') || i.includes('灵巧缺'))
                  ? '持握属性不足'
                  : both
                    ? '可双手持握'
                    : '可单手持握')
              : somber(w)
                ? both
                  ? '失色石 · 双手'
                  : '失色石 · 单手'
                : both
                  ? '普通石 · 双手'
                  : '普通石 · 单手'
      return {
        id: w.id,
        name: w.name,
        max: limit(w),
        owned: !!entry?.owned,
        actual: entry?.actual,
        chosen: n != null,
        target: n ?? 0,
        suggestion,
        issues,
        hint,
        clearable: true,
        change: (value: number) => assign(d, a.id, w.id, value),
      }
    })
}
export function assessment(v: View, a: Fight, order = line(v)) {
  const sheet = person(v, a, order),
    slots = modules(v, a)
  const d: PlanSheet = v.d
  const planned =
    d.outfit?.by === a.id ||
    slots.some((x) => x.chosen) ||
    sheet.panel.some(Boolean) ||
    !!sheet.frame?.kit.ids.length ||
    sheet.items.some((x) => x.required)
  const issues = [
    ...slots.flatMap((w) => w.issues),
    ...sheet.gaps,
    ...sheet.missing.map((x) => '缺' + x.name),
    ...sheet.missingTools.map((kind) => '缺' + kind),
  ]
  const required = slots.filter((w) => w.chosen)
  const status = required.length
    ? required
        .map(
          (x) =>
            (slots.length > 1 ? x.name.replace('黑夜骑兵', '').replace('名刀', '') + ' ' : '') +
            (x.owned ? '+' + x.actual : '未得'),
        )
        .join(' / ')
    : planned
      ? '人物与物品'
      : slots
          .filter((w) => w.owned)
          .map((w) => w.name + ' +' + w.actual)
          .join(' / ')
  return { ...a, planned, issues, status, slots, sheet }
}
export function results(v: View) {
  const order = line(v)
  return order.map((a) => assessment(v, a, order))
}
