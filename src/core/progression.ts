import { all, any, not, type Fact } from './rules.ts'

// Permanent milestones only. "oneOf" is an automatic result, never an extra click.
export type Rule<K extends string> = {
  defer?: boolean
  terminal?: boolean
  via?: readonly K[]
  count?: { of: readonly K[]; min: number }
  needs?: readonly K[]
  oneOf?: readonly K[]
  before?: readonly K[]
  pause?: { from: K; until: K }
}
export type Snapshot<K extends string> = Readonly<Record<K, Fact>>
export type Status = 'done' | 'ready' | 'later' | 'restricted' | 'lost' | 'unknown'
export function createEngine<K extends string>(rules: Record<K, Rule<K>>) {
  const keys = Object.keys(rules) as K[]
  const ends = keys.filter((k) => rules[k].terminal)
  // Automatic facts must bottom out in actions. Action choices themselves
  // may legitimately form cycles with an independent way in.
  const validated = new Set<K>()
  function validate(k: K, path: Set<K>) {
    if (validated.has(k)) return
    const r = rules[k]
    if (!r || path.has(k)) throw Error('Invalid automatic fact: ' + k)
    const refs = [
      ...(r.needs ?? []),
      ...(r.via ?? []),
      ...(r.before ?? []),
      ...(r.oneOf ?? []),
      ...(r.pause ? [r.pause.from, r.pause.until] : []),
    ]
    if (
      refs.some((x) => x === k || !Object.hasOwn(rules, x)) ||
      r.via?.length === 0 ||
      (r.oneOf && (!r.oneOf.length || r.needs || r.via || r.before || r.pause || r.terminal))
    )
      throw Error('Invalid progress rule: ' + k)
    for (const x of r.oneOf ?? []) validate(x, new Set([...path, k]))
    validated.add(k)
  }
  for (const k of keys) {
    validate(k, new Set())
    const c = rules[k].count
    if (
      c &&
      (!Number.isInteger(c.min) ||
        c.min < 1 ||
        c.min > c.of.length ||
        new Set(c.of).size !== c.of.length ||
        c.of.some((x) => !keys.includes(x) || x === k) ||
        rules[k].oneOf)
    )
      throw Error('Invalid count rule: ' + k)
  }
  function count(s: Snapshot<K>, k: K) {
    const c = rules[k].count
    if (!c) return null
    const have = c.of.filter((x) => value(s, x) === true)
    const unknown = c.of.filter((x) => value(s, x) == null)
    const met: Fact = have.length >= c.min ? true : have.length + unknown.length >= c.min ? null : false
    return { ...c, have, unknown, met }
  }
  const closures = new Set(keys.flatMap((k) => rules[k].before ?? []))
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
  function entrances(s: Snapshot<K>, k: K) {
    const via = rules[k].via
    return via ? any(...via.map((x) => value(s, x))) : true
  }
  function candidates(s: Snapshot<K>, k: K) {
    const c = count(s, k)
    return [
      ...(entrances(s, k) === true ? [] : (rules[k].via ?? [])),
      ...parents(s, k),
      ...(c && !c.met ? c.of : []),
    ]
  }
  function gate(s: Snapshot<K>, k: K): Fact {
    const r = rules[k]
    if (r.oneOf) return false
    return all(
      not(value(s, k)),
      ...ends.map((x) => not(value(s, x))),
      entrances(s, k),
      rules[k].count ? count(s, k)!.met : true,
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
      candidates(s, k).forEach(visit)
    }
    goals.forEach(visit)
    return wanted
  }
  // Work backwards to prune irrelevant actions, forwards to verify each hypothetical step.
  // Memoize complete states, including alternate routes to the same area.
  // Many designs differ only in equipment. Cache decisions by the full planning
  // state and return copies so callers may edit a proposed sequence independently.
  const memo = new Map<string, K[] | null>()
  function solve(
    initial: Snapshot<K>,
    goals: readonly K[],
    blocked: ReadonlySet<K> = new Set(),
    prefer: readonly K[] = [],
  ) {
    const id = JSON.stringify([keys.map((k) => initial[k]), goals, [...blocked], prefer])
    if (!memo.has(id)) {
      if (memo.size >= 384) memo.delete(memo.keys().next().value!)
      memo.set(id, search(initial, goals, blocked, prefer))
    }
    return memo.get(id)?.slice() ?? null
  }
  function search(
    initial: Snapshot<K>,
    goals: readonly K[],
    blocked: ReadonlySet<K> = new Set(),
    prefer: readonly K[] = [],
  ) {
    const terminal = [...new Set(goals.filter((g) => rules[g].terminal))]
    // A terminal transition must be last. If another goal explicitly activates
    // its lock we must also schedule the release, even if the lock is not active yet.
    const unlocks = terminal.flatMap((g) => {
      const p = rules[g].pause
      return p && goals.includes(p.from) ? [p.until] : []
    })
    if (unlocks.length) goals = [...new Set([...goals, ...unlocks])]
    if (terminal.length > 1) return null
    const failed = new Set<string>()
    const goalsSet = new Set(goals)
    function path(s: Snapshot<K>): K[] | null {
      if (goals.every((k) => value(s, k) === true)) return []
      if (ends.some((x) => s[x] === true)) return null
      const hash = keys.map((k) => (s[k] === true ? '1' : s[k] === false ? '0' : '?')).join('')
      if (failed.has(hash)) return null
      const wanted = dependencies(s, goals)
      // Only strict AND ancestors are mandatory. A via/count/oneOf
      // alternative must never prevent a valid sibling from being explored.
      const required = new Set<K>()
      function requireStep(k: K) {
        if (required.has(k) || !wanted.has(k)) return
        required.add(k)
        if (!rules[k].oneOf) parents(s, k).forEach(requireStep)
      }
      goals.forEach(requireStep)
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
                // A one-way deadline may still be met by doing k first.
                // A two-way exclusion against a mandatory step cannot.
                (r.before ?? []).every((x) =>
                  value(s, x) === false && !(required.has(x) && rules[x].before?.includes(k)),
                ) &&
                (!r.via || r.via.some((x) => possible.has(x))) &&
                (!r.count || r.count.of.filter((x) => possible.has(x)).length >= r.count.min) &&
                parents(s, k).every((x) => possible.has(x))
          )
            possible.add(k)
        }
      } while (possible.size !== size)
      if (goals.some((k) => !possible.has(k))) return null
      // A mandatory predecessor cannot simultaneously be a deadline.
      // Check only strict AND ancestors. A reachable alternative is enough
      // for count/via clauses, even when one possible witness has expired.
      function dependsOn(k: K, target: K, seen = new Set<K>()): boolean {
        if (k === target) return true
        if (seen.has(k) || !wanted.has(k)) return false
        seen.add(k)
        return !!rules[k].needs?.some((x) => dependsOn(x, target, seen))
      }
      for (const g of required) {
        if (
          rules[g].before?.some(
            (b) =>
              required.has(b) && (rules[g].terminal || rules[b].before?.includes(g) || dependsOn(g, b)),
          )
        )
          return null
      }
      // Prefer prerequisites of a requested alternative over unrelated
      // threshold candidates. This affects ordering only, never legality.
      const favored = new Set(required)
      for (const g of required) for (const x of rules[g].via ?? []) favored.add(x)
      // When planned actions can fill a threshold, try them before spending
      // another encounter. A candidate may itself need this gate (e.g. a
      // late alternative entrance), so never ban the other witnesses.
      const alternatives = new Set<K>()
      const pendingCounts = new Set<K>()
      for (const g of required) {
        const c = rules[g].count
        if (!c || !c.of.some((k) => required.has(k))) continue
        pendingCounts.add(g)
        for (const k of c.of) if (!required.has(k)) alternatives.add(k)
      }
      const closes = new Set([...required].flatMap((k) => rules[k].before ?? []))
      const urgent = (k: K) =>
        goalsSet.has(k) && rules[k].before?.some((x) => wanted.has(x) && gate(s, x) === true)
      const rank = (k: K) =>
        (rules[k].terminal ? 100000 : 0) +
        (alternatives.has(k) ? 4000 : 0) +
        (pendingCounts.has(k) ? 3000 : 0) +
        (closes.has(k)
          ? 1000
          : urgent(k)
            ? -1000
            : rules[k].defer
              ? favored.has(k)
                ? 1500
                : 2000
              : 0) +
        (prefer.includes(k) ? prefer.indexOf(k) : prefer.length)
      const next = [...wanted]
        .filter(
          (k) =>
            !blocked.has(k) &&
            gate(s, k) === true &&
            (!rules[k].terminal || goals.every((g) => g === k || value(s, g) === true)),
        )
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
  // A large threshold graph revisits the same predecessors many times. A
  // result cut short by a back edge depends on its caller, so never cache it.
  const losses = new WeakMap<Snapshot<K>, Map<K, K[]>>()
  function lossCauses(s: Snapshot<K>, goal: K): K[] {
    let cache = losses.get(s)
    if (!cache) losses.set(s, (cache = new Map()))
    const active = new Set<K>()
    let cycles = 0
    function visit(k: K): K[] {
      if (value(s, k) !== false) return []
      if (active.has(k)) {
        cycles++
        return []
      }
      const known = cache!.get(k)
      if (known) return known
      const n = cycles
      active.add(k)
      const result = explain(k)
      active.delete(k)
      if (n === cycles || k === goal) cache!.set(k, result)
      return result
    }
    function explain(k: K): K[] {
      const r = rules[k]
      const direct = [...(r.before ?? []), ...ends].filter((x) => value(s, x) === true)
      if (direct.length) return direct
      if (r.via) {
        const lost = r.via.map(visit)
        if (lost.every((a) => a.length)) return [...new Set(lost.flat())]
      }
      if (r.count) {
        const lost = r.count.of.map(visit).filter((a) => a.length)
        if (r.count.of.length - lost.length < r.count.min) return [...new Set(lost.flat())]
      }
      const branches = parents(s, k).map(visit)
      if (r.oneOf && branches.some((path) => !path.length)) return []
      return [...new Set([...direct, ...branches.flat()])]
    }
    return visit(goal).slice()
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
  return {
    keys,
    closures,
    value,
    parents,
    entrances,
    candidates,
    dependencies,
    count,
    gate,
    apply,
    analyze,
    solve,
    lossCauses,
  }
}
