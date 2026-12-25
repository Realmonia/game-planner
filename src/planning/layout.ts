import { byId, keys, type Key } from './model.ts'
import { positions as original } from './positions.ts'

// Geography only. Combat and quest prerequisites come from the rules, never from
// row order. Keep independent fights beside their region and branches by their gates.
const rows = [
  'agheel nerijus left right veil caelid-night ekzykes',
  'henricus warmaster lift killed oneil caelid-cat anastasia-church',
  'limgrave-night iron troll cliff caelid-avatar minor-cat sellia-beast',
  'fringefolk godrick storm-spirit storm-cat dragon-avatar greyoll bridge',
  'murkwater death-cat alberich weep-night great-jar greyll isolated',
  'impaler tombsward morne weep-avatar morne-tunnel weep-zamor ancestor',
  'road-cat west-avatar edgar smarag academyKey ravenmount river-dragon',
  'ensha lake-night bell1 loretta wolf academy-cat nok-dragon',
  'vyke bellum vows joined queen black-cat black-assassin',
  'east-avatar amber altus scheme intel aid-sellen aid-jerren',
  'altus-beast altus-tunnel grace charm festival istvan tragoth',
  'altus-night old-altus wormface lansseax radahn rileigh radahn-cat',
  'auriza-knights auriza-cat eleonora dynasty nokron mimic regal',
  'sainted hermit white-mask varre knife roots root-avatar',
  'onyx outer-spirit blood-lord doll delivered champions lichdragon',
  'gelmir-wolf magma rot-spirit lakeRot shadow ring dominula',
  'gelmir-spirit anastasia-shack rot-dragon astel moon sword adula',
  'noble ghiza sentinel capital shade bolt vargram',
  'rykard omen capital-spirit dung-eater morgott forbidden-night leyndell-cat',
  'juno giant-cat borealis okina rold peak-avatar -',
  'snow-cat yelough snow-night niall giant - -',
  'sanguine snow-avatar anastasia-snow tree-knight forge - -',
  'aid-millicent duel-millicent halig-spirit malenia duo placidusax bernahl',
  '- mend beast loux gideon maliketh -',
]
export const center = (row: number) => 72 + row * 86
const extra = keys.filter((k) => !rows.some((line) => line.split(' ').includes(k)))
for (let i = 0; i < extra.length; i += 7) rows.push(extra.slice(i, i + 7).join(' '))
const cells = new Map<string, [number, number]>()
rows.forEach((line, row) =>
  line.split(' ').forEach((id, col) => {
    if (id === '-') return
    if (cells.has(id) || col >= 7) throw Error('重复或越界节点 ' + id)
    cells.set(id, [90 + col * 166, row])
  }),
)
export const positions = Object.fromEntries(
  keys.map((k) => [k, [...cells.get(k)!, original[k][2]]]),
) as Record<Key, [number, number, string]>
export const regions = [
  { name: '宁姆格福', from: 17, to: 329 },
  { name: '符节与断崖', from: 349, to: 661 },
  { name: '盖利德与龙墓', from: 681, to: 1159 },
]
export const boardHeight = 72 + 86 * rows.length
export const point = (id: string): [number, number] => {
  const [x, row] = cells.get(id)!
  return [x, center(row)]
}
const hints: Record<string, string> = { iron: '铁砥石刀', bellum: '剑刃戟', roots: '深根底层 · 可选' }
export function rewardHint(id: string) {
  const site = byId.get(id)!
  const reward =
    hints[id] ??
    site.rewards?.[0] ??
    (site.tier
      ? '锻造石 [' + site.tier + '] ×' + site.qty
      : site.trade
        ? '矿工铃珠 [' + site.trade + ']'
        : site.region)
  return (
    (site.night ? '夜间 · ' : site.kind === '入侵' || site.kind === '红符' ? site.kind + ' · ' : '') +
    reward
  )
}

// Route long links through the gutters between 146 × 56 cards. Adjacent
// cards connect directly, regardless of which way the route is travelling.
export function link(from: string, to: Key | { id: string }) {
  const [x, y] = point(from)
  const [u, v] = point(typeof to === 'string' ? to : to.id)
  const dx = Math.sign(u - x)
  if (y === v && Math.abs(u - x) === 166) return `M${x + 73 * dx} ${y} H${u - 80 * dx}`
  const dy = Math.sign(v - y) || 1
  if (x === u && Math.abs(y - v) === 86) return `M${x} ${y + 28 * dy} V${v - 35 * dy}`
  // Spread independent sources across the same gutter, with a shared trunk
  // for a single prerequisite that unlocks several fights at once.
  const column = (x - 90) / 166
  const offset = (column - 3) * 1.5
  const start = y + 43 * dy + offset
  const end = y === v ? start : v - 43 * dy + offset
  const lane = x + 83 * (dx || 1) + ((((y - 72) / 86) % 5) - 2) * 2.5
  const via = start === end ? '' : ` H${lane} V${end}`
  return `M${x} ${y + 28 * dy} V${start}${via} H${u} V${v - (v === y ? -1 : dy) * 35}`
}
