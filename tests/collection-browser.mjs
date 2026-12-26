import assert from 'node:assert/strict'
import { chromium } from 'playwright-core'
import { saveFixture } from './fixtures/save.mjs'
const browser = await chromium.launch({ headless: true, channel: process.env.TEST_CHANNEL || 'chrome' })
try {
  const context = await browser.newContext({ offline: true, viewport: { width: 1366, height: 780 } })
  context.setDefaultTimeout(8000)
  const page = await context.newPage()
  const errors = []
  page.on('pageerror', (e) => errors.push(e.message))
  const button = (name) => page.getByRole('button', { name, exact: true })
  const click = (name) => button(name).click()
  const upload = async (slots) =>
    page.getByLabel('选择单次读取的存档').setInputFiles({
      name: 'ER0000.sl2',
      mimeType: 'application/octet-stream',
      buffer: saveFixture(slots),
    })
  const stored = () => page.evaluate(() => JSON.stringify(localStorage))
  await page.goto(new URL('../dist/index.html', import.meta.url).href)
  await click('打开完整示例')
  const before = await stored()
  const [popup] = await Promise.all([context.waitForEvent('page'), click('打开攻略浮窗')])
  await click('游戏存档')
  const data = {
    mapId: 0x3c2a2400,
    worldData: Buffer.alloc(81),
    stats: [30, 25, 21, 33, 34, 9, 9, 30],
    flags: [1034509421],
    items: [{ id: 9060000, kind: 'weapon', upgrade: 10 }],
  }
  data.worldData.writeFloatLE(16, 20)
  data.worldData.writeUInt32LE(data.mapId, 32)
  await upload([data])
  await click('查漏补缺')
  await click('查看地图')
  const map = page.getByLabel('地图视野')
  assert.equal(await map.getAttribute('data-x'), '3728')
  assert.equal(await map.locator('img').count(), 0)
  await click('地下')
  assert.equal(await map.getAttribute('data-layer'), 'M01')
  await click('幽影之地')
  assert.equal(await map.getAttribute('data-layer'), 'M10')
  await click('关闭世界地图')
  await page.getByLabel('收集地区', { exact: true }).selectOption('caria')
  assert.equal(await page.getByLabel('收集地区', { exact: true }).inputValue(), 'caria')
  await page.getByLabel('收集地区', { exact: true }).selectOption('root')
  assert.equal(await page.getByLabel('收集地区', { exact: true }).inputValue(), 'root')
  await click('重置')
  await page.getByLabel('收集类别').selectOption('battle')
  await page.locator('.collectEntry summary').first().click()
  assert.equal(await button('手动确认已收集').count(), 0)
  await click('重置')
  await page.getByLabel('查找收集目标').fill('魔力对蝎')
  await page.locator('.collectStates button').filter({ hasText: '途径已关闭' }).click()
  assert.equal(await button('生成剩余收集路线').isEnabled(), false)
  await page.locator('.collectEntry summary').click()
  await page
    .locator('.collectEntry')
    .getByText(/原途径已关闭/)
    .waitFor()
  await click('重置')
  await page.locator('.collectSeries button').first().click()
  await page.getByLabel('选择夜与火之剑').check()
  await click('生成剩余收集路线')
  const route = page.locator('[data-action="gear-0020A760/0"]')
  await route.getByText(/城寨下部/).waitFor()
  assert.equal(await page.locator('.saveList li').count(), 1)
  await popup.getByRole('button', { name: '加载在线底图' }).click()
  await popup.locator('.miniFrame[data-x="3728"] .mapCenter.save').waitFor()
  await popup.getByText('部分底图未加载').waitFor()
  const urls = await popup
    .locator('.miniFrame img')
    .evaluateAll((xs) => xs.map((x) => [x.src, x.referrerPolicy, x.crossOrigin]))
  assert.ok(
    urls.length > 0 &&
      urls.every(
        ([url, referrer, mode]) =>
          referrer === 'no-referrer' &&
          mode === 'anonymous' &&
          /^https:\/\/raw\.githubusercontent\.com\/EthanShoeDev\/elden-ring-compass\/[a-f0-9]+\/packages\/data\/images\/map-tiles\/M00\/base\/6\/\d+\/\d+\.webp$/.test(
            url,
          ),
      ),
  )
  await click('已收集')
  await route.waitFor({ state: 'detached' })
  await page
    .locator('.saveBody details')
    .filter({ hasText: '手动确认的收集' })
    .locator('summary')
    .click()
  await click('夜与火之剑 · 撤销')
  await route.waitFor()
  await click('角色分析')
  await page.getByLabel('只用已有装备').check()
  const search = page.getByLabel('指定核心装备或法术')
  await search.fill('名刀月隐')
  await page.getByText(/没有能推荐的组合/).waitFor()
  await page.getByLabel('允许洗点').check()
  await page.getByText(/已集齐 1 套/).waitFor()
  await page.getByLabel('只用已有装备').uncheck()
  await search.fill('夜与火之剑')
  await button('生成缺件路线').first().click()
  await route.waitFor()
  await upload([
    { ...data, seconds: 340, items: [...data.items, { kind: 'weapon', id: 2140000, stored: true }] },
  ])
  await route.waitFor({ state: 'detached' })
  await click('返回原方案')
  await page.getByLabel('按什么目标继续').waitFor()
  await click('角色分析')
  await click('属性收益')
  await page.getByLabel('试算武器').selectOption('008A3EA0')
  await page.locator('.powerNote').filter({ hasText: /智力/ }).waitFor()
  await page.locator('.powerAttributes button').filter({ hasText: '智力' }).click()
  const previous = await page.locator('.powerOutcome').innerText()
  await click('提高一点属性')
  assert.notEqual(await page.locator('.powerOutcome').innerText(), previous)
  await page.locator('.powerStops button').first().click()
  await click('查漏补缺')
  await click('生成剩余收集路线')
  await page.locator('.saveExpand').click()
  assert.equal(await page.locator('.saveList li').count(), 100)
  await upload([data, { slot: 3, name: '其他角色', cycle: 2 }])
  await page.getByLabel('存档角色').selectOption('3')
  await click('查漏补缺')
  assert.equal(await button('生成剩余收集路线').isEnabled(), false)
  assert.equal(await stored(), before)
  assert.deepEqual(errors, [])
  console.log('收集、地图、浮窗、缺件改线、属性试算、换角色与原计划保护检查通过')
} finally {
  await browser.close()
}
