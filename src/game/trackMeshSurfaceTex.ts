/**
 * Procedural, tileable detail maps for the track surfaces (asphalt, ice, rock), generated once
 * per page on a canvas. One RGBA map per surface packs everything the surface shader needs:
 *   R, G  normal (x, y) from the height field, 0.5 = flat
 *   B     roughness
 *   A     albedo variation (0 = the surface's dark colour, 1 = its light colour)
 * The road markings (paint lines, chevrons) are separate transparent textures laid along the
 * road's own uv, so paint and grain tile at different rates and never repeat together.
 */
import * as THREE from 'three'
import { makeRng } from './islandsGeo'

export type DetailKind = 'asphalt' | 'ice' | 'rock'

const SIZE = 512

/** Periodic value noise: wraps every `period` lattice cells, so the map tiles seamlessly. */
function periodicNoise(seed: number): (x: number, y: number, period: number) => number {
  const r = makeRng(seed)
  const N = 1024
  const table = new Float32Array(N)
  for (let i = 0; i < N; i++) table[i] = r()
  const lat = (i: number, j: number, p: number): number => {
    const a = ((i % p) + p) % p
    const b = ((j % p) + p) % p
    return table[(a * 73 + b * 151 + ((a * b) % 97)) % N]
  }
  return (x, y, p) => {
    const xi = Math.floor(x)
    const yi = Math.floor(y)
    const fx = x - xi
    const fy = y - yi
    const u = fx * fx * (3 - 2 * fx)
    const v = fy * fy * (3 - 2 * fy)
    const a = lat(xi, yi, p) + (lat(xi + 1, yi, p) - lat(xi, yi, p)) * u
    const b = lat(xi, yi + 1, p) + (lat(xi + 1, yi + 1, p) - lat(xi, yi + 1, p)) * u
    return a + (b - a) * v
  }
}

/** Tileable fbm over the unit square (u, v in 0..1), starting at `base` cells per tile. */
function fbmTile(n: (x: number, y: number, p: number) => number, u: number, v: number, base: number, oct: number): number {
  let s = 0
  let a = 0.5
  let p = base
  let norm = 0
  for (let i = 0; i < oct; i++) {
    s += n(u * p, v * p, p) * a
    norm += a
    a *= 0.5
    p *= 2
  }
  return s / norm
}

interface Fields {
  readonly h: Float32Array
  readonly alb: Float32Array
  readonly rough: Float32Array
}

const wrap = (i: number): number => ((i % SIZE) + SIZE) % SIZE

/** Stamps a soft dome (stone, pebble) with wrap-around into the fields. */
function stamp(f: Fields, cx: number, cy: number, rad: number, hgt: number, alb: number, rough: number): void {
  const r = Math.ceil(rad)
  for (let dy = -r; dy <= r; dy++) {
    for (let dx = -r; dx <= r; dx++) {
      const q = 1 - (dx * dx + dy * dy) / (rad * rad)
      if (q <= 0) continue
      const i = wrap(cy + dy) * SIZE + wrap(cx + dx)
      const k = Math.sqrt(q)
      f.h[i] = Math.max(f.h[i], hgt * k)
      f.alb[i] += (alb - f.alb[i]) * Math.min(1, k * 1.6)
      f.rough[i] += (rough - f.rough[i]) * k
    }
  }
}

/** Thin wandering crack: a groove in the height, darker (or lighter) albedo. */
function crack(f: Fields, r: () => number, len: number, depth: number, alb: number, width: number): void {
  let x = r() * SIZE
  let y = r() * SIZE
  let a = r() * Math.PI * 2
  for (let i = 0; i < len; i++) {
    a += (r() - 0.5) * 0.7
    x += Math.cos(a) * 1.3
    y += Math.sin(a) * 1.3
    const w = width * (1 - i / len) + 0.5
    for (let dy = -2; dy <= 2; dy++) {
      for (let dx = -2; dx <= 2; dx++) {
        const d = Math.hypot(dx, dy)
        if (d > w) continue
        const idx = wrap(Math.round(y) + dy) * SIZE + wrap(Math.round(x) + dx)
        const k = 1 - d / (w + 0.01)
        f.h[idx] -= depth * k
        f.alb[idx] += (alb - f.alb[idx]) * k * 0.8
      }
    }
    if (r() < 0.012) a += (r() < 0.5 ? 1 : -1) * 1.1
  }
}

function asphalt(f: Fields): void {
  const n = periodicNoise(101)
  const r = makeRng(102)
  for (let y = 0; y < SIZE; y++) {
    for (let x = 0; x < SIZE; x++) {
      const u = x / SIZE
      const v = y / SIZE
      const i = y * SIZE + x
      const patch = fbmTile(n, u, v, 4, 3)
      const grit = fbmTile(n, u, v, 64, 2)
      f.h[i] = grit * 0.25
      // Binder: dark with tar patches and lighter sun-bleached zones.
      f.alb[i] = 0.32 + (patch - 0.5) * 0.35 + (r() - 0.5) * 0.12
      f.rough[i] = 0.84 + (patch - 0.5) * 0.12
    }
  }
  // Aggregate: thousands of small stones, some light, a few dark, tops polished by tyres.
  for (let k = 0; k < 5200; k++) {
    const light = r()
    stamp(f, Math.floor(r() * SIZE), Math.floor(r() * SIZE), 0.9 + r() * 2.2, 0.6 + r() * 0.5,
      light < 0.06 ? 0.78 : light < 0.22 ? 0.14 : 0.36 + r() * 0.24, 0.62 + r() * 0.15)
  }
  for (let k = 0; k < 7; k++) crack(f, r, 60 + r() * 140, 0.5, 0.05, 1.1)
}

