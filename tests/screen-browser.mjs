import assert from 'node:assert/strict'
import { mkdtemp, readFile, writeFile, mkdir, rm } from 'node:fs/promises'
import { join } from 'node:path'
import { tmpdir } from 'node:os'
import { chromium } from 'playwright-core'
import { saveFixture } from './fixtures/save.mjs'
import { playLocal } from '../scripts/play-local.mjs'
import { mapPoints } from '../src/save/mapPoints.ts'

// 用浏览器自己绘制的地形和视频轨道测试。全程不调用系统的屏幕共享选择器。
async function captureFixture(page, dir) {
  const images = await page.evaluate(() => {
    const canvas = document.createElement('canvas')
    canvas.width = 960
    canvas.height = 540
    const g = canvas.getContext('2d')
    const world = document.createElement('canvas')
    world.width = 1024
    world.height = 768
    const ctx = world.getContext('2d')
    let seed = 901
    function random() {
      seed = (seed * 16807) % 2147483647
      return seed / 2147483647
    }
    ctx.fillStyle = '#505050'
    ctx.fillRect(0, 0, 1024, 768)
    for (let i = 0; i < 6500; i++) {
      const gray = Math.round(random() * 210)
      ctx.fillStyle = 'rgb(' + gray + ',' + gray + ',' + gray + ')'
      ctx.fillRect(random() * 1024, random() * 768, random() * 50 + 5, random() * 50 + 5)
    }
    const tile = document.createElement('canvas')
    tile.width = tile.height = 256
    const files = []
    for (let y = 0; y < 3; y++)
      for (let x = 0; x < 4; x++) {
        tile.getContext('2d').drawImage(world, -256 * x, -256 * y)
        files.push({ x, y: y + 2, base64: tile.toDataURL('image/webp', 1).split(',')[1] })
      }
    window.shared = { count: 0, mode: 'reject', scene: 'blank' }
    const s = window.shared
    function draw() {
      g.fillStyle = '#070809'
      g.fillRect(0, 0, 960, 540)
      if (s.scene === 'blank') return
      g.drawImage(world, 0, -128)
      if (s.scene !== 'player') return
      g.save()
      g.translate(360, 200)
      g.fillStyle = '#211913'
      g.beginPath()
      g.arc(0, 0, 10, 0, Math.PI * 2)
      g.fill()
      g.strokeStyle = '#ffe574'
      g.lineWidth = 1.5
      g.beginPath()
      g.arc(0, 0, 7.25, 0, Math.PI * 2)
      g.stroke()
      g.fillStyle = '#ffe774'
      g.fillRect(8, -1, 10, 2)
      g.beginPath()
      g.moveTo(0, -5.8)
      g.lineTo(3.85, 0)
      g.lineTo(0, 5.8)
      g.lineTo(-3.85, 0)
      g.fill()
      g.restore()
    }
    setInterval(draw, 120)
    navigator.mediaDevices.getDisplayMedia = async (options) => {
      s.count++
      s.options = options
      if (s.mode === 'reject') throw new DOMException('cancel', 'NotAllowedError')
      const feed = canvas.captureStream(4)
      const track = (s.track = feed.getVideoTracks()[0])
      track.getSettings = () => ({ displaySurface: s.mode === 'monitor' ? 'monitor' : 'window' })
      if (s.mode === 'delayed') await new Promise((resolve) => (s.allow = resolve))
      return feed
    }
    return files
  })
  for (const { x, y, base64 } of images) {
    const folder = join(dir, 'M00', 'base', '3', String(y))
    await mkdir(folder, { recursive: true })
    await writeFile(join(folder, x + '.webp'), Buffer.from(base64, 'base64'))
  }
  await page.getByLabel('本地地图目录').setInputFiles(dir)
}

