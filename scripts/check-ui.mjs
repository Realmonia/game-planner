import { spawnSync } from 'node:child_process'

const mobile = process.argv.includes('--with-mobile')
const workspace = process.argv.includes('--workspace')
const checks = [
  ...(workspace ? [] : [['tests/observe-browser.mjs']]),
  ['tests/demo-browser.mjs'],
  ['tests/journey-browser.mjs'],
  ['tests/saving-browser.mjs'],
  ['tests/planner-browser.mjs'],
  ['tests/save-controls-browser.mjs'],
  ['tests/live-browser.mjs'],
  ['tests/save-progress-browser.mjs'],
  ['tests/collection-browser.mjs'],
  ['tests/world-map-browser.mjs'],
  ['tests/screen-browser.mjs'],
  ['tests/walkthrough-browser.mjs'],
  ['tests/equipment-browser.mjs'],
  ['tests/route-readiness-browser.mjs'],
  ['tests/trial-browser.mjs'],
  ['tests/encounters-browser.mjs'],
]
console.log(
  mobile ? 'Optional mobile checks · desktop + narrow layouts and touch' : 'Desktop Web UI checks',
)
for (const args of checks) {
  const result = spawnSync(process.execPath, mobile ? [...args, '--with-mobile'] : args, {
    stdio: 'inherit',
  })
  if (result.error) throw result.error
  if (result.status !== 0) process.exit(result.status ?? 1)
}
