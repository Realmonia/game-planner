import { useEffect, useRef, useState } from 'react'
import {
  ArrowUp,
  ArrowDown,
  GripVertical,
  FolderOpen,
  ListOrdered,
  X,
  Plus,
  Download,
  Upload,
  Undo2,
  Save,
  Copy,
  Trash2,
} from 'lucide-react'
import { steps, rules, keys, type Key, type RecordState } from './games/elden-ring/progress.ts'
import { names, checkRoute, type RouteData } from './games/elden-ring/draft.ts'
import {
  type StoredDraft,
  makePlan,
  readPlan,
  loadPlan,
  storePlan,
  listPlans,
  forgetPlan,
  type Plan,
} from './storage/plans.ts'
import './tools.css'
import campaign from '../examples/moonveil-morgott.json' with { type: 'json' }
import glaive from '../examples/glaive-checkpoints.json' with { type: 'json' }
import journey from '../examples/glaive-journey.json' with { type: 'json' }
import { prepare, weaponTitle } from './games/elden-ring/preparation.ts'
import { weapons } from './games/elden-ring/campaign.ts'

type Props = {
  draft: StoredDraft
  goals: Key[]
  current: RecordState
  apply: (draft: StoredDraft, goals: Key[], title?: string, planId?: string) => void
  title?: string
  unified?: boolean
  planId?: string
}
type PanelProps = Props & { close: () => void }
export function PlanTools(props: Props) {
  const [panel, open] = useState<'edit' | 'library'>()
  const dialog = useRef<HTMLDialogElement>(null)
  useEffect(() => {
    if (panel) dialog.current?.showModal()
  }, [panel])
  const close = () => dialog.current?.close()
  return (
    <>
      <div className="planTools">
        <button onClick={() => open('edit')}>
          <ListOrdered />
          编辑步骤
        </button>
        <button onClick={() => open('library')}>
          <FolderOpen />
          我的方案
        </button>
      </div>
      <dialog
        className="planDialog"
        ref={dialog}
        onClose={() => open(undefined)}
        aria-label={panel === 'edit' ? '编辑步骤' : '我的方案'}
      >
        {panel && (
          <>
            <h3>
              {panel === 'edit' ? '编辑步骤' : '我的方案'}
              <button aria-label="关闭窗口" onClick={close}>
                <X />
              </button>
            </h3>
            {panel === 'edit' ? <Edit {...props} close={close} /> : <Library {...props} close={close} />}
          </>
        )}
      </dialog>
    </>
  )
}

