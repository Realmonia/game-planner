export type RegressionSetup = {
  intelligence: number
  temporaryIntelligence: number
  fp: number
  seal: boolean
  memorized: boolean
}

// Use only the equipment and buffs active at the statue. No change to the
// player's permanent stats, combat loadouts, or other visits is implied.
export function checkRegression(setup: RegressionSetup) {
  const { intelligence: base, temporaryIntelligence: bonus, fp, seal, memorized } = setup
  const missing: string[] = []
  const valid =
    Number.isInteger(base) &&
    base > 0 &&
    base <= 99 &&
    Number.isSafeInteger(bonus) &&
    bonus >= 0 &&
    bonus <= 99
  const intelligence = valid ? Math.min(99, base + bonus) : 0
  if (!valid) missing.push('核对基础智力和临时加成')
  else if (intelligence < 37) missing.push('智力还差 ' + (37 - intelligence) + ' 点')
  if (!Number.isSafeInteger(fp) || fp < 55) missing.push('施法时至少保留 55 FP')
  if (seal !== true) missing.push('手持可用的圣印记')
  if (memorized !== true) missing.push('记忆回归性原理（占 1 格）')
  return { ready: missing.length === 0, missing, intelligence }
}
