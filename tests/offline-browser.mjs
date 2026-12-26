import assert from 'node:assert/strict'
import { chromium } from 'playwright-core'
import { mkdtemp, rm } from 'node:fs/promises'
import { join } from 'node:path'
import { tmpdir } from 'node:os'
import { localMap } from './fixtures/map.mjs'
const dir = await mkdtemp(join(tmpdir(), 'guide-map-'))
const browser = await chromium.launch({ headless: true, channel: process.env.TEST_CHANNEL || 'chrome' })
try {
  const page = await browser.newPage({ offline: true, viewport: { width: 1366, height: 820 } })
  page.setDefaultTimeout(6000)
  const errors = []
  page.on('pageerror', (e) => errors.push(e.message))
  page.on('request', (r) => {
    if (/^https?:/.test(r.url())) errors.push(r.url())
  })
  const button = (name) => page.getByRole('button', { name, exact: true })
  const click = (name) => button(name).click()
  await page.goto(new URL('../dist/index.html', import.meta.url).href)
  assert.equal(await page.getByRole('navigation', { name: '离线攻略' }).getByRole('button').count(), 6)
  assert.equal(await button('游戏存档').count(), 0)
  await click('攻略查询')
  const q = page.getByLabel('查找攻略')
  await q.fill('夜与火之剑')
  await page
    .getByText(/城寨下部/)
    .first()
    .waitFor()
  await click('在地图上查看')
  await page.locator('.mapDetail').getByText('夜与火之剑').waitFor()
  assert.equal(await button('加载在线底图').count(), 0)
  assert.equal(await button('画面识别').count(), 0)
  await localMap(page, dir)
  await page.locator('.worldPin.focused').waitFor()
  await click('返回上一页')
  assert.equal(await q.inputValue(), '夜与火之剑')
  await click('收集清单')
  await page.getByLabel('查找收集目标').fill('夜与火之剑')
  await click('为夜与火之剑生成路线')
  await page
    .locator('.offlineSteps')
    .getByText(/城寨下部/)
    .waitFor()
  await click('在地图上查看')
  await click('返回上一页')
  await page.locator('.offlineSteps button').filter({ hasText: '确认完成' }).first().click()
  await page.reload()
  await click('世界地图')
  await page.getByLabel('查找地图标记').fill('夜与火之剑')
  await page.locator('.mapList button').first().click()
  await page
    .locator('.mapDetail')
    .getByText(/已确认/)
    .waitFor()
  await click('属性计算')
  await page.getByRole('spinbutton', { name: '力气' }).fill('27')
  await page.getByLabel('试算武器').selectOption('008A3EA0')
  await page.getByLabel('试算强化等级').selectOption('6')
  await page.locator('.powerOutcome').waitFor()
  await click('装备配装')
  await click('核对目标与路线')
  await button('生成路线').waitFor()
  await click('更新说明')
  await page
    .locator('.releaseList details[open]')
    .getByText(/离线攻略/)
    .first()
    .waitFor()
  assert.deepEqual(errors, [])
  console.log('离线六页、攻略与地图往返、手动收集持久化、属性试算和无网络请求检查通过')
} finally {
  await browser.close()
  await rm(dir, { recursive: true, force: true })
}
