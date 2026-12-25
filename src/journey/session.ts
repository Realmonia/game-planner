import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { listPlans } from '../storage/plans'
import { planSignature } from './files'

export const sessionKey = 'gp.journey.1'
type Problem = 'corrupt' | 'conflict' | 'failed'
export type Startup<T> = { state: T; previous?: string | null; problem?: Problem }
const issues = {
  corrupt: '上次草稿无法读取，原数据已保留。当前编辑仅在本页有效。',
  failed: '浏览器未能保存当前草稿。刷新可能丢失编辑和勾选，请导出已应用的方案。',
  conflict: '浏览器里的草稿已被其他页面修改或清除。本页已暂停自动暂存，刷新前请先备份。',
}
function copies() {
  try {
    return new Set(listPlans(localStorage).plans.map(planSignature))
  } catch {
    return null
  }
}
export function useJourneyStorage<T>(start: Startup<T>, state: T) {
  const previous = useRef(start.previous)
  const [problem, warn] = useState(start.problem)
  const [saved, record] = useState<string>()
  const [plans, setPlans] = useState(copies)
  const refresh = useCallback(() => setPlans(copies()), [])
  const json = useMemo(() => JSON.stringify(state), [state])
  const write = useCallback(
    (explicit = false) => {
      try {
        const current = localStorage.getItem(sessionKey)
        if (!explicit && start.problem === 'corrupt' && previous.current === undefined) return
        if (!explicit && current !== previous.current && current !== json) {
          warn('conflict')
          return
        }
        if (current !== json) {
          if (explicit && current !== null && start.problem === 'corrupt') {
            const backup = sessionKey + '.recovery.' + Date.now()
            localStorage.setItem(backup, current)
            if (localStorage.getItem(backup) !== current) throw Error()
          }
          localStorage.setItem(sessionKey, json)
          if (localStorage.getItem(sessionKey) !== json) throw Error()
        }
        previous.current = json
        record(json)
        warn(undefined)
      } catch {
        warn('failed')
      }
    },
    [json, start.problem],
  )
  useEffect(() => write(), [write])
  useEffect(() => {
    function check() {
      refresh()
      try {
        if (previous.current !== undefined && localStorage.getItem(sessionKey) !== previous.current)
          warn('conflict')
      } catch {
        warn('failed')
      }
    }
    window.addEventListener('storage', check)
    window.addEventListener('focus', check)
    return () => {
      window.removeEventListener('storage', check)
      window.removeEventListener('focus', check)
    }
  }, [refresh])
  return {
    plans,
    problem,
    refresh,
    cached: saved === json,
    warning: problem && issues[problem],
    retry: () => {
      if (window.confirm('用本页内容重新暂存？这会替换此浏览器的当前草稿，不会更改另存的方案。'))
        write(true)
    },
  }
}
