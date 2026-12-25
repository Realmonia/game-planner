import assert from 'node:assert/strict'
import { chromium } from 'playwright-core'
import { mkdir } from 'node:fs/promises'
import { connections, layers, planeOf } from '../src/journey/geography.ts'
import { place } from '../src/planning/arsenal.ts'
import { blank, nodes, by, project, prepared } from '../src/journey/model.ts'
import { derive, emptyIntent } from '../src/journey/goals.ts'

const { plan } = derive(blank(), { ...emptyIntent(), targets: [{ mode: 'must', key: 'mend' }] }, [])
const out = '.test-output/encounters/'
await mkdir(out, { recursive: true })
const browser = await chromium.launch({ channel: process.env.TEST_CHANNEL || 'chrome', headless: true })
const page = await browser.newPage({ offline: true, viewport: { width: 1680, height: 960 } })
page.setDefaultTimeout(4000)
const errors = []
page.on('pageerror', (e) => errors.push(e.message))
const card = (id) => page.locator('[data-node="' + id + '"]')
const pins = () =>
  page.evaluate(() => JSON.parse(localStorage.getItem('gp.journey.1')).plan.workspace.rack.pins)
const search = async (name) => {
  await page.getByLabel('查找节点').fill(name)
  await page.getByLabel('查找节点').press('Enter')
}
const undo = () => page.getByRole('button', { name: '撤销', exact: true }).click()
const shot = (name) => page.screenshot({ path: out + name + '.png' })
try {
  await page.goto(new URL('../dist/index.html', import.meta.url).href)
  await page.evaluate(
    (plan) =>
      localStorage.setItem(
        'gp.journey.1',
        JSON.stringify({ plan, page: 'plan', selected: 'giant', anchor: 'giant' }),
      ),
    plan,
  )
  await page.reload()
  await card('giant').waitFor()
  const button = (name) => page.getByRole('button', { name, exact: true })
  const library = page.getByLabel('搜索本场武器')
  await button('添加武器').click()
  await library.fill('Rivers of Blood')
  await button('添加尸山血海').waitFor()
  await shot('armLibrary')
  await button('添加尸山血海').click()
  const route = page.getByRole('group', { name: '尸山血海获取路线' })
  assert.match(await route.innerText(), /血指老翁/)
  await route.getByRole('button', { name: /安排尸山血海/ }).click()
  assert.equal((await pins()).okina, 'giant')
  await page.reload()
  assert.equal((await pins()).okina, 'giant')
  assert.equal(await button('本场使用尸山血海').getAttribute('aria-pressed'), 'true')
  await button('添加武器').click()
  await library.fill('盾')
  await page.getByLabel('本场武器类别').selectOption({ label: '小盾' })
  assert.ok(await page.locator('.weaponResult').count())
  await button('添加武器').click()
  await card('rykard').dblclick()
  await card('capital').click()
  const runeCard = page.locator('.runeGate')
  assert.match(await runeCard.innerText(), /已排 3 枚/)
  assert.equal(await page.locator('[data-rune-source]').count(), 5)
  assert.equal(await page.locator('[data-edge=rykard-capital]').getAttribute('data-rune'), 'before')
  await shot('runegate')
  for (const k of ['queen', 'radahn']) {
    await card(k).click({ button: 'right' })
    await page.getByRole('menuitem', { name: '移出路线', exact: true }).click()
    const confirm = button('应用改线')
    if (await confirm.isVisible()) await confirm.click()
    await page.reload()
    await card('capital').click()
    assert.match(await runeCard.innerText(), /已排 2 枚/)
    assert.equal(await page.locator('[data-edge=rykard-capital]').getAttribute('data-rune'), 'before')
    const saved = await page.evaluate(() => JSON.parse(localStorage.getItem('gp.journey.1')).plan.order)
    assert.ok(!saved.includes(k) && saved.includes('mend'))
    await card(k).dblclick()
    await card('capital').click()
    assert.match(await runeCard.innerText(), /已排 3 枚/)
    await undo()
    assert.match(await runeCard.innerText(), /已排 2 枚/)
    await card(k).dblclick()
    await card('capital').click()
  }
  await button('局部').click()
  assert.equal(await page.locator('[data-rune]').count(), 5)
  await button('局部').click()
  await page.evaluate(
    (plan) =>
      localStorage.setItem(
        'gp.journey.1',
        JSON.stringify({ plan, page: 'plan', selected: 'giant', anchor: 'giant' }),
      ),
    plan,
  )
  await page.reload()
  await card('giant').waitFor()
  const all = new Set()
  for (const layer of ['surface', 'underground']) {
    if (layer === 'underground') await page.locator('.planeTools button').nth(1).click()
    const ids = await page
      .locator('.graph [data-node]')
      .evaluateAll((ns) => ns.map((n) => n.dataset.node))
    assert.deepEqual(ids.sort(), layers[layer].map((t) => t.id).sort())
    ids.forEach((id) => all.add(id))
    const obscured = await page.locator('.graph [data-node]').evaluateAll((dots) =>
      dots
        .filter((b) => {
          const r = b.getBoundingClientRect()
          return (
            document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2)?.closest('button') !== b
          )
        })
        .map((b) => b.dataset.node),
    )
    assert.deepEqual(obscured, [])
    assert.equal(
      await page.locator('.edges [data-edge]').count(),
      connections.filter((e) => planeOf(by[e.from]) === layer && planeOf(by[e.to]) === layer).length,
    )
    await shot(layer)
  }
  assert.equal(all.size, nodes.length)
  assert.equal(await page.locator('[data-edge="mimic-roots"]').count(), 1)
  for (const e of connections.filter((e) => planeOf(by[e.from]) !== planeOf(by[e.to]))) {
    await search(by[e.from].short)
    assert.equal(await page.locator('[data-jump="' + e.to + '"]').count(), 1, e.from + ' to ' + e.to)
  }
  await search(by.radahn.short)
  await shot('cross')
  await page.locator('[data-jump=nokron]').click()
  await page.locator('[data-jump=radahn]').waitFor()
  assert.equal(await card('nokron').getAttribute('aria-pressed'), 'true')
  await button('局部').click()
  assert.equal(await page.locator('[data-edge="radahn-nokron"]').count(), 1)
  await button('展开两层').click()
  assert.equal(await card('knife').count(), 1)
  await shot('local')
  await button('局部').click()
  await search('火焰巨人')
  await button('放大').click()
  assert.equal(await button('恢复比例').innerText(), '125%')
  const area = await page.locator('.graph').boundingBox()
  const beforePan = await card('giant').boundingBox()
  await page.mouse.move(area.x + 7, area.y + 7)
  await page.mouse.down()
  await page.mouse.move(area.x + 83, area.y + 22, { steps: 5 })
  await page.mouse.up()
  const afterPan = await card('giant').boundingBox()
  assert.ok(Math.abs(afterPan.x - beforePan.x - 76) < 2)
  await button('恢复比例').click()
  assert.deepEqual(await pins(), {})
  for (const edge of [
    'niall-secret',
    'secret-tree-knight',
    'tree-knight-malenia',
    'rold-okina',
    'tree-knight-halig-spirit',
    'radahn-radahn-cat',
  ]) {
    assert.equal(await page.locator('[data-edge="' + edge + '"]').count(), 1, edge)
  }
  const item = (name) => page.getByRole('menuitem', { name, exact: true })
  const context = async (id) => {
    await card(id).click({ button: 'right' })
    await page.getByRole('menu').waitFor()
  }
  const saved = () => page.evaluate(() => JSON.parse(localStorage.getItem('gp.journey.1')).plan)
  const original = await saved()
  await button('操作指南').click()
  assert.match(await page.locator('.graphGuide').innerText(), /单击.*|双击/)
  await shot('guide')
  await page.keyboard.press('Escape')
  assert.equal(await page.locator('.graphGuide').count(), 0)
  await card('killed').click()
  assert.equal(await card('killed').getAttribute('aria-pressed'), 'true')
  assert.deepEqual(await saved(), original)
  await card('killed').dblclick()
  assert.ok((await saved()).order.includes('killed'))
  assert.ok((await saved()).order.includes('lift'))
  await context('killed')
  await item('移出路线').click()
  assert.ok(!(await saved()).order.includes('killed'))
  await context('killed')
  await item('排除此节点').click()
  assert.ok((await saved()).intent.targets.some((t) => t.key === 'killed' && t.mode === 'exclude'))
  await page.reload()
  await card('killed').dblclick()
  assert.match(await page.locator('.graphMessage').innerText(), /排除/)
  await context('killed')
  await item('取消排除').click()
  await context('mend')
  assert.ok(await item('排除此节点').isDisabled())
  assert.match(await page.getByRole('menu').innerText(), /必达目标/)
  await page.keyboard.press('Escape')
  await context('lift')
  await item('排除此节点').click()
  await button('取消').click()
  assert.ok((await saved()).order.includes('lift'))
  await search('尸山血海')
  assert.equal(await card('okina').getAttribute('aria-pressed'), 'true')
  assert.equal((await pins()).okina, undefined)
  await card('okina').click()
  assert.equal((await pins()).okina, undefined)
  await button('关闭详情').click()
  await card('okina').dblclick()
  assert.equal((await pins()).okina, 'giant')
  assert.match(await page.locator('.inspector').innerText(), /入侵.*尸山血海/)
  await shot('okina')
  await card('okina').click()
  await undo()
  assert.equal((await pins()).okina, undefined)
  await context('okina')
  await item('排除此节点').click()
  await context('okina')
  await item('取消排除').click()
  await context('halig-spirit')
  await shot('menu')
  assert.equal((await pins()).niall, undefined)
  await item('加入路线').click()
  const path = ['niall', 'secret', 'tree-knight', 'halig-spirit']
  const withBranch = (await saved()).order
  for (const [i, id] of path.entries()) {
    assert.ok(withBranch.includes(id))
    if (i) assert.ok(withBranch.indexOf(id) > withBranch.indexOf(path[i - 1]))
  }
  await shot('halig')
  await undo()
  for (const id of path) assert.ok(!(await saved()).order.includes(id))
  await card('bolt').dblclick()
  assert.match(await card('bolt').innerText(), /第/)
  assert.equal(await page.locator('dialog[open]').count(), 0)
  await search('带魔力破露滴')
  assert.equal(await card('east-avatar').getAttribute('aria-pressed'), 'true')
  await card('east-avatar').dblclick()
  await page.reload()
  assert.ok((await pins())['east-avatar'])
  await page.getByRole('button', { name: '在清单中查看', exact: true }).click()
  assert.match(await page.locator('[data-item="east-avatar"]').innerText(), /带魔力破露滴/)
  // A previously pinned detour may be too late for the current fight.
  const late = prepared(plan, place(project(plan).v.d, 'tree-knight', 'beast'))
  await page.evaluate((plan) => {
    localStorage.setItem(
      'gp.journey.1',
      JSON.stringify({ plan, page: 'plan', selected: 'loux', anchor: 'loux' }),
    )
    history.replaceState(null, '', '#plan/loux')
  }, late)
  await page.reload()
  assert.equal((await pins()).niall, 'beast')
  await button('人物等级与属性').click()
  await button('护符').click()
  await button('玛莉卡的糜烂烙印').click()
  const pickup = page.getByLabel('玛莉卡的糜烂烙印取得时间')
  assert.equal(await pickup.inputValue(), '<loux')
  const options = await pickup.locator('option').evaluateAll((ns) => ns.map((n) => n.value))
  assert.ok(options.includes('>gideon'))
  for (const invalid of ['>loux', '<beast', '>beast', '<site/niall'])
    assert.ok(!options.includes(invalid))
  await button('提前前置战斗').scrollIntoViewIfNeeded()
  await shot('loux')
  await button('提前前置战斗').click()
  for (const id of ['niall', 'tree-knight']) assert.equal((await pins())[id], 'loux')
  assert.equal(await button('提前前置战斗').count(), 0)
  assert.equal(await pickup.inputValue(), '<loux')
  await undo()
  assert.equal((await pins()).niall, 'beast')
  assert.deepEqual(errors, [])
  console.log(
    'Desktop graph paths, drop search, click to inspect, double-click to add, context menu, detours, undo, save and checklist passed',
  )
} catch (e) {
  await shot('error')
  console.error(errors)
  throw e
} finally {
  await browser.close()
}
