import assert from 'node:assert/strict'
import { chromium } from 'playwright-core'
import { mkdir } from 'node:fs/promises'
import { blank, nodes } from '../src/journey/model.ts'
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
  assert.equal(await page.locator('.graph [data-node]').count(), nodes.length)
  assert.equal(await page.locator('.edges [data-edge]').count(), nodes.flatMap((n) => n.parents).length)
  for (const edge of [
    'niall-tree-knight',
    'tree-knight-malenia',
    'rold-okina',
    'tree-knight-halig-spirit',
    'radahn-radahn-cat',
    'mimic-roots',
  ]) {
    assert.equal(await page.locator('[data-edge="' + edge + '"]').count(), 1, edge)
  }
  await search('尸山血海')
  assert.equal(await card('okina').getAttribute('aria-pressed'), 'true')
  assert.equal((await pins()).okina, undefined)
  await card('okina').click()
  assert.equal((await pins()).okina, 'giant')
  assert.match(await page.locator('.inspector').innerText(), /入侵.*尸山血海/)
  await shot('okina')
  await card('okina').click()
  await undo()
  assert.equal((await pins()).okina, undefined)
  await card('halig-spirit').click({ button: 'right' })
  assert.equal((await pins()).niall, undefined)
  await card('halig-spirit').click()
  for (const id of ['niall', 'tree-knight', 'halig-spirit'])
    assert.equal((await pins())[id], 'giant', id)
  await shot('halig')
  await undo()
  for (const id of ['niall', 'tree-knight', 'halig-spirit']) assert.equal((await pins())[id], undefined)
  await card('bolt').click()
  assert.match(await card('bolt').innerText(), /第/)
  assert.equal(await page.locator('dialog[open]').count(), 0)
  await search('带魔力破露滴')
  assert.equal(await card('east-avatar').getAttribute('aria-pressed'), 'true')
  await card('east-avatar').click()
  await page.reload()
  assert.ok((await pins())['east-avatar'])
  await page.getByRole('button', { name: '在清单中查看', exact: true }).click()
  assert.match(await page.locator('[data-item="east-avatar"]').innerText(), /带魔力破露滴/)
  assert.deepEqual(errors, [])
  console.log('Desktop graph paths, drop search, single-click detours, undo, save and checklist passed')
} catch (e) {
  await shot('error')
  console.error(errors)
  throw e
} finally {
  await browser.close()
}
