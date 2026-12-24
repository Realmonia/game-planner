// This review artifact uses the local data pack. It never loads a player's plan.
import { readFileSync, writeFileSync } from 'node:fs'
import assert from 'node:assert/strict'
import { engine, steps, freshStart } from '../../src/games/elden-ring/progress.ts'
import { atlas } from '../../src/games/elden-ring/world.ts'
import { tiers } from '../../src/games/elden-ring/build.ts'
import { veilFees } from '../../src/games/elden-ring/campaign.ts'
import { trial, initialEarly } from '../../src/games/elden-ring/early.ts'
const data = { routes: {}, price: [], budget: initialEarly.runes }
for (const charm of [false, true])
  for (const cliff of [false, true]) {
    const goals = ['veil', ...(charm ? ['charm'] : []), 'sword', 'mend']
    const seq = engine.solve(freshStart, goals, new Set([cliff ? 'lift' : 'killed']), ['grace'])
    assert.ok(seq)
    let state = freshStart
    const frames = [state]
    const actions = seq.map((k) => {
      assert.equal(engine.gate(state, k), true)
      state = engine.apply(state, k)
      frames.push(state)
      const s = steps[k]
      return [k, s.name, atlas[s.place].name, s.boss]
    })
    for (const k of goals) assert.equal(engine.value(state, k), true)
    const gates = [
      ['altus', '抵达亚坛高原', cliff ? ['cliff'] : ['lift']],
      ['nokron', '进入诺克隆恩', ['radahn']],
      ['moon', '登上月光祭坛', ['ring', 'astel']],
      ['city', '进入王城', ['sentinel', 'queen', 'radahn']],
    ].map(([place, label, needs]) => {
      const key = place === 'city' ? 'capital' : place
      const when = frames.findIndex((s) =>
        place === 'altus' ? engine.value(s, key) === true : engine.gate(s, key) === true,
      )
      assert.ok(when >= 0)
      assert.equal(when, Math.max(...needs.map((k) => seq.indexOf(k) + 1)))
      return { region: atlas[place].name, label, when, needs }
    })
    data.routes[Number(charm) * 2 + Number(cliff)] = {
      actions,
      gates,
      bosses: actions.filter((a) => a[3]).length,
    }
  }
for (let n = 1; n <= 4; n++)
  data.price.push(tiers.slice(0, n).reduce((s, t, i) => s + t.price + veilFees[i], 0))
data.road = trial(initialEarly, 'road').cost
assert.equal(data.price[3], trial(initialEarly, 'shop').cost)
const file = (name) => new URL(name, import.meta.url)
const read = (name) => readFileSync(file(name), 'utf8')
const page = `<!doctype html>
<html lang="zh-CN"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>Game Planner · 三种规划方式</title>
<style>${read('ui.css')}</style>
<body><main id="app"></main><script>
const sample = ${JSON.stringify(data).replaceAll('<', '\\u003c')};
${read('ui.js')}
</script></body></html>`
writeFileSync(file('index.html'), page)
console.log('Verified 4 draft routes and the +4 material examples. Wrote', page.length, 'characters.')
