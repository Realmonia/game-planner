type Frame = { width: number; height: number; data: Uint8ClampedArray }

// 按地图画面缩到 540 像素高时的大小取样。人物的金色竖菱形保持直立，外圈的长针随朝向旋转。
// 白色十字是地图游标，它的位置不作为角色位置的依据。取样依据见 docs/player-icon.md。
const directions = Array.from({ length: 60 }, (_, i) => {
  const angle = (i * Math.PI) / 30
  return { dx: Math.cos(angle), dy: Math.sin(angle) }
})

export function playerIcon({ width, height, data }: Frame): { x: number; y: number } | undefined {
  if (
    !Number.isSafeInteger(width) ||
    !Number.isSafeInteger(height) ||
    data.length !== width * height * 4
  )
    return
  const scale = Math.min(width / 960, height / 540)
  if (scale < 0.75) return
  const margin = Math.ceil(19 * scale)
  let best: { x: number; y: number } | undefined
  let bestScore = 0

  // 只取明亮且偏金黄的像素，金色边缘因缩放抗锯齿而变暗时逐渐降低权重。
  function gold(i: number) {
    if (data[i + 3] < 240) return 0
    const r = data[i],
      g = data[i + 1],
      b = data[i + 2]
    return Math.max(
      0,
      Math.min(
        1,
        (r - 152) / 76,
        (g - 125) / 66,
        (g - b - 21) / 48,
        (r - b - 38) / 62,
        (64 - r + g) / 18,
      ),
    )
  }
  function brightness(i: number) {
    return (data[i] + data[i + 1]) / 2
  }

  function score(x: number, y: number) {
    const at = (dx: number, dy: number) =>
      4 * (Math.floor(y + dy * scale) * width + Math.floor(x + dx * scale))
    const four = (dx: number, dy: number, measure = gold) =>
      (measure(at(dx, dy)) + measure(at(-dx, dy)) + measure(at(dx, -dy)) + measure(at(-dx, -dy))) / 4
    // 竖菱形比它四个斜角及两侧明显更亮。先排除底图、文字和赐福中间较细的火焰。
    const center = (four(0.5, 0.5) + four(1.5, 0.5) + four(0.5, 1.5)) / 3
    if (center < 0.81) return 0
    const vertical = four(0.5, 2.5) + four(0.5, 3.5)
    const tips = (four(2.5, 0.5) + vertical) / 3
    if (vertical < 0.78 || tips < 0.43) return 0
    const corners = (measure: typeof gold) =>
      (four(2.5, 2.5, measure) +
        four(3.5, 3.5, measure) +
        four(4.5, 0.5, measure) +
        four(3.5, 2.5, measure)) /
      4
    const shadow = corners(gold)
    if (shadow > 0.085) return 0
    const light =
      (four(0.5, 0.5, brightness) + four(1.5, 0.5, brightness) + four(0.5, 1.5, brightness)) / 3
    if (light - corners(brightness) < 72) return 0

    // 圆环会被长针、赐福或白色游标遮住一部分。沿各方向检查环上的亮边与伸出圆环的金色长针。
    let rim = 0
    let needle = 0
    for (const { dx, dy } of directions) {
      const ray = (radius: number) => brightness(at(radius * dx, radius * dy))
      const edge = Math.max(ray(6.7), ray(7.25), ray(7.8)) - (ray(5.5) + ray(9.1)) / 2
      rim += Math.min(1, Math.max(0, (edge - 8) / 55))
      let line = 0
      for (let r = 9; r <= 17; r++) {
        const a = dx * r,
          b = dy * r
        line += Math.max(
          gold(at(a, b)),
          gold(at(a + dy * 0.7, b - dx * 0.7)),
          gold(at(a - dy * 0.7, b + dx * 0.7)),
        )
      }
      needle = Math.max(needle, line)
    }
    if (rim / directions.length < 0.17 || needle < 1.7) return 0
    return center + tips - shadow + (rim / directions.length) * 0.2
  }

  for (let y = margin; y < height - margin; y++) {
    for (let x = margin; x < width - margin; x++) {
      const i = 4 * (y * width + x)
      if (data[i] < 195 || data[i + 1] < 165 || data[i + 1] - data[i + 2] < 40) continue
      const confidence = score(x, y)
      if (!confidence) continue
      // 同一图标可命中相邻数个像素。存在另一处候选时不猜测。
      if (best && Math.hypot(x - best.x, y - best.y) > 4 * scale) return
      if (confidence > bestScore) {
        bestScore = confidence
        best = { x, y }
      }
    }
  }
  return best
}
