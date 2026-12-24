import { useState } from 'react'
import { Ban, Check, ChevronRight, Coins, Hammer, Swords } from 'lucide-react'
import { fmt } from '../../../src/games/elden-ring/build'
import { paths, type Prep, type Stage, type PrepReport } from '../../../src/games/elden-ring/preparation'
import { byId, kit, checkpoints, label, type Key } from '../model'
import { stageTitle, site, delta, changes, limits, setSource, setTarget, type Desk } from './logic'

export function Source({ desk, id }: { desk: Desk; id: string }) {
  const p = desk.v.d.prep!
  const off = p.excluded.includes(id)
  const name = site(id)
  const src = byId.get(id)!
  const change = (off ? '恢复' : '排除') + name
  const used = desk.v.supply?.stages.find((s) => s.events.some((e) => e.source === id))
  return (
    <button
      className="source"
      aria-label={change}
      aria-pressed={off}
      onClick={() => desk.edit(setSource(p, id), change)}
      title={src.detail}
    >
      {off ? <Ban /> : <Check />}
      {name}
      <small>
        {off
          ? '已排除'
          : (used ? stageTitle(used.boss) + '前' : '备选') + (src.income ? ' +' + fmt(src.income) : '')}
      </small>
    </button>
  )
}
export function Level({ desk, boss }: { desk: Desk; boss: Key }) {
  const p = desk.v.d.prep!
  const c = p.checks.find((c) => c.boss === boss)!
  const [lo, hi] = limits(p, boss)
  return (
    <label className="level">
      {stageTitle(boss)}目标
      <select
        aria-label={stageTitle(boss) + '强化'}
        value={c.target}
        onChange={(e) =>
          desk.edit(setTarget(p, boss, +e.target.value), label(boss) + '前希望升至 +' + e.target.value)
        }
      >
        {Array.from({ length: hi - lo + 1 }, (_, i) => (
          <option key={i} value={i + lo}>
            +{i + lo}
          </option>
        ))}
      </select>
    </label>
  )
}
export function Compare({ a, b }: { a: PrepReport; b: PrepReport }) {
  const log = changes(a, b)
  return (
    <div className="delta">
      {b.stages.map((s) => {
        const old = a.report.get(s.boss)
        return (
          <div className="spread" key={s.boss}>
            <b>
              {stageTitle(s.boss)} +{s.level}
            </b>
            <span>
              {old && fmt(old.closing) + ' → '}
              {fmt(s.closing)}
            </span>
            {old && (
              <strong className={s.closing < old.closing ? 'bad' : 'good'}>
                {delta(s.closing - old.closing)}
              </strong>
            )}
          </div>
        )
      })}
      {log.length > 0 && <p>{log.join('，')}。</p>}
    </div>
  )
}
export function Bill({ desk, s }: { desk: Desk; s: Stage }) {
  const p = desk.v.d.prep!
  const ids = new Set([
    ...s.events.map((e) => e.source).filter((x): x is string => !!x && byId.has(x)),
    ...p.excluded,
  ])
  return (
    <>
      <details>
        <summary>材料缺口与购买</summary>
        {s.bills.map((b) => (
          <p key={b}>{b}</p>
        ))}
      </details>
      <details>
        <summary>取材与排除 · {ids.size} 处</summary>
        {[...ids].map((id) => (
          <div key={id} className="site">
            <Source desk={desk} id={id} />
            <small>{byId.get(id)?.detail}</small>
          </div>
        ))}
      </details>
      <details>
        <summary>收支明细 · {s.events.length} 笔</summary>
        <p>
          带入 {fmt(s.opening)} ＋ 收入 {fmt(s.income)} − 支出 {fmt(s.cost)} ＝ {fmt(s.closing)}
        </p>
        {s.events.map((e, i) => (
          <div key={i} className="row">
            <small>{e.label}</small>
            <b>{delta(e.delta)}</b>
          </div>
        ))}
      </details>
    </>
  )
}
export function Checkpoint({ desk, s }: { desk: Desk; s: Stage }) {
  const { v, base } = desk
  const p = v.d.prep!,
    r = v.supply!
  const compare = base.supply && base.d.prep !== p
  return (
    <>
      <div className="caption">
        <Swords />第 {s.index + 1} 步 · 战前检查
      </div>
      <h2>{label(s.boss)}前</h2>
      <div className="statline">
        <div>
          <small>剑刃戟 / 目标 +{s.target}</small>
          <strong>+{s.level}</strong>
        </div>
        <div>
          <small>进场卢恩</small>
          <strong>{fmt(s.closing)}</strong>
        </div>
      </div>
      <div className={s.issues.length ? 'bad' : 'good'}>
        {s.issues.join('、') ||
          (s.heavy ? '厚重 · ' : '') + (s.equipped ? '可持握 · ' : '') + '强化达标'}
      </div>
      <div className="settings">
        <Level desk={desk} boss={s.boss} />
        <label>
          持握
          <select
            aria-label="持握"
            value={p.twoHand ? '2' : '1'}
            onChange={(e) =>
              desk.edit({ ...p, twoHand: e.target.value === '2' }, '已重算持握与加点开支')
            }
          >
            <option value="1">单手</option>
            <option value="2">双手</option>
          </select>
        </label>
      </div>
      <small>
        {r.person.labels.join('、') || '无需加点'} · 升级费 {fmt(r.person.fee)} 卢恩
      </small>
      {compare && (
        <>
          <h4>相对初始路线 · 进场余额</h4>
          <Compare a={base.supply!} b={r} />
        </>
      )}
      <h4>
        <Coins />
        允许的补给来源
      </h4>
      <div className="sourceList">
        {['greyoll', 'bridge', 'altus-beast'].map((id) => (
          <Source desk={desk} key={id} id={id} />
        ))}
      </div>
      <small>点击排除或恢复，两场同时重算。</small>
      <Bill s={s} desk={desk} />
      {r.stages
        .filter((other) => other.boss !== s.boss)
        .map((t) => (
          <button key={t.boss} className="other" onClick={() => desk.locate(t.boss)}>
            {stageTitle(t.boss)}前 +{t.level} · {fmt(t.closing)} 卢恩{t.issues.length ? ' · 有缺口' : ''}
            <ChevronRight />
          </button>
        ))}
    </>
  )
}
export function Forge({ desk }: { desk: Desk }) {
  const { v, apply } = desk
  const b = v.d.build!,
    r = v.build!,
    c = b.campaign!
  const frame = r.battle.frame
  const update = (target: number) =>
    apply({ ...v.d, build: { ...b, target } }, '暗月大剑目标 +' + target)
  return (
    <>
      <div className="caption">
        <Hammer />
        双武器与圣杯
      </div>
      <h2>{label(c.boss!)}前</h2>
      <p className={r.fulfilled ? 'good' : 'bad'}>
        {r.battle.index < 0 ? '本场还未排入，先看行程末状态' : r.fulfilled ? '战前可用' : '战前条件未齐'}
      </p>
      {frame && (
        <>
          <div className="statline">
            <div>
              <small>暗月大剑</small>
              <strong>{r.battle.main?.owned ? '+' + frame.level : '未取得'}</strong>
            </div>
            <div>
              <small>名刀月隐</small>
              <strong>{r.battle.side?.owned ? '+' + frame.sideLevel : '未取得'}</strong>
            </div>
          </div>
          <p>
            {fmt(frame.balance)} 卢恩 · 圣杯 {frame.flask.charges} 次 / +{frame.flask.potency}
          </p>
        </>
      )}
      {[r.battle.main, r.battle.side].map((w) =>
        w && !w.ready ? (
          <p className="bad" key={w.name}>
            {w.name} · {w.reasons.join('、')}
          </p>
        ) : null,
      )}
      <div className="settings">
        <label>
          大剑目标
          <select aria-label="大剑强化" value={b.target} onChange={(e) => update(+e.target.value)}>
            {Array.from({ length: 10 }, (_, i) => (
              <option key={i} value={i + 1}>
                +{i + 1}
              </option>
            ))}
          </select>
        </label>
        <label>
          月隐目标
          <select
            aria-label="月隐强化"
            value={c.sideTarget}
            onChange={(e) =>
              apply(
                { ...v.d, build: { ...b, campaign: { ...c, sideTarget: +e.target.value } } },
                '月隐目标已调整',
              )
            }
          >
            {Array.from({ length: 10 }, (_, i) => (
              <option key={i} value={i + 1}>
                +{i + 1}
              </option>
            ))}
          </select>
        </label>
      </div>
      <p>{r.summary}</p>
      <h4>失色锻造石 · 点档位切换来源</h4>
      <div className="stones">
        {r.rows.map((row, i) => (
          <button
            key={i}
            aria-label={'失色石 ' + row.level}
            className={row.deficit ? 'bad' : ''}
            title={row.place}
            onClick={() => {
              const sources = [...b.sources]
              sources[i] = sources[i] === 'stock' ? (row.level <= 4 ? 'shop' : 'field') : 'stock'
              apply({ ...v.d, build: { ...b, sources } }, '已重算失色石 [' + row.level + ']')
            }}
          >
            {row.level}
            <small>{{ field: '拾取', stock: '不补', shop: '购买' }[row.source]}</small>
          </button>
        ))}
      </div>
      {r.missing.map((x) => (
        <p key={x} className="bad">
          {x}
        </p>
      ))}
      <details>
        <summary>逐档取材与强化费</summary>
        {r.rows.map((row) => (
          <p key={row.level}>
            [{row.level}]{' '}
            {row.source === 'stock' ? '只用库存' : row.source === 'shop' ? '伊吉购买' : row.place} ·{' '}
            {fmt(row.fee)} 卢恩
          </p>
        ))}
      </details>
      <small>只检查手填面板与单手持握，不计人物升级费。</small>
    </>
  )
}

