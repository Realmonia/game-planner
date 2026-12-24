import { useState, useRef, useEffect } from 'react'
import {
  Sword,
  Shield,
  Shirt,
  Footprints,
  Hand,
  Crown,
  Gem,
  Scroll,
  Flame,
  Plus,
  Check,
  X,
  Search,
  ChevronDown,
  Trash2,
  TriangleAlert,
} from 'lucide-react'
import {
  changeSlot,
  choices,
  clothing,
  emptyOutfit,
  equipment,
  equipped,
  fits,
  hands,
  incantations,
  inspectOutfit,
  itemsById,
  slotName,
  talismans,
  type Item,
  type Outfit,
} from '../games/elden-ring/equipment'
import { routeBattles, steps } from '../games/elden-ring/progress'
import type { Key } from '../games/elden-ring/progress'

const icons = [Crown, Shirt, Hand, Footprints]
const normalize = (s: string) =>
  s
    .normalize('NFKC')
    .replace(/[\s'’·:]/g, '')
    .toLowerCase()
function describe(t: Item) {
  const stats = t.req?.flatMap((n, i) => (n ? [['力', '敏', '智', '信', '感'][i] + n] : []))
  return [
    t.group,
    stats?.join(' '),
    t.kg != null ? t.kg + ' 重量' : '',
    t.memory ? t.memory + ' 格' : '',
    t.mat === 10 ? '失色' : t.mat === 25 ? '普通' : t.mat === 0 ? '不可强化' : '',
  ]
    .filter(Boolean)
    .join(' · ')
}
export function OutfitEditor({
  value,
  onChange,
  warning,
}: {
  value?: Outfit
  onChange: (o?: Outfit) => void
  warning?: string[]
}) {
  const o = value ?? emptyOutfit()
  const [picking, show] = useState(false)
  const [slot, choose] = useState('right')
  const [query, search] = useState('')
  const [filter, filterBy] = useState('')
  const [more, expand] = useState(false)
  const [expanded, toggle] = useState(true)
  const [compatible, restrict] = useState(true)
  const picker = useRef<HTMLDialogElement>(null)
  const input = useRef<HTMLInputElement>(null)
  const list = useRef<HTMLDivElement>(null)
  const selected = equipped(o)
  const found = itemsById.get(o.parts[slot])
  const host = slot.startsWith('ash-') ? itemsById.get(o.parts[slot.slice(4)]) : undefined
  const options = !picking
    ? []
    : equipment.filter((i) => fits(slot, i) && (!host || !compatible || host.allow?.includes(i.id)))
  const groups = [...new Set(options.map((t) => t.group))]
  const term = normalize(query)
  const exact = (item: Item) =>
    Number([item.name, item.en, item.name.replace(/^战灰：/, '')].some((s) => normalize(s) === term))
  const matches = !picking
    ? []
    : options
        .filter(
          (i) =>
            (!filter || i.group === filter) &&
            normalize(i.name + i.en + i.group + i.note).includes(term),
        )
        .sort((a, b) => (term ? exact(b) - exact(a) : 0))
  const check = inspectOutfit(o, [])
  const problems = [...new Set([...check.warnings, ...(warning ?? [])])]
  useEffect(() => {
    list.current?.scrollTo(0, 0)
  }, [slot, query, filter, compatible])
  function open(s: string) {
    show(true)
    choose(s)
    search('')
    filterBy('')
    restrict(true)
    picker.current?.showModal()
    requestAnimationFrame(() => input.current?.focus())
  }
  function update(next: Outfit) {
    onChange(Object.keys(next.parts).length || next.by || next.memory !== 2 ? next : undefined)
  }
  function pick(t?: Item, owned = false) {
    const next = changeSlot(o, slot, t)
    if (t && owned) next.owned = [...new Set([...next.owned, t.id])]
    update(next)
    picker.current?.close()
  }
  function tile(s: string) {
    const i = itemsById.get(o.parts[s])
    const Icon = s.startsWith('ash-')
      ? Flame
      : hands.includes(s)
        ? s.startsWith('left')
          ? Shield
          : Sword
        : clothing.includes(s)
          ? icons[clothing.indexOf(s)]
          : talismans.includes(s)
            ? Gem
            : Scroll
    const sub = s.startsWith('ash-')
    const label = slotName(s)
    return (
      <button
        key={s}
        className={'kitTile' + (i ? ' filled' : '') + (sub ? ' smallTile' : '')}
        aria-label={'选择' + label + (i ? ' · ' + i.name : '')}
        title={i?.note ?? label}
        onClick={() => open(s)}
      >
        <Icon size={16} />
        <span>
          {i ? (
            <>
              <small>
                {sub ? o.affinity[s.slice(4)] + ' · 战灰' : label}
                {o.owned.includes(i.id) ? ' · 已有' : ''}
              </small>
              {i.name.replace('战灰：', '')}
            </>
          ) : sub ? (
            '加装战灰'
          ) : (
            label
          )}
        </span>
        {!i && <Plus size={13} />}
      </button>
    )
  }
  const nextSpell = incantations.find((s) => !o.parts[s])
  const shown = more || hands.slice(2).some((s) => o.parts[s]) ? hands : hands.slice(0, 2)
  const changeIds = (group: 'owned' | 'excluded', id: string) =>
    update({
      ...o,
      [group]: o[group].includes(id) ? o[group].filter((k) => k !== id) : [...o[group], id],
    })
  return (
    <section className="block outfitCard" aria-label="周目配装">
      <div className="kitTop">
        <button className="kitTitle" onClick={() => toggle(!expanded)} aria-expanded={expanded}>
          <h2>目标配装</h2>
          <ChevronDown size={17} style={{ transform: expanded ? 'rotate(180deg)' : '' }} />
        </button>
        <small>
          {selected.length
            ? selected.length +
              ' 件 · 重量 ' +
              check.weight.toFixed(1) +
              ' · 记忆 ' +
              check.memory +
              '/' +
              check.maxMemory
            : '可选 · 选装备后自动安排获取路线'}
        </small>
      </div>
      {expanded && (
        <>
          <div className="kitGrid">
            <section>
              <div className="kitCaption">
                武器与盾牌
                <button onClick={() => expand(!more)} disabled={hands.slice(2).some((s) => o.parts[s])}>
                  {shown.length === 2 ? '＋ 副武器' : '收起空位'}
                </button>
              </div>
              <div className="kitPair">
                {shown.map((s) => {
                  const t = itemsById.get(o.parts[s])
                  return (
                    <div className="kitArm" key={s}>
                      {tile(s)}
                      {t?.allow?.length || o.parts['ash-' + s]
                        ? tile('ash-' + s)
                        : t && <small>{t.group} · 固定战技</small>}
                    </div>
                  )
                })}
              </div>
            </section>
            <section>
              <div className="kitCaption">防具</div>
              <div className="kitPair">{clothing.map(tile)}</div>
            </section>
            <section>
              <div className="kitCaption">护符</div>
              <div className="kitPair">{talismans.map(tile)}</div>
            </section>
          </div>
          <div className="kitFoot">
            <div className="kitSpells">
              {incantations.filter((s) => o.parts[s]).map(tile)}
              {nextSpell && (
                <button className="addSpell" onClick={() => open(nextSpell)}>
                  <Plus size={15} />
                  添加法术
                </button>
              )}
            </div>
            <div className="kitSettings">
              <label>
                记忆格
                <select
                  aria-label="基础记忆格"
                  value={o.memory}
                  onChange={(e) => update({ ...o, memory: Number(e.target.value) })}
                >
                  {Array.from({ length: 10 }, (_, i) => (
                    <option key={i}>{i + 1}</option>
                  ))}
                </select>
              </label>
              <label>
                成型时点
                <select
                  aria-label="配装成型时点"
                  value={o.by ?? ''}
                  onChange={(e) =>
                    update({ ...o, by: (e.target.value || undefined) as Key | undefined })
                  }
                >
                  <option value="">只安排获取</option>
                  {routeBattles.map((k) => (
                    <option key={k} value={k}>
                      {steps[k].name.replace(/^击败/, '')}前
                    </option>
                  ))}
                </select>
              </label>
            </div>
          </div>
          {selected.length > 0 && (
            <details className="kitSources">
              <summary>获取方式与排除 · {selected.length} 项</summary>
              {selected.map(({ slot: s, item: t }) => (
                <div key={s} className="kitSource">
                  <div className="spread">
                    <b>{t.name}</b>
                    <button aria-label={'卸下' + t.name} onClick={() => update(changeSlot(o, s))}>
                      卸下
                    </button>
                  </div>
                  <label>
                    <input
                      type="checkbox"
                      checked={o.owned.includes(t.id)}
                      onChange={() => changeIds('owned', t.id)}
                    />
                    起点已有
                  </label>
                  {!o.owned.includes(t.id) &&
                    choices(t).map((c) => (
                      <label key={c.id}>
                        <input
                          type="checkbox"
                          checked={!o.excluded.includes(c.id)}
                          onChange={() => changeIds('excluded', c.id)}
                        />
                        <span>
                          {c.note}
                          {c.conditional ? ' · 需确认' : ''}
                        </span>
                      </label>
                    ))}
                  {!o.owned.includes(t.id) &&
                    choices(t)
                      .filter((c) => !o.excluded.includes(c.id))
                      .slice(0, 1)
                      .filter((c) => c.conditional)
                      .map((c) => (
                        <label key={'ok-' + c.id}>
                          <input
                            type="checkbox"
                            checked={!!o.confirmed?.includes(c.id)}
                            onChange={() =>
                              update({
                                ...o,
                                confirmed: o.confirmed?.includes(c.id)
                                  ? o.confirmed.filter((k) => k !== c.id)
                                  : [...(o.confirmed ?? []), c.id],
                              })
                            }
                          />
                          已确认此来源可取得，按路线时点计入
                        </label>
                      ))}
                </div>
              ))}
            </details>
          )}
        </>
      )}
      {problems.length > 0 && (
        <details className="kitProblem">
          <summary>
            <TriangleAlert size={15} />
            {problems[0]}
            {problems.length > 1 ? ' 等 ' + problems.length + ' 项' : ''}
          </summary>
          {problems.map((w) => (
            <p key={w}>{w}</p>
          ))}
        </details>
      )}
      <dialog ref={picker} onClose={() => show(false)} className="kitDialog" aria-label="装备目录">
        <div className="spread">
          <h2>选择{slotName(slot)}</h2>
          <button aria-label="关闭装备目录" onClick={() => picker.current?.close()}>
            <X size={20} />
          </button>
        </div>
        {found && (
          <div className="kitChosen">
            <div>
              <b>{found.name}</b>
              <small>{found.note}</small>
            </div>
            {host && found.aff && (
              <select
                aria-label="质变"
                value={o.affinity[slot.slice(4)]}
                onChange={(e) =>
                  update({ ...o, affinity: { ...o.affinity, [slot.slice(4)]: e.target.value } })
                }
              >
                {found.aff.map((v) => (
                  <option key={v}>{v}</option>
                ))}
              </select>
            )}
            <button onClick={() => pick()}>
              <Trash2 size={15} />
              卸下
            </button>
          </div>
        )}
        <label className="librarySearch">
          <Search size={17} />
          <input
            ref={input}
            placeholder="中英文名称、类别或地点"
            aria-label="搜索装备"
            value={query}
            onChange={(e) => search(e.target.value)}
          />
        </label>
        <div className="spread kitFilters">
          <select aria-label="装备类别" value={filter} onChange={(e) => filterBy(e.target.value)}>
            <option value="">全部类别</option>
            {groups.map((g) => (
              <option key={g}>{g}</option>
            ))}
          </select>
          {host && (
            <label>
              <input
                type="checkbox"
                checked={compatible}
                onChange={() => {
                  restrict(!compatible)
                  filterBy('')
                }}
              />
              仅适配
            </label>
          )}
          <small>{matches.length} 项</small>
        </div>
        <div className="kitResults scroll" ref={list}>
          {!matches.length && <p>没有匹配的装备，请更换关键词或类别。</p>}
          {picking &&
            matches.map((t) => {
              const used = selected.find((a) => a.item.id === t.id)
              return (
                <div className="kitOption" key={t.id}>
                  <button disabled={!!used && used.slot !== slot} onClick={() => pick(t)}>
                    <b>
                      {t.name}
                      {used ? ' · ' + slotName(used.slot) : ''}
                    </b>
                    <small>{describe(t)}</small>
                    <small>{t.note}</small>
                  </button>
                  {used ? (
                    <Check size={16} />
                  ) : (
                    <button
                      className="ownItem"
                      aria-label={'已有' + t.name}
                      onClick={() => pick(t, true)}
                    >
                      已有
                    </button>
                  )}
                </div>
              )
            })}
        </div>
      </dialog>
    </section>
  )
}