function ice(f: Fields): void {
  const n = periodicNoise(201)
  const r = makeRng(202)
  for (let y = 0; y < SIZE; y++) {
    for (let x = 0; x < SIZE; x++) {
      const u = x / SIZE
      const v = y / SIZE
      const i = y * SIZE + x
      const frost = fbmTile(n, u, v, 6, 4)
      const streak = fbmTile(n, u * 0.5, v * 3, 8, 2)
      f.h[i] = frost * 0.35 + streak * 0.15
      f.alb[i] = 0.35 + frost * 0.4 + Math.max(0, streak - 0.55) * 1.2
      // Polished ice with rough frosted patches.
      f.rough[i] = 0.05 + Math.max(0, frost - 0.52) * 1.1
    }
  }
  // Bright cracks under the surface, a few frost flowers.
  for (let k = 0; k < 16; k++) crack(f, r, 50 + r() * 160, 0.35, 1, 1.3)
  for (let k = 0; k < 40; k++) stamp(f, Math.floor(r() * SIZE), Math.floor(r() * SIZE), 3 + r() * 7, 0.3, 0.95, 0.45)
}

function rock(f: Fields): void {
  const n = periodicNoise(301)
  const r = makeRng(302)
  for (let y = 0; y < SIZE; y++) {
    for (let x = 0; x < SIZE; x++) {
      const u = x / SIZE
      const v = y / SIZE
      const i = y * SIZE + x
      const base = fbmTile(n, u, v, 4, 5)
      const ridge = 1 - Math.abs(fbmTile(n, u + 0.3, v, 8, 3) * 2 - 1)
      const strata = Math.sin((v + base * 0.15) * Math.PI * 2 * 6) * 0.5 + 0.5
      f.h[i] = base * 0.7 + ridge * ridge * 0.6 + strata * 0.1
      f.alb[i] = 0.25 + base * 0.45 + strata * 0.15 - ridge * 0.1
      f.rough[i] = 0.82 + (base - 0.5) * 0.15
    }
  }
  for (let k = 0; k < 900; k++) stamp(f, Math.floor(r() * SIZE), Math.floor(r() * SIZE), 1.5 + r() * 4, 0.9, 0.2 + r() * 0.7, 0.75)
  for (let k = 0; k < 10; k++) crack(f, r, 80 + r() * 120, 0.6, 0.02, 1.6)
}

const STRENGTH: Readonly<Record<DetailKind, number>> = { asphalt: 2.4, ice: 1.2, rock: 3.2 }
const cache = new Map<DetailKind, THREE.DataTexture>()

/** The packed detail map of one surface kind (cached for the page's lifetime). */
export function detailTexture(kind: DetailKind): THREE.DataTexture {
  const hit = cache.get(kind)
  if (hit !== undefined) return hit
  const f: Fields = { h: new Float32Array(SIZE * SIZE), alb: new Float32Array(SIZE * SIZE), rough: new Float32Array(SIZE * SIZE) }
  if (kind === 'asphalt') asphalt(f)
  else if (kind === 'ice') ice(f)
  else rock(f)
  const data = new Uint8Array(SIZE * SIZE * 4)
  const k = STRENGTH[kind]
  const at = (x: number, y: number): number => f.h[wrap(y) * SIZE + wrap(x)]
  for (let y = 0; y < SIZE; y++) {
    for (let x = 0; x < SIZE; x++) {
      const i = y * SIZE + x
      const gx = (at(x + 1, y) - at(x - 1, y)) * k
      const gy = (at(x, y + 1) - at(x, y - 1)) * k
      const l = Math.hypot(gx, gy, 1)
      data[i * 4] = Math.round((-gx / l) * 127.5 + 127.5)
      data[i * 4 + 1] = Math.round((-gy / l) * 127.5 + 127.5)
      data[i * 4 + 2] = Math.round(Math.min(1, Math.max(0.02, f.rough[i])) * 255)
      data[i * 4 + 3] = Math.round(Math.min(1, Math.max(0, f.alb[i])) * 255)
    }
  }
  const t = new THREE.DataTexture(data, SIZE, SIZE, THREE.RGBAFormat)
  t.wrapS = THREE.RepeatWrapping
  t.wrapT = THREE.RepeatWrapping
  t.magFilter = THREE.LinearFilter
  t.minFilter = THREE.LinearMipmapLinearFilter
  t.generateMipmaps = true
  t.anisotropy = 8
  t.colorSpace = THREE.NoColorSpace
  t.needsUpdate = true
  cache.set(kind, t)
  return t
}
