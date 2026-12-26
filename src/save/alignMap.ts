export type Pixels = { width: number; height: number; data: Uint8ClampedArray }
type Point = { x: number; y: number }
type Landmark = Point & { patch: Float32Array }
type Pairs = { map: Landmark; screen: Landmark; similarity: number }
type Transform = { scale: number; left: number; top: number }
type Alignment = Transform & { score: number }

function valid({ width, height, data }: Pixels) {
  return (
    Number.isInteger(width) &&
    Number.isInteger(height) &&
    width >= 64 &&
    height >= 64 &&
    width * height <= 16777216 &&
    data.length === width * height * 4
  )
}

// 建立亮度积分图，使各种缩放比例的区域平均亮度都只需四次数组访问。
// 透明像素以负数标记，低于后续任何一块有效像素的亮度和。
function integral(image: Pixels) {
  const { width, height, data } = image
  const stride = width + 1
  const sums = new Float64Array(stride * (height + 1))
  for (let y = 0; y < height; y++) {
    let row = 0
    for (let x = 0; x < width; x++) {
      const i = 4 * (y * width + x)
      row += data[i + 3] < 200 ? -1e7 : data[i] + 2 * data[i + 1] + data[i + 2]
      sums[(y + 1) * stride + x + 1] = sums[y * stride + x + 1] + row
    }
  }
  return sums
}

// 找出同时在横、纵方向上和周围有明显亮度差的点。每小格只留最突出的一点。
function features(
  image: Pixels,
  sums: Float64Array,
  step: number,
  cell: number,
  add: (mark: Landmark) => void,
) {
  const w = Math.floor(image.width / step),
    h = Math.floor(image.height / step)
  if (w < 24 || h < 24) return
  const gray = new Float32Array(w * h)
  const stride = image.width + 1
  for (let y = 0; y < h; y++) {
    const top = Math.round(y * step),
      bottom = Math.round((y + 1) * step)
    const a = top * stride,
      b = bottom * stride
    for (let x = 0; x < w; x++) {
      const left = Math.round(x * step),
        right = Math.round((x + 1) * step)
      gray[y * w + x] =
        (sums[b + right] - sums[b + left] - sums[a + right] + sums[a + left]) /
        (4 * (bottom - top) * (right - left))
    }
  }
  const blur = new Float32Array(w * h)
  for (let i = w + 1; i < gray.length - w - 1; i++) {
    blur[i] =
      (gray[i - 1] +
        gray[i] +
        gray[i + 1] +
        gray[i - w - 1] +
        gray[i - w] +
        gray[i - w + 1] +
        gray[i + w - 1] +
        gray[i + w] +
        gray[i + w + 1]) /
      9
  }
  for (let top = 11; top < h - 11; top += cell)
    for (let left = 11; left < w - 11; left += cell) {
      let best = 12,
        index = -1
      for (let y = top; y < Math.min(h - 11, top + cell); y++) {
        const end = y * w + Math.min(w - 11, left + cell)
        for (let i = y * w + left; i < end; i++) {
          const dx = 2 * blur[i] - blur[i - 3] - blur[i + 3]
          const dy = 2 * blur[i] - blur[i - 3 * w] - blur[i + 3 * w]
          const strength = dx * dy
          if (strength > best * best) {
            best = Math.sqrt(strength)
            index = i
          }
        }
      }
      if (index < 0) continue
      // 亮度减均值后归一化，适应不同显示器的亮度和对比度。
      const patch = new Float32Array(49)
      let sum = 0,
        sum2 = 0,
        count = 0
      for (let row = -9; row <= 9; row += 3)
        for (let col = -9; col <= 9; col += 3) {
          const value = blur[index + row * w + col]
          if (value < 0) continue
          patch[count++] = value
          sum += value
          sum2 += value * value
        }
      const norm = Math.sqrt(sum2 - (sum * sum) / 49)
      if (count !== 49 || norm < 28) continue
      for (let i = 0; i < 49; i++) patch[i] = (patch[i] - sum / 49) / norm
      add({ x: ((index % w) + 0.5) * step, y: (Math.floor(index / w) + 0.5) * step, patch })
    }
}