function Edit({ draft, goals, apply, close }: PanelProps) {
  const [history, update] = useState([draft.route])
  const route = history[history.length - 1]
  const [action, choose] = useState<Key | ' '>(' ')
  const [at, place] = useState(-1)
  const drag = useRef<number | null>(null)
  const [over, highlight] = useState(-1)
  const error = checkRoute({ ...draft, route }, goals)
  const prep = !error && draft.prep ? prepare(draft.prep, draft.base, route, draft.avoid) : undefined
  function edit(next: Key[]) {
    update([...history.slice(-60), next])
    place(-1)
  }
  function move(from: number, to: number) {
    if (from === to || from < 0 || to < 0 || to >= route.length) return
    const next = route.slice()
    next.splice(to, 0, ...next.splice(from, 1))
    edit(next)
  }
  return (
    <>
      <p>拖动或用箭头调整顺序。这里移除的步骤仍可参与后续自动规划。</p>
      <div className="insert">
        <select aria-label="插入行动" value={action} onChange={(e) => choose(e.target.value as Key)}>
          <option disabled value=" ">
            选择要插入的行动
          </option>
          {keys
            .filter((k) => !rules[k].oneOf && !route.includes(k) && !draft.base[k])
            .map((k) => (
              <option key={k} value={k}>
                {steps[k].name}
              </option>
            ))}
        </select>
        <select aria-label="插入位置" value={at} onChange={(e) => place(Number(e.target.value))}>
          <option value={-1}>末尾</option>
          {route.map((k, i) => (
            <option key={k} value={i}>
              第 {i + 1} 步之前 · {steps[k].name}
            </option>
          ))}
        </select>
        <button
          disabled={action === ' '}
          onClick={() => {
            if (action === ' ') return
            const next = route.slice()
            next.splice(at < 0 ? route.length : at, 0, action)
            edit(next)
            choose(' ')
          }}
        >
          <Plus />
          插入
        </button>
      </div>
      <div className={'verdict ' + (error ? 'invalid' : '')} role="status">
        {error?.message ??
          (route.length ? '逐步校验通过 · ' + route.length + ' 步' : '可从第一步开始编排。')}
        {error && (
          <button className="cutInvalid" onClick={() => edit(route.slice(0, error.index))}>
            {error.index ? '仅保留前 ' + error.index + ' 步' : '回到编辑起点'}
          </button>
        )}
      </div>
      {prep && !prep.ready && (
        <p className="caution">
          战前检查 · {prep.first?.issues[0] ?? prep.warnings[0]}。可保留缺口继续编辑。
        </p>
      )}
      <div className="editRows">
        {route.map((k, i) => (
          <div
            key={k}
            className={'editRow ' + (error?.index === i ? 'invalid ' : '') + (over === i ? 'drop' : '')}
            draggable
            onDragStart={(e) => {
              drag.current = i
              e.dataTransfer.effectAllowed = 'move'
              e.dataTransfer.setData('text/plain', k)
            }}
            onDragOver={(e) => {
              if (drag.current !== null) {
                e.preventDefault()
                highlight(i)
              }
            }}
            onDragEnd={() => {
              drag.current = null
              highlight(-1)
            }}
            onDrop={(e) => {
              e.preventDefault()
              if (drag.current !== null) move(drag.current, i)
              drag.current = null
              highlight(-1)
            }}
          >
            <GripVertical />
            <small>{i + 1}</small>
            <span>{steps[k].name}</span>
            <button aria-label={'上移' + steps[k].name} disabled={!i} onClick={() => move(i, i - 1)}>
              <ArrowUp />
            </button>
            <button
              aria-label={'下移' + steps[k].name}
              disabled={i === route.length - 1}
              onClick={() => move(i, i + 1)}
            >
              <ArrowDown />
            </button>
            <button
              aria-label={'删除步骤' + steps[k].name}
              onClick={() => edit(route.filter((x) => x !== k))}
            >
              <X />
            </button>
          </div>
        ))}
      </div>
      <div className="dialogActions">
        <button
          disabled={history.length === 1}
          onClick={() => {
            update(history.slice(0, -1))
            place(-1)
            choose(' ')
          }}
        >
          <Undo2 />
          撤销编辑
        </button>
        <button onClick={close}>取消</button>
        <button
          className="primary"
          disabled={!!error || history.length === 1}
          onClick={() => {
            apply({ ...draft, route }, goals)
            close()
          }}
        >
          应用到草稿
        </button>
      </div>
    </>
  )
}

