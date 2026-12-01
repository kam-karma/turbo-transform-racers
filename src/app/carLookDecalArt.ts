/**
 * Canvas art for the car decals (carLookDecals.ts). Side art: the nose is on the right, so
 * directional shapes (flames, streaks) sweep back from it. Top art runs along the car (x = length,
 * nose on the right) with y across the car. Every shape gets an ink outline for a crisp edge.
 */
import type { DecalStyle } from './carLookDecals'

type Ctx = CanvasRenderingContext2D
const INK = '#1b1238'

/** Deterministic pseudo-random sequence (same art on every load). */
function rng(seed: number): () => number {
  let s = seed >>> 0
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0
    return s / 4294967296
  }
}

function outlined(x: Ctx, path: () => void, fill: string | CanvasGradient, ink: string, lw: number): void {
  x.beginPath()
  path()
  x.lineJoin = 'round'
  x.lineCap = 'round'
  x.lineWidth = lw
  x.strokeStyle = ink
  x.stroke()
  x.fillStyle = fill
  x.fill()
}

function star(x: Ctx, cx: number, cy: number, r: number): void {
  for (let k = 0; k < 10; k++) {
    const a = -Math.PI / 2 + (k * Math.PI) / 5
    const rr = k % 2 === 0 ? r : r * 0.46
    if (k === 0) x.moveTo(cx + Math.cos(a) * rr, cy + Math.sin(a) * rr)
    else x.lineTo(cx + Math.cos(a) * rr, cy + Math.sin(a) * rr)
  }
  x.closePath()
}

function stripes(x: Ctx, which: string, w: number, h: number, c1: string, c2: string): void {
  const rows = which === 'top' ? [[0.06, 0.36], [0.64, 0.94]] : [[0.12, 0.44], [0.58, 0.88]]
  for (const [a, b] of rows) {
    const y0 = a * h
    const y1 = b * h
    x.fillStyle = c2
    x.fillRect(0, y0 - h * 0.035, w, y1 - y0 + h * 0.07)
    x.fillStyle = c1
    x.fillRect(0, y0, w, y1 - y0)
  }
}

function roundel(x: Ctx, w: number, h: number, c1: string, c2: string): void {
  const r = Math.min(w, h) * 0.46
  const cx = w / 2
  const cy = h / 2
  outlined(x, () => x.arc(cx, cy, r, 0, Math.PI * 2), c2, INK, r * 0.08)
  outlined(x, () => x.arc(cx, cy, r * 0.84, 0, Math.PI * 2), c1, c1, 0)
  x.font = `900 ${Math.round(r * 1.25)}px Kupa, Nunito, Arial Black, sans-serif`
  x.textAlign = 'center'
  x.textBaseline = 'middle'
  x.lineWidth = r * 0.1
  x.strokeStyle = INK
  x.strokeText('7', cx, cy + r * 0.06)
  x.fillStyle = c2
  x.fillText('7', cx, cy + r * 0.06)
}

function shootingStars(x: Ctx, w: number, h: number, c1: string, c2: string): void {
  const stars: readonly [number, number, number][] = [[0.82, 0.45, 0.4], [0.55, 0.62, 0.3], [0.3, 0.38, 0.24]]
  for (const [fx, fy, fr] of stars) {
    const cx = fx * w
    const cy = fy * h
    const r = fr * h
    x.lineCap = 'round'
    for (let k = -1; k <= 1; k++) {
      x.strokeStyle = c2
      x.globalAlpha = 0.85
      x.lineWidth = r * 0.22
      x.beginPath()
      x.moveTo(cx - r * 0.9, cy + k * r * 0.38)
      x.lineTo(cx - r * (3.2 - Math.abs(k) * 0.9), cy + k * r * 0.5)
      x.stroke()
    }
    x.globalAlpha = 1
    outlined(x, () => star(x, cx, cy, r), c1, INK, r * 0.16)
  }
}

