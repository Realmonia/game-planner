import { chromium } from 'playwright-core'
import assert from 'node:assert/strict'
import { mkdir } from 'node:fs/promises'
const base = new URL('index.html', import.meta.url)
const dir = '.test-output/workflow/'
await mkdir(dir, { recursive: true })
const browser = await chromium.launch({ channel: process.env.TEST_CHANNEL || 'chrome', headless: true })
try {
  for (const width of [1366, 768, 360, 320]) {
    const page = await browser.newPage({ offline: true, viewport: { width, height: 860 } })
    page.setDefaultTimeout(2300)
    const errors = []
    page.on('pageerror', (e) => {
      console.error(e.message)
      errors.push(e.message)
    })
    const shot = async (name) => page.screenshot({ path: dir + width + '-' + name + '.png' })
    const main = page.locator('main')
    const text = () => main.innerText()
    const b = (k, n) => page.locator('[data-set="' + k + '"][data-n="' + n + '"]').first()
    const click = (k, n) => b(k, n).click()
    const check = async (name) => {
      const bad = await page.evaluate(() =>
        [...document.querySelectorAll('main,.sheet,.card,header,.review')]
          .filter((e) => e.scrollWidth > e.clientWidth + 1)
          .map((e) => [e.className, e.scrollWidth, e.clientWidth]),
      )
      assert.deepEqual(bad, [], width + name + ' overflow ' + JSON.stringify(bad))
    }
    try {
      await page.goto(base.href)
      await shot('goals')
      await check('goals')
      assert.match(await text(), /35\s*进度步骤/)
      await click('equip', 1)
      assert.match(await text(), /配装待核对/)
      await click('goto', 1)
      await shot('route')
      await click('pick', 1)
      assert.match(await text(), /34\s*进度步骤/)
      await click('tab', 0)
      await click('extra', 1)
      await click('tab', 1)
      assert.match(await text(), /37\s*进度步骤/)
      await click('source', 0)
      assert.match(await text(), /缺 5,520/)
      await click('level', 2)
      assert.match(await text(), /余 1,380/)
      await click('level', 3)
      await click('source', 1)
      await click('goto', 2)
      await shot('world')
      await check('world')
      await click('gate', 2)
      const range = page.getByLabel('回放步骤')
      await range.focus()
      await page.keyboard.press('End')
      assert.match(await text(), /入口条件已齐/)
      await page.evaluate(() => scrollTo(0, document.body.scrollHeight))
      assert.equal(await page.locator('header').evaluate((el) => el.getBoundingClientRect().top), 0)
      await click('visit', 1)
      assert.match(await text(), /尚无独立的地区入口判断/)
      await click('gate', 0)
      await range.focus()
      await page.keyboard.press('Home')
      assert.match(await text(), /入口尚缺条件/)
      await page.reload()
      assert.match(await text(), /37\s*进度步骤/)
      assert.equal(await range.inputValue(), '0')
      assert.match(await text(), /配装待核对/)
      for (const game of [0, 1, 2]) {
        await page.getByLabel('示例游戏').selectOption(String(game))
        for (const mode of [0, 1, 2]) {
          await click('layout', mode)
          if (!mode) {
            for (const tab of [0, 1, 2]) {
              await click('tab', tab)
              await check(game + 'A' + tab)
            }
          } else {
            await shot('game' + game + 'mode' + mode)
            for (const phase of [0, 1, 2, 3]) {
              await click('phase', phase)
              await check(game + '/' + mode + '/' + phase)
            }
          }
        }
      }
      await page.getByLabel('示例游戏').selectOption('0')
      assert.match(await text(), /37\s*进度步骤/)
      await click('reset', 0)
      assert.match(await text(), /35\s*进度步骤/)
      assert.deepEqual(errors, [])
      console.log(width, 'OK')
    } catch (e) {
      await shot('error')
      throw e
    } finally {
      await page.close()
    }
  }
} finally {
  await browser.close()
}
