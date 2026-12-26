import { createContext, useContext, useState, type ReactNode } from 'react'
import { Check, ChevronLeft, ChevronRight, Footprints } from 'lucide-react'
import type { MapPoint } from './mapPoints'
import { walkthroughFor, type Walkthrough } from './walkthroughs'
import styles from './walkGuide.css?inline'

type Walk = { route: Walkthrough; index: number }
const WalkContext = createContext<{
  walk?: Walk
  start: (route: Walkthrough) => void
  move: (index: number) => void
  stop: () => void
  keepIfIncluded: (ids: readonly string[]) => void
} | null>(null)

export function WalkProvider({ children }: { children: ReactNode }) {
  // 同一个页面和浮窗共享当前步骤。它不代表收集进度，也不写入方案。
  const [walk, set] = useState<Walk>()
  const start = (route: Walkthrough) => set((old) => (old?.route === route ? old : { route, index: 0 }))
  const move = (index: number) => set((old) => (old && old.route.steps[index] ? { ...old, index } : old))
  const keepIfIncluded = (ids: readonly string[]) =>
    set((old) => (old && ids.includes(old.route.end.collectionId!) ? old : undefined))
  return (
    <WalkContext.Provider value={{ walk, start, move, stop: () => set(undefined), keepIfIncluded }}>
      {children}
    </WalkContext.Provider>
  )
}

export const useWalk = () => useContext(WalkContext)!

export function HowToGet({ id, openMap }: { id?: string; openMap: (point: MapPoint) => void }) {
  const { start } = useWalk()
  const route = walkthroughFor(id)
  if (!route) return null
  return (
    <button
      type="button"
      onClick={() => {
        start(route)
        openMap(route.end)
      }}
    >
      <Footprints size={15} /> 怎么去
    </button>
  )
}

export function WalkSteps({ done, compact }: { done: boolean; compact?: boolean }) {
  const { walk, move, stop } = useWalk()
  if (!walk) return null
  const {
    route: { steps, start, end },
    index,
  } = walk
  return (
    <section className="walkSteps" aria-label="分步指引">
      <style>{styles}</style>
      {!compact && (
        <div className="walkPlaces">
          <span>
            <b>A</b>起点 · {start.name}赐福
          </span>
          <span>
            <b>B</b>终点 · {end.name}
          </span>
        </div>
      )}
      {done && (
        <div className="walkDone" role="status">
          <Check size={15} /> 已确认收集
        </div>
      )}
      {!compact && (
        <div className="walkTrack">
          {steps.map((step, i) => (
            <button
              key={step.title}
              type="button"
              aria-label={'第' + (i + 1) + '步 ' + step.title}
              aria-current={index === i ? 'step' : undefined}
              className={i < index ? 'passed' : ''}
              onClick={() => move(i)}
            >
              <b>{i < index ? <Check size={15} /> : i + 1}</b>
              {step.title}
            </button>
          ))}
        </div>
      )}
      <div className="walkInstruction" aria-live="polite" aria-atomic="true">
        <span>
          第 {index + 1} / {steps.length} 步 · {steps[index].title}
        </span>
        <p>{steps[index].text}</p>
      </div>
      <div className="walkMove">
        <button type="button" disabled={index === 0} onClick={() => move(index - 1)}>
          <ChevronLeft size={16} /> 上一步
        </button>
        <button type="button" disabled={index === steps.length - 1} onClick={() => move(index + 1)}>
          下一步 <ChevronRight size={16} />
        </button>
      </div>
      {compact && (
        <button type="button" onClick={stop}>
          退出指引
        </button>
      )}
    </section>
  )
}