export function Equipment({ desk, close }: { desk: Desk; close: () => void }) {
  const { v, apply } = desk
  const [next, set] = useState<'prep' | 'build' | 'off'>()
  const current = v.d.prep ? 'prep' : v.d.build ? 'build' : 'off'
  return (
    <>
      <h2>装备计划</h2>
      <p>两种配置互斥。切换会替换原配置，保留行动和手选目标，可撤销。规则只按已排步骤重算。</p>
      {(['prep', 'build', 'off'] as const).map((id, i) => (
        <button
          className="pick"
          key={id}
          aria-pressed={next === id}
          disabled={id === current}
          onClick={() => set(id)}
        >
          <span>
            {['剑刃戟 · 分场准备', '月隐与暗月大剑 · 双武器', '不检查装备'][i]}
            <small>
              {
                [
                  '逐场设强化目标。人物加点、取材和强化同账。',
                  '共享失色石，点已排战斗核对持握与圣杯。',
                  '只按进度规划路线。',
                ][i]
              }
            </small>
          </span>
          {id === current ? '当前' : <ChevronRight />}
        </button>
      ))}
      {next && (
        <button
          className="primary"
          onClick={() => {
            apply(
              {
                ...v.d,
                prep: next === 'prep' ? checkpoints : undefined,
                build: next === 'build' ? kit : undefined,
              },
              '已切换装备计划',
            )
            close()
          }}
        >
          确认切换
        </button>
      )}
      {v.supply && (
        <>
          <h4>战前安排</h4>
          {v.d.prep!.checks.map((c) => (
            <div className="row" key={c.boss}>
              <Level desk={desk} boss={c.boss} />
              <button
                onClick={() => {
                  close()
                  desk.locate(c.boss)
                }}
              >
                定位{stageTitle(c.boss)}
                <ChevronRight />
              </button>
            </div>
          ))}
          <p>{v.supply.warnings.join('、')}</p>
          <label>
            取材偏好
            <select
              aria-label="取材偏好"
              value={v.d.prep!.path}
              onChange={(e) =>
                desk.edit({ ...v.d.prep!, path: e.target.value as Prep['path'] }, '已调整取材偏好')
              }
            >
              {Object.entries(paths)
                .filter(([id]) => id !== 'road')
                .map(([id, name]) => (
                  <option key={id} value={id}>
                    {name}
                  </option>
                ))}
            </select>
          </label>
        </>
      )}
      {v.build && <Forge desk={desk} />}
    </>
  )
}
