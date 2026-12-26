import assert from 'node:assert/strict'
import test from 'node:test'
import { equipment } from '../src/games/elden-ring/equipment.ts'
import { guideIndex } from '../src/journey/offlineGuide.ts'
import {
  hasTemporaryMarks,
  offlineCollection,
  readOfflineMarks,
  saveOfflineMarks,
} from '../src/journey/offlineCollection.ts'

const guide = guideIndex()
test('离线攻略支持支线、结局、战斗、物品和地点检索，列出会错过的目标', () => {
  const all = guide.find('', '')
  assert.equal(new Set(all.map((item) => item.group + item.id)).size, all.length)
  assert.equal(guide.find('', '装备与法术').length, equipment.length)
  assert.equal(guide.find('', '结局').length, 6)
  assert.equal(guide.find('名刀月隐', '')[0].name, '名刀月隐')
  assert.equal(guide.find('MOONVEIL', '')[0].name, '名刀月隐')
  assert.equal(guide.find('盖尔坑道', '战斗')[0].id, 'veil')
  assert.equal(guide.find('不存在的物品', '').length, 0)
  const steps = (name, category) => guide.detail(guide.find(name, category)[0]).actions
  assert.match(
    steps('菈妮', '支线')
      .find((step) => step.id === 'delivered')
      .warnings.join(''),
    /魔力对蝎/,
  )
  assert.match(steps('塞尔维斯', '支线').at(-1).warnings.join(''), /向菈妮交刀/)
  assert.match(steps('夜与火之剑', '').at(-1).detail, /屋顶.*爬|屋顶.*梯子/)
  assert.match(steps('彼鲁姆大道', '战斗').at(-1).warnings.join(''), /夜间/)
  assert.ok(steps('圣杯露滴', '关键物品').some((step) => step.detail.includes('第三教堂')))
})

test('手动确认首领只省去战斗，装备和赐福可独立勾选或撤销，进度不影响攻略查询', () => {
  const sword = guide.find('名刀月隐', '')[0]
  const target = [sword.id, 'battle-veil', 'grace-76101']
  const fresh = offlineCollection(new Set()).route(target)
  assert.deepEqual(
    fresh.actions.map((a) => a.collectionId ?? a.id),
    ['grace-76101', 'veil', sword.id],
  )
  const after = offlineCollection(new Set(['battle-veil', 'grace-76101'])).route(target)
  assert.equal(after.planned, 1)
  assert.equal(after.actions.length, 1)
  assert.equal(after.actions[0].collectionId, sword.id)
  assert.match(after.actions[0].warnings.join(''), /领取/)
  assert.doesNotMatch(after.actions[0].warnings.join(''), /库存|背包|存档/)
  const all = offlineCollection(new Set(target))
  assert.equal(all.catalog.rows.filter((x) => x.status === 'done').length, 3)
  assert.equal(all.route(target).actions.length, 0)
  assert.deepEqual(offlineCollection(new Set()).route(target), fresh)
  assert.ok(guide.detail(sword).actions.some((step) => step.id === 'veil'))
})

test('离线清单保留已经错过的目标和原因，手动标记已取得时不再安排', () => {
  const bolt = guide.find('古兰桑克斯的雷电', '')[0]
  const marked = new Set(['battle-maliketh'])
  const first = offlineCollection(marked).route([bolt.id])
  assert.equal(first.skipped.length, 1)
  assert.equal(first.planned, 0)
  marked.add(bolt.id)
  const later = offlineCollection(marked).route([bolt.id])
  assert.deepEqual(later.finished, [bolt.id])
  assert.equal(later.skipped.length, 0)
})

test('离线清单仅保存自己的记录，损坏的数据不覆盖，当前页仍可切换查看', (t) => {
  const store = new Map([['journey', 'old']])
  globalThis.window = {
    localStorage: {
      getItem: (k) => store.get(k) ?? null,
      setItem: (k, v) => store.set(k, v),
    },
  }
  t.after(() => {
    delete globalThis.window
  })
  assert.equal(readOfflineMarks().size, 0)
  const marks = new Set(['battle-veil'])
  saveOfflineMarks(marks)
  assert.deepEqual(readOfflineMarks(), marks)
  assert.equal(hasTemporaryMarks(), false)
  assert.equal(store.size, 2)
  const key = [...store.keys()].find((k) => k !== 'journey')
  store.set(key, '{bad')
  assert.equal(readOfflineMarks().size, 0)
  assert.ok(hasTemporaryMarks())
  saveOfflineMarks(marks)
  assert.deepEqual(readOfflineMarks(), marks)
  assert.equal(store.get(key), '{bad')
  assert.equal(store.get('journey'), 'old')
})
