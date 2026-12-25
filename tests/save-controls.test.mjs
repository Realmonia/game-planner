import assert from 'node:assert/strict'
import test from 'node:test'
import { openSave, readOnce, watchSave } from '../src/save/watch.ts'

// 用不同时间写入同样大小的文件，模拟游戏覆盖同一个存档。
function file(n) {
  return new File([new Uint8Array([n])], 'test.sl2', { lastModified: n })
}
function simulation(t) {
  t.mock.timers.enable({ apis: ['setTimeout'] })
  let current = file(1)
  const events = []
  const handle = {
    async getFile() {
      events.push('check')
      if (current instanceof Error) throw current
      return current
    },
  }
  async function tick(ms = 0) {
    t.mock.timers.tick(ms)
    await new Promise((resolve) => setImmediate(resolve))
  }
  const watch = (update) =>
    watchSave(
      { handle, stamp: current },
      (bytes) => {
        update?.(bytes)
        events.push(bytes[0])
      },
      (reason) => events.push(reason.message),
    )
  return { handle, events, tick, watch, replace: (next) => (current = next) }
}

test('手动读取完成后不会自动同步，存档变化时保留原进度', async (t) => {
  const s = simulation(t)
  const signal = new AbortController().signal
  const read = openSave(s.handle, signal)
  await s.tick()
  await s.tick(600)
  const { bytes, selection } = await read
  assert.deepEqual([...bytes], [1])
  assert.deepEqual(selection.stamp, { size: 1, lastModified: 1 })
  await s.tick(30000)
  assert.equal(s.events.length, 3)
  const unstable = assert.rejects(openSave(s.handle, signal), /正在变化/)
  await s.tick()
  s.replace(file(2))
  await s.tick(600)
  await unstable
  await assert.rejects(readOnce(new File([], 'empty.sl2')), /sl2/)
  await assert.rejects(readOnce({ size: 65 * 1024 * 1024 }), /sl2/)
})

test('自动同步跳过未变化、正在写入和读取期间发生变化的文件', async (t) => {
  const s = simulation(t)
  const stop = s.watch()
  await s.tick()
  assert.deepEqual(s.events, ['check'])
  s.replace(file(2))
  await s.tick(10000)
  const third = file(3)
  third.arrayBuffer = async () => {
    s.replace(file(4))
    return new Uint8Array([3]).buffer
  }
  s.replace(third)
  await s.tick(600)
  assert.deepEqual(s.events, ['check', 'check', 'check'])
  await s.tick(10000)
  await s.tick(600)
  assert.ok(!s.events.includes(3))
  await s.tick(10000)
  await s.tick(600)
  await s.tick(10000)
  assert.deepEqual(s.events.filter(Number.isInteger), [4])
  assert.equal(s.events.at(-1), 'check')
  stop()
})

test('停用后丢弃未完成的读取，权限或角色校验失败后停止检查', async (t) => {
  const s = simulation(t)
  const stop = s.watch()
  await s.tick()
  s.replace(file(2))
  await s.tick(10000)
  stop()
  await s.tick(600)
  assert.deepEqual(s.events, ['check', 'check'])

  const paused = s.watch()
  await s.tick()
  const data = Promise.withResolvers()
  const waiting = file(3)
  waiting.arrayBuffer = () => data.promise
  s.replace(waiting)
  await s.tick(10000)
  await s.tick(600)
  paused()
  const count = s.events.length
  data.resolve(new Uint8Array([3]).buffer)
  await s.tick(20000)
  assert.equal(s.events.length, count)

  s.watch(() => {
    throw Error('角色变化')
  })
  await s.tick()
  s.replace(file(4))
  await s.tick(10000)
  await s.tick(600)
  await s.tick(20000)
  assert.equal(s.events.at(-1), '角色变化')

  s.watch()
  await s.tick()
  s.replace(new DOMException('读权限失效', 'NotAllowedError'))
  await s.tick(10000)
  await s.tick(20000)
  assert.equal(s.events.at(-1), '读权限失效')
})
