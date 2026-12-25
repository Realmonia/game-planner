// Desktop is the default for individual probes and CI. The expanded matrix
// preserves the original execution order, including the final viewport.
export const withMobile = process.argv.includes('--with-mobile')
const matrix = {
  progress: [1024, 768, 390, 320],
  fresh: [320, 390, 880, 881, 1024, 1366],
  graph: [1366, 360, 320],
  workspace: [1366, 360, 320],
  journey: [1366, 900, 768, 390, 360, 320],
  equipment: [1366, 390, 320],
  trial: [1366, 390, 320],
}
export function viewports(key) {
  const widths = matrix[key]
  return withMobile ? widths : widths.filter((width) => width >= 1024)
}
