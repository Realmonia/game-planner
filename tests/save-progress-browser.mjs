import assert from 'node:assert/strict'
import { readFile, mkdtemp, writeFile, unlink, rmdir, rm } from 'node:fs/promises'
import { localMap } from './fixtures/map.mjs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { chromium } from 'playwright-core'
import { playLocal } from '../scripts/play-local.mjs'
import { saveFixture } from './fixtures/save.mjs'

const browser = await chromium.launch({ headless: true, channel: process.env.TEST_CHANNEL || 'chrome' })
const dir = await mkdtemp(join(tmpdir(), 'planner-check-'))
const file = join(dir, 'ER0000.sl2')
const maps = join(dir, 'map-tiles')
const html = new URL('../dist/index.html', import.meta.url)
const demo = (seconds, flags) =>
  saveFixture([
    {
      name: '选定角色',
      ...locationData(seconds),
      seconds,
      flags,
      items: [
        { kind: 'weapon', id: 9060000, upgrade: 7 },
        { kind: 'goods', id: 10160, quantity: 2 },
      ],
    },
  ])
function locationData(x) {
  const mapId = 0x3c2a2400
  const worldData = Buffer.alloc(81)
  worldData.writeFloatLE(x - 390, 20)
  worldData.writeUInt32LE(mapId, 32)
  return { mapId, worldData }
}
let local
try {
  const context = await browser.newContext({ viewport: { width: 1366, height: 780 } })
  const requests = []
  context.on('request', (request) => {
    if (request.url().startsWith('https:')) requests.push(request.url())
  })
  const page = await context.newPage()
  page.setDefaultTimeout(9000)
  const errors = []
  page.on('pageerror', (e) => errors.push(e.message))
  const btn = (name) => page.getByRole('button', { name, exact: true })
  const open = () => btn('游戏存档').click()
  const read = () => btn('读取指定存档').click()
  const action = (k) => page.locator('[data-action="' + k + '"]')
  const picker = page.getByLabel('按什么目标继续')
  const sync = page.getByRole('checkbox', { name: '自动同步' })
  const stored = () => page.evaluate(() => JSON.stringify(localStorage))
  await page.goto(html.href)
  await btn('打开完整示例').click()
  await open()
  const before = await stored()
  await page.getByLabel('选择单次读取的存档').setInputFiles({
    name: 'ER0000.sl2',
    mimeType: 'application/octet-stream',
    buffer: saveFixture([
      { name: '测试甲', slot: 1, flags: [19000800, 120, 1034509421] },
      { name: '测试乙', slot: 4, cycle: 2 },
    ]),
  })
  const character = page.getByLabel('存档角色')
  await character.waitFor()
  assert.equal(await character.inputValue(), '')
  await character.selectOption('4')
  await page.getByText(/目前只为本体第一周目/).waitFor()
  await character.selectOption('1')
  await page
    .getByText(/本周目已看过结局/)
    .first()
    .waitFor()
  assert.equal(await action('endStars').count(), 0)
  assert.equal(await sync.isEnabled(), false)
  await picker.selectOption('godrick')
  await action('iron').waitFor()
  assert.equal(await stored(), before)
  await page.reload()
  await open()
  assert.equal(await character.count(), 0)
  assert.equal(await sync.isChecked(), false)

  await writeFile(file, demo(330, [10000850]))
  local = await playLocal(file, await readFile(html, 'utf8'))
  await page.goto(local.url)
  const [popup] = await Promise.all([context.waitForEvent('page'), btn('打开攻略浮窗').click()])
  await open()
  await read()
  assert.equal(requests.length, 0)
  await btn('世界地图').click()
  await localMap(page, maps)
  await btn('关闭世界地图').click()
  await popup.locator('.miniFrame[data-x="3652"] .mapCenter.save').waitFor()
  await popup.waitForFunction(
    () => document.querySelector('img[data-tile="M00/base/6/28/14.webp"]')?.naturalWidth === 256,
    undefined,
    { timeout: 5500 },
  )
  await picker.selectOption('godrick')
  await action('godrick').waitFor()
  assert.equal(await action('iron').count(), 0)
  assert.equal(await sync.isChecked(), false)
  await btn('角色分析').click()
  await btn('装备与材料').click()
  await page.getByText('名刀月隐 +7', { exact: false }).first().waitFor()
  await btn('当前路线').click()
  await writeFile(file, demo(430, [10000850, 10000800]))
  await sync.check()
  await action('godrick').waitFor({ state: 'detached' })
  await popup.locator('.miniFrame[data-x="3752"] .mapCenter.save').waitFor()
  await popup.getByRole('button', { name: '路线', exact: true }).click()
  await popup.getByText(/当前没有待办行动/).waitFor()
  assert.equal(await picker.inputValue(), 'godrick')
  await sync.uncheck()
  assert.ok(!(await stored()).includes('选定角色'))
  await writeFile(file, demo(310, []))
  await sync.check()
  await page
    .getByRole('alert')
    .filter({ hasText: /自动同步已停止/ })
    .waitFor()
  assert.equal(await sync.isChecked(), false)
  assert.equal(await action('godrick').count(), 0)
  await btn('清除存档进度').click()
  assert.equal(await character.count(), 0)
  assert.equal(await sync.isEnabled(), false)
  assert.deepEqual(requests, [])
  assert.deepEqual(errors, [])
  console.log('桌面存档检查通过，覆盖多角色、临时目标、持有物品、同步改线、浮窗、回退保护和清除。')
} finally {
  await browser.close()
  local?.server.close()
  local?.server.closeAllConnections()
  await unlink(file).catch((e) => {
    if (e.code !== 'ENOENT') throw e
  })
  await rm(maps, { recursive: true, force: true })
  await rmdir(dir)
}
