import { engine, rules, keys, type Key, type RecordState } from './progress.ts'

export const flames = {
  unknown: '尚未核对',
  none: '没有继承癫火',
  before: '大锅前继承',
  after: '大锅后继承',
  cured: '已在龙王场地用针解除',
}
export const mending = {
  order: ['律法时代', '完美律法的修复卢恩', '金面具与柯林'],
  dusk: ['潜藏者时代', '死王子的修复卢恩', '菲雅'],
  curse: ['绝望赐福', '忌讳诅咒的修复卢恩', '食粪者'],
} as const
export const runeKeys = Object.keys(mending) as (keyof typeof mending)[]
export type EndingInput = { flame: keyof typeof flames; runes: (keyof typeof mending)[] }
export const unconfirmed: EndingInput = { flame: 'unknown', runes: [] }
export const references = [
  ['六种结局与修复卢恩', 'https://www.pcgamer.com/best-elden-ring-ending-good-secret/'],
  ['群星与癫火互斥', 'https://www.gamesradar.com/elden-ring-endings/'],
  ['解除癫火与梅琳娜', 'https://www.gamesradar.com/elden-ring-millicent-questline-miquellas-needle/'],
] as const

// Evaluate the prefix at the moment of choice. Later pickups cannot unlock an earlier ending.
export function endingChoices(base: RecordState, route: readonly Key[], input = unconfirmed) {
  const at = route.findIndex((k) => rules[k].terminal)
  const state = (at < 0 ? route : route.slice(0, at)).reduce(engine.apply, base)
  const confirmed = { order: state.runeOrder, dusk: state.runeDusk, curse: state.runeCurse }
  const chosen = at >= 0 ? route[at] : undefined
  const actual = state.cure
    ? 'cured'
    : state.frenzy
      ? route.indexOf('forge') >= 0 && route.indexOf('frenzy') > route.indexOf('forge')
        ? 'after'
        : 'before'
      : input.flame
  input = { flame: actual, runes: runeKeys.filter((k) => confirmed[k] || input.runes.includes(k)) }
  const locked = input.flame === 'before' || input.flame === 'after'
  const check = (title: string, detail: string, extra?: string, fire = false) => {
    let reason = ''
    if (keys.some((k) => rules[k].terminal && base[k] === true)) reason = '起点已选择结局'
    else if (input.flame === 'unknown') reason = '待确认癫火状态'
    else if (locked && !fire) reason = '癫火锁定'
    else if (fire && !locked) reason = input.flame === 'cured' ? '癫火已解除' : '尚未继承癫火'
    else if (engine.value(state, 'beast') !== true) reason = '需击败艾尔登之兽'
    else if (extra) reason = extra
    return { title, detail, reason, available: !reason }
  }
  const options = [
    check('衰颓时代', '触碰玛莉卡，直接修复法环。'),
    ...runeKeys.map((k) => {
      const [name, item, npc] = mending[k]
      return check(
        name,
        npc + ' · 选择' + item + '。',
        input.runes.includes(k) ? undefined : '待确认修复卢恩',
      )
    }),
    check(
      '群星时代',
      '完成菈妮誓约后，在最终战场使用蓝色召唤记号。',
      state.sword === true ? undefined : '待确认已为菈妮戴戒指',
    ),
    check('癫火之王', '保留癫火，触碰玛莉卡。', undefined, true),
  ]
  const conflict = !!chosen && locked !== (chosen === 'endFlame')
  return {
    options,
    locked,
    conflict,
    at,
    forge:
      input.flame === 'before'
        ? '在大锅前继承会令梅琳娜离开，需自行点火。'
        : input.flame === 'after'
          ? '先由梅琳娜点火，之后继承仍会锁定结局。'
          : input.flame === 'cured'
            ? '解除结局锁定不会让离开的梅琳娜回来。'
            : '',
  }
}