const browser = await chromium.launch({ headless: true, channel: process.env.TEST_CHANNEL || 'chrome' })
const dir = await mkdtemp(join(tmpdir(), 'planner-capture-'))
let local
try {
  const file = join(dir, 'ER0000.sl2')
  const worldData = Buffer.alloc(81)
  worldData.writeUInt32LE(0x3c2a2400, 32)
  worldData.writeFloatLE(10, 20)
  await writeFile(file, saveFixture([{ mapId: 0x3c2a2400, worldData }, { slot: 2 }]))
  local = await playLocal(file, await readFile(new URL('../dist/index.html', import.meta.url), 'utf8'))
  const context = await browser.newContext({ viewport: { width: 1366, height: 800 } })
  const errors = [],
    outside = []
  context.setDefaultTimeout(8000)
  context.on('page', (p) => p.on('pageerror', (e) => errors.push(e.message)))
  context.on('request', (req) => {
    if (/^https?:/.test(req.url()) && new URL(req.url()).origin !== new URL(local.url).origin)
      outside.push(req.url())
  })
  const page = await context.newPage()
  const button = (name, scope = page) => scope.getByRole('button', { name, exact: true })
  const click = (name, scope) => button(name, scope).click()
  await page.goto(local.url)
  await click('更新说明')
  const notes = page.locator('.releaseNotes')
  const log = await readFile(new URL('../CHANGELOG.md', import.meta.url), 'utf8')
  assert.equal(await notes.locator('details').count(), log.match(/^## \[/gm).length)
  const version = await page.locator('meta[name=game-planner-version]').getAttribute('content')
  assert.ok((await notes.locator('summary').first().innerText()).includes(version))
  await notes.locator('summary').nth(1).click()
  await notes.locator('details').nth(1).locator('li').first().waitFor()
  await click('关闭更新说明')
  await notes.locator('details').first().waitFor({ state: 'detached' })
  const [popup] = await Promise.all([context.waitForEvent('page'), click('打开攻略浮窗')])
  await popup.setViewportSize({ width: 342, height: 402 })
  await click('游戏存档')
  await click('读取指定存档')
  await page.getByLabel('存档角色').selectOption('0')
  await click('世界地图')
  await captureFixture(page, join(dir, 'tiles'))
  await click('画面识别')
  const panel = page.getByRole('dialog', { name: '画面识别设置' })
  const enable = async (mode) => {
    await page.evaluate((mode) => (window.shared.mode = mode), mode)
    await click('选择游戏窗口并开启', panel)
  }
  const stopped = async () =>
    assert.equal(await page.evaluate(() => window.shared.track.readyState), 'ended')
  const mini = popup.locator('.miniFrame')
  assert.equal(await page.evaluate(() => window.shared.count), 0)
  await enable('reject')
  await panel.getByText(/已取消或未授权/).waitFor()
  await enable('monitor')
  await panel.getByText(/请只选游戏窗口/).waitFor()
  await stopped()
  await enable('delayed')
  await click('停止识别', panel)
  await page.evaluate(() => window.shared.allow())
  await stopped()
  await enable('window')
  await panel.locator('canvas').waitFor()
  assert.equal(await page.evaluate(() => window.shared.options.audio), false)
  await mini.locator('[data-center=save]').waitFor()
  assert.equal(await mini.getAttribute('data-x'), '3722')
  await page.evaluate(() => (window.shared.scene = 'terrain'))
  await panel.getByText(/地图已对齐/).waitFor()
  assert.equal(await panel.locator('.capturePlayer').count(), 0)
  await page.evaluate(() => (window.shared.scene = 'player'))
  await panel.getByText('已识别角色位置').waitFor()
  await mini.locator('[data-center=screen]').waitFor()
  assert.ok(Math.abs(+(await mini.getAttribute('data-x')) - 2880) < 16)
  assert.ok(Math.abs(+(await mini.getAttribute('data-y')) - 6720) < 16)
  await click('原图标记', popup)
  await popup.locator('.capturePin').first().waitFor()
  await click('小地图', popup)
  await page.evaluate(() => (window.shared.scene = 'blank'))
  await panel.getByText('等待游戏大地图').waitFor()
  await mini.locator('[data-center=screen]').waitFor()
  await click('暂停并校准', panel)
  const canvas = panel.locator('canvas')
  async function pick(x, y) {
    const box = await canvas.boundingBox()
    await page.mouse.click(box.x + (x * box.width) / 960, box.y + (y * box.height) / 540)
  }
  const graces = mapPoints.filter(
    (p) => p.layer === 'M00' && p.kind === 'grace' && p.y > 5500 && p.y < 8800 && p.x < 7300,
  )
  const a = graces[0],
    b = graces.find((p) => Math.hypot(p.x - a.x, p.y - a.y) > 1800)
  for (const p of [a, b]) {
    await panel.getByLabel('校准赐福').selectOption(p.id)
    await pick(p.x / 8, p.y / 8 - 640)
  }
  await panel.getByText(/请点画面中的角色图标/).waitFor()
  await pick(500, 302)
  await popup.getByText(/画面手动校准/).waitFor()
  assert.ok(Math.abs(+(await mini.getAttribute('data-x')) - 4000) < 18)
  await click('继续识别', panel)
  await click('关闭识别设置')
  await click('浮窗看这里')
  await mini.locator('[data-center=manual]').waitFor()
  await page.evaluate(() => (window.shared.scene = 'player'))
  await popup.getByText('已识别角色位置').waitFor()
  await mini.locator('[data-center=manual]').waitFor()
  await click('跟随定位', popup)
  await mini.locator('[data-center=screen]').waitFor()
  await click('关闭世界地图')
  await page.evaluate(() => (window.shared.scene = 'blank'))
  await popup.getByText('等待游戏大地图').waitFor()
  worldData.writeFloatLE(30, 20)
  await writeFile(file, saveFixture([{ mapId: 0x3c2a2400, worldData, seconds: 345 }, { slot: 2 }]))
  const sync = page.getByRole('checkbox', { name: '自动同步' })
  await sync.check()
  await popup.locator('.miniFrame[data-x="3742"] [data-center=save]').waitFor()
  await sync.uncheck()
  await page.evaluate(() => (window.shared.scene = 'player'))
  await mini.locator('[data-center=screen]').waitFor()
  await click('世界地图')
  await page.evaluate(() => window.shared.track.dispatchEvent(new Event('ended')))
  await stopped()
  await mini.locator('[data-center=save]').waitFor()
  await click('画面识别')
  await enable('window')
  await panel.locator('canvas').waitFor()
  await click('关闭识别设置')
  await click('关闭世界地图')
  await page.getByLabel('存档角色').selectOption('2')
  await stopped()
  await click('世界地图')
  await click('画面识别')
  await enable('window')
  await panel.locator('canvas').waitFor()
  await click('关闭识别设置')
  await click('关闭世界地图')
  await click('关闭存档面板')
  assert.match(await button('游戏存档').innerText(), /共享中/)
  assert.match(await button('游戏存档').getAttribute('title'), /打开存档面板后点「停止识别」/)
  await click('游戏存档')
  assert.equal(await page.evaluate(() => window.shared.track.readyState), 'live')
  await click('停止识别')
  await stopped()
  await click('世界地图')
  await click('画面识别')
  await enable('window')
  await panel.locator('canvas').waitFor()
  await page.evaluate(() => window.dispatchEvent(new Event('pagehide')))
  await stopped()
  assert.deepEqual(errors, [])
  assert.deepEqual(outside, [])
  console.log('离线更新说明、授权、选择窗口、画面校准、原图标记、手动优先与结束共享通过')
} finally {
  await browser.close()
  local?.server.close()
  local?.server.closeAllConnections()
  await rm(dir, { recursive: true, force: true })
}
