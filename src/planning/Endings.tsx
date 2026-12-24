import {
  flames,
  endingChoices,
  mending,
  runeKeys,
  references,
  unconfirmed,
  type EndingInput,
} from '../games/elden-ring/endings.ts'
import { toggle } from './model'
import type { Desk } from './logic'
export function Endings({ desk }: { desk: Desk }) {
  const { v, apply } = desk,
    d = v.d
  const choice = d.ending ?? unconfirmed
  const result = endingChoices(d.base, d.route, choice)
  const edit = (patch: Partial<EndingInput>) =>
    apply({ ...d, ending: { ...choice, ...patch } }, '已更新结局试算，实玩记录不变')
  return (
    <section className="endingCheck">
      <h2>最终战后有哪些选择？</h2>
      <p>按草稿中选择结局前的进度试算。癫火与修复卢恩由你确认，仅保存到这份方案。</p>
      <label>
        癫火状态
        <select
          aria-label="癫火状态"
          value={choice.flame}
          onChange={(e) => edit({ flame: e.target.value as EndingInput['flame'] })}
        >
          {Object.entries(flames).map(([k, name]) => (
            <option key={k} value={k}>
              {name}
            </option>
          ))}
        </select>
      </label>
      {result.forge && <p>{result.forge}</p>}
      {result.conflict && (
        <div className="problem">
          <b>第 {result.at + 1} 步「修复法环」与癫火冲突</b>
          <p>要保留其他结局，需在选择前去龙王普拉顿桑克斯的场地使用米凯拉的针。仅持有针不会解除锁定。</p>
          <button className="jump" onClick={() => desk.select('mend')}>
            查看冲突节点
          </button>
        </div>
      )}
      <details>
        <summary>确认已持有的修复卢恩 · {choice.runes.length}/3</summary>
        {runeKeys.map((k) => (
          <label key={k}>
            <input
              type="checkbox"
              checked={choice.runes.includes(k)}
              onChange={() => edit({ runes: toggle(choice.runes, k) })}
            />
            {mending[k][1]}
          </label>
        ))}
      </details>
      {result.options.map((x) => (
        <div key={x.title} className="endingRow">
          <div className="spread">
            <b>{x.title}</b>
            <small className={x.available ? 'good' : ''}>{x.reason || '条件满足'}</small>
          </div>
          <small>{x.detail}</small>
        </div>
      ))}
      <p>
        菈妮誓约暂以「取得暗月大剑」节点内的戴戒指步骤为依据。未拾剑时请自行核对。未追踪的支线不会自动当作完成。此处不自动替你选择结局或改写路线。
      </p>
      <button className="jump" onClick={() => desk.select('sword')}>
        查看菈妮任务终点
      </button>
      <details>
        <summary>资料与范围</summary>
        {references.map(([name, url]) => (
          <a key={name} href={url} target="_blank" rel="noreferrer">
            {name}
          </a>
        ))}
        <p>本体首周目，资料待实测。尚未自动推导三指、米莉森和修复卢恩支线。</p>
      </details>
    </section>
  )
}
