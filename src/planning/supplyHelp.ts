import { resourceNote } from '../games/elden-ring/resources.ts'
import { presetItems, armId, itemsById } from '../games/elden-ring/equipment.ts'
import { engine } from '../games/elden-ring/progress.ts'
import { approach } from './approach.ts'
import { configure, encounters, place, rack, routeGates, type Session } from './arsenal.ts'
import { access } from './charmAccess.ts'
import { panelIndex, weaponStats, charmById } from './attributes.ts'
import { atFight, group } from './ledger.ts'
import { byId, label, type Key, type View } from './model.ts'
import { inspectPlan } from './plan.ts'
import { type Fight, record } from './readiness.ts'
import { breakdown, enemy } from './supplyReplay.ts'

export type SupplyOffer = {
  name: string
  weaponId?: string
  charm?: string
  detail: string
  timing?: string
  reason?: string
  action?: string
  next?: Session
  effect?: string
  resolved?: string[]
}

// Only propose changes which actually work in the frame immediately before this encounter.
export function supplyOffers(v: View, a: Fight) {
  const d: Session = v.d
  const before = atFight(v, a.id)
  const offers: SupplyOffer[] = []
  if (!before) return offers
  const r = rack(d)
  const state = v.history[d.route.indexOf(a.host)]
  const excluded = (d.prep ?? r.preference).excluded
  const worn = d.outfit?.by === a.id
  const manual = d.hero?.accessories?.[a.id] != null
  const goals = r.goals[a.id] ?? {}
  const planned = new Set<string>()

  function offer(
    name: string,
    detail: string,
    spec: {
      gate?: Key
      boss?: string
      charm?: string
      gear?: string
      weaponId?: string
      confirm?: string
      random?: boolean
    },
  ) {
    const { gate, boss, charm, gear, confirm, random, weaponId } = spec
    const result: SupplyOffer = { name, detail, charm, weaponId: spec.weaponId }
    offers.push(result)
    const block = (reason: string) => {
      result.reason = reason
    }
    const fights = boss ? encounters(boss).filter((id) => !before!.collected.has(id)) : []
    if (fights.includes(a.source?.id ?? a.id)) return block('本场或其后续战斗才会掉落，请更换本场装备。')
    const banned = fights.find((id) => excluded.includes(id))
    if (banned) return block('已排除' + enemy[banned] + '，可恢复该战斗或换装。')
    if (fights.length && d.avoid) return block('已限制额外战斗，请调整目标偏好或换装。')
    const night = fights.find((id) => byId.get(id)?.night)
    if (night && !(d.prep ?? r.preference).night) return block('需先在取材偏好允许夜战。')
    const gates = [
      ...new Set([
        ...(gate ? [gate] : []),
        ...fights.flatMap((id) => (Object.hasOwn(state, id) && gear ? [id as Key] : routeGates(id))),
      ]),
    ]
    const missing = gates.find((k) => engine.value(state, k) !== true)
    const extra = missing ? approach(d, a.host, gates) : undefined
    if (missing && !extra)
      return block(
        (d.excluded?.includes(missing) ? '已排除前置 · ' : '本场前无法完成 · ') +
          label(missing) +
          '。请调整顺序或换装。',
      )
    let next: Session = extra?.next ?? d
    if (extra) {
      const { pins: prior, goals: scheduled } = rack(next)
      const pins = { ...prior },
        goals = { ...scheduled }
      for (const key of extra.path) {
        delete pins[key]
        if (goals['site/' + key]) {
          goals[key] = { ...goals['site/' + key], ...goals[key] }
          delete goals['site/' + key]
        }
      }
      next = configure(next, { pins, goals })
    }
    const chain = [
      ...(extra?.path.map(label) ?? []),
      ...fights
        .filter((id) => !extra?.path.includes(id as Key))
        .map((id) => enemy[id])
        .filter((name) => !detail.includes(name)),
    ]
    for (const id of fights) if (!next.route.includes(id as Key)) next = place(next, id, a.host)
    // The main fight is a scheduling window. Its side encounters each have a
    // separate deadline, and new pins would normally be appended to that window.
    if (fights.length && a.source) {
      const current = group(v, a.host)
      const order = current
        ? breakdown(current)
            .rows.map((row) => row.id)
            .filter((id) => !fights.includes(id))
        : []
      const index = order.indexOf(a.source.id)
      if (index < 0) return block('请先把本场战斗加入路线。')
      order.splice(index, 0, ...fights.filter((id) => !next.route.includes(id as Key)))
      // Keep the same order for manual fights if later edits invalidate the
      // complete (manual + automatic) replay order.
      const pins = { ...rack(next).pins }
      for (const id of order) {
        if (pins[id] !== a.host) continue
        delete pins[id]
        pins[id] = a.host
      }
      next = {
        ...next,
        rack: { ...rack(next), pins },
        support: { ...next.support, orders: { ...next.support?.orders, [a.host]: order } },
      }
    }
    if (confirm && weaponId && before!.weapons[weaponId]?.pickup) {
      next = configure(next, {
        list: rack(next).list.map((w) => (w.id === weaponId ? { ...w, confirmed: true } : w)),
      })
    } else if (confirm && next.outfit) {
      next = {
        ...next,
        outfit: { ...next.outfit, confirmed: [...new Set([...(next.outfit.confirmed ?? []), confirm])] },
      }
    }
    let after = atFight(inspectPlan(next), a.id)
    if (charm && after?.blocks[charm] && d.hero?.obtained?.[charm] !== '<' + a.id) {
      // An earlier failed pickup stays failed even if its prerequisites are met later.
      const at = '<' + a.id
      result.timing = '原取得时点不可用，将改为' + a.name + '前取得。'
      next = record(next, { obtained: { ...d.hero?.obtained, [charm]: at } })
      after = atFight(inspectPlan(next), a.id)
    }
    const missingItem = gear && after?.outfit?.entries.find((e) => e.item.id === gear)?.missing
    if (
      !after ||
      missingItem ||
      (gear && weaponId && after.weapons[weaponId]?.pickup?.missing) ||
      (charm && after.blocks[charm]) ||
      !fights.every((id) => after.collected.has(id))
    )
      return block('当前顺序无法在进场前拿到。请将前置战提前，或调整本场装备。')
    if (charm && before!.kit.ids.indexOf(charm) >= before!.limit)
      return block('本场护符槽不足，请先调整佩戴顺序或取得护符皮袋。')
    if (boss && fights.includes(boss)) {
      const gatesText = gates
        .map((k) => {
          const i = d.route.indexOf(k)
          return i < 0 ? label(k) : '第 ' + (i + 1) + ' 步' + label(k)
        })
        .join('、')
      const placed = !!r.pins[boss] || v.supply?.used.has(boss)
      result.timing =
        (missing
          ? '需先补齐或提前' + gates.map(label).join('、')
          : gatesText
            ? gatesText + '已满足'
            : '当前进度可达') +
        '。' +
        enemy[boss] +
        (placed ? '排在' + a.name + '之后' : '未安排') +
        '，可排在' +
        a.name +
        '前。'
    }
    if (chain.length) result.detail = chain.join(' → ') + ' → ' + detail
    result.next = next
    result.resolved = Object.keys(goals).flatMap((id) =>
      (before!.weapons[id]?.issues ?? []).filter((s) => !after.weapons[id]?.issues.includes(s)),
    )
    result.action = confirm
      ? (random ? '确认已刷到' : '确认满足条件并安排') + name
      : '安排' + name + '到' + (a.source ? a.name : '本场') + '前'
    const effects = panelIndex.flatMap((idx, i) => {
      const was = before!.values[idx],
        now = after.values[idx]
      return was != null &&
        now != null &&
        was !== now &&
        Object.keys(goals).some((key) =>
          before!.weapons[key]?.issues.some((s) => s.startsWith(weaponStats[i])),
        )
        ? [weaponStats[i] + ' ' + was + ' → ' + now]
        : []
    })
    if (gear) {
      const id = armId(gear)
      const equipped = after.weapons[id]
      if (goals[id] != null && equipped?.owned && !before!.weapons[id]?.owned)
        effects.push(equipped.gap ? '取得后还缺' + equipped.gap.name : '预计强化 +' + equipped.actual)
    }
    result.effect = effects.join(' · ')
  }

  for (const id of before.kit.ids) {
    const rule = access[id]
    if (!before.blocks[id] || !rule) continue
    const name = charmById.get(id)!.name
    offer(name, rule.path, { gate: rule.gate, boss: rule.battle, charm: id })
    planned.add(name)
  }
  const extra = Object.values(before.weapons).flatMap((w) => (w.pickup ? [w.pickup] : []))
  for (const entry of [...(before.outfit?.entries ?? []), ...extra]) {
    const { item, source, missing } = entry
    const weaponId = armId(item.id)
    const used = goals[weaponId] != null
    if (!missing || ((!worn || 'weaponId' in entry) && !used) || (manual && item.kind === 'charm'))
      continue
    planned.add(item.name)
    if (!source) {
      offers.push({ name: item.name, weaponId, detail: '全部来源已排除，请在周目目标恢复来源。' })
      continue
    }
    const confirm =
      (source.conditional || source.random) &&
      !('confirmed' in entry ? entry.confirmed : d.outfit?.confirmed?.includes(source.id))
        ? source.id
        : undefined
    const reason = !confirm
      ? ''
      : source.random
        ? ' · 仅在实际刷到后确认。'
        : resourceNote(source)
          ? ' · 请为本次获取单独备好' + resourceNote(source) + '，核对其他用途后确认。'
          : ' · 请核对额外条件后确认。'
    offer(item.name, source.note + reason, {
      gate: source.gate,
      boss: source.boss,
      gear: item.id,
      weaponId,
      confirm,
      random: source.random,
    })
  }
  for (const id of Object.keys(goals)) {
    if (before.weapons[id]?.owned) continue
    const weapon = r.list.find((w) => w.id === id)
    if (!weapon || planned.has(weapon.name)) continue
    const source = presetItems.get(id)?.paths[0]
    if (source?.gate || source?.boss)
      offer(weapon.name, source.note, { gate: source.gate, boss: source.boss, weaponId: id })
    else if (id.startsWith('gear-') && itemsById.has(id.slice(5)))
      offers.push({
        name: weapon.name,
        weaponId: id,
        detail: '已从目标配装移除。请重新选入，或取消本场的武器下限。',
      })
  }
  return offers
}
