import { useMemo, useState } from 'react'
import { ArrowRight, Check, Package } from 'lucide-react'
import { weaponStats, type Item } from '../games/elden-ring/equipment'
import type { Inventory } from './inventory'
import { buildStyles, suggestBuilds } from './buildSuggestions.ts'
import styles from './buildSuggestions.css?inline'

type Props = {
  inventory: Inventory
  stats: number[]
  blocked: ReadonlySet<string>
  onCollect: (itemIds: string[], title: string) => void
}

export function BuildSuggestions({ inventory, stats, blocked, onCollect }: Props) {
  const [respec, setRespec] = useState(false)
  const [ownedOnly, setOwnedOnly] = useState(false)
  const [style, setStyle] = useState('')
  const [query, setQuery] = useState('')
  const builds = useMemo(
    () => suggestBuilds(inventory, stats, blocked, { respec, ownedOnly, style, query }),
    [inventory, stats, blocked, respec, ownedOnly, style, query],
  )
  function part(t: Item) {
    const stock = inventory.gear.get(t.id)
    const stored = stock && (stock.level > stock.carriedLevel || !stock.carried)
    return (
      <span key={t.id} className={stock ? 'havePart' : 'missingPart'}>
        {stock ? stored ? <Package /> : <Check /> : '缺 '}
        {t.name}
        {stock?.level ? ' +' + stock.level : ''}
        {stored && '（仓库）'}
        {t.memory ? ' · 记忆 ' + t.memory + ' 格' : ''}
      </span>
    )
  }
  return (
    <div className="buildSuggestions">
      <style>{styles}</style>
      <div className="buildControls">
        <label>
          想玩什么
          <select value={style} onChange={(e) => setStyle(e.target.value)}>
            <option value="">全部流派</option>
            {buildStyles.map((title) => (
              <option key={title}>{title}</option>
            ))}
          </select>
        </label>
        <input
          type="search"
          value={query}
          aria-label="指定核心装备或法术"
          placeholder="指定装备、法术或战灰"
          onChange={(e) => setQuery(e.target.value)}
        />
        <label>
          <input type="checkbox" checked={ownedOnly} onChange={(e) => setOwnedOnly(e.target.checked)} />
          只用已有装备
        </label>
        <label>
          <input type="checkbox" checked={respec} onChange={(e) => setRespec(e.target.checked)} />
          允许洗点
        </label>
      </div>
      <p>
        {respec
          ? '只在力气、灵巧、智力、信仰、感应之间调点，保留生命力、集中力和耐力。'
          : '不洗点，按存档中的基础属性筛选。'}
        仓库计入已有。{style ? '最多列出 8 种组合。' : '每个流派先列一套，选择流派查看更多。'}
      </p>
      {respec && (
        <p className="buildCaution">
          只调出超过 20 且高于装备需求的点数。洗点前请确认出身限制、已解锁重新诞生并持有泪滴幼体。
        </p>
      )}
      <div className="buildCount" role="status">
        <strong>列出 {builds.length} 套</strong>
        {builds.length > 0 && (
          <span>
            {builds[0].missing.length
              ? '最少缺 ' + builds[0].missing.length + ' 件'
              : '已集齐 ' + builds.filter((b) => !b.missing.length).length + ' 套'}
          </span>
        )}
      </div>
      {!builds.length && (
        <p>所选条件下没有能推荐的组合。请核对名称与属性，或放宽筛选条件。这里只列出已收录的流派。</p>
      )}
      {builds.map(({ title, items, changes, points, missing, needs, tip, charm }) => (
        <article key={title + items.map((t) => t.id).join('-')}>
          <div className="buildHeading">
            <h3>{title}</h3>
            <span>{points ? '洗点 · 重分 ' + points + ' 点' : '无需洗点'}</span>
            <span className={missing.length ? '' : 'good'}>
              {missing.length ? '缺 ' + missing.length + ' 件' : '已集齐'}
            </span>
          </div>
          <div className="buildParts">{items.map(part)}</div>
          {charm && <div className="buildExtra">可选护符 {part(charm)}</div>}
          <p>{tip}</p>
          {needs.some(Boolean) && (
            <p>最低需求　{needs.flatMap((n, i) => (n ? [weaponStats[i] + ' ' + n] : [])).join(' · ')}</p>
          )}
          {points > 0 && (
            <p className="buildChanges">
              洗点示例　{changes.map((c) => c.name + ' ' + c.from + ' → ' + c.to).join('　')}
            </p>
          )}
          {!!missing.length && (
            <button
              type="button"
              title={
                title +
                ' · ' +
                items
                  .filter((t) => missing.includes(t.id))
                  .map((t) => t.name)
                  .join('、')
              }
              onClick={() => onCollect(missing, title)}
            >
              生成缺件路线 <ArrowRight />
            </button>
          )}
        </article>
      ))}
      <small>
        只在已收录的核心搭配中比较缺件数，已知无法取得的缺件会跳过。缺件相同时优先少洗点、已有武器强化进度高的组合。请另行确认获取条件、总负重、记忆空格和专注值。未计装备加成或实际伤害。
      </small>
    </div>
  )
}
