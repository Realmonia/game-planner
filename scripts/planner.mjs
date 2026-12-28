import { createReadStream, statSync, writeFileSync } from 'node:fs'
import { parseArgs } from 'node:util'

const help = [
  '在项目目录运行 node scripts/planner.mjs，后面接以下命令。',
  'search <关键词> [--kind goal|item] [--limit 1到30]  查找目标或物品',
  'inspect <编号或全名> [--kind goal|item]  查看前置或获取方式',
  'plan [--must 目标] [--item 物品] [--wish 目标] [--exclude 目标] [--avoid 目标] [--few-bosses] [--name 方案名] [--out 新文件]',
  '至少指定一个必达目标或物品。前五项可以重复，每项最多 20 个。wish 尽量达成，exclude 禁止经过，avoid 尽量避开，few-bosses 尽量少打首领。',
  '同一物品有不同前置时，先 inspect 物品，再把选定的 paths[].id 传给 --item。',
  'plan --input <参数文件或-> [--out 新文件]  从 JSON 参数生成方案',
  'validate <网页方案文件或->  复核方案。用 - 从标准输入读取 UTF-8 JSON，输入最多 64000 字节。',
  '示例　node scripts/planner.mjs search 菈妮',
  '示例　node scripts/planner.mjs inspect 夜与火之剑 --kind item',
  '示例　node scripts/planner.mjs plan --must endStars --item 0020A760 --out 群星.json',
  '示例　node scripts/planner.mjs plan --input goals.json --out 新周目.json',
  '参数文件示例　{"must":["endStars"],"items":["0020A760"],"fewBosses":true}',
  '示例　node scripts/planner.mjs validate 群星.json',
  '标准输出为一行 JSON。网页「我的方案」可导入 --out 写出的文件。若文件已存在，请换新名字。',
]

const text = { type: 'string' }
const list = { type: 'string', multiple: true }
const commands = {
  search: { kind: text, limit: text },
  inspect: { kind: text },
  plan: {
    must: list,
    item: list,
    wish: list,
    exclude: list,
    avoid: list,
    'few-bosses': { type: 'boolean' },
    name: text,
    input: text,
    out: text,
  },
  validate: {},
}

class CliError extends Error {
  constructor(code, message) {
    super(message)
    this.code = code
  }
}

function optionsFor(command, args) {
  if (!Object.hasOwn(commands, command)) throw new CliError('USAGE', '未知命令。请用 --help 查看用法。')
  const options = commands[command]
  let parsed
  try {
    parsed = parseArgs({ args, options, allowPositionals: true, tokens: true })
  } catch (e) {
    const flag = e.message.match(/'(-[^\s']*)/)?.[1] ?? ''
    throw new CliError('USAGE', command + ' ' + flag + ' 选项无效或缺少参数。请用 --help 查看用法。')
  }
  const used = new Set()
  for (const token of parsed.tokens) {
    if (token.kind !== 'option') continue
    const key = token.name
    if (!options[key].multiple && used.has(key))
      throw new CliError('USAGE', '--' + key + ' 只能指定一次。')
    used.add(key)
    if (token.value !== undefined && !token.value.trim())
      throw new CliError('USAGE', '--' + key + ' 需要非空参数。')
  }
  const { values, positionals } = parsed
  if (command === 'plan') {
    if (positionals.length) throw new CliError('USAGE', '请用 --must 或 --item 指定目标。')
    if (values.out === '-') throw new CliError('USAGE', '--out 需要一个新文件名。')
    if (values.input && Object.keys(values).some((k) => k !== 'input' && k !== 'out'))
      throw new CliError('USAGE', '--input 只能搭配 --out 使用。请把其他选项写进参数文件。')
  } else if (positionals.length !== 1 || !positionals[0].trim()) {
    throw new CliError('USAGE', command + ' 需要一个查询词或文件名。请用 --help 查看用法。')
  }
  return { values, argument: positionals[0] }
}

async function readJson(path) {
  const limit = 64000
  const chunks = []
  let size = 0
  try {
    if (path !== '-' && !statSync(path).isFile())
      throw new CliError('READ_ERROR', '请输入普通文件，或用 - 从标准输入读取。')
    // 多读一字节可区分恰好达到上限和被截断的文件。
    const stream = path === '-' ? process.stdin : createReadStream(path, { end: limit })
    for await (const chunk of stream) {
      size += chunk.length
      if (size > limit) throw new CliError('INPUT_TOO_LARGE', '输入超过 64000 字节。')
      chunks.push(chunk)
    }
  } catch (e) {
    if (e instanceof CliError) throw e
    throw new CliError('READ_ERROR', '无法读取输入。请检查路径和读取权限。')
  }
  try {
    const json = new TextDecoder('utf-8', { fatal: true }).decode(Buffer.concat(chunks))
    return JSON.parse(json)
  } catch {
    throw new CliError('INVALID_JSON', '请输入完整的 UTF-8 JSON。')
  }
}

function save(path, plan) {
  try {
    writeFileSync(path, JSON.stringify(plan), { flag: 'wx' })
  } catch (e) {
    if (e.code === 'EEXIST') throw new CliError('OUTPUT_EXISTS', '输出文件已存在。请换一个文件名。')
    throw new CliError('WRITE_ERROR', '无法写入新文件。请检查目录和写入权限。')
  }
}

async function main([command, ...args]) {
  if (!args.length && [undefined, '--help', 'help', '-h'].includes(command)) return { ok: true, help }
  const { values, argument } = optionsFor(command, args)
  let input
  if (command === 'validate') input = { plan: await readJson(argument) }
  else if (command === 'plan') {
    const { input: path, out, item, 'few-bosses': fewBosses, ...goals } = values
    input = path
      ? await readJson(path)
      : { ...goals, ...(item && { items: item }), ...(fewBosses && { fewBosses }) }
  } else {
    if (values.limit !== undefined) {
      if (!/^\d+$/.test(values.limit)) throw new CliError('USAGE', '--limit 需要 1 到 30 的整数。')
      values.limit = Number(values.limit)
    }
    input = { query: argument, ...values }
  }
  const { execute } = await import('../src/assistant/planner.ts')
  const result = execute(command, input)
  if (result.ok && values.out) save(values.out, result.plan)
  return result
}

if (import.meta.main) {
  try {
    const result = await main(process.argv.slice(2))
    if (!result.ok) process.exitCode = 1
    console.log(JSON.stringify(result))
  } catch (e) {
    const error =
      e instanceof CliError
        ? { code: e.code, message: e.message }
        : { code: 'INTERNAL_ERROR', message: '规划器运行失败。请检查项目是否完整，并使用 Node.js 24。' }
    process.exitCode = 2
    console.log(JSON.stringify({ ok: false, error }))
  }
}
