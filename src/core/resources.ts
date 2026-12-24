// A transaction either posts all deltas or returns the unchanged account.
export type Ledger = { balances: Readonly<Record<string, number>>; claimed: ReadonlySet<string> }
export function post(account: Ledger, changes: Record<string, number>, once?: string) {
  if (once && account.claimed.has(once)) return { ok: false, account, reason: 'duplicate' } as const
  const balances = { ...account.balances }
  for (const [key, change] of Object.entries(changes)) {
    const next = (Object.hasOwn(balances, key) ? balances[key] : 0) + change
    if (!Number.isSafeInteger(change) || !Number.isSafeInteger(next) || next < 0)
      return { ok: false, account, reason: 'balance', key } as const
    balances[key] = next
  }
  const claimed = once ? new Set([...account.claimed, once]) : account.claimed
  return { ok: true, account: { balances, claimed } } as const
}
