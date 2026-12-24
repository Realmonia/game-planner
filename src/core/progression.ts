import { all, any, not, type Fact } from './rules.ts'

// Permanent milestones only. "oneOf" is an automatic result, never an extra click.
export type Rule<K extends string> = {
  defer?: boolean
  needs?: readonly K[]
  oneOf?: readonly K[]
  before?: readonly K[]
  pause?: { from: K; until: K }
}
export type Snapshot<K extends string> = Readonly<Record<K, Fact>>
export type Status = 'done' | 'ready' | 'later' | 'restricted' | 'lost' | 'unknown'
export function createEngine<K extends string>(rules: Record<K, Rule<K>>) {
  const keys = Object.keys(rules) as K[]
  function value(s: Snapshot<K>, k: K): Fact {
    if (s[k] !== false) return s[k]
    const choices = rules[k].oneOf
    return choices ? any(...choices.map((x) => value(s, x))) : false
  }
  function parents(s: Snapshot<K>, k: K): readonly K[] {
    const r = rules[k]
    if (r.oneOf) return r.oneOf
    const parents = [...(r.needs ?? [])]
    if (r.pause && value(s, r.pause.from) === true && value(s, r.pause.until) !== true)
      parents.push(r.pause.until)
    return parents
  }
  function gate(s: Snapshot<K>, k: K): Fact {
    const r = rules[k]
    if (r.oneOf) return false
    return all(
      not(value(s, k)),
      ...parents(s, k).map((x) => value(s, x)),
      ...(r.before ?? []).map((x) => not(value(s, x))),
      r.pause ? any(not(value(s, r.pause.from)), value(s, r.pause.until)) : true,
    )
  }
  function apply(s: Snapshot<K>, k: K) {
    if (gate(s, k) !== true) throw new Error('Action not available: ' + k)
    return { ...s, [k]: true }
  }
  function dependencies(s: Snapshot<K>, goals: readonly K[]) {
    const wanted = new Set<K>()
    function visit(k: K) {
      if (wanted.has(k) || value(s, k) === true) return
      wanted.add(k)
      parents(s, k).forEach(visit)
    }
    goals.forEach(visit)
    return wanted
  }
  // Work backwards to prune irrelevant actions, forwards to verify each hypothetical step.
  // Memoize complete states, including alternate routes to the same area.
  function solve(
    initial: Snapshot<K>,
    goals: readonly K[],
    blocked: ReadonlySet<K> = new Set(),
    prefer: readonly K[] = [],
  ) {
    const failed = new Set<string>()
    function path(s: Snapshot<K>): K[] | null {
      if (goals.every((k) => value(s, k) === true)) return []
      const hash = keys.map((k) => (s[k] === true ? '1' : s[k] === false ? '0' : '?')).join('')
      if (failed.has(hash)) return null
      const wanted = dependencies(s, goals)
      // Optimistic reachability removes dead ends before enumerating independent orders.
      const possible = new Set<K>(keys.filter((k) => value(s, k) === true))
      let size
      do {
        size = possible.size
        for (const k of wanted) {
          const r = rules[k]
          if (
            r.oneOf
              ? r.oneOf.some((x) => possible.has(x))
              : !blocked.has(k) &&
                s[k] === false &&
                (r.before ?? []).every((x) => value(s, x) === false) &&
                parents(s, k).every((x) => possible.has(x))
          )
            possible.add(k)
        }
      } while (possible.size !== size)
      if (goals.some((k) => !possible.has(k))) return null
      // Only defer closures of mandatory steps. An unused alternative can expire.
      const required = new Set<K>()
      function requireStep(k: K) {
        if (required.has(k) || !wanted.has(k)) return
        required.add(k)
        if (!rules[k].oneOf) parents(s, k).forEach(requireStep)
      }
      goals.forEach(requireStep)
      const closes = new Set([...required].flatMap((k) => rules[k].before ?? []))
      const urgent = (k: K) =>
        goals.includes(k) && rules[k].before?.some((x) => wanted.has(x) && gate(s, x) === true)
      const rank = (k: K) =>
        (closes.has(k) ? 1000 : urgent(k) ? -1000 : rules[k].defer ? 2000 : 0) +
        (prefer.includes(k) ? prefer.indexOf(k) : prefer.length)
      const next = [...wanted]
        .filter((k) => !blocked.has(k) && gate(s, k) === true)
        .sort((a, b) => rank(a) - rank(b))
      for (const k of next) {
        const rest = path(apply(s, k))
        if (rest) return [k, ...rest]
      }
      failed.add(hash)
      return null
    }
    const found = path(initial)
    if (!found) return null
    let result: K[] = found
    // A partially explored OR branch may have contributed unnecessary actions.
    for (let i = result.length - 1; i >= 0; i--) {
      const candidate = result.filter((_, j) => j !== i)
      let s = initial
      let valid = true
      for (const k of candidate) {
        if (gate(s, k) !== true) {
          valid = false
          break
        }
        s = apply(s, k)
      }
      if (valid && goals.every((k) => value(s, k) === true)) result = candidate
    }
    return result
  }
  // Only a confirmed closed window proves a loss. An OR result is lost when every path is closed.
  function lossCauses(s: Snapshot<K>, k: K, seen = new Set<K>()): K[] {
    if (value(s, k) !== false || seen.has(k)) return []
    const r = rules[k],
      visited = new Set([...seen, k])
    const direct = r.before?.filter((x) => value(s, x) === true) ?? []
    const branches = parents(s, k).map((x) => lossCauses(s, x, visited))
    if (r.oneOf && branches.some((path) => !path.length)) return []
    return [...new Set([...direct, ...branches.flat()])]
  }
  function analyze(s: Snapshot<K>, blocked: ReadonlySet<K> = new Set(), prefer: readonly K[] = []) {
    const plan = (goals: readonly K[]) => solve(s, goals, blocked, prefer)
    const cache = new Map<K, Status>()
    function status(k: K): Status {
      if (cache.has(k)) return cache.get(k)!
      const result =
        value(s, k) === true
          ? 'done'
          : (rules[k].oneOf ?? [k]).some((x) => !blocked.has(x) && gate(s, x) === true)
            ? 'ready'
            : lossCauses(s, k).length
              ? 'lost'
              : plan([k])
                ? 'later'
                : blocked.size && solve(s, [k])
                  ? 'restricted'
                  : 'unknown'
      cache.set(k, result)
      return result
    }
    const available = keys.filter((k) => !blocked.has(k) && gate(s, k) === true)
    function impact(k: K, goals: readonly K[]) {
      const after = apply(s, k)
      const unlocks = keys.filter(
        (x) => !blocked.has(x) && gate(after, x) === true && gate(s, x) !== true,
      )
      const achieves = keys.filter((x) => x !== k && value(after, x) === true && value(s, x) !== true)
      const pauses = keys.filter(
        (x) =>
          gate(s, x) === true &&
          rules[x].pause &&
          gate(after, x) === false &&
          !blocked.has(x) &&
          x !== k,
      )
      const closes = goals.filter((g) => !lossCauses(s, g).length && lossCauses(after, g).length)
      return { after, unlocks, closes, achieves, pauses }
    }
    return {
      plan,
      status,
      available,
      impact,
      dependencies: (goals: readonly K[]) => dependencies(s, goals),
    }
  }
  return { keys, value, parents, gate, apply, analyze, solve, lossCauses }
}
