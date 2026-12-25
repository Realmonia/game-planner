import assert from 'node:assert/strict'
import { chromium } from 'playwright-core'
import sample from '../examples/showcase.json' with { type: 'json' }
const browser = await chromium.launch({ headless: true, channel: process.env.TEST_CHANNEL || 'chrome' })
try {
  const page = await browser.newPage({ offline: true, viewport: { width: 1366, height: 820 } })
  page.setDefaultTimeout(6000)
  const errors = []
  page.on('pageerror', (e) => errors.push(e.message))
  const click = (name) => page.getByRole('button', { name, exact: true }).click()
  const state = () => page.evaluate(() => JSON.parse(localStorage.getItem('gp.journey.1')))
  await page.goto(new URL('../dist/index.html?classic#arsenal', import.meta.url).href)
  await page.getByRole('button', { name: '生成路线', exact: true }).waitFor()
  const prefs = page.locator('.goalResult')
  assert.equal(await prefs.getByRole('checkbox').count(), 4)
  assert.equal(await prefs.getByRole('button', { name: /^(少打 Boss|少走步骤|减少折返)$/ }).count(), 0)
  await click('体验完整示例')
  await click('路线规划')
  await page.locator('[data-node=radahn]').first().waitFor()
  const current = (await state()).plan
  assert.equal(current.name, sample.name)
  assert.deepEqual(current.order, sample.route)
  await page.locator('.openTrial').click()
  await page.locator('.trialPage [data-fight=radahn]').waitFor()
  assert.ok((await page.locator('.trialPage .orderGrip').count()) > 5)
  await page.reload()
  await click('执行清单')
  const first = page.locator('.tick').first()
  await first.click()
  await page.reload()
  await page.locator('.tick[aria-pressed=true]').first().waitFor()
  await click('周目目标')
  page.once('dialog', (dialog) => dialog.accept())
  await click('打开完整示例')
  await click('撤销操作')
  await click('执行清单')
  await page.locator('.tick[aria-pressed=true]').first().waitFor()
  assert.equal((await state()).plan.checked.length, 1)
  await click('周目目标')
  for (const name of ['优先单体战', '少打重复或换皮 Boss', '尽量避免夜战']) {
    const preference = page.getByRole('checkbox', { name: new RegExp(name) })
    assert.equal(await preference.isChecked(), false)
    await preference.check()
  }
  await click('预览改线')
  await click('应用改线')
  await page.reload()
  await click('周目目标')
  for (const name of ['优先单体战', '少打重复或换皮 Boss', '尽量避免夜战'])
    assert.equal(await page.getByRole('checkbox', { name: new RegExp(name) }).isChecked(), true)
  const after = (await state()).plan
  assert.deepEqual(after.intent.fightPreferences, ['solo', 'variety'])
  assert.ok(after.order.includes('endStars'))
  console.log('Three soft preferences applied, kept ending, reload passed')
  assert.deepEqual(errors, [])
  console.log('Offline showcase, legacy URL, trial, replacement undo and checklist reload passed')
} finally {
  await browser.close()
}
