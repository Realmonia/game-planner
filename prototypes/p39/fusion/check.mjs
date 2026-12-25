import { viewports } from '../../../tests/ui-profile.mjs'
import { checkMap, checkLinks } from './check-map.mjs'
import { verifyArsenal } from './check-arsenal.mjs'
import assert from 'node:assert/strict'
import { mkdir } from 'node:fs/promises'
import { chromium } from 'playwright-core'
import { sites } from '../../../src/games/elden-ring/sources.ts'
import { originalSteps, steps, routeBattles } from '../../../src/games/elden-ring/progress.ts'
const originalDemo = process.argv.includes('--original')
const g3 = !originalDemo && !process.argv.includes('--g2')
const g4 = g3 && !process.argv.includes('--g3')
const g5 = g4 && !process.argv.includes('--g4')
const g6 = g5 && !process.argv.includes('--g5')
const production = process.argv.includes('--production')
const keys = Object.keys(originalSteps)
const battleKeys = production
  ? routeBattles.filter((k) => keys.includes(k))
  : keys.filter((k) => steps[k].boss)
const out = production
  ? '.test-output/workspace'
  : '.test-output/p39/' +
    (originalDemo ? 'fusion' : g6 ? 'g6' : g5 ? 'g5' : g4 ? 'g4' : g3 ? 'g3' : 'g2')
