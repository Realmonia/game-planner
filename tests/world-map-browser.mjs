import assert from 'node:assert/strict'
import { chromium } from 'playwright-core'
import { mkdtemp, rm } from 'node:fs/promises'
import { localMap } from './fixtures/map.mjs'
import { join } from 'node:path'
import { tmpdir } from 'node:os'
import { saveFixture } from './fixtures/save.mjs'
import { mapPoints } from '../src/save/mapPoints.ts'

const browser = await chromium.launch({ headless: true, channel: process.env.TEST_CHANNEL || 'chrome' })
const dir = await mkdtemp(join(tmpdir(), 'planner-map-'))
try {
  const context = await browser.newContext({ offline: true, viewport: { width: 1280, height: 800 } })
  context.setDefaultTimeout(6000)
  const errors = [],
    requests = []
  context.on('page', (view) => view.on('pageerror', (e) => errors.push(e.message)))
  context.on('request', (req) => {
    if (req.url().startsWith('http')) requests.push(req.url())
  })
  const page = await context.newPage()
  await page.goto(new URL('../dist/index.html', import.meta.url).href)
  const click = (name, view = page) => view.getByRole('button', { name, exact: true }).click()
  const [popup] = await Promise.all([context.waitForEvent('page'), click('打开攻略浮窗')])
  await click('游戏存档')
  await click('世界地图')
  const frame = page.getByLabel('地图视野')
  await localMap(page, dir)
  await frame.locator('img').first().waitFor({ state: 'attached' })
  await click('原图比例')
  await frame.press('ArrowRight')
  const x = await frame.getAttribute('data-x')
  await click('浮窗看这里')
  const mini = popup.locator('.miniFrame')
  await mini.locator('[data-center="manual"]').waitFor()
  assert.equal(await mini.getAttribute('data-x'), x)
  await click('缩小地图', popup)
  assert.equal(await mini.getAttribute('data-scale'), '0.5')
  await click('放大地图', popup)
  assert.equal(await mini.getAttribute('data-scale'), '1')
  await click('关闭世界地图')
  const load = async (slots) =>
    page.getByLabel('选择单次读取的存档').setInputFiles({
      name: 'ER0000.sl2',
      mimeType: 'application/octet-stream',
      buffer: saveFixture(slots),
    })
  const mapId = 0x3c2a2400,
    worldData = Buffer.alloc(81)
  worldData.writeFloatLE(50, 20)
  worldData.writeUInt32LE(mapId, 32)
  await load([{ mapId, worldData }])
  await mini.locator('[data-center="save"]').waitFor()
  await mini.locator('img[data-tile="M00/base/6/28/14.webp"]').waitFor()
  assert.equal(await mini.getAttribute('data-x'), '3762')
  assert.equal(await mini.getAttribute('data-y'), '7296')
  await click('世界地图')
  const search = page.getByLabel('查找地图标记')
  await search.fill('夜与火之剑')
  await page.locator('.mapList button').first().click()
  const item = mapPoints.find((p) => p.collectionId === '0020A760')
  assert.equal(+(await frame.getAttribute('data-x')), item.x)
  assert.equal(await frame.getAttribute('data-scale'), '1')
  await frame.locator('.worldPin.focused').waitFor()
  const box = await frame.boundingBox()
  const pin = await frame.locator('.worldPin.focused').boundingBox()
  assert.ok(Math.abs(pin.x + pin.width / 2 - box.x - box.width / 2) < 1)
  assert.ok(Math.abs(pin.y + pin.height / 2 - box.y - box.height / 2) < 1)
  await click('浮窗看这里')
  await mini.locator('[data-center="manual"]').waitFor()
  assert.equal(+(await mini.getAttribute('data-x')), item.x)
  await click('跟随存档', popup)
  assert.equal(await mini.getAttribute('data-x'), '3762')
  await click('为此目标生成路线')
  await page.locator('[data-action="gear-0020A760/0"]').waitFor()
  await click('查漏补缺')
  await page.getByLabel('查找收集目标').fill('夜与火之剑')
  await page.locator('.collectEntry summary').first().click()
  await click('在地图上查看')
  await page
    .locator('.mapDetail')
    .getByText(/城寨下部/)
    .first()
    .waitFor()
  await search.fill(mapPoints.find((p) => p.kind === 'npc').name)
  await page.locator('.mapList button').first().click()
  await page.getByText(/人物会随任务进度移动/).waitFor()
  await click('人物')
  assert.equal(await frame.locator('.worldPin.npc').count(), 0)
  await click('关闭世界地图')
  const grace = mapPoints.find((p) => p.kind === 'grace' && p.graceId)
  await load([{ lastGrace: grace.graceId }, { slot: 2 }])
  const character = page.getByLabel('存档角色')
  // 上一个文件也有第一个角色，等新文件的另一个角色加载完再选。
  await character.locator('option[value="2"]').waitFor({ state: 'attached' })
  assert.equal(await character.inputValue(), '')
  await character.selectOption('0')
  await mini.locator('[data-center="grace"]').waitFor()
  assert.equal(+(await mini.getAttribute('data-x')), grace.x)
  await character.selectOption('2')
  await popup.getByText(/请先读取可定位的角色/).waitFor()
  assert.equal(await mini.count(), 0)
  assert.deepEqual(errors, [])
  assert.deepEqual(requests, [])
  console.log('世界地图、离线底图、角色和手动定位、收集路线、标记及浮窗独立缩放检查通过')
} finally {
  await browser.close()
  await rm(dir, { recursive: true, force: true })
}
