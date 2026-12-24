import { useState } from 'react'
import { Check, Compass, ShoppingBag, Footprints, MapPin } from 'lucide-react'
import { initialEarly, sellia, trial, type Access } from './games/elden-ring/early.ts'
import { fmt } from './games/elden-ring/build.ts'
import './early.css'
export function Early() {
  const [opts, edit] = useState(initialEarly)
  const [mine, via] = useState<Access>('trap')
  const store = trial(opts, 'shop'),
    detour = trial(opts, mine)
  const available = opts.runes - opts.reserved
  const number = (field: 'runes' | 'reserved', label: string) => (
    <label>
      {label}
      <input
        type="number"
        min={0}
        max={999999999}
        value={opts[field]}
        onFocus={(e) => e.target.select()}
        onChange={(e) =>
          edit({
            ...opts,
            [field]: Math.min(999999999, Math.max(0, Math.floor(e.target.valueAsNumber) || 0)),
          })
        }
      />
    </label>
  )
  return (
    <main className="early">
      <header>
        <Compass />
        交界地手札 <span>提前取材试算</span>
        <button
          onClick={() => {
            edit(initialEarly)
            via('trap')
          }}
        >
          恢复示例
        </button>
      </header>
      <h1>打罗蕾塔之前，能把月隐升到 +4 吗？</h1>
      <p>假设已拿到 +0 月隐，背包里没有失色石。战前可以找伊吉，不计罗蕾塔掉落。</p>
      <div className="earlyBudget">
        {number('runes', '手上卢恩')}
        {number('reserved', '留给角色升级')}
        <div>
          <small>可用于武器</small>
          <strong>{fmt(available)}</strong>
        </div>
        <label>
          <input
            type="checkbox"
            checked={opts.depleted}
            onChange={(e) => edit({ ...opts, depleted: e.target.checked })}
          />
          矿点已采且石头已用
        </label>
      </div>
      <div className="earlyGrid">
        {[store, detour].map((r, i) => (
          <article key={i} className={r.ready ? 'can' : ''}>
            <h2>
              {i ? <Footprints /> : <ShoppingBag />}
              {i ? '绕行瑟利亚结晶坑道' : '直奔伊吉'}
            </h2>
            <div className="earlyPrice">
              <strong>{fmt(r.cost)}</strong> 卢恩{' '}
              <b>{r.blocked ? '不可用' : r.ready ? '可达 +4' : '缺 ' + fmt(r.missing)}</b>
            </div>
            <small>
              购石 {fmt(r.price)}　强化 {fmt(r.fees)} {r.ready ? '　余 ' + fmt(r.remaining) : ''}
            </small>
            {i === 1 ? (
              <div className="earlyChoice">
                {(['trap', 'road'] as const).map((k) => (
                  <button key={k} aria-pressed={mine === k} onClick={() => via(k)}>
                    {k === 'trap' ? '传送陷阱' : '从正门走'}
                  </button>
                ))}
              </div>
            ) : (
              <div className="earlyChoice">不进矿洞，前四档各买一块</div>
            )}
            {r.blocked ? (
              <p>{r.blocked}。更换入口不会刷新矿点。</p>
            ) : (
              <ol>
                {r.actions.map((a) => (
                  <li key={a.key} className={!a.ok ? 'cannot' : ''}>
                    {a.ok ? <Check /> : <MapPin />}
                    {a.name}
                    {!a.ok ? ' · 余额不足' : ''}
                  </li>
                ))}
              </ol>
            )}
          </article>
        ))}
      </div>
      <p className="trade" aria-live="polite">
        {detour.blocked ? (
          '矿点已用，当前只比较商店方案。'
        ) : (
          <>
            用一趟矿洞之行省下 <strong>{fmt(store.cost - detour.cost)} 卢恩</strong>。
            {detour.ready && !store.ready
              ? '按当前预算，只有绕行方案能达到 +4。'
              : store.ready
                ? '两条路线都够用，可按跑图风险取舍。'
                : '两条路线都缺钱，需增加预算或补充材料。'}
          </>
        )}
      </p>
      <p>
        坑道路线要避开敌人、取矿并离开，不必打坑道
        Boss。只比较这两种取材组合，未测跑图时间。假定伊吉有货，数值待补丁实测。
      </p>
      <footer>
        独立试算，不改周目草稿　
        <a href={sellia.source} target="_blank" rel="noreferrer">
          坑道点位
        </a>{' '}
        ·{' '}
        <a
          href="https://primagames.com/gaming/elden-ring-sellia-crystal-tunnel"
          target="_blank"
          rel="noreferrer"
        >
          离开坑道
        </a>{' '}
        ·{' '}
        <a
          href="https://www.powerpyx.com/elden-ring-all-somber-smithing-stone-locations/"
          target="_blank"
          rel="noreferrer"
        >
          伊吉价格
        </a>{' '}
        ·{' '}
        <a href="https://rankedboost.com/elden-ring/moonveil/" target="_blank" rel="noreferrer">
          强化费用
        </a>
      </footer>
    </main>
  )
}
