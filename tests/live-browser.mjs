import assert from 'node:assert/strict'
import { chromium } from 'playwright-core'
import { readFile, mkdir } from 'node:fs/promises'
import { walkthroughFor } from '../src/save/walkthroughs.ts'
import { saveFixture } from './fixtures/save.mjs'
const browser = await chromium.launch({ headless: true, channel: process.env.TEST_CHANNEL || 'chrome' })
try {
  const page = await browser.newPage({ offline: true, viewport: { width: 1366, height: 815 } })
  page.setDefaultTimeout(6000)
  const errors = []
  page.on('pageerror', (e) => errors.push(e.message))
  page.on('request', (r) => {
    if (/^https?:/.test(r.url())) errors.push(r.url())
  })
  const button = (name) => page.getByRole('button', { name, exact: true })
  const click = (name) => button(name).click()
  const sample = (mapId, x = 0) => {
    const worldData = Buffer.alloc(81)
    worldData.writeFloatLE(x, 20)
    worldData.writeUInt32LE(mapId, 32)
    return {
      name: 'ER0000.sl2',
      mimeType: 'application/octet-stream',
      buffer: saveFixture([{ mapId, worldData }]),
    }
  }
  await page.goto(new URL('../dist/index.html', import.meta.url).href)
  assert.equal(await page.locator('.sectionLinks button').count(), 6)
  await page.locator('.livePage h2').getByText('存档管理').waitFor()
  const initial = sample(0x3c2a2400, 16)
  const backup = page.getByLabel('选择备份源文件')
  await backup.setInputFiles({ ...initial, buffer: Buffer.alloc(0) })
  await page.getByText(/未能备份/).waitFor()
  const [file] = await Promise.all([page.waitForEvent('download'), backup.setInputFiles(initial)])
  assert.match(file.suggestedFilename(), /^ER0000-.*\.sl2$/)
  assert.ok((await readFile(await file.path())).equals(initial.buffer))
  assert.equal(await page.getByLabel('存档角色').count(), 0)
  const input = page.getByLabel('选择单次读取的存档')
  await input.setInputFiles(initial)
  const cards = page.locator('.nearbyCards button')
  await cards.first().waitFor()
  const before = await cards.allTextContents()
  assert.equal(before.length, 3)
  await mkdir('.test-output', { recursive: true })
  await page.screenshot({ path: '.test-output/live-route.png' })
  await cards.first().click()
  await page.locator('.mapDetail').waitFor()
  await click('关闭世界地图')
  await click('实时地图')
  const frame = page.getByLabel('地图视野')
  assert.equal(await frame.getAttribute('data-x'), '3728')
  await page.getByLabel('查找地图标记').fill('夜与火之剑')
  await page.locator('.mapList button').first().click()
  await click('为此目标生成路线')
  await page.locator('[data-action="gear-0020A760/0"]').waitFor()
  const [popup] = await Promise.all([page.context().waitForEvent('page'), click('打开攻略浮窗')])
  const inPopup = (name) => popup.getByRole('button', { name, exact: true }).click()
  await inPopup('路线')
  await click('怎么去')
  await click('下一步')
  await popup
    .locator('.walkInstruction')
    .getByText(/第 2 \/ 4 步/)
    .waitFor()
  await inPopup('下一步')
  await page
    .locator('.walkInstruction')
    .getByText(/第 3 \/ 4 步/)
    .waitFor()
  await click('关闭世界地图')
  await inPopup('下一步')
  await page.locator('[data-action="gear-0020A760/0"]').waitFor()
  await click('怎么去')
  await page
    .locator('.walkInstruction')
    .getByText(/第 4 \/ 4 步/)
    .waitFor()
  await click('为此目标生成路线')
  await popup
    .locator('.walkInstruction')
    .getByText(/第 4 \/ 4 步/)
    .waitFor()
  await click('查漏补缺')
  await page.getByLabel('查找收集目标').fill('陨石杖')
  await click('为陨石杖生成路线')
  await popup.locator('.walkInstruction').waitFor({ state: 'detached' })
  await popup
    .locator('article')
    .getByText(/陨石杖/)
    .first()
    .waitFor()
  await click('实时地图')
  assert.equal(await page.locator('.walkSteps').count(), 0)
  await click('查看陨石杖指引')
  await inPopup('退出指引')
  await page.locator('.mapDetail h3').getByText('陨石杖').waitFor()
  assert.equal(await frame.getAttribute('data-scale'), '1')
  const staff = walkthroughFor('01FB5AD0').end
  assert.equal(+(await frame.getAttribute('data-x')), staff.x)
  assert.equal(+(await frame.getAttribute('data-y')), staff.y)
  await click('当前路线')
  await input.setInputFiles(sample(0x3c243300, 40))
  await page.waitForFunction(
    (old) =>
      JSON.stringify([...document.querySelectorAll('.nearbyCards button')].map((b) => b.textContent)) !==
      JSON.stringify(old),
    before,
  )
  assert.equal(await cards.count(), 3)
  await click('游戏进度')
  await page.getByText(/已死亡/).waitFor()
  await click('编辑方案')
  await button('周目目标').waitFor()
  await click('游戏存档')
  await input.setInputFiles({
    ...initial,
    buffer: saveFixture([{ name: '甲' }, { name: '乙' }]),
  })
  const character = page.getByLabel('存档角色')
  await character.locator('option[value="1"]').waitFor({ state: 'attached' })
  await character.selectOption('0')
  await click('查漏补缺')
  const query = page.getByLabel('查找收集目标')
  const sword = page.getByLabel('选择夜与火之剑')
  await query.fill('夜与火之剑')
  await sword.check()
  await page.locator('.collectEntry summary').first().click()
  await click('怎么去')
  await inPopup('下一步')
  await click('关闭世界地图')
  await character.selectOption('1')
  await popup.locator('.walkInstruction').waitFor({ state: 'detached' })
  await inPopup('关闭攻略浮窗')
  await page.locator('.livePage h2').getByText('当前路线').waitFor()
  await click('查漏补缺')
  assert.equal(await query.inputValue(), '')
  await query.fill('夜与火之剑')
  assert.equal(await sword.isChecked(), false)
  await click('清除存档进度')
  await click('当前路线')
  assert.equal(await cards.count(), 0)
  assert.deepEqual(errors, [])
  console.log('实时入口、完整备份比对、地图直达改线、浮窗切步、切换位置、角色隔离和清除状态检查通过')
} finally {
  await browser.close()
}
