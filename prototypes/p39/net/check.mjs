import assert from 'node:assert/strict'
import { mkdir } from 'node:fs/promises'
import { chromium } from 'playwright-core'
import { keys } from '../../../src/games/elden-ring/progress.ts'

const out = '.test-output/p39/net'
await mkdir(out, { recursive: true })
const browser = await chromium.launch({ channel: process.env.TEST_CHANNEL || 'chrome', headless: true })
try {
  for (const width of [1366, 360, 320]) {
    const mobile = width < 960
    const page = await browser.newPage({
      viewport: { width, height: mobile ? 800 : 840 },
      offline: true,
    })
    page.setDefaultTimeout(2500)
    const errors = []
    page.on('pageerror', (e) => errors.push(e.message))
    page.on('request', (r) => {
      if (!r.url().startsWith('file:')) errors.push(r.url())
    })
    const btn = (name, inNode = page) => inNode.getByRole('button', { name, exact: true })
    const click = (name, inNode) => btn(name, inNode).click()
    const modal = page.getByRole('dialog')
    const node = (k) => page.locator('[data-node="' + k + '"] .mainNode')
    const focus = (k) => node(k).click()
    const close = async () => {
      if (await modal.count()) await click('关闭', modal)
    }
    const last = () => page.locator('.notice [role=status]').innerText()
    const checks = async (a, b) => {
      assert.match(await node('radahn').innerText(), a)
      assert.match(await node('wolf').innerText(), b)
    }
    const undo = () => click('撤销', page.locator('.tools'))
    let version = 'progress'
    const open = async (v, hash = '') => {
      version = v
      await page.goto(new URL('../offline/' + v + '.html' + hash, import.meta.url).href)
      await page.locator('header').waitFor()
    }
    const snap = async (mark) => {
      const overflow = await page.evaluate(() =>
        [
          document.documentElement,
          ...document.querySelectorAll(
            'header,.toolbar,.notice,.livePanel,.progressMain,dialog[open],.inside,.layerCard,aside,.experiment,.chartBar',
          ),
        ]
          .filter((el) => el.scrollWidth > el.clientWidth + 1)
          .map((el) => [el.className, el.clientWidth, el.scrollWidth]),
      )
      assert.deepEqual(overflow, [], mark + JSON.stringify(overflow))
      await page.screenshot({ path: out + '/' + version + '-' + width + '-' + mark + '.png' })
    }
    const route = async (n) => {
      await click('草稿 ' + n + ' 步')
      const text = await modal.locator('.jump').allTextContents()
      assert.equal(text.length, n)
      await close()
      return text
    }
    const scene = async (s) => {
      await page.getByLabel('切换场景').selectOption(s)
      assert.equal(await page.locator('[data-node]').count(), keys.length)
    }
    try {
      await open('progress')
      await snap('live')
      assert.equal(await page.locator('.livePanel .action[open]').count(), 1)
      await click(/合并路线/)
      await click('前置关系')
      await click('记录完成击败马卡尔')
      assert.match(await page.locator('.livePanel h3').first().innerText(), /4 项/)
      await click('以此进度打开全网')
      assert.match(await node('killed').innerText(), /实玩已达成/)
      await focus('right')
      assert.deepEqual(await route(1), ['1取得右符节'])
      await click('进度依赖')
      assert.match(await page.locator('.livePanel h3').first().innerText(), /4 项/)
      await click('撤销记录')
      assert.match(await page.locator('.livePanel h3').first().innerText(), /3 项/)
      await click('周目规划网')
      assert.deepEqual(await route(1), ['1取得右符节'])
      for (const v of ['C', 'D', 'E', 'F']) {
        await open(v)
        await page.locator('.switcher button[aria-pressed=true]').filter({ hasText: v }).waitFor()
        await checks(/16.*4,527/, /20.*80,707/)
        await snap('supply')
        if (v === 'C') {
          await focus('radahn')
          await click('排除桂奥尔', mobile ? modal : page.locator('aside'))
        } else if (v === 'D') {
          await click('排除桂奥尔', page.locator('.tiles').last())
          assert.match(await page.locator('.layerCard').last().innerText(), /亚坛坠星兽[\s\S]*提前/)
        } else if (v === 'E') {
          await click('排除桂奥尔', page.locator('.scale'))
        } else {
          const options = await page.locator('.options').innerText()
          assert.match(options, /7,527[\s\S]*72,707[\s\S]*亚坛坠星兽提前[\s\S]*14,527[\s\S]*90,707/)
          await checks(/4,527/, /80,707/)
          await click('采用沿用取材偏好')
        }
        await checks(/7,527/, /72,707/)
        await snap('recalculated')
        if (v !== 'F') assert.match(await page.locator('body').innerText(), /提前/)
        await close()
        await undo()
        await checks(/4,527/, /80,707/)
        if (v === 'F') {
          await click('采用多跑省钱')
          await checks(/14,527/, /90,707/)
          await undo()
        }
        if (v === 'C') await focus('wolf')
        if (v === 'E') {
          await btn('红狼目标 +21').hover()
          assert.match(await page.locator('.scaleSummary').innerText(), /缺 4 块/)
          await checks(/4,527/, /80,707/)
          await click('红狼目标 +21')
        } else await page.getByRole('combobox', { name: '红狼强化', exact: true }).selectOption('21')
        assert.match(await page.locator('.notice').innerText(), /缺 4 块/)
        await snap('gap')
        await close()
        await undo()
        await checks(/4,527/, /80,707/)
        await scene('fresh')
        await page.getByLabel('添加目标', { exact: true }).selectOption('altus')
        await close()
        await focus('left')
        await focus('lift')
        await click(/补齐到这里/)
        assert.deepEqual(await route(3), ['1取得左符节', '2取得右符节', '3乘迪可达斯大升降机'])
        await node('left').click({ button: 'right' })
        assert.match(await node('left').innerText(), /已排除/)
        await undo()
        await snap('fresh')
        await scene('run')
        const baseline = await route(38)
        await click('总览')
        const count = await page.locator('.field').evaluate((el) => {
          const a = el.getBoundingClientRect()
          return [...el.querySelectorAll('.orb')].filter((n) => {
            const b = n.getBoundingClientRect()
            return b.x >= a.x - 1 && b.right <= a.right + 1 && b.y >= a.y - 1 && b.bottom <= a.bottom + 1
          }).length
        })
        assert.equal(count, keys.length)
        await click('返回')
        await focus('intel')
        const details = mobile || v !== 'C' ? modal : page.locator('aside')
        assert.match(await details.innerText(), /最早冲突 · 第 12 步[\s\S]*高原赐福休息[\s\S]*27 步/)
        await snap('conflict')
        await click('回到第 11 步', details)
        await close()
        assert.deepEqual(await route(11), baseline.slice(0, 11))
        await click('自动续排')
        const alt = await route(38)
        assert.match(alt[11], /布莱泽/)
        assert.deepEqual(alt.slice(12), baseline.slice(12))
        await click('恢复原草稿')
        assert.deepEqual(await route(38), baseline)
        console.log(width, v, 'fresh/run/supply OK')
      }
      await scene('gear')
      await focus('lakeRot')
      const forge = mobile ? modal : page.locator('aside')
      await click('失色石 7', forge)
      assert.match(await node('morgott').innerText(), /战前 \+6 \/ \+4/)
      await snap('forge')
      await close()
      await undo()
      assert.match(await node('morgott').innerText(), /战前 \+9 \/ \+4/)
      await focus('radahn')
      await click('把双武器检查移到此战前', forge)
      assert.match(await node('radahn').innerText(), /战前 未得 \/ \+4/)
      await close()
      await undo()
      await click('双武器')
      await click(/剑刃戟 · 分场准备/, modal)
      await click('确认切换', modal)
      await btn('剑刃戟').waitFor()
      await undo()
      await btn('双武器').waitFor()
      await scene('supply')
      await click('C 节点侧栏')
      await focus('radahn')
      await click('排除桂奥尔', mobile ? modal : page.locator('aside'))
      await close()
      for (const name of ['D 补给支线', 'E 强化刻度', 'F 路线对照']) {
        await click(name)
        await checks(/7,527/, /72,707/)
      }
      await undo()
      await checks(/4,527/, /80,707/)
      assert.deepEqual(errors, [])
      assert.deepEqual(await page.evaluate(() => [localStorage.length, sessionStorage.length]), [0, 0])
      console.log(width, 'progress/gear/switch/storage OK')
    } catch (e) {
      console.log(
        width,
        version,
        errors,
        await last().catch(() => ''),
        (await page.locator('body').innerText()).slice(-540),
      )
      await page.screenshot({ path: out + '/error.png' })
      throw e
    } finally {
      await page.close()
    }
  }
} finally {
  await browser.close()
}
