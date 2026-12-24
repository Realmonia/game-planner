export type Fact = boolean | null
export function all(...facts: Fact[]): Fact {
  return facts.includes(false) ? false : facts.includes(null) ? null : true
}
export function any(...facts: Fact[]): Fact {
  return facts.includes(true) ? true : facts.includes(null) ? null : false
}
export function not(fact: Fact): Fact {
  return fact === null ? null : !fact
}
export type Action<S> = {
  requires: (state: Readonly<S>) => Fact
  apply: (state: Readonly<S>) => S
}
export function replay<S extends object, K extends string>(
  initial: S,
  rules: Record<K, Action<S>>,
  steps: K[],
) {
  let state = { ...initial }
  const history = []
  for (const id of steps) {
    const before = state
    const allowed = rules[id].requires(before)
    if (allowed) state = rules[id].apply(before)
    history.push({ id, before, allowed, after: state })
    if (allowed !== true) break
  }
  return { state, history }
}
