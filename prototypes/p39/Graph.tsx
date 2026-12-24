import { useLayoutEffect, useRef, useState } from 'react'
import { Check, ChevronRight, Search, TriangleAlert } from 'lucide-react'
import { Mark } from '../../src/art'
import { atlas } from '../../src/games/elden-ring/world'
import { keys, label, links, steps, rules, sibling, unique, type Key, type View } from './model'

export type Select = (key: Key) => void
type Props = { v: View; focus: Key; select: Select }
export function Glyph({ k }: { k: Key }) {
  return (
    <Mark
      art={
        k === 'left' || k === 'right'
          ? 'fort'
          : k === 'lift'
            ? 'gate'
            : k === 'cliff'
              ? 'peak'
              : k === 'sword'
                ? 'moon'
                : k === 'festival'
                  ? 'fire'
                  : atlas[steps[k].place].art
      }
    />
  )
}
const forks: Partial<Record<Key, Key[][]>> = {
  altus: [['left', 'right', 'killed'], ['lift', 'cliff'], ['altus']],
  festival: [['altus', 'joined'], ['grace', 'intel'], ['festival'], ['radahn']],
}
export function group(v: View, k: Key): Key[][] {
  if (v.supply?.report.has(k))
    return [
      ['festival', 'academyKey'],
      ['radahn', 'wolf'],
      ['nokron', 'queen'],
    ]
  for (const cols of Object.values(forks)) if (cols.flat().includes(k)) return cols
  const parents = v.parents(k),
    children = links(k)
  const branches = sibling(k)
  return [[...parents], branches ? [...rules[branches].oneOf!] : [k], children].filter((c) => c.length)
}
// Measure button centres again when labels wrap or the narrow layout rotates the diagram.
function Wires({ v, full = false }: { v: View; full?: boolean }) {
  const ref = useRef<SVGSVGElement>(null)
  const [lines, setLines] = useState<{ path: string; live: boolean }[]>([])
  useLayoutEffect(() => {
    const board = ref.current!.parentElement!
    const draw = () => {
      const rect = board.getBoundingClientRect()
      const vertical = full || getComputedStyle(board).flexDirection === 'column'
      const nodes = new Map<Key, DOMRect>()
      board
        .querySelectorAll<HTMLElement>('[data-key]')
        .forEach((el) => nodes.set(el.dataset.key as Key, el.getBoundingClientRect()))
      const paths = []
      for (const [child, b] of nodes)
        for (const parent of v.parents(child)) {
          const a = nodes.get(parent)
          if (!a) continue
          const x = (vertical ? a.left + a.width / 2 : a.right) - rect.left,
            y = (vertical ? a.bottom : a.top + a.height / 2) - rect.top
          const u = (vertical ? b.left + b.width / 2 : b.left) - rect.left,
            w = (vertical ? b.top : b.top + b.height / 2) - rect.top
          const mx = (x + u) / 2,
            my = (y + w) / 2
          let path = vertical
            ? 'M' + x + ' ' + y + ' C' + x + ' ' + my + ' ' + u + ' ' + my + ' ' + u + ' ' + w
            : 'M' + x + ' ' + y + ' C' + mx + ' ' + y + ' ' + mx + ' ' + w + ' ' + u + ' ' + w
          if (full && (w - y > 65 || w < y)) {
            const rail = (x + u < rect.width ? 9 : rect.width - 9) + ((keys.indexOf(parent) % 4) - 2) * 3
            path =
              'M' + x + ' ' + y + ' V' + (y + 14) + ' H' + rail + ' V' + (w - 14) + ' H' + u + ' V' + w
          }
          paths.push({ path, live: v.done(parent) })
        }
      setLines(paths)
    }
    draw()
    const observer = new ResizeObserver(draw)
    observer.observe(board)
    return () => observer.disconnect()
  }, [v, full])
  return (
    <svg ref={ref} className="wires" aria-hidden>
      {[false, true].map((live) => (
        <marker
          key={String(live)}
          id={'tip' + full + live}
          markerWidth="7"
          markerHeight="7"
          refX="6"
          refY="3"
          orient="auto"
        >
          <path className={live ? 'live' : ''} d="M0 0L6 3L0 6Z" />
        </marker>
      ))}
      {lines.map(({ path, live }, i) => (
        <path
          key={i}
          d={path}
          className={live ? 'live' : ''}
          markerEnd={'url(#tip' + full + live + ')'}
        />
      ))}
    </svg>
  )
}
function Node({ v, focus, select, k }: { k: Key } & Props) {
  const stage = v.supply?.report.get(k)
  const warn = v.analysis.status(k) === 'lost' || stage?.issues.length
  return (
    <button
      data-key={k}
      aria-label={steps[k].name}
      aria-pressed={focus === k}
      className={'node ' + (warn ? 'danger' : v.done(k) ? 'done' : v.ready(k) ? 'ready' : '')}
      onClick={() => select(k)}
    >
      <Glyph k={k} />
      <span>
        {label(k)}
        <small>
          {warn ? <TriangleAlert /> : v.done(k) ? <Check /> : null}
          {stage ? '战前 +' + stage.level : v.note(k)}
        </small>
      </span>
      {v.goals.includes(k) && <i title="当前目标" />}
    </button>
  )
}
export function LocalGraph(props: Props) {
  const cols = group(props.v, props.focus)
  return (
    <div className="paths" key={cols.flat().join()}>
      <Wires v={props.v} />
      {cols.map((c, i) => (
        <div className="lane" key={i}>
          {c.map((k) => (
            <Node key={k} k={k} {...props} />
          ))}
        </div>
      ))}
    </div>
  )
}
// Long edges use outer rails. The node inspector lists the exact incoming conditions.
const rows: Key[][] = [
  ['left', 'right', 'killed', 'loretta', 'veil', 'academyKey'],
  ['lift', 'cliff', 'joined', 'wolf'],
  ['altus', 'scheme', 'intel', 'queen'],
  ['amber', 'grace'],
  ['charm', 'festival'],
  ['radahn'],
  ['nokron'],
  ['mimic'],
  ['knife'],
  ['delivered'],
  ['doll'],
  ['lakeRot', 'shadow'],
  ['astel', 'ring'],
  ['moon', 'sentinel'],
  ['sword', 'capital'],
  ['shade'],
  ['bolt', 'morgott'],
  ['rold'],
  ['giant'],
  ['forge'],
  ['duo'],
  ['maliketh'],
  ['gideon'],
  ['loux'],
  ['beast'],
  ['mend'],
]
export function Network(props: Props) {
  const [q, query] = useState('')
  const items = unique([...props.v.next, ...keys]).filter(
    (k) => steps[k].name.includes(q) || label(k).includes(q),
  )
  return (
    <>
      <label className="search">
        <Search />
        <input
          placeholder="找节点，例如布莱泽"
          aria-label="搜索节点"
          value={q}
          onChange={(e) => query(e.target.value)}
        />
      </label>
      {q ? (
        <div>
          {items.map((k) => (
            <button className="row" key={k} onClick={() => props.select(k)}>
              {steps[k].name}
              <small>{props.v.note(k)}</small>
              <ChevronRight />
            </button>
          ))}
          {!items.length && <p>没有匹配的行动。</p>}
        </div>
      ) : (
        <>
          <p>
            共 {keys.length} 个节点 ·
            沿箭头查看后续。亚坛与祭典任选一条入线，其余前置全部需要。窄屏可横向滑动。
          </p>
          <div className="scroll">
            <div className="network">
              <Wires v={props.v} full />
              {rows.map((row) => (
                <div className="lane" key={row[0]}>
                  {row.map((k) => (
                    <Node key={k} k={k} {...props} />
                  ))}
                </div>
              ))}
            </div>
          </div>
        </>
      )}
    </>
  )
}
