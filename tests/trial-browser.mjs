import { viewports } from './ui-profile.mjs'
import assert from 'node:assert/strict'
import { chromium } from 'playwright-core'
import { mkdir } from 'node:fs/promises'
import { giantPlan, maleniaPlan, sword } from './giant-fixture.mjs'
import { armId, changeSlot, emptyOutfit, equipment } from '../src/games/elden-ring/equipment.ts'
import { project, blank, prepared } from '../src/journey/model.ts'
import { emptyIntent, derive } from '../src/journey/goals.ts'
import { battles } from '../src/planning/trial.ts'
import { assign, place } from '../src/planning/arsenal.ts'
const { plan } = derive(blank(), { ...emptyIntent(), targets: [{ mode: 'must', key: 'mend' }] }, [])
const d = project(plan).v.d

const out = process.env.TRIAL_OUTPUT ?? '.test-output/trial/'
const entry = process.env.TRIAL_URL ?? new URL('../dist/index.html?planner', import.meta.url).href
await mkdir(out, { recursive: true })
const browser = await chromium.launch({ channel: process.env.TEST_CHANNEL || 'chrome', headless: true })
try {
  for (const width of viewports('trial')) {
    const touch = width < 500
    const page = await browser.newPage({
      offline: entry.startsWith('file:'),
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
    const combined = () =>
      page
        .locator('.orderList [data-fight],.orderList [data-encounter]')
        .evaluateAll((rows) => rows.map((r) => r.dataset.fight ?? r.dataset.encounter))
    const nameOf = (id) => page.locator('[data-fight="' + id + '"] .fightName')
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
      await page.locator('[data-dragging]').first().waitFor({ state: 'detached' })
    }
    try {
      await page.goto(entry)
      await seed(plan)
      await shot('graph')
      await open()
      const original = battles(d)
      const changed = ['wolf', 'queen', 'radahn', 'sentinel', ...original.slice(4)]
      assert.deepEqual(await order(), original)
      assert.equal(await page.locator('.timelineBar').count(), 0)
      await checkWidth()
      if (!touch) {
        const guide = page.locator('.trialGuide')
        const toggleGuide = guide.locator('summary')
        assert.ok(await guide.locator('dl').isHidden())
        await toggleGuide.click()
        const instructions = await guide.locator('dl').innerText()
        assert.match(instructions, /Shift.*Ctrl.*⌘/)
        assert.match(instructions, /红狼和满月女王.*碎星之后/)
        assert.match(instructions, /拖地区名.*回访/)
        assert.match(instructions, /手排和共享补给留在原位/)
        assert.match(instructions, /整批不移动.*Esc/)
        assert.match(instructions, /撤销整批移动.*采用试排.*返回/)
        await shot('guide')
        await toggleGuide.press('Enter')
        assert.ok(await guide.locator('dl').isHidden())
        assert.deepEqual(await order(), original)
        assert.ok(await page.getByRole('button', { name: '撤销试排' }).isDisabled())
        const academy = page.locator('.visitHandle').filter({ hasText: '雷亚卢卡利亚' })
        await nameOf('wolf').click()
        await nameOf('queen').click({ modifiers: ['Shift'] })
        assert.equal(await page.locator('[data-picked]').count(), 2)
        await drag('wolf', 'sentinel')
        assert.equal(await page.locator('[data-dragging]').count(), 2)
        assert.match(await page.locator('.orderHint').innerText(), /2 场.*之前/)
        assert.deepEqual(await order(), original)
        await shot('batch')
        await release()
        assert.deepEqual((await order()).slice(0, 4), ['wolf', 'queen', 'sentinel', 'radahn'])
        await page.keyboard.press('Control+z')
        assert.deepEqual(await order(), original)
        assert.ok(await page.getByRole('button', { name: '撤销试排' }).isDisabled())
        await nameOf('radahn').click()
        await nameOf('sentinel').click({ modifiers: ['Control'] })
        await nameOf('queen').click({ modifiers: ['Meta'] })
        assert.deepEqual(await order('picked'), ['true', 'true', 'true'])
        await nameOf('queen').click({ modifiers: ['Meta'] })
        await drag('sentinel', 'queen')
        await release()
        assert.deepEqual((await order()).slice(0, 4), ['wolf', 'queen', 'sentinel', 'radahn'])
        await click('撤销试排')
        await click('已选 2 场 · 清除')
        const groupDrag = async (target) => {
          const r = await academy.boundingBox()
          const to = await center(target, 'fight', '.orderGrip')
          await page.mouse.move(r.x + 20, r.y + r.height / 2)
          await page.mouse.down()
          await page.mouse.move(to.x, to.y, { steps: 8 })
          await page.locator('[data-drop]').waitFor()
        }
        await groupDrag('radahn')
        await release()
        assert.deepEqual((await order()).slice(0, 4), ['sentinel', 'radahn', 'wolf', 'queen'])
        await click('撤销试排')
        await groupDrag('shade')
        await page.locator('[data-drop="blocked"]').waitFor()
        assert.match(await page.locator('.orderHint').innerText(), /王城/)
        await release()
        assert.deepEqual(await order(), original)
        assert.deepEqual(await stored(), d.route)
        await nameOf('sentinel').click()
      }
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
      await click('撤销操作')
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
      if (!touch) {
        await page.locator('[data-encounter="smarag"] .inspectEncounter').click()
        await page
          .locator('[data-encounter="agheel"] .inspectEncounter')
          .click({ modifiers: ['Control'] })
        const from = await center('smarag', 'encounter', '.orderGrip')
        const to = await center('sentinel', 'fight', '.orderGrip')
        await page.mouse.move(from.x, from.y)
        await page.mouse.down()
        await page.mouse.move(to.x, to.y, { steps: 6 })
        await page.locator('[data-drop="before"]').waitFor()
        await release()
        const changed = ['agheel', 'smarag', 'sentinel', 'troll', 'wolf']
        assert.deepEqual((await combined()).slice(0, 5), changed)
        await click('采用试排')
        await page.locator('.trialPage').waitFor({ state: 'detached' })
        await page.reload()
        await open()
        assert.deepEqual((await combined()).slice(0, 5), changed)
        await click('退出试排')
        const outfit = {
          ...changeSlot(
            emptyOutfit(),
            'right',
            equipment.find((t) => t.name === '黑王大剑'),
          ),
          by: 'sentinel',
        }
        const auto = derive(blank(), { ...plan.intent, outfit }, []).plan
        await seed(prepared(auto, place(project(auto).v.d, 'agheel', 'sentinel')))
        await open()
        const grouped = await combined()
        assert.deepEqual(grouped.slice(0, 4), ['agheel', 'onyx', 'sentinel', 'wolf'])
        // Keep the pointer outside the edge-scroll zone while capturing the drop preview.
        await nameOf('wolf').evaluate((el) => el.scrollIntoView({ block: 'center' }))
        await drag('sentinel', 'radahn')
        await page.locator('[data-fight="radahn"][data-drop="after"]').waitFor()
        assert.match(await page.locator('.orderHint').innerText(), /联动.*黑王.*留在原位.*亚基尔/)
        await shot('linked')
        await release()
        assert.deepEqual((await combined()).slice(0, 6), [
          'agheel',
          'wolf',
          'queen',
          'radahn',
          'onyx',
          'sentinel',
        ])
        await click('撤销试排')
        assert.deepEqual(await combined(), grouped)
        await click('撤销试排')
        assert.deepEqual((await combined()).slice(0, 4), ['onyx', 'agheel', 'sentinel', 'wolf'])
      }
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
      assert.equal(await page.locator('.visitHandle').filter({ hasText: '巨人山顶' }).count(), 2)
      assert.match(await page.locator('[data-fight="giant"]').locator('..').innerText(), /回访/)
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