/** Hot-rod flame tongues sweeping back from the right edge: ink outline, hot core, cooler tips. */
function flames(x: Ctx, w: number, h: number, c1: string, c2: string, seed: number): void {
  const rand = rng(seed)
  const n = 6
  const tongue = (yc: number, hw: number, tipX: number, tipY: number): (() => void) => () => {
    const midX = (w + tipX) / 2
    x.moveTo(w + 4, yc - hw)
    x.bezierCurveTo(midX, yc - hw * 1.2, midX * 0.9, tipY + hw * 0.2, tipX, tipY)
    x.bezierCurveTo(midX * 0.85, tipY + hw * 0.9, midX, yc + hw * 0.9, w + 4, yc + hw)
    x.closePath()
  }
  const outer: (() => void)[] = []
  const inner: (() => void)[] = []
  for (let i = 0; i < n; i++) {
    const yc = h * (0.14 + (0.72 * i) / (n - 1))
    const hw = h * (0.11 + rand() * 0.035)
    const tipX = w * (0.04 + rand() * 0.42)
    const tipY = yc - h * (0.06 + rand() * 0.1)
    outer.push(tongue(yc, hw, tipX, tipY))
    inner.push(tongue(yc + hw * 0.1, hw * 0.5, tipX + (w - tipX) * 0.3, tipY + hw * 0.3))
  }
  const grad = x.createLinearGradient(w, 0, w * 0.15, 0)
  grad.addColorStop(0, c2)
  grad.addColorStop(0.3, c1)
  grad.addColorStop(1, c1)
  x.lineJoin = 'round'
  x.strokeStyle = INK
  x.lineWidth = h * 0.06
  for (const t of outer) {
    x.beginPath()
    t()
    x.stroke()
  }
  x.fillStyle = grad
  for (const t of outer) {
    x.beginPath()
    t()
    x.fill()
  }
  // Hot core in the second colour.
  x.fillStyle = c2
  x.globalAlpha = 0.9
  for (const t of inner) {
    x.beginPath()
    t()
    x.fill()
  }
  x.globalAlpha = 1
}

function bolt(x: Ctx, w: number, h: number, c1: string, c2: string): void {
  const p: readonly [number, number][] = [[0.02, 0.5], [0.4, 0.2], [0.38, 0.44], [0.97, 0.18], [0.6, 0.82], [0.62, 0.56], [0.03, 0.78]]
  const path = (): void => {
    p.forEach(([a, b], i) => (i === 0 ? x.moveTo(a * w, b * h) : x.lineTo(a * w, b * h)))
    x.closePath()
  }
  outlined(x, path, c2, INK, h * 0.16)
  x.beginPath()
  path()
  x.save()
  x.clip()
  x.fillStyle = c1
  x.translate(w * 0.5, h * 0.5)
  x.scale(0.9, 0.62)
  x.translate(-w * 0.5, -h * 0.5)
  x.beginPath()
  path()
  x.fill()
  x.restore()
}

function checker(x: Ctx, w: number, h: number, c1: string, c2: string): void {
  const s = h * 0.42
  const top = (h - 2 * s) / 2
  const cols = Math.ceil(w / s)
  const rand = rng(7)
  x.fillStyle = INK
  for (let i = 0; i < cols; i++) {
    // Solid at the nose (right), dissolving towards the tail.
    const t = (i * s) / w
    for (let r = 0; r < 2; r++) {
      if (t < 0.45 && rand() > t * 1.6) continue
      const k = t < 0.45 ? 0.35 + t : 1
      const sz = s * k
      const px = i * s + (s - sz) / 2
      const py = top + r * s + (s - sz) / 2
      x.fillStyle = INK
      x.fillRect(px - h * 0.02, py - h * 0.02, sz + h * 0.04, sz + h * 0.04)
      x.fillStyle = (i + r) % 2 === 0 ? c1 : c2
      x.fillRect(px, py, sz, sz)
    }
  }
}

function whale(x: Ctx, w: number, h: number, c1: string, c2: string): void {
  const cx = w * 0.52
  const cy = h * 0.6
  const rx = w * 0.32
  const ry = h * 0.26
  const lw = h * 0.035
  // tail flukes
  outlined(x, () => {
    x.moveTo(cx - rx * 0.85, cy)
    x.quadraticCurveTo(w * 0.1, cy - h * 0.02, w * 0.06, cy - h * 0.2)
    x.quadraticCurveTo(w * 0.12, cy - h * 0.05, w * 0.17, cy - h * 0.22)
    x.quadraticCurveTo(w * 0.17, cy + h * 0.05, cx - rx * 0.6, cy + ry * 0.5)
    x.closePath()
  }, c1, INK, lw)
  outlined(x, () => x.ellipse(cx, cy, rx, ry, 0, 0, Math.PI * 2), c1, INK, lw)
  x.save()
  x.beginPath()
  x.ellipse(cx, cy, rx, ry, 0, 0, Math.PI * 2)
  x.clip()
  x.fillStyle = c2
  x.beginPath()
  x.ellipse(cx + rx * 0.1, cy + ry * 0.9, rx * 0.95, ry * 0.55, 0, 0, Math.PI * 2)
  x.fill()
  x.restore()
  // eye and smile (facing the nose, on the right)
  x.fillStyle = INK
  x.beginPath()
  x.arc(cx + rx * 0.55, cy - ry * 0.15, h * 0.035, 0, Math.PI * 2)
  x.fill()
  x.strokeStyle = INK
  x.lineWidth = lw * 0.8
  x.lineCap = 'round'
  x.beginPath()
  x.arc(cx + rx * 0.62, cy + ry * 0.05, ry * 0.3, 0.2 * Math.PI, 0.65 * Math.PI)
  x.stroke()
  // spout
  for (const [dx, dy, r] of [[0.32, 0.32, 0.05], [0.24, 0.17, 0.045], [0.4, 0.15, 0.045], [0.32, 0.06, 0.04]] as const) {
    outlined(x, () => x.arc(cx + dx * w * 0.6, h * dy + h * 0.02, h * r, 0, Math.PI * 2), c2, INK, lw * 0.6)
  }
}

