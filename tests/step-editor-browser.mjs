import assert from 'node:assert/strict'
import { mkdir, readFile } from 'node:fs/promises'
import { chromium } from 'playwright-core'
import { derive, emptyIntent } from '../src/journey/goals.ts'
import { blank } from '../src/journey/model.ts'

const out = '.test-output/steps/'
await mkdir(out, { recursive: true })
const browser = await chromium.launch({ headless: true, channel: process.env.TEST_CHANNEL || 'chrome' })
try {
  const page = await browser.newPage({ offline: true, viewport: { width: 1366, height: 768 } })
  page.setDefaultTimeout(4000)
  const errors = []
  page.on('pageerror', (e) => errors.push(e.message))
  page.on('dialog', (d) => d.accept())
  const button = (name) => page.getByRole('button', { name, exact: true })
  const click = (name) => button(name).click()
  const row = (id) => page.locator('[data-step="' + id + '"]')
  const steps = () => page.locator('.stepRow').evaluateAll((rows) => rows.map((r) => r.dataset.step))
  const session = () => page.evaluate(() => JSON.parse(localStorage.getItem('gp.journey.1')))
  const shot = (name) => page.screenshot({ path: out + name + '.png' })
  const seed = async (...keys) => {
    const { plan } = derive(
      blank(),
      { ...emptyIntent(), targets: keys.map((key) => ({ mode: 'must', key })) },
      [],
    )
    await page.evaluate(
      (plan) =>
        localStorage.setItem(
          'gp.journey.1',
          JSON.stringify({
            page: 'plan',
            selected: plan.order[0],
            anchor: plan.order[0],
            back: false,
            plan,
          }),
        ),
      plan,
    )
    await page.reload()
    await button('步骤排序').waitFor()
    return plan.order
  }
  await page.goto(new URL('../dist/index.html', import.meta.url).href)
  await button('生成路线').waitFor()
  const original = await seed('hold', 'wolf', 'queen')
  await shot('planning')
  await click('步骤排序')
  assert.deepEqual(await steps(), original)
  assert.ok(await button('应用排序').isDisabled())
  await button('下移取得学院辉石钥匙').press('Enter')
  assert.match(await page.locator('.stepDialog [role=status]').innerText(), /第 2 步.*红狼.*辉石钥匙/)
  assert.ok(await button('应用排序').isDisabled())
  assert.deepEqual((await session()).plan.order, original)
  await shot('blocked')
  await click('撤销移位')
  assert.deepEqual(await steps(), original)
  await row('hold').dragTo(row('queen'), { targetPosition: { x: 90, y: 38 } })
  const changed = ['academyKey', 'wolf', 'queen', 'hold']
  assert.deepEqual(await steps(), changed)
  assert.deepEqual((await session()).plan.order, original)
  await shot('reordered')
  await click('应用排序')
  assert.deepEqual((await session()).plan.order, changed)
  await click('撤销操作')
  assert.deepEqual((await session()).plan.order, original)
  await click('步骤排序')
  await click('下移接受邀请前往圆桌厅堂')
  await page.keyboard.press('Escape')
  assert.deepEqual((await session()).plan.order, original)
  await click('步骤排序')
  await click('下移接受邀请前往圆桌厅堂')
  await click('应用排序')
  await page.reload()
  await click('执行清单')
  assert.deepEqual((await session()).plan.order, ['academyKey', 'hold', 'wolf', 'queen'])
  const tick = (id) => page.locator('[data-item="' + id + '"] .tick')
  await tick('hold').click()
  await tick('academyKey').click()
  await tick('hold').click()
  const checked = ['academyKey']
  assert.deepEqual((await session()).plan.checked, checked)
  await page.reload()
  await click('进度回退')
  const snapshots = page.locator('.historyList button')
  assert.equal(await snapshots.count(), 3)
  await snapshots.nth(1).click()
  assert.match(await page.locator('.historyDiff').innerText(), /恢复勾选.*圆桌厅堂/)
  assert.match(await page.locator('.historyDiff').innerText(), /取消勾选.*辉石钥匙/)
  await shot('history')
  await click('取消')
  assert.deepEqual((await session()).plan.checked, checked)
  await click('进度回退')
  await snapshots.nth(1).click()
  const before = (await session()).plan
  await click('恢复勾选')
  assert.deepEqual((await session()).plan, { ...before, checked: ['hold'] })
  await click('撤销操作')
  assert.deepEqual((await session()).plan, before)
  await click('进度回退')
  await snapshots.last().click()
  await click('恢复勾选')
  await page.reload()
  await click('进度回退')
  assert.deepEqual((await session()).plan.checked, [])
  assert.match(await snapshots.first().innerText(), /回退进度前/)
  await click('恢复勾选')
  assert.deepEqual((await session()).plan, before)
  // Loading even the very same route starts an independent execution history.
  await click('我的方案')
  const [download] = await Promise.all([page.waitForEvent('download'), click('导出 JSON')])
  const file = await download.path()
  const exported = JSON.parse(await readFile(file, 'utf8'))
  assert.deepEqual(exported.route, before.order)
  assert.ok(!('snapshots' in exported) && !('checked' in exported))
  await page.getByLabel('选择方案文件').setInputFiles(file)
  await click('确认载入')
  await click('执行清单')
  await click('进度回退')
  assert.equal(await snapshots.count(), 0)
  assert.deepEqual((await session()).plan.checked, [])
  await click('关闭进度回退')
  await click('撤销操作')
  assert.deepEqual((await session()).plan, before)
  await click('进度回退')
  assert.ok((await snapshots.count()) > 0)
  await click('关闭进度回退')
  await click('打开完整示例')
  await click('进度回退')
  assert.equal(await snapshots.count(), 0)
  assert.deepEqual((await session()).plan.checked, [])
  await click('关闭进度回退')
  await click('撤销操作')
  assert.deepEqual((await session()).plan, before)
  // Corrupt optional history should not lock a player out of their intact draft.
  await page.evaluate(() => {
    const key = 'gp.journey.1'
    const state = JSON.parse(localStorage.getItem(key))
    localStorage.setItem(key, JSON.stringify({ ...state, snapshots: [{ checked: null }] }))
  })
  await page.reload()
  await click('进度回退')
  assert.equal(await snapshots.count(), 0)
  assert.deepEqual((await session()).plan, before)
  await click('关闭进度回退')

  // A snapshot is all-or-nothing, even when one of its actions survives replanning.
  await seed('hold', 'wolf')
  await click('执行清单')
  const phase = (name) => page.locator('.phaseLinks button').filter({ hasText: name }).click()
  await tick('hold').click()
  await phase('红狼')
  await tick('academyKey').click()
  assert.deepEqual((await session()).plan.checked, ['hold', 'academyKey'])
  await phase('圆桌厅堂')
  await tick('hold').click()
  await phase('红狼')
  await tick('academyKey').click()
  await click('周目目标')
  await page
    .locator('[data-target="hold"]')
    .getByRole('button', { name: /^移除目标/ })
    .click()
  await click('预览改线')
  await click('应用改线')
  await click('执行清单')
  await page.reload()
  await click('进度回退')
  const replanned = (await session()).plan
  assert.deepEqual(replanned.order, ['academyKey', 'wolf'])
  assert.deepEqual(replanned.checked, [])
  await snapshots.filter({ hasText: '已勾选 2 项' }).click()
  assert.match(await page.locator('.historyDiff').innerText(), /有 1 项已移出.*无法完整恢复/)
  assert.ok(await button('恢复勾选').isDisabled())
  await click('取消')
  assert.equal(await tick('academyKey').getAttribute('aria-pressed'), 'false')
  assert.deepEqual((await session()).plan, replanned)

  const doors = await seed('belfryNok', 'belfrySky')
  await click('步骤排序')
  await click('下移点燃瑟利亚三座灯塔')
  assert.match(await page.locator('.stepDialog [role=status]').innerText(), /魔石剑钥匙/)
  assert.ok(await button('应用排序').isDisabled())
  await page.reload()
  await button('步骤排序').waitFor()
  assert.deepEqual((await session()).plan.order, doors)
  assert.deepEqual(errors, [])
  console.log('Desktop step ordering, conflict, undo and execution history passed')
} finally {
  await browser.close()
}
