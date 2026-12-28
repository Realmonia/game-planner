import { inspect, mutuallyExclusive, resolve, search } from './catalog.ts'
import { choices, emptyOutfit, itemsById } from '../games/elden-ring/equipment.ts'
import type { Key } from '../games/elden-ring/progress.ts'
import { atlas } from '../games/elden-ring/world.ts'
import { forStorage } from '../planning/arsenal.ts'
import { createJourneyFile, fileSettings, openJourney } from '../journey/files.ts'
import { achieved, derive, emptyIntent, targetName, type Intent } from '../journey/goals.ts'
import { blank, project } from '../journey/model.ts'
import { readPlan, type Plan as PlanFile } from '../storage/plans.ts'

type Input = Record<string, unknown>
function invalid(message: string, code = 'INVALID_INPUT'): never {
  throw Object.assign(new Error(message), { code })
}

function fields(input: Input, names: string[]) {
  for (const name of Object.keys(input)) {
    if (!names.includes(name)) invalid('不支持参数「' + name.slice(0, 100) + '」。')
  }
}

function text(value: unknown, field: string, max = 100) {
  if (typeof value !== 'string' || !value.trim() || value.length > max)
    invalid(field + ' 需要 1 到 ' + max + ' 个字符。')
  return value.trim()
}

function lookup(op: 'inspect' | 'search', input: Input) {
  fields(input, op === 'search' ? ['query', 'kind', 'limit'] : ['query', 'kind'])
  const query = text(input.query, 'query')
  const { kind, limit = 10 } = input
  if (kind !== undefined && kind !== 'item' && kind !== 'goal') invalid('kind 只能是 goal 或 item。')
  if (typeof limit !== 'number' || !Number.isInteger(limit) || limit < 1 || limit > 30)
    invalid('limit 需要 1 到 30 之间的整数。')
  if (op === 'inspect') return inspect(resolve(query, kind))
  return search(query, limit, kind)
}

// 命令行和助手都按网页载入文件后的结果报告。进度节点不含途中取装备等执行步骤。
function summary(file: PlanFile) {
  const plan = openJourney(file)
  const journey = project(plan)
  const goal = (id: Key) => ({ id, name: targetName(id) })
  const wishes = plan.intent?.targets.filter((t) => t.mode === 'wish').map((t) => t.key) ?? []
  const avoided = plan.intent?.avoidKeys ?? []
  return {
    name: file.name,
    game: file.game,
    pack: file.pack,
    patch: file.patch,
    progressSteps: journey.seq.length,
    bosses: journey.bosses,
    steps: journey.items.map((visit, i) => ({
      step: i + 1,
      id: visit.id,
      name: visit.label,
      area: atlas[visit.place].name,
      ...(visit.pending && { pending: true }),
      ...(visit.note && { note: visit.note }),
      ...(visit.detail && visit.detail !== visit.note && { detail: visit.detail }),
    })),
    missedWishes: wishes.filter((k) => !achieved(journey.seq, k)).map(goal),
    notAvoided: avoided.filter((k) => achieved(journey.seq, k)).map(goal),
    deadlines: Array.from(journey.deadlines, ([id, closing]) => ({
      before: goal(id as Key),
      closing: closing.map(goal),
    })),
    resources: journey.resources,
    battleIssues: journey.battles
      .filter((b) => b.issues.length)
      .map(({ id, name, issues }) => ({ id, name, issues })),
  }
}

function values(input: Input, field: string) {
  const raw = input[field]
  if (raw === undefined) return []
  if (!Array.isArray(raw) || raw.length > 20) invalid(field + ' 需要最多 20 项的数组。')
  return raw.map((q) => text(q, field))
}

