import { viewports } from './ui-profile.mjs'
import { chromium } from 'playwright-core'
import assert from 'node:assert/strict'
import { mkdir, readFile } from 'node:fs/promises'
await mkdir('.test-output/workspace', { recursive: true })
const browser = await chromium.launch({ channel: process.env.TEST_CHANNEL || 'chrome', headless: true })
try {
  for (const width of viewports('workspace')) {
    const page = await browser.newPage({ offline: true, viewport: { width, height: 800 } })
    page.setDefaultTimeout(3500)
    const errors = []
    page.on('pageerror', (e) => {
      errors.push(e.message)
      console.log(e.message)
    })
    const head = (name) => page.getByRole('button', { name, exact: true })
    const click = (name) => head(name).click()
    const fill = (name, value) => page.getByLabel(name, { exact: true }).fill(value)
    const upload = page.locator('input[type=file]')
    const load = async (hash) => {
      await page.goto('about:blank')
      await page.goto(new URL('../dist/index.html' + hash, import.meta.url).href)
    }
    const capture = async (id) =>
      page.screenshot({ path: '.test-output/workspace/' + width + '-' + id + '.png' })
    const openLib = async () => {
      await click('周目菜单')
      await click('我的方案')
    }
    const download = async (name) => {
      const file = page.waitForEvent('download')
      await click('导出 JSON')
      const path = '.test-output/workspace/' + width + '-' + name + '.json'
      await (await file).saveAs(path)
      return JSON.parse(await readFile(path, 'utf8'))
    }
    try {
      await load('#fresh')
      await head('草稿 0 步').waitFor()
      const bar = page.getByRole('banner')
      const active = async (name) => {
        assert.match(await bar.innerText(), /交界地手札/)
        assert.equal(await bar.locator('nav button').count(), 3)
        assert.equal(await bar.locator('[aria-current=page]').getAttribute('aria-label'), name)
        assert.equal(await page.getByText(/进度依赖/).count(), 0)
        assert.ok(
          await bar.evaluate(
            (el) => el.scrollWidth <= innerWidth && el.getBoundingClientRect().top === 0,
          ),
        )
        assert.ok(
          await page.evaluate(
            () =>
              document.documentElement.scrollWidth <= innerWidth &&
              document.documentElement.scrollHeight <= innerHeight,
          ),
        )
      }
      await active('周目规划')
      await capture('home')
      await click('草稿 0 步')
      await click('补给支线')
      assert.ok(await head('战斗取材').isDisabled())
      assert.ok(await page.locator('[data-pickup=haight] input').isDisabled())
      await click('返回草稿')
      await page.locator('.dockedRoute').waitFor()
      await click('关闭')
      await page.locator('[data-node=left] .mainNode').click()
      await click('放大')
      const field = page.locator('.fusion .field')
      await field.evaluate((el) => (el.scrollTop = 220))
      const offset = await field.evaluate((el) => el.scrollTop)
      assert.ok(offset > 0)
      await click('世界关系图')
      await active('世界关系图')
      await capture('world')
      await click('地下')
      await click('放大')
      await page.keyboard.press('/')
      await page.getByLabel('搜索区域、入口或任务').evaluate((el) => {
        if (document.activeElement !== el) throw Error('map search not focused')
      })
      await page.keyboard.press('Escape')
      await click('支线推演')
      await active('支线推演')
      await capture('story')
      await page.locator('.swap').click()
      const story = await page.locator('.story').innerText()
      await click('周目规划')
      await head('草稿 1 步').waitFor()
      assert.equal(await field.evaluate((el) => el.scrollTop), offset)
      await click('世界关系图')
      assert.equal(await head('地下').getAttribute('aria-pressed'), 'true')
      assert.equal(await page.locator('.app .zoom span').innerText(), '125%')
      await click('支线推演')
      assert.equal(await page.locator('.story').innerText(), story)
      await click('按实际进度查看前置')
      await active('实玩记录')
      assert.equal(await head('前置关系').getAttribute('aria-pressed'), 'true')
      assert.match(await page.locator('.dependency').innerText(), /魔力对蝎/)
      await click('实玩记录')
      await active('实玩记录')
      assert.equal(await head('记录行动').getAttribute('aria-pressed'), 'true')
      assert.equal(await page.locator('.dependency').count(), 0)
      await capture('log')
      assert.match(await page.locator('details.log').innerText(), /已确认 0 项/)
      await click('合并路线')
      await page.locator('.itinerary').waitFor()
      await click('记录行动')
      await click('记录完成取得左符节')
      await click('周目规划')
      await head('草稿 1 步').waitFor()
      await click('撤销')
      await head('草稿 0 步').waitFor()
      await click('周目菜单')
      await click('从实玩重新开始')
      await page.locator('[data-node=left].real').waitFor()
      await click('实玩记录')
      assert.match(await page.locator('details.log').innerText(), /已确认 1 项/)
      await click('带入草稿')
      await page.locator('[data-node=left].real').waitFor()
      for (const [hash, title] of [
        ['#progress', '实玩记录'],
        ['#story', '支线推演'],
        ['#map', '世界关系图'],
      ]) {
        await load(hash)
        await active(title)
        await click('周目规划')
        await active('周目规划')
        await head('草稿 0 步').waitFor()
      }
      await load('#run')
      await click('周目菜单')
      await click('结局条件试算')
      await page.getByLabel('癫火状态').selectOption('before')
      assert.match(await page.locator('.endingCheck').innerText(), /第 38 步.*冲突/)
      await page.locator('.target .bad').waitFor()
      await click('世界关系图')
      await click('周目规划')
      await head('草稿 38 步').waitFor()
      assert.equal(await page.getByLabel('癫火状态').inputValue(), 'before')
      await capture('endings')
      await page.getByLabel('癫火状态').selectOption('cured')
      assert.equal(await page.locator('.endingRow .good').count(), 2)
      await click('撤销')
      assert.match(await page.locator('.endingCheck').innerText(), /第 38 步.*冲突/)
      await load('#roots')
      await click('补给支线')
      await click('圣杯补给')
      assert.match(await page.locator('.flaskSummary').innerText(), /双英雄石像鬼进场/)
      await click('返回战斗')
      await page.locator('[data-check="site/roots"]').waitFor()
      await load('#arsenal')
      await click('补给支线')
      await click('圣杯补给')
      const flaskItem = page.locator('[data-pickup=third] input')
      await flaskItem.uncheck()
      await click('撤销')
      assert.ok(await flaskItem.isChecked())
      await flaskItem.uncheck()
      assert.ok(
        await page.locator('.flaskSupplies').evaluate((el) => el.scrollWidth <= el.clientWidth + 1),
      )
      await capture('flask-supplies')
      await click('返回战斗')
      await click('强化优先级')
      await click('怎么补 · 失色锻造石 [5] 共差 1 块')
      await capture('stone-help')
      await click('安排拾取 · 可至 +9')
      const weapon = (id) => page.locator('[data-weapon=' + id + '] .actual')
      assert.match(await weapon('sword').innerText(), /\+9/)
      assert.match(await weapon('veil').innerText(), /\+5/)
      await click('撤销')
      assert.match(await weapon('sword').innerText(), /\+4/)
      await click('上调暗月大剑优先级')
      await click('人物等级与属性')
      await fill('本场信仰', '18')
      await fill('本场力气', '21')
      await click('应用本场数值')
      await click('护符')
      assert.match(await page.locator('.accessoryList').innerText(), /可补齐持握属性 · 碎星的传说/)
      await click('碎星的传说')
      assert.match(await page.locator('.statsLine').innerText(), /力气 26/)
      await capture('talismans')
      const pickup = page.getByLabel('碎星的传说取得时间')
      assert.equal(await pickup.inputValue(), '<morgott')
      assert.equal(await pickup.locator('option[value=">morgott"]').count(), 0)
      await pickup.selectOption('')
      assert.match(await page.locator('.statsLine').innerText(), /力气 21/)
      await page.getByLabel('碎星的传说取得时间').selectOption('<morgott')
      assert.match(await page.locator('.statsLine').innerText(), /力气 26/)
      await click('添加武器')
      await page.locator('details.manualWeapon summary').click()
      await click('法杖')
      await fill('法杖名称', '测试法杖')
      await page.getByLabel('武器取得时间').selectOption('>wolf')
      await click('添加法杖')
      await click('添加武器')
      await page.locator('details.manualWeapon summary').click()
      await fill('自定义武器名称', '测试长剑')
      await click('添加自定义武器')
      const custom = page.locator('.manualGrip')
      await custom.locator('summary').click()
      await fill('测试长剑需要信仰', '20')
      await click('保存武器要求')
      assert.match(await page.locator('.character').innerText(), /信仰缺 2/)
      await click('撤销')
      await click('撤销')
      await click('取消重点战斗')
      await click('关闭')
      await openLib()
      await fill('方案名称', '测试装备')
      await click('另存新方案')
      await head('复制测试装备').waitFor()
      await click('复制测试装备')
      await head('删除测试装备 · 副本').waitFor()
      page.once('dialog', (d) => d.accept())
      await click('删除测试装备 · 副本')
      await capture('library')
      assert.ok(
        await page
          .locator('.planDialog')
          .evaluate(
            (e) => e.scrollWidth <= e.clientWidth + 1 && e.getBoundingClientRect().right <= innerWidth,
          ),
      )
      const original = await download('save')
      assert.equal(original.format, 5)
      assert.ok(!original.workspace.rack.flask.pickups.includes('third'))
      assert.equal(original.workspace.rack.list[0].id, 'sword')
      assert.equal(original.workspace.rack.list.find((w) => w.catalyst === '法杖').at, '>wolf')
      assert.equal(original.workspace.hero.panels.morgott[7], 18)
      assert.ok(!original.workspace.stars.includes('morgott'))
      await load('#fresh')
      await openLib()
      await click('预览')
      await click('确认载入')
      await head('草稿 39 步').waitFor()
      await openLib()
      const again = await download('reloaded')
      assert.deepEqual(again.workspace, original.workspace)
      await upload.setInputFiles({
        name: 'broken.json',
        mimeType: 'application/json',
        buffer: Buffer.from(
          JSON.stringify({ ...original, workspace: { ...original.workspace, stars: ['oops'] } }),
        ),
      })
      await page.locator('.libraryNote').getByText(/无效/).waitFor()
      assert.deepEqual((await download('kept')).workspace, original.workspace)
      await upload.setInputFiles('examples/glaive-checkpoints.json')
      await click('确认载入')
      await head('草稿 7 步').waitFor()
      await page.locator('[data-node=radahn] .mainNode').click()
      assert.match(await page.locator('.statsLine').innerText(), /力气 14/)
      assert.equal(await page.locator('.purse').count(), 0)
      await click('关闭')
      await openLib()
      await upload.setInputFiles('.test-output/workspace/' + width + '-save.json')
      await click('确认载入')
      await head('草稿 39 步').waitFor()
      await click('撤销')
      await head('草稿 7 步').waitFor()
      await click('草稿 7 步')
      await click('编辑步骤')
      await page.locator('dialog[open] .editRow').first().waitFor()
      await click('关闭窗口')
      await click('恢复原草稿')
      await head('草稿 7 步').waitFor()
      await click('周目菜单')
      page.once('dialog', (d) => d.accept())
      await click('从零开始')
      await head('草稿 0 步').waitFor()
      await click('撤销')
      await head('草稿 7 步').waitFor()
      assert.deepEqual(errors, [])
      console.log(
        width,
        'workspace · live isolation, editing, library, older formats, rejected import, restore and undo passed',
      )
    } catch (e) {
      await capture('library-error')
      console.error((await page.locator('body').innerText()).slice(-340))
      throw e
    } finally {
      await page.close()
    }
  }
} finally {
  await browser.close()
}
