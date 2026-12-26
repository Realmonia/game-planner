import assert from 'node:assert/strict'
import test from 'node:test'
import { mapPoints } from '../src/save/mapPoints.ts'
import { walkthroughFor, walkthroughs } from '../src/save/walkthroughs.ts'

test('三条指引按收集编号查找，起终点复用同一张地图上的赐福和物品标记', () => {
  const routes = [
    ['grace-76231', '城寨下部', '0020A760', '夜与火之剑'],
    ['grace-76453', '法洛斯要塞', '2000041B', '拉达冈的糜烂烙印'],
    ['grace-76406', '艾奥尼亚沼泽岸边', '01FB5AD0', '陨石杖'],
  ]
  assert.equal(walkthroughs.length, routes.length)
  for (const [i, [grace, place, item, name]] of routes.entries()) {
    const route = walkthroughFor(item)
    assert.equal(route, walkthroughs[i])
    const { start, end } = route
    assert.equal(
      start,
      mapPoints.find((p) => p.id === grace),
    )
    assert.equal(
      end,
      mapPoints.find((p) => p.id === 'item-' + item),
    )
    assert.deepEqual([start.kind, start.name, start.layer], ['grace', place, 'M00'])
    assert.deepEqual(
      [end.kind, end.name, end.layer, end.collectionId],
      ['item', name, start.layer, item],
    )
    assert.notDeepEqual([start.x, start.y], [end.x, end.y])
  }
})

test('每条指引有四个可区分的短标题和简短说明，最后一步点明物品', () => {
  for (const { end, steps } of walkthroughs) {
    assert.equal(steps.length, 4, end.name)
    assert.equal(new Set(steps.map((step) => step.title)).size, 4, end.name)
    for (const { title, text } of steps) {
      assert.match(title, /^\p{Script=Han}{2,4}$/u)
      assert.ok(text.trim() && text.length <= 55, text)
    }
    assert.ok(steps.at(-1).text.includes(end.name))
  }
})

test('跨楼层时说明落脚点，废墟里的岔路说明如何折返', () => {
  const directions = (id) =>
    walkthroughFor(id)
      .steps.map(({ text }) => text)
      .join('')
  assert.match(directions('0020A760'), /屋顶.*低一层.*梯子.*宝箱/)
  assert.match(directions('2000041B'), /屋顶.*梯子.*夹层.*跳.*木台.*一楼/)
  assert.match(directions('01FB5AD0'), /西南角.*地下.*折返.*毒.*窗台/)
})

test('未选择物品、赐福、地图标记编号和其他物品不会误入示例指引', () => {
  for (const id of [undefined, '', 'grace-76231', 'item-0020A760', '003E8FA0']) {
    assert.equal(walkthroughFor(id), undefined)
  }
})
