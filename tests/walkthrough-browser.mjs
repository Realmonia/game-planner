import assert from 'node:assert/strict'
import { mkdtemp, rm } from 'node:fs/promises'
import { join } from 'node:path'
import { tmpdir } from 'node:os'
import { chromium } from 'playwright-core'
import { walkthroughs } from '../src/save/walkthroughs.ts'
import { localMap } from './fixtures/map.mjs'

const browser = await chromium.launch({ headless: true, channel: process.env.TEST_CHANNEL || 'chrome' })
const dir = await mkdtemp(join(tmpdir(), 'planner-walk-'))
try {
  const page = await browser.newPage({ offline: true, viewport: { width: 1280, height: 752 } })
  page.setDefaultTimeout(6000)
  const errors = []
  page.on('pageerror', (e) => errors.push(e.message))
  page.on('request', (r) => {
    if (/^https?:/.test(r.url())) errors.push(r.url())
  })
  const button = (name) => page.getByRole('button', { name, exact: true })
  const click = (name) => button(name).click()
  await page.goto(new URL('../dist/index.html', import.meta.url).href)
  await page
    .locator('.sectionLinks')
    .getByRole('button', { name: /^(世界|实时)地图$/ })
    .click()
  const frame = page.getByLabel('地图视野')
  const instruction = page.locator('.walkInstruction p')
  const track = page.locator('.walkTrack button')
  const original = await page.evaluate(() => JSON.stringify(localStorage))
  for (const [i, { start, end, steps }] of walkthroughs.entries()) {
    await click('查看' + end.name + '指引')
    assert.equal(await instruction.textContent(), steps[0].text)
    assert.ok(await button('上一步').isDisabled())
    assert.equal(await track.count(), 4)
    if (!i) {
      assert.equal(await frame.locator('.routeEndpoint').count(), 0)
      assert.ok((await page.locator('.walkPlaces').innerText()).includes(start.name))
      await click('下一步')
      await localMap(page, dir)
      await frame.locator('.routeEndpoint').first().waitFor()
      assert.equal(await instruction.textContent(), steps[1].text)
    }
    const x = (start.x + end.x) / 2
    const y = (start.y + end.y) / 2
    assert.equal(+(await frame.getAttribute('data-x')), x)
    assert.equal(+(await frame.getAttribute('data-y')), y)
    const bounds = await frame.boundingBox()
    const scale = +(await frame.getAttribute('data-scale'))
    for (const [letter, point] of [
      ['A', start],
      ['B', end],
    ]) {
      const pin = frame.locator('[data-endpoint="' + letter + '"]')
      assert.ok((await pin.getAttribute('aria-label')).includes(point.name))
      const b = await pin.boundingBox()
      assert.ok(Math.abs(b.x + b.width / 2 - bounds.x - bounds.width / 2 - (point.x - x) * scale) < 1)
      assert.ok(Math.abs(b.y + b.height / 2 - bounds.y - bounds.height / 2 - (point.y - y) * scale) < 1)
      const label = await pin.locator('.routeEndpointLabel').boundingBox()
      assert.ok(
        label.x >= bounds.x &&
          label.y >= bounds.y &&
          label.x + label.width <= bounds.x + bounds.width &&
          label.y + label.height <= bounds.y + bounds.height,
      )
    }
    await track.nth(2).click()
    assert.equal(await instruction.textContent(), steps[2].text)
    assert.equal(await page.locator('.walkTrack .passed').count(), 2)
    await click('下一步')
    assert.equal(await instruction.textContent(), steps[3].text)
    assert.ok(await button('下一步').isDisabled())
    await click('上一步')
    await click('缩小地图')
    await frame.press('ArrowRight')
    assert.notEqual(+(await frame.getAttribute('data-x')), x)
    await click('查看起终点')
    assert.equal(+(await frame.getAttribute('data-x')), x)
    assert.equal(+(await frame.getAttribute('data-scale')), scale)
    assert.equal(await track.nth(2).getAttribute('aria-current'), 'step')
    await click('退出指引')
    assert.equal(await frame.locator('.routeEndpoint').count(), 0)
    assert.equal(await page.locator('.mapDetail h3').textContent(), end.name)
    assert.doesNotMatch(await page.locator('.mapDetail small').innerText(), /已确认/)
    await click('关闭标记详情')
  }
  assert.equal(await page.evaluate(() => JSON.stringify(localStorage)), original)
  const search = page.getByLabel('查找地图标记')
  await search.fill(walkthroughs[0].start.name)
  await page.locator('.mapList button').first().click()
  assert.equal(await button('怎么去').count(), 0)
  await search.fill(walkthroughs[0].end.name)
  await page.locator('.mapList button').first().click()
  await click('怎么去')
  assert.equal(await instruction.textContent(), walkthroughs[0].steps[0].text)
  assert.deepEqual(errors, [])
  console.log('三条指引的无图阅读、起终点位置、手动切步、恢复取景和收集记录检查通过')
} finally {
  await browser.close()
  await rm(dir, { recursive: true, force: true })
}
