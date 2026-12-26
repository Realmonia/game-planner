import assert from 'node:assert/strict'
import { chromium } from 'playwright-core'
import { blank } from '../src/journey/model.ts'
import { derive, emptyIntent } from '../src/journey/goals.ts'
const browser = await chromium.launch({ channel: process.env.TEST_CHANNEL || 'chrome', headless: true })
try {
  const page = await browser.newPage({ offline: true, viewport: { width: 1366, height: 820 } })
  page.setDefaultTimeout(5000)
  const errors = []
  page.on('pageerror', (e) => errors.push(e.message))
  await page.goto(new URL('../dist/index.html?planner', import.meta.url).href)
  const open = async (key) => {
    const { plan } = derive(blank(), { ...emptyIntent(), targets: [{ key, mode: 'must' }] }, [])
    await page.evaluate(
      ({ plan, key }) =>
        localStorage.setItem(
          'gp.journey.1',
          JSON.stringify({ plan, page: 'plan', selected: key, anchor: key, back: false }),
        ),
      { plan, key },
    )
    await page.reload()
  }
  await open('regression')
  const form = page.locator('.castingCheck')
  const status = form.getByRole('status')
  const button = (name) => page.getByRole('button', { name, exact: true })
  await form.getByLabel('基础智力').fill('24')
  await form.getByLabel('临时增加智力').fill('13')
  await form.getByLabel('施法时可用 FP').fill('54')
  await form.getByLabel('已手持可用圣印记').check()
  await form.getByLabel(/已记忆回归/).check()
  assert.match(await status.innerText(), /FP/)
  await form.getByLabel('施法时可用 FP').fill('55')
  assert.match(await status.innerText(), /已满足/)
  await button('记录本次配装').click()
  await button('已记录').waitFor()
  await button('撤销操作').click()
  assert.equal(await form.getByLabel('临时增加智力').inputValue(), '0')
  await form.getByLabel('基础智力').fill('37')
  await form.getByLabel('施法时可用 FP').fill('55')
  await form.getByLabel('已手持可用圣印记').check()
  await form.getByLabel(/已记忆回归/).check()
  await button('记录本次配装').click()
  await button('已记录').waitFor()
  await page.reload()
  assert.match(await status.innerText(), /已满足/)
  assert.equal(await form.evaluate((e) => e.scrollWidth <= e.clientWidth + 1), true)
  await open('stormArmory')
  assert.match(await page.locator('.supplyAdvice').innerText(), /石剑钥匙/)
  assert.deepEqual(errors, [])
  console.log('Desktop NPC stat checks, undo, reload and lock pickup hints passed')
} finally {
  await browser.close()
}
