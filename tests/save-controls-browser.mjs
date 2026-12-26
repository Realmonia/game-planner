import assert from 'node:assert/strict'
import { chromium } from 'playwright-core'

const browser = await chromium.launch({ headless: true, channel: process.env.TEST_CHANNEL || 'chrome' })
try {
  const context = await browser.newContext({ offline: true, viewport: { width: 1280, height: 800 } })
  const page = await context.newPage()
  context.setDefaultTimeout(6000)
  const errors = []
  context.on('page', (view) => view.on('pageerror', (e) => errors.push(e.message)))
  page.on('pageerror', (e) => errors.push(e.message))
  page.on('dialog', (d) => d.accept())
  const btn = (name, view = page) => view.getByRole('button', { name, exact: true })
  const show = async () => {
    const [guide] = await Promise.all([context.waitForEvent('page'), btn('打开攻略浮窗').click()])
    await guide.locator('.guideSheet').waitFor()
    await btn('关闭攻略浮窗').waitFor()
    return guide
  }
  await page.goto(new URL('../dist/index.html', import.meta.url).href)
  const guide = await show()
  await guide.getByText('周边小地图').waitFor()
  await guide.getByText(/请先读取可定位的角色/).waitFor()
  await btn('路线', guide).click()
  await guide.getByText('请先生成路线', { exact: false }).first().waitFor()
  await btn('打开完整示例').click()
  await guide.locator('li').first().waitFor()
  assert.match(await guide.locator('strong').innerText(), /星月远征/)
  console.log('攻略浮窗已更新', await guide.locator('small').innerText())
  await btn('关闭攻略浮窗').click()
  await btn('打开攻略浮窗').waitFor()

  await page.evaluate(() => {
    Object.defineProperty(window, 'documentPictureInPicture', { value: undefined })
  })
  const fallback = await show()
  assert.match(await fallback.locator('small').innerText(), /不置顶/)
  await fallback.close()
  await btn('打开攻略浮窗').waitFor()
  await btn('游戏存档').click()
  const sync = page.getByRole('checkbox', { name: '自动同步' })
  await sync.waitFor()
  assert.equal(await sync.isChecked(), false)
  assert.equal(await sync.isDisabled(), true)
  await page.getByLabel('选择单次读取的存档').setInputFiles({
    name: 'empty.sl2',
    mimeType: 'application/octet-stream',
    buffer: Buffer.alloc(0),
  })
  await page.locator('.saveFileControl [role=alert]').waitFor()
  assert.equal(await sync.isChecked(), false)
  assert.equal(await sync.isDisabled(), true)
  assert.deepEqual(errors, [])
  console.log('已验证普通窗口、关闭后重开、自动同步默认关闭和空文件提示')
} finally {
  await browser.close()
}
