import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import { tmpdir } from 'node:os'
import test from 'node:test'
import { fileURLToPath } from 'node:url'
import { Client } from '@modelcontextprotocol/sdk/client/index.js'
import { StdioClientTransport } from '@modelcontextprotocol/sdk/client/stdio.js'
import { openJourney, planSignature } from '../../src/journey/files.ts'
import { project } from '../../src/journey/model.ts'
import { readPlan } from '../../src/storage/plans.ts'

const path = (name) => fileURLToPath(new URL(name, import.meta.url))

test('助手通过标准输入输出发现四个工具，错误后仍可规划，结果与命令行和网页一致', async () => {
  const client = new Client({ name: 'planner-test', version: '1' })
  const transport = new StdioClientTransport({
    command: process.execPath,
    args: [path('server.mjs')],
    cwd: tmpdir(),
  })
  const errors = []
  client.onerror = (e) => errors.push(e.message)
  const call = (operation, input) => client.callTool({ name: 'planner_' + operation, arguments: input })
  async function result(operation, input, expectedError) {
    const reply = await call(operation, input)
    assert.equal(reply.isError, !!expectedError, reply.content[0].text)
    assert.deepEqual(reply.structuredContent, JSON.parse(reply.content[0].text))
    assert.equal(reply.structuredContent.ok, !expectedError)
    if (expectedError) assert.equal(reply.structuredContent.error.code, expectedError)
    return reply.structuredContent
  }

  try {
    await client.connect(transport)
    const { tools } = await client.listTools()
    assert.deepEqual(tools.map((t) => t.name).sort(), [
      'planner_inspect',
      'planner_plan',
      'planner_search',
      'planner_validate',
    ])
    for (const tool of tools) {
      assert.equal(tool.inputSchema.additionalProperties, false)
      assert.equal(tool.annotations.readOnlyHint, true)
      assert.equal(tool.annotations.openWorldHint, false)
    }
    const found = await result('search', { query: '夜与火之剑', kind: 'item', limit: 1 })
    assert.equal(found.matches.length, 1)
    assert.equal(found.matches[0].id, '0020A760')
    const item = await result('inspect', { query: found.matches[0].id })
    assert.equal(item.walkthrough.steps.length, 4)
    const ending = await result('inspect', { query: 'endStars', kind: 'goal' })
    assert.ok(ending.needs.some(({ id }) => id === 'beast'))
    await result('plan', { must: ['endStars'], exclude: ['beast'] }, 'UNREACHABLE')
    await result('inspect', { query: '不存在的物品000' }, 'NOT_FOUND')
    const alternatives = await result('plan', { items: ['长牙'] }, 'SOURCE_REQUIRED')
    const selected = alternatives.error.candidates[1].id
    const alternate = await result('plan', { items: [selected] })
    assert.ok(alternate.summary.steps.some((s) => s.id === 'gear-' + selected))
    for (const [op, args] of [
      ['search', { query: '剑', limit: 31 }],
      ['inspect', { query: ' ' }],
      ['plan', { must: Array(21).fill('mend') }],
      ['plan', { items: ['0020A760'], out: 'output.json' }],
      ['validate', { plan: 'plan.json' }],
    ]) {
      assert.equal((await call(op, args)).isError, true)
    }

    const { plan, summary } = await result('plan', { must: ['endStars'], items: ['0020A760'] })
    const cli = JSON.parse(
      execFileSync(
        process.execPath,
        [path('../../scripts/planner.mjs'), 'plan', '--must', 'endStars', '--item', '0020A760'],
        { cwd: tmpdir(), encoding: 'utf8' },
      ),
    )
    assert.equal(planSignature(plan), planSignature(cli.plan))
    assert.deepEqual(summary, cli.summary)
    const journey = project(openJourney(readPlan(JSON.stringify(plan))))
    assert.deepEqual(
      summary.steps.map((step) => step.id),
      journey.items.map((item) => item.id),
    )
    assert.ok(journey.seq.includes('endStars'))
    assert.ok(journey.items.some(({ label }) => label.includes('夜与火之剑')))

    await result('validate', { plan: { ...plan, route: ['endStars'] } }, 'INVALID_PLAN')
    const checked = await result('validate', { plan })
    assert.deepEqual(checked.summary, summary)
  } finally {
    await client.close()
  }
  assert.equal(transport.pid, null)
  assert.deepEqual(errors, [])
})
