import { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js'
import { StdioServerTransport } from '@modelcontextprotocol/sdk/server/stdio.js'
import { z } from 'zod'
import pkg from '../../package.json' with { type: 'json' }
import { execute } from '../../src/assistant/planner.ts'

const server = new McpServer(
  { name: 'game-planner', version: pkg.version },
  { maxToolInputElements: 32_000 },
)
const text = z.string().min(1).max(100).regex(/\S/)
const kind = z.enum(['goal', 'item']).optional().describe('goal 指进度目标，item 指装备和物品')
const targets = z.array(text).max(20).optional()

function register(operation, description, fields) {
  server.registerTool(
    'planner_' + operation,
    {
      description,
      inputSchema: z.strictObject(fields),
      annotations: { readOnlyHint: true, openWorldHint: false },
    },
    (input) => {
      const result = execute(operation, input)
      return {
        structuredContent: result,
        content: [{ type: 'text', text: JSON.stringify(result) }],
        isError: !result.ok,
      }
    },
  )
}

register('search', '查找《艾尔登法环》本体的目标和物品。遇到同名结果时请先确认编号。', {
  query: text.describe('名称、关键词或编号'),
  kind,
  limit: z.number().int().min(1).max(30).optional().describe('最多返回几条，默认 10 条'),
})
register('inspect', '查看指定目标的前置条件或物品的获取途径。优先使用查到的编号。', {
  query: text.describe('完整名称或编号'),
  kind,
})
register(
  'plan',
  '从零进度规划首周目。must 和 items 至少填一项，目标与物品使用完整名称或编号。返回的 plan 可直接导入网页。',
  {
    name: z.string().min(1).max(64).regex(/\S/).optional().describe('方案名称'),
    must: targets.describe('必须达成的进度目标'),
    wish: targets.describe('尽量达成的进度目标'),
    exclude: targets.describe('禁止安排的进度目标，若与必达目标冲突会报错'),
    avoid: targets.describe('尽量避开的进度目标，必要时仍会安排'),
    items: targets.describe('物品名、编号或 inspect 返回的获取途径编号。若有不同前置，请先核对途径'),
    fewBosses: z.boolean().optional().describe('尽量少打首领'),
  },
)
register('validate', '按网页的规则校验一份方案。仅传入 plan 对象，无需提供本地文件路径或存档。', {
  plan: z.record(z.string(), z.unknown()).describe('网页导出的 JSON 对象或 planner_plan 返回的 plan'),
})

// 标准输出专供 MCP 消息使用。留出方案内容、字符转义及消息头所需的空间。
await server.connect(
  new StdioServerTransport(process.stdin, process.stdout, { maxBufferSize: 512 * 1024 }),
)
