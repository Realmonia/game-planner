import { version as appVersion } from '../package.json'
import { createJourneyFile, openJourney, planSignature } from './journey/files'
import { itemsById } from './games/elden-ring/equipment'
import { patchLabel } from './games/elden-ring/version.ts'
import { useEffect, useRef, useState } from 'react'
import { X, Download, Upload, Save, Copy, Trash2, FolderOpen } from 'lucide-react'
import { steps, type Key } from './games/elden-ring/progress.ts'
import { names, checkRoute, type RouteData } from './games/elden-ring/draft.ts'
import {
  type StoredDraft,
  type JourneySettings,
  readPlan,
  storePlan,
  listPlans,
  forgetPlan,
  type Plan,
} from './storage/plans.ts'
import './tools.css'
import { weaponTitle } from './games/elden-ring/preparation.ts'
import { weapons } from './games/elden-ring/campaign.ts'

type Props = {
  draft: StoredDraft
  goals: Key[]
  title?: string
  planId?: string
  current?: string
  initialError?: string
}
type JourneyActions = {
  settings: JourneySettings
  pending: boolean
  empty: boolean
  warning?: string
  retry: () => void
  refresh: () => void
  saved: (name: string) => void
  load: (file: Plan) => void
}
type LibraryProps = Props & { close: () => void; journeyActions: JourneyActions }
export function PlanLibrary({
  close,
  settings,
  pending,
  empty,
  load,
  warning,
  retry,
  refresh,
  saved,
  ...props
}: Props & JourneyActions & { close: () => void }) {
  const dialog = useRef<HTMLDialogElement>(null)
  useEffect(() => {
    dialog.current?.showModal()
  }, [])
  return (
    <dialog className="planDialog" aria-label="我的方案" ref={dialog} onClose={close}>
      <h3>
        我的方案
        <button aria-label="关闭窗口" onClick={close}>
          <X />
        </button>
      </h3>
      <Library
        {...props}
        close={close}
        journeyActions={{ settings, pending, empty, load, warning, retry, refresh, saved }}
      />
    </dialog>
  )
}
const startNames = { empty: '零进度', lake: '湖区', window: '交刀前', current: '使用本机当前实玩进度' }
const finder = /Mac/i.test(navigator.platform)
const revealLabel = finder ? '在 Finder 中显示' : '在资源管理器中显示'
const startName = (p: Plan) => (typeof p.start === 'string' ? startNames[p.start] : '自定义起点快照')
function gear(p: Plan) {
  const outfit = p.workspace?.outfit
  return [...new Set([...Object.values(outfit?.parts ?? {}), ...(outfit?.obtain ?? [])])]
}
function Library({
  draft,
  goals,
  close,
  title,
  planId,
  current,
  initialError,
  journeyActions,
}: LibraryProps) {
  const [name, rename] = useState(title ?? '我的周目')
  const [plans, setPlans] = useState<Plan[]>()
  const [selected, select] = useState<Plan>()
  const [message, notify] = useState(initialError ?? '')
  const [unavailable, warn] = useState('')
  const input = useRef<HTMLInputElement>(null)
  const error = checkRoute(draft, goals)
  function refresh() {
    try {
      const { plans, skipped } = listPlans(window.localStorage)
      setPlans(plans)
      warn(skipped ? '有 ' + skipped + ' 个不兼容的方案保留在本地。' : '')
    } catch {
      setPlans(undefined)
      warn('浏览器存储不可用，仍可导入或导出文件。')
    }
  }
  useEffect(() => {
    refresh()
    function sync() {
      refresh()
      notify('')
    }
    window.addEventListener('storage', sync)
    return () => window.removeEventListener('storage', sync)
  }, [])
  const disabled = !!error || journeyActions.empty || journeyActions.pending || !name.trim()
  const create = () => createJourneyFile(draft, goals, name, journeyActions.settings)
  function save(copy?: Plan) {
    try {
      const p = copy
        ? { ...copy, id: crypto.randomUUID(), name: copy.name.slice(0, 59) + ' · 副本' }
        : create()
      storePlan(window.localStorage, p)
      refresh()
      journeyActions.refresh()
      if (!copy) journeyActions.saved(p.name)
      notify('已另存「' + p.name + '」，原有方案保持不变。')
    } catch (e) {
      refresh()
      journeyActions.refresh()
      notify(
        e instanceof DOMException
          ? '无法写入浏览器存储，请导出 JSON 备份。'
          : '另存失败 · ' + (e as Error).message,
      )
    }
  }
  function download(reveal = false, savedPlan?: Plan) {
    let plan: Plan
    try {
      plan = savedPlan ?? create()
      if (!savedPlan && planId) plan.id = planId
      readPlan(JSON.stringify(plan, null, 2))
    } catch (e) {
      notify((e as Error).message)
      return
    }
    try {
      const url = URL.createObjectURL(
        new Blob([JSON.stringify(plan, null, 2)], {
          type: reveal ? 'application/vnd.game-planner.reveal+json' : 'application/json',
        }),
      )
      const link = document.createElement('a')
      link.download = plan.name.replace(/[\\/:*?"<>|]/g, '-') + (reveal ? '.game-planner.json' : '.json')
      link.href = url
      link.click()
      setTimeout(() => URL.revokeObjectURL(url), 5000)
      notify(
        reveal
          ? '已请求导出「' + link.download + '」。如未自动打开，请在浏览器下载列表中点文件夹图标。'
          : '已请求下载 · ' + startName(plan) + '。请在下载目录核对文件。',
      )
    } catch {
      notify('无法发起下载，请检查浏览器设置。')
    }
  }
  function stage(p: Plan) {
    try {
      openJourney(p)
      select(p)
      notify('')
    } catch (e) {
      notify('无法载入「' + p.name + '」 · ' + (e as Error).message)
    }
  }
  async function importFile(file: File) {
    try {
      if (file.size > 64000) throw new Error('文件超过 64 KB。')
      stage(readPlan(await file.text()))
    } catch (e) {
      notify(e instanceof SyntaxError ? '文件不是有效的 JSON。' : (e as Error).message)
    }
  }
  function remove(p: Plan) {
    if (!window.confirm('删除本机已保存的「' + p.name + '」？当前草稿不受影响。')) return
    try {
      forgetPlan(window.localStorage, p)
      refresh()
      journeyActions.refresh()
      notify('已删除本机副本。')
    } catch {
      refresh()
      journeyActions.refresh()
      notify('无法删除本机副本。')
    }
  }
  if (selected) {
    const route = selected.route
    const different = route.findIndex((k, i) => draft.route[i] !== k)
    return (
      <>
        <h4>预览 · {selected.name}</h4>
        <p>
          {startName(selected)} · {selected.avoid ? '禁止新增 Boss 战' : '允许 Boss 战'}
          {selected.blade ? ' · 偏好断崖' : ''}
        </p>
        {selected.journey ? (
          <>
            <p>
              必达 ·{' '}
              {names(selected.journey.targets.filter((t) => t.mode === 'must').map((t) => t.key)) ||
                '无'}
            </p>
            <p>
              尽量达成 ·{' '}
              {names(selected.journey.targets.filter((t) => t.mode === 'wish').map((t) => t.key)) ||
                '无'}
            </p>
          </>
        ) : (
          <p>目标 · {names(selected.goals) || '无'}</p>
        )}
        {!!gear(selected).length && (
          <p>
            配装与物品 ·{' '}
            {gear(selected)
              .map((id) => itemsById.get(id)?.name ?? id)
              .join('、')}
          </p>
        )}
        <p>排除 · {names(selected.excluded) || '无'}</p>
        {selected.workspace && (
          <p>
            武器优先级 · {selected.workspace.rack.list.map((w) => w.name).join(' → ') || '未设武器'} ·
            手填物品 {selected.workspace.hero?.items?.length ?? 0} 件
          </p>
        )}
        {selected.format !== 5 && (
          <p>
            将原方案转换为周目清单，按战斗顺序重算共享材料，旧余额与自动加点不再使用。未指定战斗的强化目标以最后一场战斗为准，空路线用最终战。载入后可撤销，旧文件保持原样。
          </p>
        )}
        {selected.prep && (
          <p>
            战前路线 · {weaponTitle(selected.prep)} ·{' '}
            {selected.prep.checks.map((c) => steps[c.boss].name + ' 前 +' + c.target).join(' → ')} ·
            已排除 {selected.prep.excluded.length} 个来源
          </p>
        )}
        {selected.build && (
          <p>
            装备 · 暗月大剑 +{selected.build.target}
            {selected.build.campaign &&
              selected.build.campaign.side !== 'none' &&
              ' · ' +
                weapons[selected.build.campaign.side].name +
                ' +' +
                selected.build.campaign.sideTarget}
            {selected.build.campaign?.boss &&
              ' · 战前检查「' + steps[selected.build.campaign.boss].name + '」'}
          </p>
        )}
        <div className="verdict">
          当前 {draft.route.length} 步 → 载入 {route.length} 步 ·{' '}
          {different < 0 && route.length === draft.route.length
            ? '顺序相同'
            : '从第 ' + ((different < 0 ? route.length : different) + 1) + ' 步开始不同'}
        </div>
        <div className="editRows">
          {route.map((k, i) => (
            <div className="editRow" key={k}>
              <small>{i + 1}</small>
              {steps[k].name}
            </div>
          ))}
        </div>
        <p>确认后替换当前周目和未应用的目标草稿，清空执行勾选。刷新前可以撤销。</p>
        {message && (
          <p className="caution" role="alert">
            {message}
          </p>
        )}
        <div className="dialogActions">
          <button onClick={() => select(undefined)}>返回</button>
          <button
            className="primary"
            onClick={() => {
              try {
                journeyActions.load(selected)
                close()
              } catch (e) {
                notify('无法载入 · ' + (e as Error).message)
              }
            }}
          >
            确认载入
          </button>
        </div>
      </>
    )
  }
  return (
    <>
      <p>
        浏览器只暂存一份当前草稿。另存会创建独立副本，之后的修改不会覆盖它。
        <br />
        手札 v{appVersion} · 游戏规则 {patchLabel}
      </p>
      {journeyActions.warning && (
        <p className="caution" role="alert">
          {journeyActions.warning} <button onClick={journeyActions.retry}>重新暂存</button>
        </p>
      )}
      {journeyActions && (
        <p className={journeyActions.pending ? 'caution' : undefined}>
          {journeyActions.empty
            ? '生成路线后可另存和导出。也可以直接导入已有方案。'
            : journeyActions.pending
              ? '目标页还有未应用的修改。先应用或放弃修改，再另存或导出。'
              : '另存后沿用方案名称。另存和导出均不含执行勾选。跨设备请用 JSON 文件。'}
        </p>
      )}
      <div className="saveLine">
        <input
          aria-label="方案名称"
          value={name}
          maxLength={64}
          onChange={(e) => {
            rename(e.target.value)
            notify('')
          }}
        />
        <button className="primary" disabled={disabled} onClick={() => save()}>
          <Save />
          另存新方案
        </button>
      </div>
      <div className="fileLine">
        <button disabled={disabled} onClick={() => download()}>
          <Download />
          导出 JSON
        </button>
        <button onClick={() => input.current?.click()}>
          <Upload />
          导入 JSON
        </button>
        <button disabled={disabled} onClick={() => download(true)} title="导出当前方案并定位文件">
          <FolderOpen />
          {revealLabel}
        </button>
        <input
          ref={input}
          aria-label="选择方案文件"
          type="file"
          accept=".json,application/json"
          hidden
          onChange={(e) => {
            const file = e.target.files?.[0]
            e.target.value = ''
            if (file) void importFile(file)
          }}
        />
      </div>
      <small>方案保存在浏览器中。定位时会导出一份 JSON，自动打开文件夹需启用随包的定位扩展。</small>
      {error && <p className="caution">{error.message}</p>}
      {unavailable && <p className="caution">{unavailable}</p>}
      <p aria-live="polite" className="libraryNote">
        {message}
      </p>
      <h4>本机方案 · {plans?.length ?? '无法读取'}</h4>
      <div className="editRows">
        {plans?.length === 0 && <p>尚未保存方案。</p>}
        {plans?.map((p) => (
          <div key={p.id} className="savedRow">
            <button onClick={() => stage(p)}>
              <strong>{p.name}</strong>
              <small>
                {current === planSignature(p) && '当前方案 · '}
                {startName(p)} · {p.route.length} {p.journey ? '个进度步骤' : '步'} ·{' '}
                {p.journey
                  ? p.journey.targets.filter((t) => t.mode !== 'exclude').length
                  : p.goals.length}{' '}
                个目标{gear(p).length > 0 && ' · 配装与物品 ' + gear(p).length + ' 件'}
              </small>
            </button>
            <button onClick={() => stage(p)}>预览</button>
            <button
              aria-label={revealLabel + '「' + p.name + '」'}
              title={'导出此副本并' + revealLabel}
              onClick={() => download(true, p)}
            >
              <FolderOpen />
            </button>
            <button aria-label={'复制' + p.name} title="复制" onClick={() => save(p)}>
              <Copy />
            </button>
            <button aria-label={'删除' + p.name} title="删除本机副本" onClick={() => remove(p)}>
              <Trash2 />
            </button>
          </div>
        ))}
      </div>
    </>
  )
}
