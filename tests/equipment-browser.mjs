import { viewports } from './ui-profile.mjs'
import assert from 'node:assert/strict'
import { giantPlan, maleniaPlan } from './giant-fixture.mjs'
import { chromium } from 'playwright-core'
import { mkdir } from 'node:fs/promises'
const browser = await chromium.launch({ channel: process.env.TEST_CHANNEL || 'chrome', headless: true })
const out = '.test-output/equipment/'
await mkdir(out, { recursive: true })
try {
  for (const width of viewports('equipment')) {
    const page = await browser.newPage({
      offline: true,
      viewport: { width, height: width === 1366 ? 920 : 750 },
    })
    page.setDefaultTimeout(4300)
    const errors = []
    page.on('pageerror', (e) => {
      errors.push(e.message)
      console.log(e.message)
    })
    const click = (name) => page.getByRole('button', { name, exact: true }).click()
    const inspect = async (name) => {
      const overflow = await page
        .locator(
          '.outfitCard,.kitGrid,.kitTile,.kitSettings,.kitDialog[open],.kitResults,.kitOption,.goals,.kitFoot,.run,.kitBattle,.fightSupplies,.fightSupplies button',
        )
        .evaluateAll((es) =>
          es.filter((e) => e.clientWidth && e.scrollWidth > e.clientWidth + 2).map((e) => e.className),
        )
      assert.deepEqual(overflow, [], width + name + ' ' + overflow)
      await page.screenshot({ path: out + width + '-' + name + '.png' })
    }
    const pick = async (s, name, owned = false) => {
      await click(s === '法术' ? '添加法术' : '选择' + s)
      await page.getByLabel('搜索装备', { exact: true }).fill(name)
      const hit = page.locator('.kitOption').filter({ hasText: name }).first()
      await hit.waitFor()
      if (s === '左手') await inspect('search')
      await hit
        .getByRole('button')
        .nth(owned ? 1 : 0)
        .click()
      await page.locator('.kitDialog[open]').waitFor({ state: 'hidden' })
    }
    try {
      await page.goto(new URL('../dist/index.html?planner', import.meta.url).href)
      await pick('右手', '打刀', true)
      await pick('右手战灰', '居合')
      await pick('左手', '陨石杖')
      await pick('头部', '双贤辉石头罩')
      await pick('身体', '骑士铠甲')
      await pick('手部', '骑士臂甲')
      await pick('腿部', '骑士腿甲')
      await pick('护符 1', '拉达冈的糜烂烙印')
      await pick('法术', '辉石魔砾')
      await page.getByLabel('配装成型时点').selectOption('wolf')
      await page.reload()
      await page.getByRole('button', { name: '选择右手 · 打刀', exact: true }).waitFor()
      await inspect('goals')
      await click('生成路线')
      await page.locator('[data-node=wolf]').click()
      await page.locator('.kitBattle').waitFor()
      assert.match(await page.locator('.kitBattle').innerText(), /陨石杖/)
      await inspect('kit')
      await click('执行清单')
      await page.locator('.taskName').filter({ hasText: '陨石杖' }).first().waitFor()
      await click('周目目标')
      await click('选择左手 · 陨石杖')
      await page.locator('.kitChosen button').click()
      assert.match(await page.locator('.kitProblem').textContent(), /法杖/)
      await click('预览改线')
      await click('应用改线')
      await page.reload()
      await click('周目目标')
      await page.getByRole('button', { name: '选择左手', exact: true }).waitFor()
      // Reopen a saved beta.1 plan with missing equipment on a non-deadline boss.
      await page.evaluate(
        (plan) =>
          localStorage.setItem(
            'gp.journey.1',
            JSON.stringify({ plan, page: 'plan', anchor: 'giant', selected: 'giant', back: false }),
          ),
        giantPlan(),
      )
      await page.reload()
      await page.getByRole('button', { name: '补给支线', exact: true }).waitFor()
      assert.equal(await page.locator('.kitBattle').count(), 0)
      await click('补给支线')
      const supply = page.locator('.fightSupplies')
      await supply.waitFor()
      await inspect('supply')
      assert.match(await supply.innerText(), /感应 15 → 20/)
      const arrange = (name) => supply.getByRole('button', { name: new RegExp('安排' + name) }).click()
      await arrange('玛莉卡')
      await arrange('尸山血海')
      await supply.getByRole('status').waitFor()
      const why = page.getByRole('button', { name: '为什么安排血指老翁' })
      assert.match(await why.innerText(), /尸山血海.*火焰巨人前/)
      const savedBefore = await page.evaluate(() => localStorage.getItem('gp.journey.1'))
      await why.click()
      const note = page.locator('.supplyReason').filter({ has: why })
      assert.match(await note.innerText(), /安歇教堂/)
      assert.match(await note.innerText(), /若排除此战.*火焰巨人前.*未取得尸山血海/)
      assert.equal(await page.evaluate(() => localStorage.getItem('gp.journey.1')), savedBefore)
      await note.scrollIntoViewIfNeeded()
      await inspect('why')
      await why.click()
      await click('撤销操作')
      await arrange('尸山血海')
      await click('返回本场准备')
      await page.reload()
      assert.match(await page.locator('.weaponCard').first().innerText(), /达到 \+1/)
      assert.equal(await page.locator('.kitBattle').count(), 0)
      assert.match(await page.locator('.statsLine').innerText(), /感应 20/)
      await inspect('ready')
      await page.evaluate(
        (plan) =>
          localStorage.setItem(
            'gp.journey.1',
            JSON.stringify({ plan, page: 'plan', anchor: 'giant', selected: 'giant', back: false }),
          ),
        maleniaPlan(),
      )
      await page.reload()
      const gap = page.getByRole('button', { name: /米凯拉的锋刃.*未取得尸山血海.*怎么补/ })
      await gap.click()
      await supply.waitFor()
      assert.match(await supply.innerText(), /安歇教堂/)
      assert.match(await supply.innerText(), /洛德符节已满足/)
      await inspect('side-gap')
      await arrange('尸山血海')
      await gap.waitFor({ state: 'detached' })
      await click('撤销操作')
      await gap.waitFor()
      await click('补给支线')
      await supply.waitFor()
      await arrange('尸山血海')
      await click('返回本场准备')
      await page.reload()
      await page.locator('[data-node="malenia"]').click()
      await page.locator('.weaponCard .good').first().waitFor()
      assert.match(await page.locator('.weaponCard').first().innerText(), /达到 \+1/)
      await inspect('side-ready')
      // An equipment-only objective must drive the real planner and checklist,
      // even when the encounter itself drops no item (a chest opens afterwards).
      await page.addInitScript(() => localStorage.removeItem('gp.journey.1'))
      await page.goto(new URL('../dist/index.html?planner', import.meta.url).href)
      await page.reload()
      await pick('左手', '颜面盾')
      await click('生成路线')
      await page.locator('[data-node=doublePumpkin]').waitFor()
      await click('执行清单')
      const tasks = page.locator('.taskName')
      await tasks.filter({ hasText: '颜面盾' }).first().waitFor()
      assert.match((await tasks.allTextContents()).join('|'), /双南瓜头.*颜面盾/)
      await inspect('chest-after-encounter')
      assert.deepEqual(errors, [])
      console.log(width + ' equipment, draft, deadline, execution, replan passed')
    } catch (e) {
      await page.screenshot({ path: out + width + '-failure.png' })
      throw e
    } finally {
      await page.close()
    }
  }
} finally {
  await browser.close()
}
