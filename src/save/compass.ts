type Frame = { width: number; height: number; data: Uint8ClampedArray }
type Gray = (x: number, y: number) => number
type Stroke = [number, number, number, number]
type Hit = { x: number; letter: number; score: number }

// 960 × 540 画面中的罗盘。相邻正方向相隔约 102 像素，见 docs/compass.md。
const center = 479.5
const spacing = 102
const directions = ['北', '东北', '东', '东南', '南', '西南', '西', '西北']

function hasCompass(gray: Gray) {
  // 即使背景明暗反转，中间的菱形也应比自身的细边框亮。
  let middle = 0
  let edge = 0
  for (let y = 64; y <= 70; y++) {
    for (let x = 476; x <= 483; x++) {
      const radius = Math.abs(x - center) + Math.abs(y - 67)
      if (radius <= 1.5) middle += gray(x, y)
      if (radius === 3.5) edge += gray(x, y)
    }
  }
  if (!(middle / 8 - edge / 16 >= 20)) return false
  let horizontal = 0
  for (let y = 66; y <= 68; y++) {
    horizontal += gray(479, y) + gray(480, y) - gray(476, y) - gray(483, y)
  }
  if (!(horizontal / 6 >= 20)) return false

  // 分段检查横线，允许两端背景亮度不同，避免把菜单里的字母当作罗盘。
  let segments = 0
  for (const start of [400, 424, 448, 488, 512, 536]) {
    let contrast = 0
    for (let x = start; x < start + 24; x++) {
      contrast += (gray(x, 66) + gray(x, 67) + gray(x, 68)) / 3
      contrast -= (gray(x, 63) + gray(x, 64) + gray(x, 70) + gray(x, 71)) / 4
    }
    if (Math.abs(contrast) / 24 >= 8) segments++
  }
  return segments >= 4
}

// 用线段描述 N、E、S、W 的笔画。每条线段依次给出两个端点，横坐标相对字母中心。
const letters: Stroke[][] = [
  [
    [-2, 53.5, -2, 60.3],
    [2.2, 53.3, 2.2, 60.6],
    [-2, 55, 2, 59.5],
  ],
  [
    [-1.8, 52.4, -1.8, 60.2],
    [-2.1, 52.5, 1.9, 52.5],
    [-1.8, 56.4, 0.9, 56.4],
    [-1.8, 60.2, 2.1, 60.2],
  ],
  [
    [1.8, 52.4, -1.8, 56.1],
    [-1.8, 56.1, 1.8, 57.3],
    [1.8, 57.3, -1.9, 61],
  ],
  [
    [-2.35, 53.5, -2.35, 60.3],
    [2.45, 53.6, 2.45, 60.4],
    [-2.35, 60.3, 0, 58],
    [0, 58, 2.45, 60.4],
  ],
]

// 缩放后笔画可能跨像素。先计算几种对齐方式，减去均值再比较形状。
function template(strokes: Stroke[], dx: number, dy: number) {
  const pixels = []
  for (let y = 51; y <= 62; y++) {
    for (let x = -4; x <= 4; x++) {
      let distanceSquared = Infinity
      for (const [a, b, c, d] of strokes) {
        const u = c - a
        const v = d - b
        const px = x - dx - a
        const py = y - dy - b
        const t = Math.min(1, Math.max(0, (px * u + py * v) / (u * u + v * v)))
        distanceSquared = Math.min(distanceSquared, (px - u * t) ** 2 + (py - v * t) ** 2)
      }
      pixels.push(Math.exp(-distanceSquared / 0.9))
    }
  }
  const mean = pixels.reduce((sum, p) => sum + p, 0) / pixels.length
  const norm = Math.sqrt(pixels.reduce((sum, p) => sum + (p - mean) ** 2, 0))
  return pixels.map((p) => (p - mean) / norm)
}

const templates = letters.flatMap((strokes, letter) =>
  [0, 0.5].flatMap((dx) =>
    [0, -0.6, 0.6].map((dy) => ({ letter, dx, pixels: template(strokes, dx, dy) })),
  ),
)

function readLetters(gray: Gray) {
  const hits: Hit[] = []
  const patch = new Float32Array(9 * 12)
  for (let x = 390; x < 570; x++) {
    let sum = 0
    let squares = 0
    let i = 0
    for (let y = 51; y <= 62; y++) {
      for (let column = x - 4; column <= x + 4; column++) {
        const p = gray(column, y)
        patch[i++] = p
        sum += p
        squares += p * p
      }
    }
    const norm = Math.sqrt(Math.max(0, squares - (sum * sum) / patch.length))
    if (norm < 100) continue
    for (const { letter, dx, pixels } of templates) {
      let dot = 0
      for (let j = 0; j < patch.length; j++) dot += patch[j] * pixels[j]
      // 暗背景上的浅色字与亮背景上的深色字都可读取。
      const score = Math.abs(dot) / norm
      if (score >= 0.6) hits.push({ x: x + dx, letter, score })
    }
  }
  return hits.sort((a, b) => b.score - a.score)
}

export function compassDirection(frame: Frame): string | undefined {
  const { width, height, data } = frame
  if (width !== 960 || height !== 540 || data.length !== width * height * 4) return
  const gray: Gray = (x, y) => {
    const i = (y * width + x) * 4
    if (data[i + 3] !== 255) return NaN
    return (data[i] + data[i + 1] + data[i + 2]) / 3
  }
  if (!hasCompass(gray)) return
  const hits = readLetters(gray)
  const best = hits[0]
  if (!best || best.score < 0.78) return
  const other = hits.find((h) => Math.abs(h.x - best.x) >= 5)
  const ambiguous = hits.some(
    (h) => h.letter !== best.letter && Math.abs(h.x - best.x) < 5 && best.score - h.score < 0.05,
  )

  let offset = center - best.x
  if (other && other.score >= 0.65) {
    // 两个方位字母必须相邻，且依照 N → E → S → W → N 排列。
    const side = Math.sign(other.x - best.x)
    if ((best.letter + side + 4) % 4 !== other.letter || Math.abs(other.x - best.x - side * spacing) > 2)
      return
    if (hits.some((h) => h.score >= 0.7 && Math.abs(h.x - best.x) >= 5 && Math.abs(h.x - other.x) >= 5))
      return
    offset = (offset + center - other.x + side * spacing) / 2
  } else if (ambiguous || Math.abs(offset) > 21) return

  // 每个方位占 51 像素，靠近两方位的分界时不输出。
  const steps = Math.round(offset / (spacing / 2))
  if (Math.abs(offset - (steps * spacing) / 2) > 21) return
  return directions[(2 * best.letter + steps + 8) % 8]
}