// 先按若干对采样点的明暗关系缩小候选范围，再用完整的局部图像计算相似度。
function keys(patch: Float32Array) {
  let a = 0,
    b = 0,
    c = 0
  for (let i = 0; i < 11; i++) {
    a = a * 2 + Number(patch[(i * 13 + 4) % 49] > patch[(i * 13 + 28) % 49])
    b = b * 2 + Number(patch[(i * 19 + 7) % 49] > patch[(i * 19 + 23) % 49])
    c = c * 2 + Number(patch[(i * 11 + 1) % 49] > patch[(i * 11 + 13) % 49])
  }
  return [a, 2048 + b, 4096 + c]
}
type Index = Landmark[][]
const indices = new WeakMap<Pixels, Map<number, Index>>()
function indexFor(image: Pixels, step: number) {
  let levels = indices.get(image)
  if (!levels) {
    levels = new Map()
    indices.set(image, levels)
  }
  const existing = levels.get(step)
  if (existing) return existing
  const index: Index = []
  features(image, integral(image), step, 10, (p) => {
    for (const key of keys(p.patch)) (index[key] ??= []).push(p)
  })
  levels.set(step, index)
  return index
}

function match(index: Index, screen: Landmark, matches: Pairs[]) {
  let best: Landmark | undefined,
    score = 0.77,
    second = 0,
    alternate: Landmark | undefined
  for (const key of keys(screen.patch)) {
    const candidates = index[key]
    if (!candidates || candidates.length > 90) continue
    for (const map of candidates) {
      if (map === best) continue
      let dot = 0
      for (let i = 0; i < 49; i++) dot += screen.patch[i] * map.patch[i]
      if (dot > score) {
        second = score
        alternate = best
        score = dot
        best = map
      } else if (dot > second) {
        second = dot
        alternate = map
      }
    }
  }
  if (best) matches.push({ map: best, screen, similarity: score })
  if (alternate && score - second <= 0.015) matches.push({ map: alternate, screen, similarity: second })
}

function fit(pairs: Pairs[]): Transform {
  let sumX = 0,
    sumY = 0,
    x = 0,
    y = 0,
    product = 0,
    length = 0
  for (const { screen, map } of pairs) {
    sumX += map.x
    sumY += map.y
    x += screen.x
    y += screen.y
    product += screen.x * map.x + screen.y * map.y
    length += map.x ** 2 + map.y ** 2
  }
  const n = pairs.length
  const scale = (n * product - x * sumX - y * sumY) / (n * length - sumX ** 2 - sumY ** 2)
  return { scale, left: (x - scale * sumX) / n, top: (y - scale * sumY) / n }
}

function agrees({ screen, map }: Pairs, { scale, left, top }: Transform, limit: number) {
  return (screen.x - left - map.x * scale) ** 2 + (screen.y - top - map.y * scale) ** 2 < limit * limit
}

