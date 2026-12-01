/**
 * Procedural sprite textures for the effects: one 4×2 atlas shared by every particle (so all
 * particles of a blend mode go out in a single draw call) and a soft ring for shock waves.
 *
 * Cells 0–3 keep their old meaning (glow, star, puff, chip). The puff is no longer a flat
 * cartoon blob: four billowy smoke variants (cells 2, 4, 5, 6) store a normal map in RGB and
 * density in A, so the particle shader lights them like small volumes. Cell 7 is a turbulent
 * flame ball whose R channel is heat (core → edge).
 */
import * as THREE from 'three'
import { makeRng } from './islandsGeo'

/** Atlas cells, in the order the particle shader indexes them. */
export const SHAPE_GLOW = 0
export const SHAPE_STAR = 1
export const SHAPE_PUFF = 2
export const SHAPE_CHIP = 3
/** Turbulent fire ball for exhaust flames (glow pool). */
export const SHAPE_FLAME = 7
/** Extra smoke variants; ParticlePool picks one of PUFF_CELLS at random for every SHAPE_PUFF. */
export const PUFF_CELLS: readonly number[] = [2, 4, 5, 6]
export const ATLAS_COLS = 4
export const ATLAS_ROWS = 2

const CELL = 128

function canvas2d(w: number, h: number): CanvasRenderingContext2D {
  const c = document.createElement('canvas')
  c.width = w
  c.height = h
  const g = c.getContext('2d', { willReadFrequently: true })
  if (g === null) throw new Error('2D canvas is not available for effect textures')
  return g
}

function drawGlow(g: CanvasRenderingContext2D, ox: number, oy: number): void {
  const r = CELL / 2
  const grad = g.createRadialGradient(ox + r, oy + r, 0, ox + r, oy + r, r)
  grad.addColorStop(0, 'rgba(255,255,255,1)')
  grad.addColorStop(0.2, 'rgba(255,255,255,0.8)')
  grad.addColorStop(0.5, 'rgba(255,255,255,0.28)')
  grad.addColorStop(0.75, 'rgba(255,255,255,0.08)')
  grad.addColorStop(1, 'rgba(255,255,255,0)')
  g.fillStyle = grad
  g.fillRect(ox, oy, CELL, CELL)
}

/** Four-point twinkle with thin secondary rays and a halo: reads as "sparkle" even when tiny. */
function drawStar(g: CanvasRenderingContext2D, ox: number, oy: number): void {
  const c = CELL / 2
  const halo = g.createRadialGradient(ox + c, oy + c, 0, ox + c, oy + c, c * 0.5)
  halo.addColorStop(0, 'rgba(255,255,255,0.95)')
  halo.addColorStop(0.4, 'rgba(255,255,255,0.35)')
  halo.addColorStop(1, 'rgba(255,255,255,0)')
  g.fillStyle = halo
  g.fillRect(ox, oy, CELL, CELL)
  const ray = (len: number, waist: number, rot: number, alpha: number): void => {
    g.save()
    g.translate(ox + c, oy + c)
    g.rotate(rot)
    g.fillStyle = `rgba(255,255,255,${alpha})`
    g.beginPath()
    for (let i = 0; i < 8; i++) {
      const a = (i * Math.PI) / 4 - Math.PI / 2
      const rr = i % 2 === 0 ? len : waist
      if (i === 0) g.moveTo(Math.cos(a) * rr, Math.sin(a) * rr)
      else g.lineTo(Math.cos(a) * rr, Math.sin(a) * rr)
    }
    g.closePath()
    g.fill()
    g.restore()
  }
  ray(c * 0.55, c * 0.06, Math.PI / 4, 0.55)
  ray(c * 0.97, c * 0.1, 0, 1)
}

/** Rounded chip: confetti, droplets and rock bits. */
function drawChip(g: CanvasRenderingContext2D, ox: number, oy: number): void {
  const pad = CELL * 0.2
  const w = CELL - pad * 2
  const h = w * 0.62
  const x = ox + pad
  const y = oy + (CELL - h) / 2
  const r = h * 0.3
  g.fillStyle = '#ffffff'
  g.beginPath()
  g.moveTo(x + r, y)
  g.arcTo(x + w, y, x + w, y + h, r)
  g.arcTo(x + w, y + h, x, y + h, r)
  g.arcTo(x, y + h, x, y, r)
  g.arcTo(x, y, x + w, y, r)
  g.closePath()
  g.fill()
}

