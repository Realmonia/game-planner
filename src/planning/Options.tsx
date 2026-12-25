import { isSomber } from '../games/elden-ring/equipment'
import { nightGate } from '../games/elden-ring/progress'
import { useState, type ReactNode } from 'react'
import { paths, affinities, type Prep } from '../games/elden-ring/preparation'
import { sites, routes, veins, mineLandmarks, byId, yieldCount } from '../games/elden-ring/sources'
import { configure, rack } from './arsenal'
import { label, toggle } from './model'
import type { Desk } from './logic'

export function Options({
  desk,
  used,
  children,
}: {
  desk: Desk
  used: Set<string>
  children: ReactNode
}) {
  const d = desk.v.d,
    p = d.prep ?? rack(d).preference
  const [tab, select] = useState(used.size ? '材料来源' : '取材偏好')
  const [area, region] = useState(''),
    [query, search] = useState(''),
    [mode, show] = useState(used.size ? '本场' : '全部')
  const update = (changes: Partial<Prep>) => desk.edit({ ...p, ...changes }, '已重算取材')
  const input = (title: string, value: boolean, onChange: (next: boolean) => void) => (
    <label className="checkLine">
      <input type="checkbox" checked={value} onChange={(e) => onChange(e.target.checked)} />
      <span>{title}</span>
    </label>
  )

  const all = [
    ...Object.entries(routes).map(([id, name]) => ({
      id,
      name,
      region: id === 'trap' ? '宁姆格福' : '盖利德',
      detail: '进入瑟利亚结晶坑道',
      tier: undefined,
    })),
    ...sites.filter((s) => !s.place || s.tier || used.has(s.id) || p.excluded.includes(s.id)),
  ]
  const group = all.filter((s) => !area || s.region === area)
  const visible = group.filter(
    (s) =>
      (mode === '全部' ||
        (mode === '本场'
          ? used.has(s.id)
          : p.excluded.includes(s.id) || veins[s.id]?.some((k) => p.excluded.includes(k)))) &&
      (s.name + s.region + s.detail + (s.tier ? '[' + s.tier + ']' : '')).includes(query.trim()),
  )
  return (
    <details className="stoneSettings">
      <summary>取材与库存</summary>
      <div className="choice">
        {['材料来源', '取材偏好', '起始库存'].map((t) => (
          <button key={t} aria-pressed={tab === t} onClick={() => select(t)}>
            {t}
          </button>
        ))}
      </div>
      {tab === '起始库存' ? (
        children
      ) : (
        <div className="planOptions">
          {tab === '取材偏好' ? (
            <>
              <label className="settingLine">
                取材
                <select
                  aria-label="默认取材方式"
                  value={p.path}
                  onChange={(e) => update({ path: e.target.value as Prep['path'] })}
                >
                  {Object.entries(paths)
                    .filter(([k]) => k !== (isSomber(p.weapon) ? 'thrift' : 'road'))
                    .map(([k, v]) => (
                      <option key={k} value={k}>
                        {k === 'thrift' ? '优先野外采集' : v}
                      </option>
                    ))}
                </select>
              </label>
              {!isSomber(p.weapon) && (
                <label className="settingLine">
                  质变
                  <select
                    value={p.affinity}
                    onChange={(e) => update({ affinity: e.target.value as Prep['affinity'] })}
                  >
                    {Object.entries(affinities).map(([k, v]) => (
                      <option key={k} value={k}>
                        {v}
                      </option>
                    ))}
                  </select>
                </label>
              )}
              {d.excluded?.includes(nightGate) ? (
                <small>周目目标已限制夜战</small>
              ) : (
                input('允许夜战', p.night, (night) => update({ night }))
              )}
              {!isSomber(p.weapon) &&
                input('允许王朝与深根绕行', p.extended, (extended) => update({ extended }))}
            </>
          ) : (
            <>
              <div className="sourceFilter">
                <select aria-label="来源范围" value={mode} onChange={(e) => show(e.target.value)}>
                  <option value="本场">本场 {used.size}</option>
                  <option value="全部">全部</option>
                  <option value="已排除">已排除 {p.excluded.length}</option>
                </select>
                <select aria-label="来源区域" value={area} onChange={(e) => region(e.target.value)}>
                  <option value="">所有区域</option>
                  {[...new Set(all.map((s) => s.region))].map((r) => (
                    <option key={r}>{r}</option>
                  ))}
                </select>
              </div>
              <input
                aria-label="搜索来源"
                placeholder="地名、铃珠或 [5]"
                value={query}
                onChange={(e) => search(e.target.value)}
              />
              {area && mode === '全部' && (
                <div className="choice">
                  <button
                    onClick={() =>
                      update({ excluded: [...new Set([...p.excluded, ...group.map((s) => s.id)])] })
                    }
                  >
                    排除{area}全部来源
                  </button>
                  <button
                    onClick={() =>
                      update({
                        excluded: p.excluded.filter(
                          (id) => !group.some((s) => s.id === id || veins[s.id]?.includes(id)),
                        ),
                      })
                    }
                  >
                    恢复该区
                  </button>
                </div>
              )}
              <small>勾选允许取用，取消后全程排除该来源。</small>
              {visible.map((s) => (
                <div key={s.id} className="originSource">
                  {input(s.name, !p.excluded.includes(s.id), () =>
                    update({ excluded: toggle(p.excluded, s.id) }),
                  )}
                  <small>{s.detail}</small>
                  {veins[s.id] && (
                    <details className="mineDetail">
                      <summary>
                        计划采集 {yieldCount(byId.get(s.id)!, p.excluded)} / {veins[s.id].length} 块
                      </summary>
                      <small>
                        {mineLandmarks[s.id] ? '按地标选择计划采集的矿点。' : '按自己的拾取顺序编号。'}
                        取消想跳过的矿点，整洞排除优先。
                      </small>
                      {veins[s.id].map((key, i) => (
                        <div key={key}>
                          {input(
                            mineLandmarks[s.id]?.[i] ?? '第 ' + (i + 1) + ' 块',
                            !p.excluded.includes(key),
                            () => update({ excluded: toggle(p.excluded, key) }),
                          )}
                        </div>
                      ))}
                    </details>
                  )}
                  {rack(d).gather?.[s.id] && (
                    <button
                      onClick={() => {
                        const gather = { ...rack(d).gather }
                        delete gather[s.id]
                        desk.apply(configure(d, { gather }), '已取消手选取材，仍允许自动采集')
                      }}
                    >
                      取消手选 · {label(rack(d).gather![s.id])}前
                    </button>
                  )}
                </div>
              ))}
              {!visible.length && <p>当前范围没有来源。</p>}
            </>
          )}
        </div>
      )}
    </details>
  )
}
