import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import { mkdtemp, readFile, unlink, rmdir } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { chromium } from 'playwright-core'

const cli = (...args) =>
  JSON.parse(
    execFileSync(
      process.execPath,
      [fileURLToPath(new URL('../scripts/planner.mjs', import.meta.url)), ...args],
      { encoding: 'utf8' },
    ),
  )
const browser = await chromium.launch({ headless: true, channel: process.env.TEST_CHANNEL || 'chrome' })
const dir = await mkdtemp(join(tmpdir(), 'planner-web-'))
const file = join(dir, '群星与夜火.json')
try {
  const generated = cli(
    'plan',
    '--must',
    'endStars',
    '--item',
    '0020A760',
    '--exclude',
    'godrick',
    '--few-bosses',
    '--out',
    file,
  )
  const page = await browser.newPage({ offline: true, viewport: { width: 1366, height: 810 } })
  page.setDefaultTimeout(6000)
  const errors = []
  page.on('pageerror', (e) => errors.push(e.message))
  page.on('request', (r) => {
    if (/^https?:/.test(r.url())) errors.push(r.url())
  })
  const click = (name) => page.getByRole('button', { name, exact: true }).click()
  await page.goto(new URL('../dist/index.html?planner', import.meta.url).href)
  await click('我的方案')
  await page.getByLabel('选择方案文件').setInputFiles(file)
  await click('确认载入')
  await click('执行清单')
  const chapters = page.locator('.phaseLinks button')
  await chapters.first().waitFor()
  const steps = []
  for (let i = 0; i < (await chapters.count()); i++) {
    await chapters.nth(i).click()
    steps.push(
      ...(await page
        .locator('.task[data-item]')
        .evaluateAll((rows) => rows.map((row) => row.dataset.item))),
    )
  }
  assert.deepEqual(
    steps,
    generated.summary.steps.map((step) => step.id),
  )
  await click('我的方案')
  const [download] = await Promise.all([page.waitForEvent('download'), click('导出 JSON')])
  const exported = await download.path()
  const reopened = JSON.parse(await readFile(exported, 'utf8'))
  assert.deepEqual(reopened, generated.plan)
  const checked = cli('validate', exported)
  assert.deepEqual(checked.summary, generated.summary)
  assert.deepEqual(errors, [])
  console.log('命令行生成方案，网页断网导入和导出，再用命令行复核，' + steps.length + ' 个执行步骤一致')
} finally {
  await browser.close()
  await unlink(file).catch((error) => {
    if (error.code !== 'ENOENT') throw error
  })
  await rmdir(dir)
}