/** Smooth value noise on a hashed lattice (seeded), 0..1. */
function makeNoise(seed: number): (x: number, y: number) => number {
  const r = makeRng(seed)
  const N = 256
  const perm = new Uint8Array(N * 2)
  const val = new Float32Array(N)
  for (let i = 0; i < N; i++) {
    perm[i] = i
    val[i] = r()
  }
  for (let i = N - 1; i > 0; i--) {
    const j = Math.floor(r() * (i + 1))
    const t = perm[i]
    perm[i] = perm[j]
    perm[j] = t
  }
  for (let i = 0; i < N; i++) perm[N + i] = perm[i]
  const lat = (x: number, y: number): number => val[perm[(perm[x & 255] + y) & 511]]
  return (x, y) => {
    const xi = Math.floor(x)
    const yi = Math.floor(y)
    const fx = x - xi
    const fy = y - yi
    const u = fx * fx * (3 - 2 * fx)
    const v = fy * fy * (3 - 2 * fy)
    const a = lat(xi, yi) + (lat(xi + 1, yi) - lat(xi, yi)) * u
    const b = lat(xi, yi + 1) + (lat(xi + 1, yi + 1) - lat(xi, yi + 1)) * u
    return a + (b - a) * v
  }
}

/** Two-pass box blur of a square float field (radius r), in place: softens creases between lobes. */
function blur(f: Float32Array, S: number, r: number): void {
  const tmp = new Float32Array(f.length)
  const pass = (src: Float32Array, dst: Float32Array, dx: number, dy: number): void => {
    for (let y = 0; y < S; y++) {
      for (let x = 0; x < S; x++) {
        let sum = 0
        for (let k = -r; k <= r; k++) {
          const xx = Math.min(S - 1, Math.max(0, x + k * dx))
          const yy = Math.min(S - 1, Math.max(0, y + k * dy))
          sum += src[yy * S + xx]
        }
        dst[y * S + x] = sum / (2 * r + 1)
      }
    }
  }
  pass(f, tmp, 1, 0)
  pass(tmp, f, 0, 1)
}

function fbm(n: (x: number, y: number) => number, x: number, y: number, oct: number): number {
  let s = 0
  let a = 0.5
  let f = 1
  let norm = 0
  for (let i = 0; i < oct; i++) {
    s += n(x * f, y * f) * a
    norm += a
    a *= 0.5
    f *= 2.03
  }
  return s / norm
}

/**
 * Billowy smoke puff: a cluster of soft spheres eroded by fbm. Writes a height field, then a
 * normal map from its gradient (RGB, screen space: x right, y up) and density (A).
 */
function drawSmoke(img: ImageData, cx: number, cy: number, seed: number): void {
  const r = makeRng(seed)
  const noise = makeNoise(seed * 7 + 3)
  const W = img.width
  // A cauliflower of bumps: a modest core plus a ring of smaller lobes around it.
  const blobs: [number, number, number][] = [[0.5, 0.53, 0.2]]
  const n = 7 + Math.floor(r() * 4)
  for (let i = 0; i < n; i++) {
    const a = (i / n) * Math.PI * 2 + r() * 0.7
    const d = 0.13 + r() * 0.12
    blobs.push([0.5 + Math.cos(a) * d, 0.53 + Math.sin(a) * d * 0.85, 0.09 + r() * 0.08])
  }
  for (let i = 0; i < 4; i++) blobs.push([0.5 + (r() - 0.5) * 0.25, 0.5 + (r() - 0.5) * 0.22, 0.1 + r() * 0.06])
  const S = CELL
  const height = new Float32Array(S * S)
  for (let y = 0; y < S; y++) {
    for (let x = 0; x < S; x++) {
      const u = (x + 0.5) / S
      const v = (y + 0.5) / S
      // Union of spheres as a dome height (smooth max of each sphere's cap).
      let h = 0
      for (const [bx, by, br] of blobs) {
        const dx = u - bx
        const dy = v - by
        const q = br * br - dx * dx - dy * dy
        if (q > 0) {
          const c = Math.sqrt(q) / 0.2
          h = h + c - h * c * 0.55
        }
      }
      // Billow detail rides on the surface and frays the rim into wisps.
      const f = fbm(noise, u * 6 + seed, v * 6, 4)
      const edge = Math.min(1, Math.max(0, 1 - Math.hypot(u - 0.5, v - 0.52) / 0.48))
      h = Math.max(0, h * (0.7 + f * 0.6) - (1 - Math.min(1, h * 2)) * f * 0.35) * Math.min(1, edge * 2.5)
      height[y * S + x] = h
    }
  }
  blur(height, S, 2)
  const at = (x: number, y: number): number => height[Math.min(S - 1, Math.max(0, y)) * S + Math.min(S - 1, Math.max(0, x))]
  for (let y = 0; y < S; y++) {
    for (let x = 0; x < S; x++) {
      const h = at(x, y)
      const gx = (at(x + 1, y) - at(x - 1, y)) * 0.5 * S * 0.12
      const gy = (at(x, y + 1) - at(x, y - 1)) * 0.5 * S * 0.12
      // Canvas y runs down; the normal is stored with y up.
      let nx = -gx
      let ny = gy
      let nz = 1
      const l = Math.hypot(nx, ny, nz)
      nx /= l
      ny /= l
      nz /= l
      // Soft density: thick in the middle, feathered rims, a little inner turbulence.
      const hh = Math.min(1, h * 1.15)
      const inner = 0.72 + 0.28 * fbm(noise, x * 0.09 + 31, y * 0.09 + 7, 3)
      const dens = hh * hh * (3 - 2 * hh) * inner
      const i = ((cy + y) * W + (cx + x)) * 4
      img.data[i] = Math.round((nx * 0.5 + 0.5) * 255)
      img.data[i + 1] = Math.round((ny * 0.5 + 0.5) * 255)
      img.data[i + 2] = Math.round(Math.min(1, h * 1.2) * 255)
      img.data[i + 3] = Math.round(dens * 255)
    }
  }
}

