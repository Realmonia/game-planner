import { spawnSync } from 'node:child_process'

const mobile = process.argv.includes('--with-mobile')
const workspace = process.argv.includes('--workspace')
const checks = [
  ...(workspace ? [] : [['tests/observe-browser.mjs'], ['tests/browser.mjs']]),
  ['prototypes/p39/fusion/check.mjs', '--production'],
  ['tests/workspace-browser.mjs'],
  ['tests/journey-browser.mjs'],
  ['tests/equipment-browser.mjs'],
  ['tests/trial-browser.mjs'],
  ['tests/encounters-browser.mjs'],
]
console.log(mobile ? 'Release UI checks · desktop + narrow layouts and touch' : 'Desktop Web UI checks')
for (const args of checks) {
  const result = spawnSync(process.execPath, mobile ? [...args, '--with-mobile'] : args, {
    stdio: 'inherit',
  })
  if (result.error) throw result.error
  if (result.status !== 0) process.exit(result.status ?? 1)
}