const startNames = { empty: '零进度', lake: '湖区', window: '交刀前', current: '使用本机当前实玩进度' }
const startName = (p: Plan) => (typeof p.start === 'string' ? startNames[p.start] : '自定义起点快照')
function Library({ unified, draft, goals, apply, close, current, title, planId }: PanelProps) {
  const [name, rename] = useState(title ?? (goals.includes('mend') ? '修复法环路线' : '我的周目'))
  const [include, shareBase] = useState(false)
  const [plans, setPlans] = useState<Plan[]>([])
  const [selected, select] = useState<Plan>()
  const [message, notify] = useState('')
  const [unavailable, warn] = useState('')
  const input = useRef<HTMLInputElement>(null)
  const error = checkRoute(draft, goals)
  function refresh() {
    try {
      const { plans, skipped } = listPlans(window.localStorage)
      setPlans(plans)
      warn(skipped ? '有 ' + skipped + ' 个不兼容的方案保留在本地。' : '')
    } catch {
      warn('浏览器存储不可用，仍可导入或导出文件。')
    }
  }
  useEffect(refresh, [])
  function save(copy?: Plan) {
    try {
      const p = copy
        ? { ...copy, id: crypto.randomUUID(), name: copy.name.slice(0, 59) + ' · 副本' }
        : makePlan(draft, goals, name, true)
      storePlan(window.localStorage, p)
      refresh()
      notify('已另存「' + p.name + '」，原有方案保持不变。')
    } catch {
      notify('无法写入浏览器存储，请导出 JSON 备份。')
    }
  }
  function download() {
    const plan = makePlan(draft, goals, name, include)
    if (planId) plan.id = planId
    try {
      readPlan(JSON.stringify(plan, null, 2))
    } catch (e) {
      notify((e as Error).message)
      return
    }
    const url = URL.createObjectURL(
      new Blob([JSON.stringify(plan, null, 2)], { type: 'application/json' }),
    )
    const link = document.createElement('a')
    link.download = plan.name.replace(/[\\/:*?"<>|]/g, '-') + '.json'
    link.href = url
    link.click()
    setTimeout(() => URL.revokeObjectURL(url), 5000)
    notify('已请求下载 · ' + startName(plan))
  }
  function stage(p: Plan) {
    try {
      if (p.workspace && !unified) throw Error('请在新版周目规划网中载入此方案。')
      loadPlan(p, current)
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
      notify('已删除本机副本。')
    } catch {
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
        <p>目标 · {names(selected.goals) || '无'}</p>
        <p>排除 · {names(selected.excluded) || '无'}</p>
        {selected.workspace && (
          <p>
            武器优先级 · {selected.workspace.rack.list.map((w) => w.name).join(' → ') || '未设武器'} ·
            手填物品 {selected.workspace.hero?.items?.length ?? 0} 件
          </p>
        )}
        {unified && selected.format !== 5 && (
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
        <p>载入会替换未保存的草稿、对照、目标和草稿偏好。实玩记录与本机已保存方案不变。</p>
        <div className="dialogActions">
          <button onClick={() => select(undefined)}>返回</button>
          <button
            className="primary"
            onClick={() => {
              apply(loadPlan(selected, current), selected.goals, selected.name, selected.id)
              close()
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
      <p>保存在当前浏览器，含规划起点。跨设备或移动 HTML 前可导出文件备份。</p>
      <div className="saveLine">
        <input
          aria-label="方案名称"
          value={name}
          maxLength={64}
          onChange={(e) => rename(e.target.value)}
        />
        <button className="primary" disabled={!!error} onClick={() => save()}>
          <Save />
          另存新方案
        </button>
      </div>
      <div className="fileLine">
        <button disabled={!!error} onClick={download}>
          <Download />
          导出 JSON
        </button>
        <button onClick={() => input.current?.click()}>
          <Upload />
          导入 JSON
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
        <label className="option">
          <input type="checkbox" checked={include} onChange={(e) => shareBase(e.target.checked)} />
          导出自定义起点
        </label>
      </div>
      <small>
        标准起点仅记录样例名。自定义起点默认省略，导入时按接收方实玩进度校验。备份自用可勾选。
        {draft.workspace && '导出包含战前面板、库存、武器优先级、手填物品、重点和取材顺序。'}
        {draft.build && '强化计划会一并导出，含库存、预算以及已设置的属性、战斗和资源配置。'}
        {draft.prep && '将一并导出战前目标、属性、库存与来源限制，载入时按路线重新推算。'}
      </small>
      {error && <p className="caution">{error.message}</p>}
      {unavailable && <p className="caution">{unavailable}</p>}
      <p aria-live="polite" className="libraryNote">
        {message}
      </p>
      <div className="fileLine">
        <button onClick={() => stage(readPlan(JSON.stringify(campaign)))}>预览月隐过渡示例</button>
        <small>39 步 · 战前配装与圣杯</small>
      </div>
      <div className="fileLine">
        <button onClick={() => stage(readPlan(JSON.stringify(glaive)))}>预览剑刃戟示例</button>
        <small>碎星前 +16 · 红狼前 +20</small>
      </div>
      <div className="fileLine">
        <button onClick={() => stage(readPlan(JSON.stringify(journey)))}>预览剑刃戟长线</button>
        <small>33 步 · 四场检查至艾尔登之兽</small>
      </div>
      <h4>本机方案 · {plans.length}</h4>
      <div className="editRows">
        {plans.length === 0 && <p>尚未保存方案。</p>}
        {plans.map((p) => (
          <div key={p.id} className="savedRow">
            <button onClick={() => stage(p)}>
              <strong>{p.name}</strong>
              <small>
                {startName(p)} · {p.route.length} 步 · {p.goals.length} 个目标
              </small>
            </button>
            <button onClick={() => stage(p)}>预览</button>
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