function screws(x: Ctx, w: number, h: number, c1: string, c2: string): void {
  const r = h * 0.3
  const n = Math.max(3, Math.round(w / (r * 4.2)))
  for (let i = 0; i < n; i++) {
    const cx = ((i + 0.5) / n) * w
    const cy = h / 2
    outlined(x, () => x.arc(cx, cy, r * 1.22, 0, Math.PI * 2), c2, INK, r * 0.12)
    const g = x.createRadialGradient(cx - r * 0.35, cy - r * 0.35, r * 0.1, cx, cy, r)
    g.addColorStop(0, '#ffffff')
    g.addColorStop(0.45, c1)
    g.addColorStop(1, INK)
    outlined(x, () => x.arc(cx, cy, r, 0, Math.PI * 2), g, INK, r * 0.08)
    x.save()
    x.translate(cx, cy)
    x.rotate(0.3 + i * 0.7)
    x.fillStyle = INK
    x.fillRect(-r * 0.62, -r * 0.12, r * 1.24, r * 0.24)
    x.fillRect(-r * 0.12, -r * 0.62, r * 0.24, r * 1.24)
    x.restore()
  }
}

function circuit(x: Ctx, w: number, h: number, c1: string, c2: string): void {
  const rand = rng(11)
  const lanes = 4
  x.lineCap = 'round'
  x.lineJoin = 'round'
  for (let l = 0; l < lanes; l++) {
    let px = w * (0.02 + rand() * 0.1)
    let py = h * (0.2 + (0.6 * l) / (lanes - 1))
    const pts: [number, number][] = [[px, py]]
    while (px < w * 0.95) {
      const run = w * (0.08 + rand() * 0.14)
      px = Math.min(w * 0.97, px + run)
      pts.push([px, py])
      if (rand() < 0.5) {
        const dy = (rand() < 0.5 ? -1 : 1) * h * 0.16
        const ny = Math.min(h * 0.85, Math.max(h * 0.15, py + dy))
        px += Math.abs(ny - py)
        py = ny
        pts.push([px, py])
      }
    }
    for (const [lw, col] of [[h * 0.09, INK], [h * 0.045, c1]] as const) {
      x.strokeStyle = col
      x.lineWidth = lw
      x.beginPath()
      pts.forEach(([a, b], i) => (i === 0 ? x.moveTo(a, b) : x.lineTo(a, b)))
      x.stroke()
    }
    for (const [a, b] of [pts[0], pts[pts.length - 1]]) {
      outlined(x, () => x.arc(a, b, h * 0.07, 0, Math.PI * 2), c2, INK, h * 0.03)
    }
  }
}

function scales(x: Ctx, w: number, h: number, c1: string, c2: string): void {
  const r = h * 0.19
  const rows = 3
  for (let row = rows - 1; row >= 0; row--) {
    const cy = h * 0.2 + row * r * 1.25
    const off = (row % 2) * r
    for (let cx = w - off; cx > -r; cx -= r * 2) {
      // Fade out towards the tail (left).
      const t = cx / w
      if (t < 0.25) continue
      x.globalAlpha = Math.min(1, (t - 0.25) / 0.3)
      outlined(x, () => {
        x.moveTo(cx - r, cy)
        x.arc(cx, cy, r, Math.PI, 0, false)
        x.lineTo(cx - r, cy)
      }, c1, c2, r * 0.18)
    }
  }
  x.globalAlpha = 1
}

/** Draws `style` on a transparent canvas. */
export function decalArt(x: Ctx, style: DecalStyle, which: 'side' | 'top', w: number, h: number, c1: string, c2: string): void {
  x.clearRect(0, 0, w, h)
  switch (style) {
    case 'stripes': return stripes(x, which, w, h, c1, c2)
    case 'number': return roundel(x, w, h, c1, c2)
    case 'stars': return shootingStars(x, w, h, c1, c2)
    case 'flames': return flames(x, w, h, c1, c2, which === 'top' ? 5 : 3)
    case 'bolt': return bolt(x, w, h, c1, c2)
    case 'checker': return checker(x, w, h, c1, c2)
    case 'whale': return whale(x, w, h, c1, c2)
    case 'screws': return screws(x, w, h, c1, c2)
    case 'circuit': return circuit(x, w, h, c1, c2)
    case 'scales': return scales(x, w, h, c1, c2)
  }
}
