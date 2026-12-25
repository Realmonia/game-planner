import assert from 'node:assert/strict'

// Kept for optional mobile experiments. These probes depend on the current page and draft.
export async function early(page, snap) {
  await page.setViewportSize({ width: 360, height: 800 })
  assert.equal(await page.evaluate(() => document.documentElement.scrollWidth), 360)
  await snap('early-mobile')
}
export async function supply(page, snap, panel) {
  await page.setViewportSize({ width: 360, height: 800 })
  assert.ok(await panel.evaluate((e) => e.scrollWidth <= e.clientWidth + 1))
  await snap('supply-mobile')
}
export async function campaign(page, snap, click) {
  for (const width of [390, 320]) {
    await page.setViewportSize({ width, height: 800 })
    for (const name of ['强化', '卢恩', '圣杯', '战前配装']) {
      await click(name)
      assert.ok(
        await page.locator('.forgeScroll').evaluate((e) => e.scrollWidth <= e.clientWidth + 1),
        name + ' overflows ' + width,
      )
      assert.ok(await page.locator('.forge').evaluate((e) => e.scrollWidth <= e.clientWidth + 1))
    }
    if (width === 390) await snap('campaign-mobile')
  }
}
export async function forge(page, snap) {
  await page.setViewportSize({ width: 390, height: 844 })
  await snap('build-mobile')
  assert.ok(await page.locator('.forgeScroll').evaluate((el) => el.scrollWidth <= el.clientWidth + 1))
}
export async function editor(page, snap, click) {
  await page.setViewportSize({ width: 390, height: 844 })
  await click('编辑步骤')
  await snap('editor-mobile')
  assert.ok(await page.locator('dialog.planDialog').evaluate((d) => d.scrollWidth <= d.clientWidth + 1))
  await click('取消')
}