/** Fire ball: noisy round flame, R = heat (1 at the core), A = coverage. */
function drawFlame(img: ImageData, cx: number, cy: number): void {
  const noise = makeNoise(77)
  const W = img.width
  const S = CELL
  for (let y = 0; y < S; y++) {
    for (let x = 0; x < S; x++) {
      const u = (x + 0.5) / S - 0.5
      const v = (y + 0.5) / S - 0.5
      const ang = Math.atan2(v, u)
      const rr = Math.hypot(u, v) * 2
      // Tongues: the radius wobbles with angle-driven noise.
      const wob = fbm(noise, Math.cos(ang) * 2.2 + 5, Math.sin(ang) * 2.2 + 5, 3)
      const lim = 0.62 + wob * 0.45
      const k = Math.max(0, 1 - rr / lim)
      const heat = Math.min(1, Math.pow(k, 0.9) * 1.25)
      const cover = Math.min(1, Math.pow(k, 0.55) * 1.4) * (0.75 + 0.25 * fbm(noise, u * 9 + 1, v * 9 + 1, 2))
      const i = ((cy + y) * W + (cx + x)) * 4
      img.data[i] = Math.round(heat * 255)
      img.data[i + 1] = Math.round(heat * 255)
      img.data[i + 2] = Math.round(heat * 255)
      img.data[i + 3] = Math.round(Math.min(1, cover) * 255)
    }
  }
}

let atlasCache: THREE.CanvasTexture | null = null

/**
 * The shared particle atlas. Built once per page and shared by every pool (pool materials do
 * not dispose it), so later races and worlds pay nothing for it.
 */
export function makeParticleAtlas(): THREE.CanvasTexture {
  if (atlasCache !== null) return atlasCache
  const g = canvas2d(CELL * ATLAS_COLS, CELL * ATLAS_ROWS)
  drawGlow(g, 0, 0)
  drawStar(g, CELL, 0)
  drawChip(g, CELL * 3, 0)
  const img = g.getImageData(0, 0, CELL * ATLAS_COLS, CELL * ATLAS_ROWS)
  PUFF_CELLS.forEach((cell, i) => drawSmoke(img, (cell % ATLAS_COLS) * CELL, Math.floor(cell / ATLAS_COLS) * CELL, 11 + i * 17))
  drawFlame(img, (SHAPE_FLAME % ATLAS_COLS) * CELL, Math.floor(SHAPE_FLAME / ATLAS_COLS) * CELL)
  g.putImageData(img, 0, 0)
  const tex = new THREE.CanvasTexture(g.canvas)
  // Mipmaps keep small far puffs from shimmering; every cell has a transparent margin, so
  // neighbours only bleed in at sizes where nothing is visible anyway.
  tex.generateMipmaps = true
  tex.minFilter = THREE.LinearMipmapLinearFilter
  tex.magFilter = THREE.LinearFilter
  tex.colorSpace = THREE.NoColorSpace
  tex.premultiplyAlpha = false
  atlasCache = tex
  return tex
}

/** Crisp cartoon band with a faint inner glow, for hoops and shock waves. */
export function makeRingTexture(): THREE.CanvasTexture {
  const size = 256
  const g = canvas2d(size, size)
  const c = size / 2
  const grad = g.createRadialGradient(c, c, 0, c, c, c)
  grad.addColorStop(0, 'rgba(255,255,255,0)')
  grad.addColorStop(0.6, 'rgba(255,255,255,0.06)')
  grad.addColorStop(0.8, 'rgba(255,255,255,0.3)')
  grad.addColorStop(0.83, 'rgba(255,255,255,1)')
  grad.addColorStop(0.93, 'rgba(255,255,255,1)')
  grad.addColorStop(0.97, 'rgba(255,255,255,0)')
  g.fillStyle = grad
  g.fillRect(0, 0, size, size)
  const tex = new THREE.CanvasTexture(g.canvas)
  tex.colorSpace = THREE.NoColorSpace
  return tex
}
