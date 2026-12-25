import { viewports } from './ui-profile.mjs'
import assert from 'node:assert/strict'
import { chromium } from 'playwright-core'
import { mkdir } from 'node:fs/promises'
import { giantPlan, maleniaPlan, sword } from './giant-fixture.mjs'
import { armId } from '../src/games/elden-ring/equipment.ts'
import { project, blank, prepared } from '../src/journey/model.ts'
import { emptyIntent, derive } from '../src/journey/goals.ts'
import { battles } from '../src/planning/trial.ts'
import { assign, place } from '../src/planning/arsenal.ts'
const { plan } = derive(blank(), { ...emptyIntent(), targets: [{ mode: 'must', key: 'mend' }] }, [])
const d = project(plan).v.d

const out = '.test-output/trial/'
await mkdir(out, { recursive: true })
const browser = await chromium.launch({ channel: process.env.TEST_CHANNEL || 'chrome', headless: true })
try {
  for (const width of viewports('trial')) {
    const touch = width < 500
    const page = await browser.newPage({
      offline: true,
      viewport: { width, height: touch ? 780 : 920 },
      hasTouch: touch,
    })
    page.setDefaultTimeout(4000)
    const errors = []
    page.on('pageerror', (e) => {
      errors.push(e.message)
      console.log(e.message)
    })
    const click = (name) => page.getByRole('button', { name, exact: true }).click()
    const shot = (name) => page.screenshot({ path: out + width + '-' + name + '.png' })
    const checkWidth = async () => {
      const overflow = await page
        .locator(
          '.graphTools,.nodeSearch,.trialPage,.trialScroll,.trialLayout,.orderList,.fightRow,.encounter,.inspectEncounter,.weaponRoute,.weaponRoute button',
        )
        .evaluateAll((es) =>
          es
            .filter((e) => e.clientWidth && e.scrollWidth > e.clientWidth + 2)
            .map((e) => [e.className, e.clientWidth, e.scrollWidth]),
        )
      assert.deepEqual(overflow, [])
    }
    const stored = () => page.evaluate(() => JSON.parse(localStorage.getItem('gp.journey.1')).plan.order)
    const open = async () => {
      await page.locator('.openTrial').click()
      await page.locator('.trialPage').waitFor()
      assert.equal(await page.getByText('仅检查已设要求的战斗').count(), 0)
    }
    const seed = async (plan, back = false) => {
      await page.evaluate(
        ({ plan, back }) =>
          localStorage.setItem(
            'gp.journey.1',
            JSON.stringify({ plan, page: 'plan', selected: 'left', anchor: 'left', back }),
          ),
        { plan, back },
      )
      await page.reload()
      await click('关闭详情')
      await checkWidth()
    }
    const order = (kind = 'fight') =>
      page.locator('[data-' + kind + ']').evaluateAll((rows, k) => rows.map((r) => r.dataset[k]), kind)
    const center = async (id, kind, handle) => {
      const r = await page.locator('[data-' + kind + '="' + id + '"] ' + handle).boundingBox()
      assert.ok(r, id)
      return { x: r.x + r.width / 2, y: r.y + r.height / 2 }
    }
    const session = await page.context().newCDPSession(page)
    const finger = (type, p) =>
      session.send('Input.dispatchTouchEvent', { type, touchPoints: p ? [p] : [] })
    const drag = async (a, b, kind = 'fight', name = false) => {
      const from = await center(a, kind, name ? '.fightName' : '.orderGrip')
      const to = await center(b, kind, name ? '.fightName' : '.orderGrip')
      if (touch) {
        await finger('touchStart', from)
        await finger('touchMove', { ...from, y: from.y + Math.sign(to.y - from.y) * 10 })
        await finger('touchMove', to)
      } else {
        await page.mouse.move(from.x, from.y)
        await page.mouse.down()
        await page.mouse.move(to.x, to.y, { steps: 8 })
      }
      await page.locator('[data-drop]').waitFor()
    }
    const release = async () => {
      if (touch) await finger('touchEnd')
      else await page.mouse.up()
      await page.locator('[data-dragging]').waitFor({ state: 'detached' })
    }
    try {
      await page.goto(new URL('../dist/index.html', import.meta.url).href)
      await seed(plan)
      await shot('graph')
      await open()
      const original = battles(d)
      const changed = ['wolf', 'queen', 'radahn', 'sentinel', ...original.slice(4)]
      assert.deepEqual(await order(), original)
      assert.equal(await page.locator('.timelineBar').count(), 0)
      await checkWidth()
      await drag('sentinel', 'radahn')
      await page.locator('[data-fight="radahn"][data-drop="after"]').waitFor()
      await shot('drag')
      await release()
      assert.deepEqual(await order(), changed)
      assert.deepEqual(await stored(), d.route)
      await click('撤销试排')
      assert.deepEqual(await order(), original)
      await drag('radahn', 'sentinel')
      await page.locator('[data-fight="sentinel"][data-drop="before"]').waitFor()
      await release()
      assert.deepEqual((await order()).slice(0, 4), ['radahn', 'sentinel', 'wolf', 'queen'])
      await click('撤销试排')
      await drag('wolf', 'queen')
      await page.locator('[data-drop="blocked"]').waitFor()
      await release()
      assert.match(await page.locator('.sequence [role="alert"]').innerText(), /红狼/)
      assert.deepEqual(await order(), original)
      assert.ok(await page.getByRole('button', { name: '撤销试排' }).isDisabled())
      if (!touch) {
        const h = await center('sentinel', 'fight', '.orderGrip')
        await page.mouse.move(h.x, h.y)
        await page.mouse.down()
        await page.mouse.move(h.x, 905, { steps: 6 })
        await page.waitForFunction(() => document.querySelector('.trialScroll').scrollTop > 100)
        await page.keyboard.press('Escape')
        await page.mouse.up()
        assert.deepEqual(await order(), original)
        await page.locator('.trialScroll').evaluate((el) => (el.scrollTop = 0))
        await page.locator('[data-fight="sentinel"] .orderGrip').press('ArrowDown')
        assert.deepEqual((await order()).slice(0, 2), ['wolf', 'sentinel'])
        await click('退出试排')
        await open()
        assert.deepEqual(await order(), original)
      }
      await drag('sentinel', 'radahn', 'fight', !touch)
      await release()
      await click('采用试排')
      await page.locator('.trialPage').waitFor({ state: 'detached' })
      const accepted = await stored()
      assert.deepEqual(
        accepted.filter((x) => original.includes(x)),
        changed,
      )
      await click('撤销')
      assert.deepEqual(await stored(), d.route)
      await open()
      await drag('sentinel', 'radahn')
      await release()
      await click('采用试排')
      await page.locator('.trialPage').waitFor({ state: 'detached' })
      await page.reload()
      assert.deepEqual(await stored(), accepted)
      if (!touch) {
        // The route toolbar also works while an exploration node is open.
        await open()
        assert.deepEqual(await order(), changed)
        await click('退出试排')
      }
      const withSupplies = ['agheel', 'troll', 'smarag'].reduce((s, id) => place(s, id, 'wolf'), d)
      await seed(prepared(plan, withSupplies), true)
      await open()
      await checkWidth()
      await drag('agheel', 'smarag', 'encounter')
      await release()
      assert.deepEqual(await order('encounter'), ['troll', 'smarag', 'agheel'])
      await click('撤销试排')
      assert.deepEqual(await order('encounter'), ['agheel', 'troll', 'smarag'])
      await click('退出试排')
      await seed(maleniaPlan(false, 9))
      const toolbar = page.locator('.openTrial')
      assert.match(await toolbar.innerText(), /2 场有缺口/)
      await shot('entry')
      await open()
      const route = page.locator('.trialDetail .weaponRoute')
      const fix = route.getByRole('button', { name: '安排尸山血海到米凯拉的锋刃前' })
      const readPlan = () => page.evaluate(() => JSON.parse(localStorage.getItem('gp.journey.1')).plan)
      const before = await readPlan()
      await fix.waitFor()
      assert.match(await page.locator('.trialSummary').innerText(), /0 \/ 2 场达标/)
      assert.match(await route.innerText(), /安歇教堂/)
      assert.match(await route.innerText(), /洛德符节已满足/)
      assert.match(await route.innerText(), /还缺失色锻造石 \[5\]/)
      if (!touch) assert.ok(await fix.evaluate((el) => el.getBoundingClientRect().bottom <= innerHeight))
      await shot('acquisition')
      await page.locator('.trialDetail .weaponCard').screenshot({ path: out + width + '-weapon.png' })
      await fix.click()
      const stone = page.locator('.trialDetail .stoneHelp > button')
      await stone.waitFor()
      assert.match(await stone.innerText(), /失色锻造石 \[5\]/)
      assert.deepEqual(await order('encounter'), ['niall', 'tree-knight', 'okina', 'malenia'])
      assert.deepEqual(await readPlan(), before)
      await shot('stones')
      await stone.click()
      const help = page.locator('.trialDetail .stoneHelp')
      await help.getByRole('button', { name: '安排交铃珠 · 可至 +6' }).click()
      assert.match(await stone.innerText(), /失色锻造石 \[7\]/)
      await click('撤销试排')
      assert.match(await stone.innerText(), /失色锻造石 \[5\]/)
      await click('撤销试排')
      await fix.waitFor()
      assert.ok(!(await order('encounter')).includes('okina'))
      const full = await order()
      await click('战前计划')
      assert.ok((await order()).length < full.length)
      await page.getByRole('button', { name: /^全部战斗/ }).click()
      assert.deepEqual(await order(), full)
      await page
        .locator('[data-encounter="tree-knight"]')
        .evaluate((e) => e.scrollIntoView({ block: 'center' }))
      await checkWidth()
      const initial = await order('encounter')
      await drag('malenia', 'niall', 'encounter')
      await page.locator('[data-drop="blocked"]').waitFor()
      await release()
      assert.deepEqual(await order('encounter'), initial)
      await shot('blocked')
      await fix.click()
      await click('采用试排')
      await page.locator('.trialPage').waitFor({ state: 'detached' })
      await page.reload()
      await open()
      await stone.waitFor()
      assert.deepEqual(await order('encounter'), ['niall', 'tree-knight', 'okina', 'malenia'])
      assert.deepEqual(await stored(), before.order)
      await stone.click()
      await help.getByRole('button', { name: '安排交铃珠 · 可至 +6' }).click()
      for (const n of [7, 8, 9]) {
        await help
          .getByRole('button', { name: '安排拾取 · 可至 +' + n, exact: true })
          .first()
          .click()
      }
      assert.equal(await page.locator('.trialDetail .actual strong').innerText(), '+9')
      assert.match(await page.locator('.trialSummary').innerText(), /2 \/ 2 场达标/)
      await shot('ready')
      await click('退出试排')
      await seed(maleniaPlan(true))
      await open()
      await fix.waitFor()
      assert.match(await route.innerText(), /排在米凯拉的锋刃之后/)
      await fix.click()
      assert.deepEqual(await order('encounter'), ['niall', 'tree-knight', 'okina', 'malenia'])
      assert.match(await page.locator('.trialSummary').innerText(), /2 \/ 2 场达标/)
      await click('退出试排')
      await open()
      await fix.waitFor()
      await click('退出试排')
      const p = giantPlan()
      await seed(prepared(p, assign(project(p).v.d, 'morgott', armId(sword.id), 1)))
      await open()
      await route.waitFor()
      assert.match(await route.innerText(), /本场前无法完成.*洛德符节/)
      assert.equal(await route.getByRole('button').count(), 0)
      await shot('conflict')
      assert.deepEqual(errors, [])
      console.log('Battle trial passed at', width)
    } catch (e) {
      await shot('failed')
      throw e
    } finally {
      await page.close()
    }
  }
} finally {
  await browser.close()
}