await mkdir(out, { recursive: true })
const browser = await chromium.launch({ channel: process.env.TEST_CHANNEL || 'chrome', headless: true })
try {
  for (const width of viewports('graph')) {
    const mobile = width < 950
    const page = await browser.newPage({
      viewport: { width, height: mobile ? 800 : 840 },
      offline: true,
      hasTouch: mobile,
      isMobile: mobile,
    })
    const errors = []
    page.setDefaultTimeout(3200)
    page.on('console', (m) => {
      if (m.type() === 'error') errors.push(m.text())
    })
    page.on('pageerror', (err) => {
      errors.push(err.message)
      console.error(err)
    })
    page.on('request', (r) => {
      if (!r.url().startsWith('file:')) errors.push(r.url())
    })
    const btn = (name) => page.getByRole('button', { name, exact: true })
    const press = (loc) => (mobile ? loc.tap() : loc.click())
    const click = (name) => press(btn(name))
    const aside = page.locator('aside')
    const close = async () => {
      if (await aside.count()) await click('关闭')
    }
    const node = (k) => page.locator('[data-node="' + k + '"]')
    const hit = (k) => press(node(k).locator('.mainNode'))
    const text = () => aside.innerText()
    const undo = () => click('撤销')
    const chip = () => page.locator('header .target b').innerText()
    const route = async (n) => {
      await click('草稿 ' + n + ' 步')
      const list = await page.locator('.steps .jump').allTextContents()
      assert.equal(list.length, n)
      await close()
      return list
    }
    const entry = async (detail) =>
      g4
        ? (await detail.locator('.actual').first().innerText()) +
          ' ' +
          (await detail.locator(production ? '.statsLine' : '.purse').innerText())
        : detail.locator('.entryStats').innerText()
    const snap = async (mark) => {
      const layout = await page.evaluate(() => {
        const header = document.querySelector('header')
        const bounds = header.getBoundingClientRect()
        const overflow = [
          document.documentElement,
          ...document.querySelectorAll(
            'header,main,aside,.content,.panelTop,.workspace,.branch,.levelBox,.dock,.target,.goalItem,.trialPage,.trialNav,.trialLayout,.trialScroll,.trialDetail,.sequence,.fightRow,.effect,.goalStrip,.encounter,.draftLine,.readiness,.statGrid,.sectionRow,.weaponCard,.slotLine,.inventory,.editStats,.character,.rackItem,.roster,.choices,.rackPanel,.stockGrid,.customArm',
          ),
        ]
          .filter(
            (el) =>
              el.scrollWidth > el.clientWidth + 1 || el.getBoundingClientRect().right > innerWidth + 1,
          )
          .map((el) => [el.className, el.scrollWidth, el.clientWidth])
        return {
          overflow,
          height: bounds.height,
          tops: [...header.querySelectorAll('button')].map((b) => b.getBoundingClientRect().top),
        }
      })
      assert.equal(layout.height, mobile ? 50 : 58, mark)
      assert.ok(Math.max(...layout.tops) - Math.min(...layout.tops) < 6, mark)
      assert.deepEqual(layout.overflow, [], mark)
      assert.deepEqual(errors, [])
      await page.screenshot({
        path: out + '/' + width + '-' + mark + '.png',
        style: '.toast { visibility:hidden }',
      })
    }
    const enter = async (name) => {
      await page.goto('about:blank')
      await page.goto(new URL('../../../dist/index.html#' + (name || 'many'), import.meta.url).href)
    }
    const open = async (name) => {
      if (production) await enter(name)
      else
        await page.goto(
          new URL(
            '../offline/' +
              (originalDemo ? 'G' : g6 ? 'G6' : g5 ? 'G5' : g4 ? 'G4' : g3 ? 'G3' : 'G2') +
              '.html#' +
              name,
            import.meta.url,
          ).href,
        )
      await page.locator('header').waitFor()
      await page.waitForFunction(() => document.querySelector('.field')?.clientWidth > 0)
    }
    try {
      const trialPage = page.locator('.trialPage')
      const stage = (k) => trialPage.locator('[data-fight="' + k + '"]')
      const test21 = async (many) => {
        await hit('wolf')
        await click('提高一级')
        assert.match(await text(), /共备到 8 块，已用 6 块，余 2 块/)
        assert.match(await text(), /铃珠只用于解锁购买/)
        await snap('stone')
        await click('试排战斗 · 查看绕行取石')
        assert.match(await trialPage.innerText(), many ? /提前 6 步/ : /新增 8 步/)
        await snap(many ? 'trial' : 'trial-short')
        await click('提前红狼')
        assert.match(await trialPage.innerText(), /先打碎星/)
        assert.equal(await trialPage.locator('.detour .primary').count(), 0)
        await click('撤销试排')
        await click('试排绕行 · 预计 +21')
        assert.match(await stage('wolf').innerText(), /达标 · \+21/)
        assert.match(await stage('wolf').innerText(), production ? /\+21/ : many ? /121,257/ : /97,257/)
        assert.match(await node('wolf').innerText(), /进场 \+20/)
        await snap(many ? 'success' : 'success-short')
        if (g3) {
          const side = (id) => page.locator('[data-encounter="' + id + '"] .inspectEncounter')
          const details = page.locator('.trialDetail')
          await press(side('roots'))
          assert.match(
            await entry(details),
            production ? /\+16/ : many ? /\+16[\s\S]*137,127/ : /\+16[\s\S]*113,127/,
          )
          assert.match(await details.innerText(), /进场时持有锻造石 \[7\] ×11/)
          const setSide = (t) => page.getByLabel('双英雄石像鬼战前下限').selectOption(t)
          await setSide('21')
          assert.match(await details.innerText(), /还缺 1 块锻造石 \[7\]/)
          assert.match(await details.innerText(), /进场时持有锻造石 \[7\] ×5/)
          assert.match(
            await entry(details),
            production ? /\+20/ : many ? /\+20[\s\S]*124,707/ : /\+20[\s\S]*100,707/,
          )
          assert.match(await page.locator('.trialSummary').innerText(), /双英雄石像鬼有缺口/)
          await snap(many ? 'gargoyles' : 'gargoyles-short')
          await setSide('20')
          assert.match(await page.locator('.trialSummary').innerText(), /3 \/ 3 场达标/)
          assert.match(
            await stage('wolf').innerText(),
            production ? /\+21/ : many ? /121,257/ : /97,257/,
          )
          await click('提前双英雄石像鬼')
          assert.match(await details.innerText(), /进场时持有锻造石 \[7\] ×3/)
          await click('提前双英雄石像鬼')
          assert.match(await details.innerText(), /还缺/)
          await click('撤销试排')
          await click('撤销试排')
          await press(side('bellum'))
          assert.match(await details.innerText(), /还没有剑刃戟/)
          await press(stage('wolf').locator('.fightName'))
          await snap(many ? 'funded' : 'funded-short')
        }
        await click('排除深根底层')
        assert.match(await trialPage.innerText(), /缺 1 块/)
        await click('撤销试排')
        await click('提前红狼')
        assert.match(await stage('wolf').innerText(), /有缺口/)
        await click('撤销试排')
        await click('采用试排')
        assert.match(await node('wolf').innerText(), /进场 \+21/)
        assert.match((await route(many ? 31 : 15)).join(''), /腐败湖.*红狼/)
        await undo()
        assert.match(await node('wolf').innerText(), /进场 \+20/)
        await route(many ? 31 : 7)
      }
      await open('')
      assert.equal(await chip(), '11/12')
      assert.equal(
        await page.locator('.orb').count(),
        keys.length + (g5 ? sites.filter((s) => s.boss && (production || !s.place)).length : 0),
      )
      assert.equal(await page.locator('.combat').count(), battleKeys.length)
      assert.equal(await page.locator('header button').count(), 4)
      assert.equal(await page.locator('header .star').count(), 0)
      assert.equal(await page.locator('aside').count(), 0)
      await snap('many')
      if (g6) {
        await checkMap(page)
        await checkLinks({ page, press, aside, close, snap, mobile, open })
      }
      await click('周目目标')
      assert.match(g3 ? await page.locator('.goalStrip').innerText() : await text(), /修复法环/)
      assert.equal(await page.locator('.goalItem:visible').count(), 1)
      await snap('goals')
      await press(g3 ? page.locator('.covered') : aside.locator('summary').first())
      assert.equal(await page.locator('.goalItem:visible').count(), 12)
      await snap('expanded')
      if (g3) await click('收起目标栏')
      await close()
      if (!originalDemo) {
        if (g3) {
          await click('周目目标')
          await click('草稿 31 步')
          await snap('docked')
          const field = await page.locator('.field').boundingBox(),
            strip = await page.locator('.goalStrip').boundingBox(),
            side = await aside.boundingBox()
          assert.ok(field.y >= strip.y + strip.height - 1 && side.x >= field.x + field.width - 1)
          assert.equal(await page.locator('.scrim').count(), 0)
          const client = mobile ? await page.context().newCDPSession(page) : null
          const drag = async (from, to, kind) => {
            const handle = (k) => page.locator('[data-step="' + k + '"] .grip')
            const point = async (k) => {
              const r = await handle(k).boundingBox()
              return { x: Math.round(r.x + r.width / 2), y: Math.round(r.y + r.height / 2) }
            }
            const a = await point(from),
              b = await point(to)
            if (client) {
              await client.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [a] })
              await client.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [b] })
            } else {
              await page.mouse.move(a.x, a.y)
              await page.mouse.down()
              await page.mouse.move(b.x, b.y, { steps: 5 })
            }
            await page.locator('.moveStatus.' + kind).waitFor()
            if (kind === 'blocked') assert.match(await page.locator('.moveStatus').innerText(), /马卡尔/)
            await snap('drag-' + kind)
            if (client)
              await client.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] })
            else await page.mouse.up()
          }
          const order = () =>
            page.locator('.draftLine').evaluateAll((nodes) => nodes.map((n) => n.dataset.step))
          const original = await order()
          await drag('cliff', 'killed', 'blocked')
          assert.deepEqual(await order(), original)
          assert.ok(await btn('撤销').isDisabled())
          await drag('loretta', 'killed', 'legal')
          assert.deepEqual((await order()).slice(0, 3), ['loretta', 'killed', 'cliff'])
          await undo()
          assert.deepEqual(await order(), original)
          await click('收起目标栏')
          await close()
        }
        await test21(true)
        await click('草稿 31 步')
        await click('试排战斗顺序')
        await press(trialPage.getByRole('button', { name: /^全部战斗/ }))
        await click('提前满月女王')
        assert.match(await trialPage.getByRole('alert').innerText(), /红狼/)
        await press(stage('queen').locator('.fightName'))
        await page.getByLabel('满月女王战前下限').selectOption('20')
        assert.match(await stage('queen').innerText(), /达标/)
        await click('退出试排')
        await close()
        assert.doesNotMatch(await node('queen').innerText(), /进场/)
      }
      const original = await route(31)
      await hit('radahn')
      await snap('battle')
      await click('取消重点战斗')
      assert.equal(await page.locator('[data-node=radahn].featured').count(), 0)
      assert.match(await node('radahn').innerText(), /进场 \+16/)
      await undo()
      assert.equal(await page.locator('[data-node=radahn].featured').count(), 1)
      await close()
      await hit('queen')
      await click('标为重点战斗')
      assert.equal(await page.locator('[data-node=queen].featured').count(), 1)
      await close()
      assert.deepEqual(await route(31), original)
      assert.equal(await chip(), '11/12')
      await press(page.locator('.next'))
      assert.match(await text(), /现在挑战会错过古兰桑克斯的雷电/)
      await snap('risk')
      await close()
      if (!mobile) {
        for (const k of battleKeys) {
          if (g3 && (await node(k).locator('.info').count())) await press(node(k).locator('.info'))
          else await hit(k)
          assert.match(await text(), /战前能力/)
          if (g4) assert.equal(await aside.locator('.readiness .character .sectionRow').count(), 2)
          if (!['wolf', 'radahn'].includes(k)) {
            await press(aside.locator('.save button').first())
            assert.match(await text(), /本场下限/, k)
          }
          await close()
        }
        assert.equal(await page.locator('.combat.atGate').count(), battleKeys.length)
        await click('草稿 31 步')
        await click('恢复原草稿')
        assert.equal(await chip(), '11/12')
      }
      await click('全网总览')
      await page.waitForFunction(() => {
        const box = document.querySelector('.field').getBoundingClientRect()
        return [...document.querySelectorAll('.orb')].every((el) => {
          const r = el.getBoundingClientRect()
          return (
            r.top >= box.top - 1 &&
            r.bottom <= box.bottom + 1 &&
            r.left >= box.left - 1 &&
            r.right <= box.right + 1
          )
        })
      })
      if (g6) await checkMap(page)
      await snap('overview')
      await click('返回原比例')
      await click('查找节点')
      await page.getByLabel('搜索节点').fill('黑剑')
      await press(aside.locator('.jump').first())
      assert.match(await text(), /黑剑玛利喀斯/)
      await close()
      await click('周目菜单')
      if (originalDemo) await press(aside.locator('summary'))
      if (production) page.once('dialog', (d) => d.accept())
      await click('从零开始')
      await btn('草稿 0 步').waitFor()
      if (g3) {
        await hit('killed')
        assert.equal(await aside.count(), 0)
        assert.match((await route(1)).join(''), /马卡尔/)
        await undo()
        await press(node('killed').locator('.info'))
        assert.match(await text(), /战前能力/)
        await close()
        await route(0)
      }
      await snap('fresh')
      await click('周目目标')
      await page.getByLabel('添加目标').selectOption('altus')
      assert.match(await text(), /任选一个入口/)
      await close()
      await hit('left')
      await hit('lift')
      assert.match(await text(), /右符节 → 大升降机/)
      await snap('assist')
      await click('补齐到这里 · 2 步')
      assert.equal(await chip(), '1/1')
      assert.match((await route(3)).join(''), /左符节.*右符节.*大升降机/)
      await click('草稿 3 步')
      await click('恢复原草稿')
      await hit('wolf')
      await click('设为本场下限 +20')
      assert.match(await text(), /排入草稿后计算/)
      await close()
      assert.equal(await chip(), '0/1')
      await route(0)
      await click('周目目标')
      await click('自动续排')
      assert.equal(await chip(), '1/1')
      assert.match(await node('wolf').innerText(), production ? /有缺口 · \+20/ : /进场 \+20/)
      await open('run')
      assert.equal(await chip(), '4/4')
      const before = await route(38)
      assert.match(before[11], /高原赐福休息/)
      await hit('intel')
      assert.match(await text(), /最早冲突 · 第 12 步/)
      await snap('conflict')
      await click('回到第 11 步')
      await click('自动续排')
      if (g3) await close()
      const after = await route(38)
      assert.match(after[11], /布莱泽调查/)
      assert.deepEqual(after.slice(12), before.slice(12))
      await click('草稿 38 步')
      await click('恢复原草稿')
      assert.deepEqual(await route(38), before)
      await open('supply')
      if (!originalDemo) await test21(false)
      await hit('radahn')
      await press(page.locator('.branchLink'))
      if (production) {
        assert.match(await text(), /碎星前[\s\S]*红狼前/)
        assert.doesNotMatch(await text(), /卢恩/)
        assert.match(await text(), /备选来源[\s\S]*桂奥尔/)
      } else assert.match(await text(), /4,527[\s\S]+80,707/)
      await snap('supply')
      if (g4) {
        await click('规划湖区黑夜骑兵')
        assert.match(await page.locator('.trialDetail').innerText(), /湖区黑夜骑兵[\s\S]*还没有剑刃戟/)
        await click('退出试排')
      }
      if (production) {
        assert.equal(await page.locator('[data-site=greyoll].associated').count(), 0)
        await page.getByLabel('取材偏好').selectOption('thrift')
        assert.match(await text(), /亚坛坠星兽/)
        await undo()
      } else {
        if (!originalDemo) {
          await click('试排战斗顺序')
          await click('排除桂奥尔')
          assert.match(await stage('radahn').innerText(), /7,527/)
          assert.match(await stage('wolf').innerText(), /72,707/)
          await click('退出试排')
          assert.doesNotMatch(await text(), /7,527/)
        }
        await click('排除桂奥尔')
        const branch = (k) => page.locator('[data-branch="' + k + '"]').innerText()
        assert.match(
          await branch('radahn'),
          /(?=[\s\S]*龙墓桥黑夜骑兵)4,527\s*→\s*7,527[\s\S]+亚坛坠星兽[\s\S]+原在红狼前/,
        )
        assert.match(await branch('wolf'), /80,707\s*→\s*72,707/)
        if (g6) {
          assert.equal(await page.locator('[data-site=greyoll].associated').count(), 0)
          assert.match(await page.locator('[data-site=greyoll]').innerText(), /已排除/)
          assert.match(await page.locator('[data-site=altus-beast].associated').innerText(), /碎星前/)
        }
        await snap('excluded')
        await page.getByLabel('取材偏好').selectOption('thrift')
        assert.match(await branch('radahn'), /14,527/)
        assert.match(await branch('wolf'), /90,707[\s\S]+亚坛坠星兽/)
        await undo()
        await undo()
        assert.match(await branch('wolf'), /80,707[\s\S]+亚坛坠星兽/)
        if (g6) {
          assert.match(await page.locator('[data-site=greyoll].associated').innerText(), /碎星前/)
          assert.match(await page.locator('[data-site=altus-beast]').innerText(), /红狼前/)
          assert.equal(await page.locator('[data-site=altus-beast].associated').count(), 0)
        }
      }
      await click('返回战斗')
      if (originalDemo) await click('改为先打红狼')
      else {
        await click('试排战斗顺序')
        await click('提前红狼')
        assert.match(
          await page.locator('.effect').innerText(),
          production ? /碎星.*16.*20/ : /红狼前用不到碎星的奖励，共 70,000/,
        )
        await click('采用试排')
        await hit('radahn')
      }
      if (g4) {
        assert.equal(await aside.locator('.targetLine select').inputValue(), '16')
        assert.match(await aside.locator('.actual').innerText(), /\+20/)
      } else assert.match(await text(), /本场下限\s*\+16[\s\S]+进场实得\s*\+20/)
      assert.match(await node('radahn').innerText(), /沿用 \+20/)
      await snap('swapped')
      await close()
      const reversed = await route(7)
      assert.match(reversed[5], /红狼/)
      assert.match(reversed[6], /碎星/)
      await hit('wolf')
      await click('提高一级')
      assert.match(await text(), /锻造石 \[7\] 缺 4 块/)
      assert.doesNotMatch(await node('wolf').innerText(), /有缺口/)
      await snap('preview')
      await click(originalDemo ? '采用 +21' : '仅保存下限 +21')
      assert.match(await node('wolf').innerText(), /有缺口/)
      assert.match(await node('radahn').innerText(), /沿用 \+20/)
      await close()
      await hit('radahn')
      assert.doesNotMatch(await text(), /缺 4 块/)
      await undo()
      await undo()
      assert.match(await node('radahn').innerText(), /进场 \+16/)
      if (g5) {
        await click('添加武器')
        if (production) await aside.getByLabel('搜索本场武器').fill('名刀月隐')
        await click('添加名刀月隐')
        assert.match(await text(), /未取得名刀月隐/)
        assert.equal(await aside.locator('.weaponCard').count(), 2)
        await undo()
        await close()
        await open('gear')
        await hit('lakeRot')
        await press(aside.locator('.stoneSettings > summary'))
        if (production) await click('起始库存')
        await click('失色石 7')
        assert.match(await node('morgott').innerText(), /\+4 \/ \+6/)
        await snap('gear')
        await undo()
        assert.match(await node('morgott').innerText(), /\+4 \/ \+9/)
        await close()
        await hit('radahn')
        await click('本场使用暗月大剑')
        assert.match(await text(), /未取得暗月大剑/)
      } else {
        await press(page.locator('.weapon'))
        assert.match(await text(), /互斥/)
        await click('确认切换')
        assert.match(await text(), /双武器与圣杯/)
        await undo()
        assert.match(await text(), /剑刃戟/)
        await close()
        await open('gear')
        await hit('lakeRot')
        await click('失色石 7')
        assert.match(await node('morgott').innerText(), /\+6 \/ \+4/)
        await snap('gear')
        await undo()
        assert.match(await node('morgott').innerText(), /\+9 \/ \+4/)
        await close()
        await hit('radahn')
        await click('把双武器检查移到此战前')
        assert.match(await text(), /未取得/)
      }
      if (g3) {
        if (production) await enter('gargoyles')
        else
          await page.goto(
            new URL(
              g5
                ? g6
                  ? '../offline/G6-gargoyles.html'
                  : '../offline/G5-gargoyles.html'
                : g4
                  ? '../offline/G4-gargoyles.html'
                  : '../offline/G3-gargoyles.html',
              import.meta.url,
            ).href,
          )
        const box = page.locator('.trialDetail')
        await box.waitFor()
        assert.match(await box.innerText(), /双英雄石像鬼/)
        assert.match(await entry(box), production ? /\+16/ : /\+16[\s\S]*137,127/)
        await snap('shortcut')
        await click(
          production
            ? '黑夜骑兵剑刃戟可提前强化到 +20'
            : (g5 ? '黑夜骑兵剑刃戟' : '') + '可提前强化到 +20 · 花费 12,420 卢恩',
        )
        await click('采用试排')
        await click('草稿 31 步')
        await click('试排战斗顺序')
        assert.match(await page.locator('[data-encounter="roots"]').innerText(), /\+20/)
        assert.match(await stage('wolf').innerText(), production ? /\+21/ : /121,257/)
        await click('退出试排')
        await undo()
        await click('试排战斗顺序')
        assert.match(await page.locator('[data-encounter="roots"]').innerText(), /\+16/)
      }
      if (g4) {
        const detail = page.locator('.trialDetail')
        const card = (id) => detail.locator('[data-weapon="' + id + '"]')
        const slot = async (id) => await card(id).locator('.actual strong').innerText()
        const side = (id) => page.locator('[data-encounter="' + id + '"] .inspectEncounter')
        const summary = () => page.locator('.trialSummary').innerText()
        const selectBattle = async (k) => press(stage(k).locator('.fightName'))
        const info = () => detail.locator('.character').innerText()
        const pageFor = async (name) => {
          if (production) await enter(name === 'gear' ? 'campaign' : name)
          else
            await page.goto(
              new URL(
                (g6 ? '../offline/G6-' : g5 ? '../offline/G5-' : '../offline/G4-') + name + '.html',
                import.meta.url,
              ).href,
            )
          await page.locator('.readiness').first().waitFor()
        }
        const samePanel = async (node, num = 1) => {
          assert.equal(await node.locator('.readiness').count(), 1)
          assert.equal(await node.locator('.character').count(), 1)
          assert.equal(await node.locator('.weaponCard').count(), num)
          assert.equal(await node.locator('.weaponCard input[type=range]').count(), num)
          assert.equal(await node.locator('.character .sectionRow').count(), 2)
        }
        if (!mobile) {
          const seen = new Set()
          const inspectSources = async () => {
            for (const id of await page
              .locator('[data-encounter]')
              .evaluateAll((elements) => elements.map((x) => x.dataset.encounter))) {
              if (seen.has(id)) continue
              await press(side(id))
              await samePanel(detail)
              assert.equal(await detail.locator('.readiness').getAttribute('data-check'), 'site/' + id)
              seen.add(id)
            }
          }
          await inspectSources()
          await open('supply')
          await hit('radahn')
          await click('试排战斗顺序')
          if (!production) await click('排除桂奥尔')
          await inspectSources()
          if (production) {
            await click('退出试排')
            await close()
            for (const id of ['bridge', 'greyoll']) {
              await press(page.locator('[data-site=' + id + '] .mainNode'))
              await aside.getByLabel('选择后续战斗').selectOption('radahn')
              await click('更新顺序')
              await click('试排战斗顺序')
              await inspectSources()
              await click('退出试排')
              await close()
            }
          }
          assert.deepEqual(
            [...seen].sort(),
            sites
              .filter((s) => s.boss && !s.place)
              .map((s) => s.id)
              .sort(),
          )
        }
        await pageFor('gargoyles')
        await samePanel(detail)
        assert.match(await info(), /等级 21[\s\S]*力气 26/)
        await click('人物等级与属性')
        assert.equal(await detail.locator('.statGrid input').count(), 9)
        if (production) {
          await detail.getByLabel('本场等级').fill('22')
          await detail.getByLabel('本场力气').fill('21')
          await click('应用本场数值')
          assert.match(await info(), /等级 22[\s\S]*力气 21/)
          await click('护符')
          await click('碎星的传说')
          assert.match(await info(), /力气 26/)
          await snap('attributes')
          await click('撤销试排')
          assert.match(await info(), /力气 21/)
          await click('撤销试排')
          assert.match(await info(), /等级 21[\s\S]*力气 26/)
        } else {
          await detail.getByLabel('要求等级').fill('22')
          await detail.getByLabel('要求信仰').fill('10')
          await click('应用本场要求')
          assert.match(await info(), /等级差 1、信仰未填/)
          assert.match(await summary(), /2 \/ 3 场达标/)
          await snap('attributes')
          await click('起始面板')
          await detail.getByLabel('面板等级').fill('10')
          await detail.getByLabel('面板信仰').fill('10')
          await click('应用全程面板')
          assert.match(await info(), /等级 22[\s\S]*已满足/)
          assert.doesNotMatch(await info(), /137,127/)
          assert.match(await summary(), /3 \/ 3 场达标/)
          await click('撤销试排')
          assert.match(await info(), /137,127/)
          await click('撤销试排')
        }
        await click(production ? '法术' : '法术与触媒')
        const add = async (kind, name, at) => {
          if (production && kind === '圣印记') {
            await click('添加武器')
            await detail.locator('details.manualWeapon summary').click()
            await click('圣印记')
            await detail.getByLabel('圣印记名称').fill(name)
            await detail.getByLabel('武器取得时间').selectOption(at)
            await click('添加圣印记')
            await detail.locator('.toolArm summary').click()
            return
          }
          await detail.getByLabel(production ? '法术类型' : '物品类型').selectOption(kind)
          await detail.getByLabel(production ? '法术名称' : '法术或触媒名称').fill(name)
          await detail.getByLabel('取得时间', { exact: true }).selectOption(at)
          await click('加入清单')
        }
        await add('祷告', '测试祷告', 'start')
        await add('圣印记', '测试圣印', '>site/roots')
        assert.match(await info(), production ? /缺 圣印记/ : /缺 测试圣印/)
        assert.match(await summary(), /双英雄石像鬼有缺口/)
        await detail.getByLabel('测试圣印取得时间').selectOption('>site/dynasty')
        assert.match(await summary(), /3 \/ 3 场达标/)
        await snap('inventory')
        await click('提前双英雄石像鬼')
        assert.match(await info(), production ? /缺 圣印记/ : /缺 测试圣印/)
        await click('撤销试排')
        await selectBattle('wolf')
        if (production) assert.doesNotMatch(await info(), /缺 圣印记/)
        else assert.match(await info(), /测试祷告、测试圣印/)
        await click('退出试排')
        await hit('wolf')
        assert.doesNotMatch(await text(), /测试祷告/)
        await pageFor('gear')
        await samePanel(aside, 2)
        if (g5) assert.match(await text(), /等级 55/)
        else assert.match(await text(), /等级未填/)
        await snap('dual')
        await click('人物等级与属性')
        await click(g5 ? '起始面板' : '全程面板')
        await aside.getByLabel('面板等级').fill('62')
        await aside.getByLabel('面板智力').fill('37')
        await click('应用全程面板')
        assert.match(await text(), /智力缺 1/)
        assert.match(await text(), /等级 62/)
        if (g5) {
          await click('添加武器')
          if (production) await aside.getByLabel('搜索本场武器').fill('黑夜骑兵剑刃戟')
          await click('添加黑夜骑兵剑刃戟')
          await samePanel(aside, 3)
        } else {
          await click('切换配置')
          await click('确认切换')
          await samePanel(aside)
        }
        assert.match(await text(), /智力 37/)
        await undo()
        await samePanel(aside, 2)
        await undo()
        await click('暗月大剑降低一级')
        await click('采用 +8')
        assert.match(await node('morgott').innerText(), g5 ? /\+4 \/ \+8/ : /\+8 \/ \+4/)
        await undo()
        await click('试排战斗顺序')
        await selectBattle('veil')
        if (g5) await click('本场使用名刀月隐')
        await samePanel(detail, g5 ? 1 : 2)
        assert.equal(await slot('veil'), '未取得')
        await detail.getByLabel('名刀月隐战前下限').selectOption('1')
        assert.match(await card('veil').innerText(), /战后才取得名刀月隐/)
        await selectBattle('wolf')
        if (g5) await click('本场使用名刀月隐')
        await detail.getByLabel('名刀月隐战前下限').selectOption('3')
        assert.equal(await slot('veil'), '+3')
        assert.match(
          await stage('morgott').innerText(),
          g5 ? /达标 · 月隐 \+4 \/ 暗月大剑 \+9/ : /达标 · \+9 \/ \+4/,
        )
        await pageFor('magic')
        await samePanel(detail, g5 ? 1 : 2)
        assert.match(
          await info(),
          production ? /等级 55[\s\S]*辉石魔砾/ : /等级 55[\s\S]*(?:1,880|6,880)[\s\S]*辉石魔砾、陨石杖/,
        )
        assert.equal(await slot('veil'), '+3')
        await snap('magic-before')
        await click('提前红狼')
        assert.match(await info(), production ? /缺 法杖/ : /(?:140|1,600) 卢恩[\s\S]*缺 陨石杖/)
        if (production) {
          assert.equal(await slot('veil'), '+3')
          assert.doesNotMatch(await info(), /卢恩/)
        } else {
          assert.match(await card('veil').innerText(), g5 ? /还缺 3,120 卢恩/ : /强化还差 2 级/)
          assert.equal(await slot('veil'), g5 ? '+2' : '+1')
          assert.match(
            await detail.locator('.diffNote').innerText(),
            g5 ? /名刀月隐 \+3 → \+2，6,880 → 1,600/ : /名刀月隐 \+3 → \+1，1,880 → 140/,
          )
        }
        assert.match(await summary(), /1 \/ 2 场达标/)
        if (mobile) await selectBattle('wolf')
        await snap('magic-after')
        if (production) await detail.locator('.toolArm summary').click()
        else await click('法术与触媒')
        await detail.getByLabel('陨石杖取得时间').selectOption('<wolf')
        assert.doesNotMatch(await info(), /缺 (法杖|陨石杖)/)
        assert.match(await summary(), production ? /2 \/ 2 场达标/ : /1 \/ 2 场达标/)
        await detail.getByLabel('名刀月隐战前下限').selectOption('1')
        assert.match(await summary(), /2 \/ 2 场达标/)
        await click('采用试排')
        await hit('wolf')
        if (production) await aside.locator('.toolArm summary').click()
        else await click('法术与触媒')
        assert.equal(await aside.getByLabel('陨石杖取得时间').inputValue(), '<wolf')
        await undo()
        assert.equal(await aside.getByLabel('陨石杖取得时间').inputValue(), '>loretta')
        assert.equal(await aside.getByLabel('名刀月隐战前下限').inputValue(), '3')
        if (g5)
          await verifyArsenal({
            production,
            page,
            press,
            click,
            snap,
            open,
            hit,
            close,
            aside,
            undo,
            pageFor,
            selectBattle,
            detail,
            stage,
          })
      }
      assert.deepEqual(errors, [])
      console.log(
        width,
        'passed · 12 goals, focus, fresh, conflict, supply, reverse, gap, gear, offline',
      )
    } catch (e) {
      console.error(width, page.url(), (await page.locator('body').innerText()).slice(-600))
      await page.screenshot({ path: out + '/' + width + '-error.png' })
      throw e
    } finally {
      await page.close()
    }
  }
} finally {
  await browser.close()
}