// 北朝上，只有平移和等比缩放。用相距较远的两点提出变换，再由其他点独立表决。
function estimate(matches: Pairs[], expected: number, step: number, frame: Pixels) {
  if (matches.length < 6) return
  matches.sort((a, b) => b.similarity - a.similarity)
  let best: Pairs[] = []
  const minLength = (Math.min(frame.width, frame.height) * 0.32) ** 2
  const pairs = matches.slice(0, 350)
  for (let i = 0; i < Math.min(35, pairs.length); i++) {
    const p = pairs[i]
    for (let j = i + 1; j < pairs.length; j++) {
      const q = pairs[j]
      const dx = q.screen.x - p.screen.x,
        dy = q.screen.y - p.screen.y
      if (dx * dx + dy * dy < minLength) continue
      const u = q.map.x - p.map.x,
        v = q.map.y - p.map.y
      const scale = (dx * u + dy * v) / (u * u + v * v)
      if (!(scale > expected * 0.78 && scale < expected * 1.27)) continue
      const model = { scale, left: p.screen.x - p.map.x * scale, top: p.screen.y - p.map.y * scale }
      if (!agrees(q, model, step * 3)) continue
      const support = pairs.filter((pair) => agrees(pair, model, step * 3))
      if (support.length > best.length) best = support
      if (best.length >= Math.max(12, pairs.length * 0.65)) break
    }
    if (best.length >= Math.max(12, pairs.length * 0.65)) break
  }
  if (best.length < 6) return
  const initial = fit(best)
  const good = matches.filter((pair) => agrees(pair, initial, step * 1.8))
  if (good.length < 6) return
  return fit(good)
}

function sample({ width, height, data }: Pixels, x: number, y: number) {
  const i = 4 * (Math.floor(y) * width + Math.floor(x))
  if (x < 0 || y < 0 || x >= width || y >= height || data[i + 3] < 200) return -1
  return data[i] + 2 * data[i + 1] + data[i + 2]
}

// 用未参与拟合的多块区域复核，拒绝只靠叠加图标、单一建筑或空白拼出的误配。
function verify(frame: Pixels, ref: Pixels, { scale, left, top }: Transform) {
  let total = 0,
    matched = 0,
    score = 0
  for (let row = 0; row < 6; row++)
    for (let col = 0; col < 9; col++) {
      let sx = 0,
        sy = 0,
        xx = 0,
        yy = 0,
        xy = 0,
        n = 0
      for (let v = 0; v < 9; v++)
        for (let u = 0; u < 9; u++) {
          const x = ((col + (u + 0.5) / 9) * frame.width) / 9
          const y = ((row + (v + 0.5) / 9) * frame.height) / 6
          const a = sample(frame, x, y),
            b = sample(ref, (x - left) / scale, (y - top) / scale)
          if (a < 0 || b < 0) continue
          sx += a
          sy += b
          xx += a * a
          yy += b * b
          xy += a * b
          n++
        }
      if (n < 42 || n * yy - sy * sy < (16 * n) ** 2) continue
      total++
      const similarity = (n * xy - sx * sy) / Math.sqrt((n * xx - sx * sx) * (n * yy - sy * sy))
      if (similarity > 0.48) {
        matched++
        score += similarity
      }
    }
  return matched >= 9 && matched >= total * 0.37 ? score / matched : 0
}

// 返回画面坐标 = 底图坐标 × scale + (left, top)。缓存只用于不可变的底图，不保存画面。
export function alignMap(frame: Pixels, reference: Pixels): Alignment | undefined {
  if (!valid(frame) || !valid(reference)) return
  const base = Math.max(1, Math.round(Math.max(reference.width, reference.height) / 1400))
  const sums = integral(frame)
  for (let level = 0; level <= 12; level++) {
    const step = 2 ** (level / 3)
    const points: Landmark[] = []
    features(frame, sums, step, Math.max(4, Math.round(16 / step ** 0.7)), (p) => points.push(p))
    if (points.length < 6) continue
    for (const stride of level <= 4 ? [base, base * 4] : [base]) {
      const index = indexFor(reference, stride)
      const matches: Pairs[] = []
      for (const p of points) match(index, p, matches)
      const model = estimate(matches, step / stride, step, frame)
      if (!model) continue
      const score = verify(frame, reference, model)
      if (!score) continue
      // 候选组中若还有另一片地形能独立解释同一画面，就不采用任一位置。
      const others = matches.filter((pair) => !agrees(pair, model, step * 4))
      const alternate = estimate(others, step / stride, step, frame)
      if (alternate && verify(frame, reference, alternate) >= score * 0.9) return
      return { ...model, score }
    }
  }
}
