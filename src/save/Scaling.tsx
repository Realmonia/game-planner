import { useState } from 'react'
import { equipment, weaponStats } from '../games/elden-ring/equipment'
import type { Inventory } from './inventory'
import { bonusFor, rating, scalingProfile, scalingWeapons } from './scaling.ts'
import styles from './scaling.css?inline'

const additions = equipment.filter((item) => bonusFor(item).some((n) => n !== 0))
const signed = (n: number) => (n > 0 ? '+' : '') + n
const effects = (stats: number[]) =>
  stats.flatMap((n, i) => (n ? [weaponStats[i] + signed(n)] : [])).join('、')
const list = (stats: number[]) =>
  stats.flatMap((n, i) => (n ? [weaponStats[i] + ' ' + n] : [])).join('、')

const emptyGear: Inventory['gear'] = new Map()
export function Scaling({ inventory, stats }: { inventory?: Inventory; stats: number[] }) {
  const held = inventory?.gear ?? emptyGear
  const mine = scalingWeapons.filter((x) => held.has(x.id))
  const others = scalingWeapons.filter((x) => !held.has(x.id))
  const start = stats.slice(-5)
  const [id, pick] = useState(() => {
    const usable = mine.filter((x) => x.req?.every((n, i) => start[i] >= n))
    const best = usable.sort((a, b) => held.get(b.id)!.carriedLevel - held.get(a.id)!.carriedLevel)[0]
    return (best ?? mine[0] ?? others[0]).id
  })
  const [refine, upgrade] = useState<number>()
  const [boost, wear] = useState('')
  const [index, choose] = useState<number>()
  const [requested, change] = useState<number>()
  const item = scalingWeapons.find((x) => x.id === id)!
  const own = held.get(item.id)
  const cap = item.mat ?? 0
  const level = refine ?? own?.level ?? 0
  const extra = additions.find((x) => x.id === boost)
  const profile = scalingProfile(item, level, start, extra)
  function reset() {
    change(undefined)
    choose(undefined)
  }
  const fields = (
    <div className="powerFields">
      <label>
        武器与施法工具
        <select
          aria-label="试算武器"
          value={item.id}
          onChange={(e) => {
            pick(e.target.value)
            upgrade(undefined)
            reset()
          }}
        >
          {!!mine.length && (
            <optgroup label="当前持有">
              {mine.map((x) => (
                <option value={x.id} key={x.id}>
                  {x.name} +{held.get(x.id)!.level}
                </option>
              ))}
            </optgroup>
          )}
          <optgroup label={inventory ? '其他可试算装备' : '可试算装备'}>
            {others.map((x) => (
              <option value={x.id} key={x.id}>
                {x.name}
              </option>
            ))}
          </optgroup>
        </select>
      </label>
      <label>
        强化等级
        <select
          aria-label="试算强化等级"
          value={level}
          disabled={!cap}
          onChange={(e) => {
            upgrade(Number(e.target.value))
            reset()
          }}
        >
          {Array.from({ length: cap + 1 }, (_, i) => (
            <option value={i} key={i}>
              {cap ? '+' + i : '不可强化'}
              {i === own?.level && ' · 持有最高'}
            </option>
          ))}
          {level > cap && <option value={level}>超出范围</option>}
        </select>
      </label>
      <label>
        试穿一件装备
        <select
          aria-label="试穿加属性的装备"
          value={boost}
          onChange={(e) => {
            wear(e.target.value)
            reset()
          }}
        >
          <option value="">不加装备属性</option>
          {additions.map((x) => (
            <option key={x.id} value={x.id}>
              {held.has(x.id) ? '已持有 · ' : ''}
              {x.name} · {effects(bonusFor(x))}
            </option>
          ))}
        </select>
      </label>
    </div>
  )
  if (!profile)
    return (
      <section className="powerTest">
        <style>{styles}</style>
        {fields}
        <p>请将五项基础属性都设为 1 到 99 之间的整数。</p>
      </section>
    )

  const { current, base, options, best } = profile
  const selected =
    options[index ?? (best.gain > 0 ? best.i : options.findIndex((o) => o.affects.length > 0))] ??
    options[0]
  const attr = weaponStats[selected.i]
  const stat = selected.value
  const target = Math.max(selected.min, Math.min(99, requested ?? stat + 1))
  const comparison = selected.at(target)
  const missing = profile.start.map((n, i) => n - current[i])
  const beforeEquip = extra && rating(item, level, start)
  const cast = item.group === '法杖' || item.group === '圣印记'
  const label = cast ? base.components[0].label : '合计攻击力'
  const point = selected.next
  const low = selected.at(selected.min).exact
  const spread = selected.at(99).exact - low
  const position = (n: number) => ((n - selected.min) / (99 - selected.min)) * 600
  const height = (n: number) => (spread ? 76 - (70 * (selected.at(n).exact - low)) / spread : 42)
  const path = Array.from({ length: 100 - selected.min }, (_, i) => selected.min + i)
    .map((n) => position(n) + ',' + height(n))
    .join(' ')

  return (
    <section className="powerTest" aria-label="属性与面板试算">
      <style>{styles}</style>
      {fields}
      <p className="powerCaption">
        单手{cast ? '施法' : ' · 未质变'} · {item.group} ·{' '}
        {item.req?.some(Boolean) ? '需要' + list(item.req) : '无属性门槛'}
        {own && own.stored > 0 && own.level > own.carriedLevel ? ' · 最高强化在仓库' : ''}
      </p>
      {extra && (
        <p>
          试穿{extra.name}，{effects(bonusFor(extra))}。下方显示穿戴后属性，最高
          99。未计入其他增益或副作用。
          {beforeEquip
            ? '仅计算这件装备的属性，' + label + '变化 ' + signed(base.total - beforeEquip.total) + '。'
            : ''}
        </p>
      )}
      {missing.some(Boolean) && (
        <p className="powerNote" role="status">
          当前还需{effects(missing)}。先按补足需求后的属性试算，未达标时不估算面板。
        </p>
      )}
      <div className="powerAttributes" role="group" aria-label="选择要调整的属性">
        {options.map((o) => (
          <button
            type="button"
            key={o.i}
            aria-pressed={selected.i === o.i}
            onClick={() => {
              choose(o.i)
              change(undefined)
            }}
          >
            <span>
              {weaponStats[o.i]} <b>{o.value}</b>
            </span>
            <small>
              {!o.affects.length
                ? '无加成'
                : o.value === 99
                  ? '已达上限'
                  : '+1 点 → ' + signed(o.at(o.value + 1).total - base.total)}
            </small>
          </button>
        ))}
      </div>
      <div className="powerOutcome" aria-live="polite">
        <div>
          <small>
            {label} · {attr} {stat} → {target}
          </small>
          <div>
            <b>
              {base.total} → {comparison.total}
            </b>
            <strong>{signed(comparison.total - base.total)}</strong>
          </div>
        </div>
        {!cast && (
          <div>
            {base.components.map((part, i) => (
              <p key={part.label}>
                {part.label}　{part.value.toFixed(1)} → {comparison.components[i].value.toFixed(1)}
              </p>
            ))}
          </div>
        )}
      </div>
      <div className="powerInput">
        <span>
          {attr}目标值 <b>{target}</b>
        </span>
        <button
          type="button"
          disabled={target <= selected.min}
          aria-label="降低一点属性"
          onClick={() => change(target - 1)}
        >
          −
        </button>
        <input
          type="range"
          aria-label="目标属性值"
          min={selected.min}
          max={99}
          value={target}
          onChange={(e) => change(Number(e.target.value))}
        />
        <button
          type="button"
          disabled={target >= 99}
          aria-label="提高一点属性"
          onClick={() => change(target + 1)}
        >
          ＋
        </button>
        <button type="button" onClick={() => change(stat)}>
          回到起点
        </button>
      </div>
      <p className="powerAdvice">
        {selected.affects.length
          ? attr + '影响' + selected.affects.join('和') + '。'
          : attr + '不提高这件装备的' + label + '。'}
        {best.gain > 0
          ? '从起点往后试加最多 5 点，' +
            weaponStats[best.i] +
            '的平均收益最高，约每点 +' +
            best.gain.toFixed(2) +
            '。'
          : '可提高面板的属性已达到上限。'}
        {point
          ? '若继续加' +
            attr +
            '，可先到 ' +
            point.value +
            '。之后每点平均收益从 ' +
            point.before.toFixed(2) +
            ' 降到 ' +
            point.after.toFixed(2) +
            '。'
          : selected.affects.length && stat < 99
            ? '后续没有已知的收益下降点。'
            : ''}
      </p>
      {!!selected.affects.length && (
        <div className="powerChart">
          <div>
            <small>
              {attr}从 {selected.min} 到 99 · {label}随加点变化
            </small>
            <small>
              ○ 起点　<span>● 目标</span>
            </small>
          </div>
          <svg
            role="img"
            aria-label={attr + '与' + label + '曲线'}
            viewBox="-5 0 610 82"
            preserveAspectRatio="none"
          >
            {selected.points.map((p) => (
              <line
                key={p.value}
                x1={position(p.value)}
                x2={position(p.value)}
                y1="2"
                y2="80"
                stroke="#566259"
                strokeDasharray="2 3"
              />
            ))}
            <polyline points={path} fill="none" stroke="#a2dfc0" strokeWidth="1.8" />
            <circle
              cx={position(stat)}
              cy={height(stat)}
              r="4"
              fill="#10201e"
              stroke="#a2dfc0"
              strokeWidth="1.5"
            />
            <circle cx={position(target)} cy={height(target)} r="3" fill="#f0d398" />
          </svg>
          {!!selected.points.length && (
            <>
              <small>点击拐点试算。数字为该点前后各最多 5 点的平均收益。</small>
              <div className="powerStops">
                {selected.points.map((p) => (
                  <button key={p.value} type="button" onClick={() => change(p.value)}>
                    <b>{p.value} 点</b> {p.before.toFixed(2)} → {p.after.toFixed(2)}
                  </button>
                ))}
              </div>
            </>
          )}
        </div>
      )}
      <p className="powerCaption">
        按 1.17
        参数估算，合计后向下取整。只比较面板，未计算战技动作、出血、增伤效果或敌人防御，不能直接推算实际伤害。
        {inventory && '试算不会修改游戏存档。'}
      </p>
    </section>
  )
}
