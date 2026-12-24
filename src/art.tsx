import { useEffect, useRef } from 'react'
import type { Art } from './games/elden-ring/world.ts'

// Original pen marks. The enclosing frame and the cartographic lines are separate layers.
const drawings: Record<Art, string> = {
  fort: 'M3 39h42M6 38V18h7v8h5V12h12v14h5v-8h7v20M5 18l4-11 5 11m20 0 5-11 4 11M17 12l7-10 7 10M18 18h12M12 32h6m12 0h5M20 39V29q4-7 8 0v10M9 21v8m30-8v8M24 14v2M13 28h5m12 0h5',
  spire:
    'M2 39h44M7 38V24l4-10 4 10v11m18 0V24l4-10 4 10v14M15 38V17l3-9 3 9v5m6 0v-5l3-9 3 9v21M20 16l4-15 4 15v9l-4-5-4 5zM13 37l11-14 11 14M21 38v-7l3-4 3 4v7M10 26v6m28-6v6',
  peak: 'M1 36l11-19 4 4 8-17 7 15 5-5 11 22H1zM16 21L8 36m23-17 9 17M19 15l3 2 3-4 4 4M27 35l-4-18-8 17m18-13 3-1 5 6M4 40h36M13 23l-1 6m15-6 6 11',
  fire: 'M1 36l11-11 6-10 5 3 5-3 8 12 11 9M7 38l10-8 5-9-3 10-6 7M28 19l1 8 8 8M9 41h30M24 14q-7-4-3-8m6 6q7-6 2-10M13 16l-4-3m25 2 6-5m-7 0 2-5M26 31l-2 6',
  bridge:
    'M1 36h7V19h4V9h6v10h12V9h6v10h4v17h7M11 35V25h26v10m-20 0q0-16 14 0M6 39h16m3 0h16M12 16h6m12 0h6M15 9V4l6 2-6 1M33 9V3l6 2-6 1M4 21h40',
  gate: 'M2 38h44M6 37V20l6-6 5 5M31 19l5-5 6 6v17M14 38V21q0-10 10-15 10 5 10 15v17M18 38V23q0-7 6-12 6 5 6 12v15M20 38v-9q4-9 8 0v9M24 6V1M9 25v6m30-6v6M3 22h10m22 0h10M12 14V7m24 0v7M24 16v4',
  shard:
    'M3 37l6-14 5 4 1-13 8 6 5-15 4 3-1 16 8-8-2 13 7 7M14 36l2-20 4 13 8-21-3 23 12-12M6 38h36M10 32l6 3m11 1 4-9m1 10 5-8M16 9l-3-4m-2 12-6-3m32-3 4-4',
  lake: 'M3 31h42M6 35h12m4 0h19M12 39h15m4 0h5M4 31l8-9 4 5 4-8 7 12M26 22V11l3-7 3 7v19m-7-17h8M19 19v-5l2-6 3 6v6m9 7 5-7 5 10M8 12q3-1 4 2 1-3 4-2M27 23h4',
  ruin: 'M1 38h45M5 34l5-8 2 3 4-5 4 8M12 26l2-10-1-4 10 1-2 3-2 11m-5-11 7 1m-3 2-2 6M29 31V10l-2-3h11l-2 3v16M28 11h9m-5 2v14M23 35l3-6 5 3 6-7 7 10M5 41h27M12 7l4-2 3 2m6 12-3 2',
  moon: 'M32 4a12 12 0 1 0 8 17A14 14 0 0 1 32 4M4 38h40M7 38V25l4-7 4 7v12m3 0V22l4-10 4 10v15m4 0V28h8v9M5 28h11m3-3h6M10 7v7m-3-4h6m26-2v6m-2-3h4M22 29v5',
  tree: 'M5 38q15-1 16-9l1-7-9-7 8 3-3-9 6 9 6-11-3 12 10-7-10 11q-2 12 15 15M11 39l10-4m14 4-9-4M24 22v11M16 22Q4 25 8 17q-5-6 4-7 1-6 7-5 6-7 12 0 7-2 7 5 8 1 3 9 1 6-9 5M11 20l-5 6m31-5 6 6M14 28l6-3m10 2 6 2M21 40h7',
}
export function Mark({ art }: { art: Art }) {
  return (
    <svg
      viewBox="0 0 48 44"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.35"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden
    >
      <path d={drawings[art]} />
    </svg>
  )
}
function random(seed: number) {
  return () => {
    seed = (seed * 16807) % 2147483647
    return seed / 2147483647
  }
}
// A deterministic, layered skyline. No remote map tiles or game textures.
export function Panorama({ tone = 'gold' }: { tone?: 'gold' | 'blue' | 'red' }) {
  const ref = useRef<HTMLCanvasElement>(null)
  useEffect(() => {
    const c = ref.current!.getContext('2d')!,
      r = random(392)
    const sky = c.createLinearGradient(0, 0, 0, 360)
    ;['#252f32', '#665337', '#d8a658', '#443822'].forEach((s, i) => sky.addColorStop(i / 3, s))
    c.fillStyle = sky
    c.fillRect(0, 0, 800, 360)
    const glow = c.createRadialGradient(570, 135, 15, 570, 135, 320)
    glow.addColorStop(0, '#fff7bf')
    glow.addColorStop(0.28, '#ffdf8ec9')
    glow.addColorStop(1, '#ffdc9100')
    c.fillStyle = glow
    c.fillRect(0, 0, 800, 360)
    for (let i = 0; i < 320; i++) {
      c.fillStyle = i % 3 ? '#ffe9a315' : '#302e2b12'
      c.beginPath()
      c.ellipse(r() * 800, r() * 220, r() * 140, 1 + r() * 6, -0.07, 0, Math.PI * 2)
      c.fill()
    }
    function ridge(y: number, color: string, a: number) {
      c.fillStyle = color
      c.beginPath()
      c.moveTo(0, 360)
      const phase = r() * 10
      for (let x = 0; x <= 804; x += 3)
        c.lineTo(
          x,
          y +
            a * (Math.sin(x / 80 + phase) + 0.5 * Math.cos(x / 29 + phase)) +
            6 * Math.sin(x / 10) +
            r() * 8,
        )
      c.lineTo(800, 360)
      c.fill()
    }
    ridge(170, '#70533288', 22)
    function spire(x: number, y: number, w: number, h: number) {
      c.fillStyle = '#51402b'
      c.fillRect(x - w / 2, y - h, w, h)
      c.beginPath()
      c.moveTo(x - w * 0.7, y - h)
      c.lineTo(x, y - h - w * 1.7)
      c.lineTo(x + w * 0.7, y - h)
      c.fill()
      c.fillStyle = '#ffe29d77'
      c.fillRect(x + w * 0.18, y - h, w * 0.32, h)
      for (let sy = y - h + 4; sy < y; sy += 11) c.fillRect(x - 2, sy, 1.5, 5)
    }
    for (let i = 0; i < 34; i++) spire(80 + r() * 250, 210, 4 + r() * 11, 10 + r() * 40)
    spire(252, 209, 16, 81)
    spire(275, 207, 13, 65)
    spire(229, 197, 11, 56)
    ridge(206, '#473c2c', 22)
    function branch(x: number, y: number, angle: number, len: number, d: number) {
      const ex = x + Math.cos(angle) * len,
        ey = y + Math.sin(angle) * len
      c.lineWidth = d * 0.36 * d
      c.strokeStyle = d > 4 ? '#654925' : '#96703c'
      c.beginPath()
      c.moveTo(x, y)
      c.lineTo(ex, ey)
      c.stroke()
      if (d > 0) {
        branch(ex, ey, angle + r() * 0.67 - 0.08, len * (0.62 + r() * 0.28), d - 1)
        branch(ex, ey, angle - r() * 0.65 + 0.09, len * (0.6 + r() * 0.31), d - 1)
      }
      if (d < 3)
        for (let i = 0; i < 14; i++) {
          c.fillStyle = ['#ffe09c', '#bf8429', '#ffd465', '#fcf2ac', '#e5a639'][Math.floor(r() * 5)]
          c.globalAlpha = 0.3 + r() * 0.6
          c.fillRect(ex + (r() - 0.5) * 38, ey + (r() - 0.5) * 21, 1 + r() * 6, 1 + r() * 3)
        }
      c.globalAlpha = 1
    }
    c.lineCap = 'round'
    branch(594, 246, -1.62, 69, 8)
    branch(589, 203, -2.24, 53, 7)
    branch(602, 191, -0.74, 55, 7)
    ridge(250, '#302e23', 35)
    for (let i = 0; i < 180; i++) {
      const x = r() * 800,
        y = 240 + 27 * Math.cos(x / 75),
        h = r() * 70
      c.fillStyle = '#1d231f'
      c.beginPath()
      c.moveTo(x - 10, y + 24)
      c.lineTo(x, y - h)
      c.lineTo(x + 10, y + 24)
      c.fill()
    }
    ridge(290, '#141b1b', 24)
    for (let i = 0; i < 18000; i++) {
      c.fillStyle = r() > 0.5 ? '#f9d79716' : '#19191318'
      c.fillRect(r() * 800, r() * 360, 1.6, 1.6)
    }
  }, [])
  return <canvas className={'panorama ' + tone} ref={ref} width={800} height={360} aria-hidden />
}
export function Terrain() {
  const ref = useRef<HTMLCanvasElement>(null)
  useEffect(() => {
    const c = ref.current!.getContext('2d')!,
      r = random(129)
    c.clearRect(0, 0, 1500, 1200)
    c.strokeStyle = '#9caa9a19'
    c.lineWidth = 1
    for (const [x, y, ratio] of [
      [100, 830, 1.35],
      [1340, 1020, 0.56],
      [660, 490, 1.5],
      [1420, 140, 1.15],
      [270, 0, 0.8],
    ]) {
      const p = r() * 8
      for (let j = 0; j < 26; j++) {
        c.beginPath()
        for (let i = 0; i <= 400; i++) {
          const t = (i * Math.PI) / 200
          const dist =
            (14 + 12 * j) *
            (1 +
              0.12 * Math.sin(t * 5 + p + j / 28) +
              0.07 * Math.cos(t * 8 + j / 18) +
              0.04 * Math.sin(t * 16 + p) +
              0.016 * Math.cos(t * 32 + p))
          c.lineTo(x + Math.cos(t) * dist * ratio, y + Math.sin(t) * dist)
        }
        c.closePath()
        c.stroke()
      }
    }
    for (let i = 0; i < 3000; i++) {
      c.fillStyle = r() > 0.93 ? '#eac58966' : '#9bbaad33'
      c.fillRect(r() * 1500, r() * 1200, r() * 2, 1.6)
    }
  }, [])
  return <canvas className="terrain" ref={ref} width={1500} height={1200} aria-hidden />
}
