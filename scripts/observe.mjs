import { mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { reference } from '../docs/p3/checks.mjs'
import { sites } from '../src/games/elden-ring/sources.ts'
import { stops, pickupName } from '../src/games/elden-ring/campaign.ts'
import { charms } from '../src/planning/attributes.ts'

const refs = reference()
const choices = [
  ...sites
    .filter((s) => s.qty)
    .map((s) => [
      'site.' + s.id + '.count',
      s.region + ' · ' + s.name + ' · ' + (s.somber ? '失色' : '普通') + '石 [' + s.tier + ']',
    ]),
  ...sites
    .filter((s) => s.somberDrop)
    .map((s) => [
      'site.' + s.id + '.somber' + s.somberDrop,
      s.name + ' · 失色石 [' + s.somberDrop + ']',
    ]),
  ...stops.map((s) => ['site.' + s.id + '.' + s.kind, s.place + ' · ' + pickupName(s).split(' ×')[0]]),
  ...charms.map((t) => ['talisman.' + t.id + '.bonus', t.name + ' · 单项面板加成']),
]
const data = choices.map(([key, name]) => {
  if (!Number.isInteger(refs[key])) throw Error(key)
  return { key, name, expected: refs[key] }
})
const html = readFileSync(new URL('../docs/p3/observe.html', import.meta.url), 'utf8')
mkdirSync('dist', { recursive: true })
writeFileSync(
  'dist/observe.html',
  html.replace(
    '>[]</script>',
    () => '>' + JSON.stringify(data).replaceAll('<', '\\u003c') + '</script>',
  ),
)
