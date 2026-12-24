import { chromium } from 'playwright-core'
import assert from 'node:assert/strict'
import { mkdir } from 'node:fs/promises'
import { keys } from '../../src/games/elden-ring/progress.ts'

const folder = '.test-output/p39'
await mkdir(folder, { recursive: true })
const browser = await chromium.launch({ channel: process.env.TEST_CHANNEL || 'chrome' })
try {
  for (const version of ['A', 'B'])
    for (const width of [1366, 360, 320]) {
      const journal = version === 'B',
        mobile = width < 850
      const page = await browser.newPage({
        viewport: { width, height: mobile ? 800 : 840 },
        offline: true,
      })
      const errors = [],
        requests = []
      page.on('pageerror', (e) => errors.push(e.message))
      page.on('request', (r) => {
        if (!r.url().startsWith('file:')) requests.push(r.url())
      })
      page.setDefaultTimeout(3500)
      const btn = (name, loc = page) => loc.getByRole('button', { name, exact: true })
      const click = (name, loc) => btn(name, loc).click()
      const inspector = page.locator(mobile ? 'dialog.inspect' : 'aside')
      const dialog = page.getByRole('dialog')
      const snap = async (name) => {
        const over = await page.evaluate(() =>
          [
            document.documentElement,
            ...document.querySelectorAll('dialog[open],dialog[open] article, .work, aside,.hero, .bar'),
          ]
            .filter((el) => el.scrollWidth > el.clientWidth + 1)
            .map((el) => [el.className, el.clientWidth, el.scrollWidth]),
        )
        assert.deepEqual(over, [], name + ' overflow ' + JSON.stringify(over))
        await page.screenshot({
          path: folder + '/' + version + width + '-' + name + '.png',
          fullPage: true,
        })
      }
      const route = async (n) => {
        await click('草稿 ' + n + ' 步')
        const items = await dialog.locator('.row').allTextContents()
        await click('关闭', dialog)
        assert.equal(items.length, n)
        return items
      }
      const scenario = async (scene) => {
        await page.goto(new URL('offline/' + version + '.html#' + scene, import.meta.url).href)
        await page
          .locator('.scenes a[aria-current]')
          .filter({ hasText: { fresh: '空白开局', run: '38 步周目', supply: '剑刃戟战前' }[scene] })
          .waitFor()
        await snap(scene)
      }
      try {
        await scenario('fresh')
        await click(/抵达亚坛高原/)
        await snap('goal')
        await click(/取得左符节/)
        await click('加入下一步', inspector)
        assert.deepEqual(await route(1), ['1取得左符节'])
        await click(/沿升降机路线补齐/)
        assert.match(await inspector.innerText(), /右符节 → 大升降机/)
        await click(/补齐.*2 步/, inspector)
        if (journal) await click('采用改动', dialog)
        assert.deepEqual(await route(3), ['1取得左符节', '2取得右符节', '3乘迪可达斯大升降机'])
        assert.match(await page.locator('.goals').innerText(), /1\/1 已覆盖/)
        await click('撤销')
        await click('全网')
        assert.deepEqual(
          (await dialog.locator('[data-key]').evaluateAll((ns) => ns.map((n) => n.dataset.key))).sort(),
          [...keys].sort(),
        )
        await snap('network')
        await dialog.getByLabel('搜索节点').fill('马卡尔')
        await click(/击败马卡尔/, dialog)
        await click('加入下一步', inspector)
        await page.locator('.auto').click()
        if (journal) await click('采用改动')
        assert.match((await route(3)).join(), /左符节.*马卡尔.*断崖/)
        await scenario('run')
        const baseline = await route(38)
        assert.match(await page.locator('.goals').innerText(), /4\/4 已覆盖/)
        await click(journal ? '换成布莱泽调查' : '通过布莱泽推进祭典')
        assert.match(
          await inspector.innerText(),
          /最早冲突 · 第 12 步[\s\S]+在亚坛高原赐福休息[\s\S]+移出 27 步/,
        )
        await snap('loss')
        if (journal) {
          await click('预演回退并续排')
          assert.match(await dialog.innerText(), /高原赐福休息 → 布莱泽调查/)
          await click('放弃预演')
          assert.deepEqual(await route(38), baseline)
          await click(/可选分支/)
          await click('预演回退并续排')
          await click('采用改动')
        } else {
          await click('回到第 11 步')
          assert.deepEqual(await route(11), baseline.slice(0, 11))
          await page.locator('.auto').click()
        }
        const changed = await route(38)
        assert.deepEqual(changed.slice(0, 11), baseline.slice(0, 11))
        assert.match(changed[11], /布莱泽/)
        assert.match(changed[37], /修复法环/)
        await click('恢复原草稿', page.locator('.bar'))
        assert.deepEqual(await route(38), baseline)
        assert.match(await page.locator('.goals').innerText(), /4\/4 已覆盖/)
        await scenario('supply')
        const supplyRoute = await route(7)
        await click(journal ? /击败碎星拉塔恩/ : '击败碎星拉塔恩')
        assert.match(await inspector.innerText(), /\+16[\s\S]*4,527[\s\S]*无缺口/)
        await click(journal ? '预演排除桂奥尔' : '排除桂奥尔', inspector)
        const result = journal ? dialog : inspector
        const text = await result.innerText()
        assert.match(text, /4,527\s*→?\s*7,527[\s\S]*80,707\s*→?\s*72,707/)
        assert.match(text, /龙墓.*黑夜骑兵[\s\S]*提前打亚坛.*坠星兽.*红狼前.*碎星拉塔恩前/)
        await snap('comparison')
        if (journal) await click('采用改动')
        assert.match(await inspector.innerText(), /7,527/)
        await inspector.getByText('调整取材与战斗').click()
        await click(/雷恩魔法师塔北桥/, inspector)
        if (journal) await click('采用改动')
        assert.match(await inspector.innerText(), /缺 26,873 卢恩/)
        await click('撤销上次改动', inspector)
        await click(/桂奥尔已排除/)
        assert.match(await inspector.innerText(), /7,527/)
        await click('撤销上次改动', inspector)
        assert.deepEqual(await route(7), supplyRoute)
        await click(/两场已达标/)
        assert.match(await inspector.innerText(), /4,527/)
        if (mobile) await click('关闭')
        await click('装备 · 战前')
        await click(/双武器与圣杯/, dialog)
        await click('确认切换', dialog)
        await click('装备 · 双武器')
        assert.match(await dialog.innerText(), /尚未安排取得暗月大剑/)
        await click('撤销上次改动', dialog)
        await btn('装备 · 战前').waitFor()
        assert.deepEqual(await route(7), supplyRoute)
        assert.deepEqual(await page.evaluate(() => [localStorage.length, sessionStorage.length]), [0, 0])
        assert.deepEqual(errors, [])
        assert.deepEqual(requests, [])
        await page.locator('.versions a:not([aria-current])').click()
        await page
          .locator('.versions a[aria-current]')
          .filter({ hasText: journal ? '岔路图' : '行程簿' })
          .waitFor()
        assert.ok(page.url().endsWith('#supply'))
        console.log(version, width, 'fresh / run / supply / equipment / offline passed')
      } catch (e) {
        console.error(version, width, errors, (await page.locator('body').innerText()).slice(-1200))
        throw e
      } finally {
        await page.close()
      }
    }
} finally {
  await browser.close()
}
