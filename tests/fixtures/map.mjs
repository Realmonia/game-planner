import { mkdir, writeFile } from 'node:fs/promises'
import { join } from 'node:path'

// 生成一张空白的 256 像素地图块，供两个测试窗口离线读取。
export async function localMap(page, dir) {
  const tile = await page.evaluate(() => {
    const c = document.createElement('canvas')
    c.width = c.height = 256
    return c.toDataURL('image/webp').split(',')[1]
  })
  const folder = join(dir, 'M00', 'base', '6', '28')
  await mkdir(folder, { recursive: true })
  await writeFile(join(folder, '14.webp'), Buffer.from(tile, 'base64'))
  await page.getByLabel('本地地图目录').setInputFiles(dir)
}
