import { chromium } from 'playwright-core'
import assert from 'node:assert/strict'
import { mkdir } from 'node:fs/promises'
import { project, initial, optKeys, nodes, restore, prepared } from './model.ts'
import { assign } from '../../src/planning/arsenal.ts'
const out = '.test-output/journey/'
await mkdir(out, { recursive: true })
for (const cliff of [false, true]) {
  for (let mask = 0; mask < 2 ** optKeys.length; mask++) {
    const p = {
      name: initial.name,
      checked: [],
      min: { loretta: 4 },
      mine: true,
      cliff,
      optional: optKeys.filter((_, i) => mask & (1 << i)),
      fights: nodes.filter((x) => x.site).map((x) => x.id),
    }
    const j = project(restore(p))
    assert.equal(j.battles.filter((x) => x.source).length, 9)
    assert.ok(!j.idx('charm') || j.idx('charm') < j.idx('delivered'))
    assert.equal(new Set(j.items.map((x) => x.id)).size, j.items.length)
    assert.ok(j.groups.every((g) => g.phase < 5))
  }
}
const first = project(initial)
const greyoll = first.battles.find((x) => x.id === 'site/greyoll')
assert.equal(greyoll.sheet.cash, 7500)
assert.equal(
  greyoll.sheet.frame.events.some((e) => e.source === 'greyoll'),
  false,
)
const pre = project(prepared(initial, assign(first.v.d, 'site/greyoll', 'veil', 4)))
assert.ok(pre.battles.find((x) => x.id === 'site/greyoll').slots[0].actual < 4)
assert.equal(
  pre.battles.find((x) => x.id === 'loretta').sheet.cash,
  first.battles.find((x) => x.id === 'loretta').sheet.cash,
)
assert.equal(pre.items.filter((x) => x.id === 'greyoll').length, 1)
const browser = await chromium.launch({ channel: process.env.TEST_CHANNEL || 'chrome', headless: true })
try {
  for (const width of [1366, 900, 768, 390, 360, 320]) {
    const page = await browser.newPage({
      viewport: { width, height: width === 320 ? 670 : 820 },
      offline: true,
    })
    page.setDefaultTimeout(3000)
    const errors = []
    page.on('pageerror', (e) => {
      errors.push(e.message)
      console.log(e.message)
    })
    const shot = (name) => page.screenshot({ path: out + width + '-' + name + '.png' })
    const click = (name) => page.getByRole('button', { name, exact: true }).click()
    const phase = async (i) =>
      width <= 760
        ? page.getByLabel('切换阶段').selectOption(String(i))
        : page.locator('.phaseLinks button').nth(i).click()
    const inspect = async (name) => {
      const bad = await page.evaluate(() =>
        [
          ...document.querySelectorAll(
            'header,.shell,nav,.chapters,.todo,.tasks,.atlas,.details,.goals,.hero,.mapbar,.task,.inspector',
          ),
        ]
          .filter((el) => el.scrollWidth > el.clientWidth + 1)
          .map((el) => el.className),
      )
      assert.deepEqual(bad, [], width + ' ' + name + ' overflow ' + bad)
      await shot(name)
    }
    const aligned = async (selector) => {
      const rows = await page.locator(selector).evaluateAll((labels) =>
        labels
          .filter((el) => el.getClientRects().length)
          .map((el) => {
            const box = el.querySelector('input').getBoundingClientRect()
            const text = el.querySelector('span').getBoundingClientRect()
            return {
              left: box.left,
              width: box.width,
              height: box.height,
              gap: text.left - box.right,
              center: Math.abs(box.top + box.height / 2 - text.top - text.height / 2),
            }
          }),
      )
      assert.ok(rows.length > 0)
      for (const r of rows) {
        assert.equal(r.left, rows[0].left)
        assert.equal(r.width, 16)
        assert.equal(r.height, 16)
        assert.equal(r.gap, 8)
        assert.ok(r.center <= 1)
      }
    }
    const find = async (q) => {
      const input = page.getByLabel('查找节点')
      await input.fill(q)
      await input.press('Enter')
    }
    try {
      await page.goto(new URL('offline/index.html#run/grace', import.meta.url).href)
      await page.locator('.current').waitFor()
      await inspect('home')
      const pos = await page.locator('.atlasInner .mapCanvas').boundingBox()
      assert.ok(pos.y >= 0 && pos.y + pos.height <= page.viewportSize().height && pos.height >= 120)
      await click('修改计划名称')
      await page.getByLabel('计划名称').fill('我的月隐周目')
      await page.getByLabel('计划名称').press('Enter')
      if (width <= 760) {
        await page.locator('.fold').click()
        assert.equal(await page.locator('.atlas').isVisible(), false)
        await page.locator('.fold').click()
      }
      await click('地图定位宁姆格福 第1站')
      assert.equal(await page.locator('.current').getAttribute('data-item'), 'left')
      await click('勾选取得左符节')
      await click('地表')
      await click('放大地图')
      await page.locator('dialog[open] .mode button').last().click()
      await shot('map')
      await page.locator('dialog[open] button[aria-label=收起地图]').click()
      await click('本段')
      await click('调整取得左符节')
      assert.equal(await page.locator('[data-node]').count(), 53)
      assert.equal(await page.locator('.readiness').count(), 0)
      assert.match(await page.locator('.inspector').innerText(), /海德要塞/)
      await inspect('explore')
      await find('罗蕾塔')
      const ready = page.locator('.inspector .readiness')
      await ready.waitFor()
      assert.equal(await ready.getAttribute('data-check'), 'loretta')
      assert.match(await page.locator('.inspector').innerText(), /战前准备/)
      assert.equal(await page.locator('.parent').count(), 0)
      assert.doesNotMatch(
        await page.locator('.inspector').innerText(),
        /进场与奖励|来源库|收支明细|战利品与圣杯|法术与触媒|持握与加点|材料与全部来源|取材偏好与加点/,
      )
      await inspect('battle')
      await page.locator('.stoneSettings summary').click()
      assert.equal(await page.getByLabel('来源范围').inputValue(), '本场')
      await page.getByLabel('来源范围').selectOption('全部')
      await page.getByLabel('搜索来源').fill('瑟利亚')
      assert.ok((await page.locator('.originSource').count()) > 0)
      await aligned('.originSource .checkLine')
      await inspect('sources')
      await click('取材偏好')
      await aligned('.planOptions .checkLine')
      const offsets = await page
        .locator('.settingLine select,.settingLine input')
        .evaluateAll((els) => els.map((e) => e.getBoundingClientRect().left))
      assert.equal(new Set(offsets).size, 1)
      await page.getByLabel('默认取材方式').selectOption('buy')
      assert.match(await ready.innerText(), /13,790 卢恩/)
      await click('撤销')
      await click('起始库存')
      await page.getByLabel('起始卢恩').waitFor()
      await page.locator('.stoneSettings summary').click()
      const minimum = page.locator('.inspector [data-weapon=veil] select')
      assert.equal(await minimum.inputValue(), '4')
      assert.equal(await minimum.locator('option').last().innerText(), '+10')
      const supply = page.locator('[data-node=greyoll]')
      assert.equal(await supply.getAttribute('data-supply'), 'loretta')
      assert.match(await supply.innerText(), /罗蕾塔前/)
      assert.match(await supply.getAttribute('class'), /associated/)
      await page.locator('.branchLink').click()
      await click('排除桂奥尔')
      assert.equal(await supply.getAttribute('data-supply'), null)
      await click('撤销')
      assert.equal(await supply.getAttribute('data-supply'), 'loretta')

      await page.getByLabel('取材偏好').selectOption('buy')
      await click('返回本场准备')
      assert.match(await ready.innerText(), /13,790 卢恩/)
      await click('撤销')
      assert.match(await ready.innerText(), /19,790 卢恩/)
      await minimum.selectOption('3')
      await click('采用 +3')
      await click('在清单中查看')
      assert.equal(await page.locator('[data-item=stone4]').count(), 0)
      await click('撤销')
      assert.equal(await page.locator('[data-item=stone4]').count(), 1)
      assert.equal(await page.locator('[data-item=greyoll]').count(), 1)
      await phase(2)
      await click('调整向菈妮交刀')
      await click('交刀前补拿护符')
      await page.locator('dialog[open]').waitFor()
      assert.match(await page.locator('dialog[open]').innerText(), /琥珀星光/)
      await shot('preview')
      await click('应用改线')
      await click('返回清单')
      assert.equal(await page.locator('.current').getAttribute('data-item'), 'delivered')
      assert.equal(await page.locator('.riskline').count(), 0)
      await page.reload()
      await page.locator('.current').waitFor()
      assert.equal(await page.locator('.name').innerText(), '我的月隐周目')
      assert.equal(await page.locator('.current').getAttribute('data-item'), 'delivered')
      await phase(1)
      await page.locator('[data-item=charm]').waitFor()
      assert.equal(await page.locator('[data-item=left] .tick').getAttribute('aria-pressed'), 'true')
      await inspect('revisit')
      await click('周目目标')
      await click('少走步骤')
      await inspect('goals')
      await click('预览改线')
      await click('应用改线')
      assert.match(await page.locator('[data-node=cliff]').innerText(), /第/)
      await click('周目目标')
      await click('打开规划网')
      await find('双英雄石像鬼')
      await page.getByLabel('选择后续战斗').selectOption('astel')
      await click('加入试排')
      assert.equal(await ready.getAttribute('data-check'), 'site/roots')
      await click('在清单中查看')
      await page.locator('[data-item=roots]').waitFor()
      await inspect('roots')
      await page.goto(new URL('offline/index.html#plan/loretta', import.meta.url).href)
      await ready.waitFor()
      await click('人物等级与属性')
      await page.getByLabel('要求生命力').fill('30')
      await click('应用本场要求')
      assert.match(await ready.innerText(), /生命力未填/)
      await click('武器持握')
      assert.match(await ready.innerText(), /单手需要 力气 12 · 灵巧 18 · 智力 23/)
      await click('名刀月隐双手')
      assert.match(await ready.innerText(), /双手需要 力气 8 · 灵巧 18 · 智力 23/)
      assert.match(await ready.innerText(), /等级 22/)
      await inspect('grip')
      await click('名刀月隐单手')
      await click('起始面板')
      await page.getByLabel('初始瓶数').fill('6')
      await page.getByLabel('初始强化').fill('2')
      await click('应用全程面板')
      assert.match(await ready.innerText(), /圣杯 6 瓶 \+2/)
      await click('法术')
      assert.deepEqual(await page.getByLabel('法术类型').locator('option').allTextContents(), [
        '魔法',
        '祷告',
      ])
      await page.getByLabel('法术名称').fill('辉石魔砾')
      await page.getByLabel('取得时间', { exact: true }).selectOption('start')
      await click('加入清单')
      assert.match(await ready.innerText(), /缺 法杖/)
      await page.getByLabel('辉石魔砾本场需要').uncheck()
      assert.doesNotMatch(await ready.innerText(), /缺 法杖/)
      await page.getByLabel('辉石魔砾本场需要').check()
      await click('法术')
      await click('添加武器')
      await click('法杖')
      await page.getByLabel('法杖名称').fill('陨石杖')
      await page.getByLabel('武器取得时间').selectOption('>loretta')
      await click('添加法杖')
      assert.match(await ready.innerText(), /缺 法杖/)
      await ready.locator('.toolArm summary').click()
      await page.getByLabel('陨石杖取得时间').selectOption('<loretta')
      assert.doesNotMatch(await ready.innerText(), /缺 法杖/)
      await click('撤销')
      assert.match(await ready.innerText(), /缺 法杖/)
      await click('添加武器')
      await click('添加打刀')
      assert.equal(await ready.locator('[data-weapon=uchi] select option').last().innerText(), '+25')
      await click('强化优先级')
      await click('上调打刀优先级')
      await click('收起优先级')
      await page.reload()
      await ready.waitFor()
      assert.equal(await ready.locator('[data-weapon]').first().getAttribute('data-weapon'), 'uchi')
      assert.match(await ready.innerText(), /生命力未填/)
      assert.match(await ready.innerText(), /缺 法杖/)
      await inspect('loadout')
      await click('试排战斗顺序')
      await page.getByRole('button', { name: /全部战斗/ }).click()
      await click('提前碎星')
      assert.match(await page.locator('.trialPage').innerText(), /需先完成碎星祭典/)
      await click('提前马卡尔')
      await click('采用试排')
      assert.equal(await page.locator('[role=alert]').count(), 0)
      const rank = async (id) =>
        Number(
          (await page.locator('[data-node="' + id + '"] small').innerText()).match(/第 (\d+) 步/)[1],
        )
      assert.ok((await rank('killed')) < (await rank('loretta')))
      await click('撤销')
      assert.ok((await rank('killed')) > (await rank('loretta')))
      await find('灾厄影子')
      assert.equal(await ready.getAttribute('data-check'), 'shadow')
      await find('名刀月隐')
      await click('本场使用名刀月隐')
      assert.match(await ready.innerText(), /战后才取得/)
      await page.goto(new URL('offline/index.html#run/delivered', import.meta.url).href)
      await page.locator('[data-item=delivered].current').waitFor()
      page.once('dialog', (d) => d.accept())
      await click('恢复示例')
      await page.locator('.current').waitFor()
      await page.goto(new URL('offline/index.html#plan/loretta', import.meta.url).href)
      assert.equal(await page.locator('[data-pickup]').count(), 0)
      await click('补给支线')
      await click('圣杯补给')
      assert.equal(await page.locator('.stoneSettings,.readiness,.toList').count(), 0)
      await aligned('.flaskPick')
      const pick = (id) => page.locator('[data-pickup="' + id + '"] input')
      await pick('manor').check()
      await pick('bellum').check()
      const counts = () => page.locator('.flaskSummary strong').allTextContents()
      assert.deepEqual(await counts(), ['4 瓶 +0', '5 瓶 +1'])
      await click('撤销')
      assert.deepEqual(await counts(), ['4 瓶 +0', '5 瓶 +0'])
      await pick('bellum').check()
      await inspect('flasks')
      await pick('bellum').press('Escape')
      await ready.waitFor()
      await find('桂奥尔')
      await click('补给支线')
      await click('圣杯补给')
      assert.match(await page.locator('.flaskSummary').innerText(), /桂奥尔进场/)
      assert.deepEqual(await counts(), ['4 瓶 +0', '5 瓶 +1'])
      await click('返回本场准备')
      await click('在清单中查看')
      await page.reload()
      const task = page.locator('[data-item=flask-bellum]')
      await task.locator('.taskName').click()
      assert.match(await page.locator('.atlasInner .regionInfo').textContent(), /第 2 步后.*彼鲁姆教堂/)
      assert.match(await page.locator('.inlineNote').innerText(), /圣杯为 5 瓶 \+1/)
      await inspect('flask-map')
      if (width > 760) await page.locator('.atlasInner .placeLinks button').click()
      else await task.locator('.editStep').click()
      await page.locator('[data-pickup=bellum][data-current=true]').waitFor()
      assert.ok(await pick('bellum').isChecked())
      assert.deepEqual(await counts(), ['5 瓶 +1', '5 瓶 +1'])
      await click('返回清单')
      assert.equal(await page.locator('.current').getAttribute('data-item'), 'flask-bellum')
      await task.locator('.editStep').click()
      await pick('bellum').uncheck()
      await click('撤销')
      await click('返回清单')
      assert.equal(await page.locator('.current').getAttribute('data-item'), 'flask-bellum')
      await task.locator('.editStep').click()
      await pick('bellum').uncheck()
      await click('返回清单')
      assert.equal(await task.count(), 0)
      assert.equal(await page.locator('[data-item=flask-manor]').count(), 1)
      await page.goto(new URL('offline/index.html#plan/loretta', import.meta.url).href)
      await click('人物等级与属性')
      await click('起始面板')
      await page.getByLabel('初始瓶数').fill('13')
      await click('应用全程面板')
      await click('补给支线')
      await click('圣杯补给')
      for (const id of ['outer', 'junction', 'haight']) await pick(id).check()
      assert.deepEqual(await counts(), ['13 瓶 +0', '14 瓶 +0'])
      const tops = await page
        .locator('.flaskSummary strong')
        .evaluateAll((els) => els.map((e) => e.getBoundingClientRect().top))
      assert.equal(tops[0], tops[1])
      await inspect('capacity')
      assert.deepEqual(errors, [])
      console.log(width, 'passed')
    } catch (e) {
      await shot('error')
      throw e
    } finally {
      await page.close()
    }
  }
} finally {
  await browser.close()
}