// 网页选择首个未排除的途径。先确认会改变剧情或前置战斗的来源，再写入同样的排除项。
function pickups(input: Input, must: Key[]) {
  const selected = new Map<string, string | undefined>()
  for (const query of values(input, 'items')) {
    const path = /^[0-9a-f]{8}\/\d+$/i.test(query) ? query.toUpperCase() : undefined
    const { id, name } = resolve(path ? path.split('/')[0] : query, 'item')
    const previous = selected.get(id)
    if (previous && path && path !== previous)
      invalid('「' + name + '」指定了两种获取途径。', 'CONFLICT')
    selected.set(id, path ?? previous)
  }
  const excluded: string[] = []
  for (const [id, path] of selected) {
    const item = itemsById.get(id)!
    const paths = choices(item)
    if (path && !paths.some((p) => p.id === path))
      invalid('「' + item.name + '」没有该获取途径，请先查看物品详情。')
    if (paths.length < 2) continue
    const matching = paths.filter(
      (p) => (p.gate && must.includes(p.gate)) || must.some((k) => k === p.boss),
    )
    const source = path ?? (matching.length === 1 ? matching[0].id : undefined)
    if (source) {
      excluded.push(...paths.filter((p) => p.id !== source).map((p) => p.id))
    } else if (paths.some((p) => p.gate !== paths[0].gate || p.boss !== paths[0].boss)) {
      throw Object.assign(
        new Error('「' + item.name + '」有不同前置。请把选定的获取途径编号作为物品传入。'),
        {
          code: 'SOURCE_REQUIRED',
          candidates: paths.map(({ id, note }) => ({ id, name: item.name, note })),
        },
      )
    }
  }
  return { ...emptyOutfit(), obtain: [...selected.keys()], excluded }
}

function generate(input: Input) {
  fields(input, ['name', 'must', 'wish', 'exclude', 'avoid', 'items', 'fewBosses'])
  const name = input.name === undefined ? '新周目' : text(input.name, 'name', 64)
  const { fewBosses = false } = input
  if (typeof fewBosses !== 'boolean') invalid('fewBosses 需要布尔值。')
  const seen = new Map<string, string>()
  function goals(field: string) {
    const ids = new Set<Key>()
    for (const query of values(input, field)) {
      const entity = resolve(query, 'goal')
      if (entity.kind !== 'goal') invalid('请使用进度目标。')
      const prior = seen.get(entity.id)
      if (prior && prior !== field)
        invalid(
          '「' + entity.name + '」同时出现在 ' + prior + ' 和 ' + field + '，请只选一种要求。',
          'CONFLICT',
        )
      seen.set(entity.id, field)
      ids.add(entity.id)
    }
    return [...ids]
  }
  const must = goals('must')
  const wish = goals('wish')
  const exclude = goals('exclude')
  const avoidKeys = goals('avoid')
  for (const a of must) {
    const b = must.find((key) => mutuallyExclusive(a, key))
    if (b)
      invalid(
        '「' + targetName(a) + '」和「' + targetName(b) + '」互斥，请选择其中一项。',
        'UNREACHABLE',
      )
  }
  const outfit = pickups(input, must)
  if (!must.length && !outfit.obtain.length) invalid('请提供至少一个必达目标 must 或一件物品 items。')
  const intent: Intent = {
    ...emptyIntent(),
    targets: [
      ...must.map((key) => ({ key, mode: 'must' as const })),
      ...wish.map((key) => ({ key, mode: 'wish' as const })),
      ...exclude.map((key) => ({ key, mode: 'exclude' as const })),
    ],
    avoid: fewBosses,
    ...(avoidKeys.length && { avoidKeys }),
    ...(outfit.obtain.length && { outfit }),
  }
  const proposal = derive(blank(), intent, [])
  if (!proposal.plan) invalid(proposal.warning, 'UNREACHABLE')
  const p = proposal.plan
  const j = project(p)
  const plan = createJourneyFile(
    forStorage(j.v.d, p.workspace.stars),
    j.v.d.goals,
    name,
    fileSettings(p, j),
  )
  return { plan, summary: summary(plan) }
}

function validate(input: Input) {
  fields(input, ['plan'])
  if (!input.plan || typeof input.plan !== 'object' || Array.isArray(input.plan))
    invalid('plan 需要网页导出的方案对象。', 'INVALID_PLAN')
  try {
    return { summary: summary(readPlan(JSON.stringify(input.plan))) }
  } catch (error) {
    invalid(error instanceof Error ? error.message : '无法载入此方案。', 'INVALID_PLAN')
  }
}

export function execute(operation: string, input: unknown) {
  try {
    if (!input || typeof input !== 'object' || Array.isArray(input)) invalid('需要 JSON 对象。')
    const args = input as Input
    switch (operation) {
      case 'inspect':
      case 'search':
        return { ok: true as const, ...lookup(operation, args) }
      case 'plan':
        return { ok: true as const, ...generate(args) }
      case 'validate':
        return { ok: true as const, ...validate(args) }
      default:
        invalid('不支持此操作。')
    }
  } catch (error) {
    const problem = error as { code?: string; message?: string; candidates?: unknown[] }
    return {
      ok: false as const,
      error: {
        code: problem.code ?? 'PLANNING_ERROR',
        message: problem.message || '未能完成规划。',
        ...(problem.candidates && { candidates: problem.candidates }),
      },
    }
  }
}
