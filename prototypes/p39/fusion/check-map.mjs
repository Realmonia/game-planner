import { siteParents } from '../../../src/planning/arsenal.ts'
import { sites } from '../../../src/games/elden-ring/sources.ts'
import { fieldBattles } from '../../../src/games/elden-ring/field.ts'
import assert from 'node:assert/strict'

const geometry = () => {
  const box = document.querySelector('.paper').getBoundingClientRect()
  const height = document.querySelector('.paper .links').viewBox.baseVal.height
  const regions = Array.from(document.querySelectorAll('.regionCaption'), (el) => el.innerText)
  const nodes = Array.from(document.querySelectorAll('.paper .orb'), (el) => {
    const r = el.getBoundingClientRect()
    return {
      id: el.dataset.node || el.dataset.site,
      x: ((r.x - box.x) / box.width) * 1190,
      y: ((r.y - box.y) / box.height) * height,
    }
  })
  const faults = new Set()
  for (const a of nodes) {
    if (a.x < -0.1 || a.y < -0.1 || a.x + 146 > 1190.1 || a.y + 56 > height + 0.1)
      faults.add(a.id + ' outside')
    for (const b of nodes)
      if (a !== b && Math.abs(a.x - b.x) < 152 && Math.abs(a.y - b.y) < 62)
        faults.add(a.id + ' overlaps ' + b.id)
  }
  const gates = []
  for (const path of document.querySelectorAll('path[data-edge]')) {
    const name = path.dataset.edge
    if (path.dataset.gate) gates.push(name)
    const len = path.getTotalLength()
    for (let t = 1; t < len; t += 2) {
      const pt = path.getPointAtLength(t)
      for (const a of nodes)
        if (pt.x > a.x + 1 && pt.x < a.x + 145 && pt.y > a.y + 1 && pt.y < a.y + 55)
          faults.add(name + ' crosses ' + a.id)
    }
  }
  return { faults: [...faults], regions, gates: gates.sort(), count: nodes.length }
}

export async function checkMap(page) {
  const got = await page.evaluate(geometry)
  assert.deepEqual(got.faults, [])
  assert.equal(got.count, 53 + (process.argv.includes('--production') ? fieldBattles.length : 0))
  const live = process.argv.includes('--production')
  assert.deepEqual(
    got.regions,
    live ? ['宁姆格福', '符节与断崖', '盖利德与龙墓'] : ['宁姆格福', '龙墓与盖利德', '湖之利耶尼亚'],
  )
  assert.deepEqual(
    got.gates,
    live
      ? sites
          .filter((s) => s.boss)
          .flatMap((s) => siteParents(s.id).map((p) => p + '-' + s.id))
          .sort()
      : ['altus-altus-beast', 'altus-dynasty', 'mimic-roots', 'radahn-dynasty'],
  )
  assert.equal(await page.locator('.sideCaption').count(), 0)
}
export async function checkLinks({ page, press, aside, close, snap, mobile, open }) {
  const production = process.argv.includes('--production')
  const site = (id) => page.locator('[data-site="' + id + '"] .mainNode')
  const fight = (id) => page.locator('[data-node="' + id + '"] .mainNode')
  if (!mobile) {
    await fight('radahn').hover()
    assert.equal(await page.locator('.siteNode.associated').count(), production ? 3 : 4)
    assert.match(
      await site(production ? 'bell1' : 'greyoll').innerText(),
      production ? /碎星前 · 3\/3/ : /碎星前 · 4\/4/,
    )
    await snap('linked')
    await page.mouse.move(5, 5)
  }
  await press(fight('wolf'))
  assert.equal(await page.locator('.siteNode.associated').count(), 2)
  assert.match(await site('altus-beast').innerText(), /红狼前 · [12]\/2/)
  await close()
  await press(site(production ? 'bellum' : 'greyoll'))
  assert.match(await aside.innerText(), production ? /黑夜骑兵/ : /桂奥尔/)
  assert.equal(await aside.getByText('路线前置', { exact: false }).count(), 0)
  assert.equal(await page.locator('[data-node=radahn].associated').count(), 1)
  await close()
  await press(site('dynasty'))
  assert.match(
    await aside.innerText(),
    production ? /路线前置 · 大卢恩任选 1 枚/ : /路线前置 · .*拉塔恩/,
  )
  assert.match(await aside.innerText(), /路线前置 · 亚坛高原/)
  const box = await site('dynasty').boundingBox()
  const panel = await aside.boundingBox()
  assert.ok(mobile ? box.y >= 50 && box.y + box.height <= panel.y : box.x + box.width <= panel.x)
  await snap('gates')
  await close()
  await open('fresh')
  await checkMap(page)
  await press(site('altus-beast'))
  assert.match(await aside.innerText(), /先排入亚坛高原/)
  await close()
  await press(site('bridge'))
  assert.match(await aside.innerText(), /龙墓 · 可独立安排 · 需夜间/)
  await close()
  await open('many')
}
