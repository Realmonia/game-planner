import { withMobile } from './ui-profile.mjs'
import { chromium } from 'playwright-core'
import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import { compare } from '../docs/p3/checks.mjs'

const browser = await chromium.launch({ channel: process.env.TEST_CHANNEL || 'chrome', headless: true })
try {
  const p = await browser.newPage({
    offline: true,
    viewport: withMobile ? { width: 320, height: 720 } : { width: 1366, height: 840 },
  })
  p.setDefaultTimeout(4000)
  const errors = []
  p.on('pageerror', (err) => errors.push(err.message))
  await p.goto(new URL('../dist/observe.html', import.meta.url).href)
  assert.deepEqual(errors, [])
  for (const [name, value] of Object.entries({
    platform: 'test',
    app: 'fixture',
    regulation: 'fixture',
    mode: 'test',
    evidence: 'synthetic',
    before: '2',
    after: '3',
  }))
    await p.locator('[name=' + name + ']').fill(value)
  await p.locator('[name=dlc]').selectOption('未安装')
  await p.locator('#search').fill('艾雷教堂')
  assert.equal(await p.locator('#list').inputValue(), 'site.elleh-anvil.count')
  await p.getByText('检查本次变化').click()
  assert.match(await p.locator('output').innerText(), /一致/)
  await p.locator('[name=after]').fill('4')
  assert.ok(await p.locator('#save').isDisabled())
  await p.getByText('检查本次变化').click()
  assert.match(await p.locator('output').innerText(), /存在差异/)
  const downloaded = p.waitForEvent('download')
  await p.locator('#save').click()
  const file = await downloaded
  const fixture = JSON.parse(await readFile(await file.path(), 'utf8'))
  assert.equal(compare(fixture).diff[0].observed, 2)
  assert.throws(() => compare({ ...fixture, after: 10 }))
  assert.ok(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth))
  assert.deepEqual(errors, [])
  console.log('Offline observation form and synthetic comparison passed')
} finally {
  await browser.close()
}
