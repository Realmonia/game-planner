import { viewports } from './ui-profile.mjs'
import assert from 'node:assert/strict'
import { chromium } from 'playwright-core'
import { mkdir } from 'node:fs/promises'
const out = '.test-output/official-journey/'
await mkdir(out, { recursive: true })
const browser = await chromium.launch({ headless: true, channel: process.env.TEST_CHANNEL || 'chrome' })
try {
  for (const width of viewports('journey')) {
    const page = await browser.newPage({
      offline: true,
      viewport: { width, height: width <= 390 ? 730 : 820 },
    })
    page.setDefaultTimeout(3200)
    const errors = []
    page.on('pageerror', (e) => {
      errors.push(e.message)
      console.error(e.message)
    })
    const button = (name) => page.getByRole('button', { name, exact: true })
    const click = (name) => button(name).click()
    const input = (name) => page.getByLabel(name, { exact: true })
    const inspect = async (name) => {
      const overflow = await page
        .locator(
          '.goals,.hero,.goalEditor,.goalResult,.goal,.goalPicker[open],.dialog[open],.details,.run,.tasks,.shell,.atlas',
        )
        .evaluateAll((els) =>
          els
            .filter((el) => el.clientWidth && el.scrollWidth > el.clientWidth + 1)
            .map((el) => el.className),
        )
      assert.deepEqual(overflow, [], width + ' ' + name + ' overflow ' + overflow)
      await page.screenshot({ path: out + width + '-goal-' + name + '.png' })
    }
    const find = async (q) => {
      await input('查找节点').fill(q)
      await input('查找节点').press('Enter')
    }
    const node = (k) => page.locator('[data-node="' + k + '"]')
    const mode = (k) => page.locator('[data-target="' + k + '"] select')
    const picked = (id) => page.locator('[data-pickup="' + id + '"] input')
    const level = page.locator('.readiness [data-weapon=veil] select')
    try {
      await page.goto(new URL('../dist/index.html', import.meta.url).href)
      await button('生成路线').waitFor()
      assert.ok(await button('生成路线').isDisabled())
      await inspect('empty')
      await click('执行清单')
      await click('选择周目目标')
      await input('周目名称').fill('我的蓝剑周目')
      await input('用一句话规划').fill('拿月隐，完成菈妮支线，尽量少打 Boss 通关')
      await click('解析目标')
      assert.equal(await page.locator('[data-target]').count(), 3)
      await click('添加目标')
      await click('战斗')
      await input('搜索目标').fill('罗蕾塔')
      await inspect('picker')
      await page.locator('.pickList button').click()
      await click('完成选择')
      await mode('loretta').selectOption('exclude')
      assert.ok(await button('生成路线').isDisabled())
      assert.match(await page.locator('.goalSummary').innerText(), /排除/)
      await click('移除目标禁卫骑士罗蕾塔')
      await page.reload()
      assert.equal(await input('周目名称').inputValue(), '我的蓝剑周目')
      await inspect('first')
      await click('生成路线')
      await node('veil').waitFor()
      await find('罗蕾塔')
      await click('本场使用名刀月隐')
      await level.selectOption('3')
      await click('采用 +3')
      await click('人物等级与属性')
      await input('本场灵巧').fill('13')
      await input('本场智力').fill('23')
      await click('应用本场数值')
      await click('护符')
      await click('观星少女的传说')
      assert.match(await page.locator('.character').innerText(), /需先交出猎杀指头刀/)
      await click('观星少女的传说')
      await click('义手剑士的传说')
      await click('安排前置战斗')
      assert.match(await page.locator('.statsLine').innerText(), /灵巧 18/)
      assert.match(await page.locator('.statsLine').innerText(), /智力 23/)
      await inspect('stats')
      await click('人物等级与属性')
      await click('标为重点战斗')
      await click('补给支线')
      await click('圣杯补给')
      await picked('manor').check()
      await click('返回本场准备')
      await click('在清单中查看')
      await page.locator('[data-item=loretta] .tick').click()
      await click('路线规划')
      await find('大升降机')
      await click('改走古遗迹断崖')
      await click('应用改线')
      assert.match(await node('cliff').innerText(), /第/)
      await find('罗蕾塔')
      await click('周目目标')
      await click('魔力对蝎')
      await click('预览改线')
      assert.match(await page.locator('.dialog').innerText(), /相对顺序不变/)
      await inspect('preview')
      await click('取消')
      await click('路线规划')
      assert.match(await node('charm').innerText(), /未排入/)
      await page.reload()
      await click('周目目标')
      await click('预览改线')
      await click('应用改线')
      assert.match(await node('charm').innerText(), /第/)
      assert.match(await node('cliff').innerText(), /第/)
      assert.equal(await level.inputValue(), '3')
      await button('取消重点战斗').waitFor()
      await click('撤销')
      assert.match(await node('charm').innerText(), /未排入/)
      await click('周目目标')
      await click('魔力对蝎')
      await click('预览改线')
      await click('应用改线')
      await page.reload()
      assert.equal(await level.inputValue(), '3')
      await click('补给支线')
      await click('圣杯补给')
      assert.ok(await picked('manor').isChecked())
      await click('执行清单')
      assert.equal(await page.locator('[data-item=loretta] .tick').getAttribute('aria-pressed'), 'true')
      await inspect('replanned')
      await click('完整工作台')
      await click('周目菜单')
      await click('应用并返回周目')
      await find('罗蕾塔')
      assert.match(await page.locator('.statsLine').innerText(), /智力 23/)
      assert.equal(await level.inputValue(), '3')
      await click('执行清单')
      assert.equal(await page.locator('[data-item=loretta] .tick').getAttribute('aria-pressed'), 'true')
      await click('周目目标')
      await click('从零开始')
      await click('亚坛高原')
      await page.getByRole('checkbox', { name: /不打 Boss/ }).check()
      await click('预览改线')
      assert.match(await page.locator('.dialog').innerText(), /重置配装/)
      await click('应用改线')
      assert.match(await node('veil').innerText(), /未排入/)
      await click('补给支线')
      await picked('haight').check()
      await click('执行清单')
      await page.locator('[data-item=flask-haight] .editStep').click()
      assert.ok(await picked('haight').isChecked())
      await click('返回清单')
      await inspect('explore')
      assert.deepEqual(errors, [])
      console.log(
        width,
        'fresh goals, edits, preserving manual choices, undo, reload and non-combat route passed',
      )
    } catch (e) {
      await page.screenshot({ path: out + width + '-goals-error.png' })
      throw e
    } finally {
      await page.close()
    }
  }
} finally {
  await browser.close()
}
