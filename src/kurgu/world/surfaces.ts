/**
 * Pixel-built surfaces for the giant house: every floor, the rug weave, the wallpapers and the
 * toy-track deck come as a colour map, a normal map (from a height field) and a roughness map,
 * all seamlessly tileable (periodic noise). Nothing is loaded; the pixels are made once per
 * size and kept, so later races only upload them again.
 */
import * as THREE from 'three'
import type { ZoneId } from '../sim/kurguTrack'

export interface SurfaceSet {
  readonly map: THREE.DataTexture
  readonly normalMap: THREE.DataTexture
  readonly roughnessMap: THREE.DataTexture
}

interface Pixels { readonly n: number; readonly rgb: Float32Array; readonly h: Float32Array; readonly r: Float32Array }

// ---------- periodic noise ----------

function hash2(x: number, y: number, seed: number): number {
  let h = (x * 374761393 + y * 668265263 + seed * 982451653) | 0
  h = Math.imul(h ^ (h >>> 13), 1274126177)
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296
}

/** Value noise with period p (lattice units): tiles seamlessly. */
function vnoise(x: number, y: number, p: number, seed: number): number {
  const xi = Math.floor(x)
  const yi = Math.floor(y)
  const fx = x - xi
  const fy = y - yi
  const ux = fx * fx * (3 - 2 * fx)
  const uy = fy * fy * (3 - 2 * fy)
  const m = (v: number): number => ((v % p) + p) % p
  const a = hash2(m(xi), m(yi), seed)
  const b = hash2(m(xi + 1), m(yi), seed)
  const c = hash2(m(xi), m(yi + 1), seed)
  const d = hash2(m(xi + 1), m(yi + 1), seed)
  return a + (b - a) * ux + (c - a) * uy + (a - b - c + d) * ux * uy
}

/** Fractal noise over the unit square (u, v in 0..1), base frequency f, tileable. */
function fbm(u: number, v: number, f: number, oct: number, seed: number): number {
  let sum = 0
  let amp = 0.5
  let norm = 0
  let fr = f
  for (let o = 0; o < oct; o++) {
    sum += amp * vnoise(u * fr, v * fr, fr, seed + o * 17)
    norm += amp
    amp *= 0.5
    fr *= 2
  }
  return sum / norm
}

function rng(seed: number): () => number {
  let a = seed >>> 0
  return () => {
    a = (a + 0x6d2b79f5) >>> 0
    let t = a
    t = Math.imul(t ^ (t >>> 15), t | 1)
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61)
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

const clamp01 = (x: number): number => (x < 0 ? 0 : x > 1 ? 1 : x)
const hex = (c: number): [number, number, number] => [((c >> 16) & 255) / 255, ((c >> 8) & 255) / 255, (c & 255) / 255]

function pixels(n: number): Pixels {
  return { n, rgb: new Float32Array(n * n * 3), h: new Float32Array(n * n), r: new Float32Array(n * n) }
}

// ---------- textures from pixels ----------

function dataTex(data: Uint8Array, n: number, srgb: boolean): THREE.DataTexture {
  const t = new THREE.DataTexture(data, n, n, THREE.RGBAFormat)
  t.wrapS = t.wrapT = THREE.RepeatWrapping
  t.magFilter = THREE.LinearFilter
  t.minFilter = THREE.LinearMipmapLinearFilter
  t.generateMipmaps = true
  t.anisotropy = 8
  if (srgb) t.colorSpace = THREE.SRGBColorSpace
  t.needsUpdate = true
  return t
}

interface Baked { readonly n: number; readonly color: Uint8Array; readonly normal: Uint8Array; readonly rough: Uint8Array }

function bake(px: Pixels, strength: number): Baked {
  const { n, rgb, h, r } = px
  const color = new Uint8Array(n * n * 4)
  const normal = new Uint8Array(n * n * 4)
  const rough = new Uint8Array(n * n * 4)
  for (let y = 0; y < n; y++) {
    for (let x = 0; x < n; x++) {
      const i = y * n + x
      const o = i * 4
      // sRGB-ish: the colours were authored in display space.
      color[o] = Math.round(clamp01(rgb[i * 3]) * 255)
      color[o + 1] = Math.round(clamp01(rgb[i * 3 + 1]) * 255)
      color[o + 2] = Math.round(clamp01(rgb[i * 3 + 2]) * 255)
      color[o + 3] = 255
      const hx = h[y * n + ((x + 1) % n)] - h[y * n + ((x - 1 + n) % n)]
      const hy = h[((y + 1) % n) * n + x] - h[((y - 1 + n) % n) * n + x]
      let nx = -hx * strength
      let ny = -hy * strength
      const nz = 1
      const l = Math.hypot(nx, ny, nz)
      nx /= l
      ny /= l
      normal[o] = Math.round((nx * 0.5 + 0.5) * 255)
      normal[o + 1] = Math.round((ny * 0.5 + 0.5) * 255)
      normal[o + 2] = Math.round(((nz / l) * 0.5 + 0.5) * 255)
      normal[o + 3] = 255
      const rv = Math.round(clamp01(r[i]) * 255)
      // three.js reads roughness from green.
      rough[o] = rv
      rough[o + 1] = rv
      rough[o + 2] = rv
      rough[o + 3] = 255
    }
  }
  return { n, color, normal, rough }
}

const cache = new Map<string, Baked>()

function surface(key: string, n: number, make: (px: Pixels) => number): SurfaceSet {
  const k = `${key}@${n}`
  let b = cache.get(k)
  if (b === undefined) {
    const px = pixels(n)
    const strength = make(px)
    b = bake(px, strength)
    cache.set(k, b)
  }
  return { map: dataTex(b.color, b.n, true), normalMap: dataTex(b.normal, b.n, false), roughnessMap: dataTex(b.rough, b.n, false) }
}

export function disposeSurface(s: SurfaceSet): void {
  s.map.dispose()
  s.normalMap.dispose()
  s.roughnessMap.dispose()
}

// ---------- painters ----------

/** Anisotropic periodic noise: integer frequencies fu (along u) and fv (along v). */
function vnoise2(u: number, v: number, fu: number, fv: number, seed: number): number {
  const x = u * fu
  const y = v * fv
  const xi = Math.floor(x)
  const yi = Math.floor(y)
  const tx = x - xi
  const ty = y - yi
  const sx = tx * tx * (3 - 2 * tx)
  const sy = ty * ty * (3 - 2 * ty)
  const mx = (q: number): number => ((q % fu) + fu) % fu
  const my = (q: number): number => ((q % fv) + fv) % fv
  const a = hash2(mx(xi), my(yi), seed)
  const b = hash2(mx(xi + 1), my(yi), seed)
  const c = hash2(mx(xi), my(yi + 1), seed)
  const d = hash2(mx(xi + 1), my(yi + 1), seed)
  return a + (b - a) * sx + (c - a) * sy + (a - b - c + d) * sx * sy
}

/** Honey-oak boards: long staggered planks, per-board tone, flowing grain lines and knots. */
function oak(px: Pixels, palette: readonly number[], seed: number): number {
  const { n, rgb, h, r } = px
  const rows = 10
  const rowH = n / rows
  const rnd = rng(seed)
  const joints: number[][] = []
  const tones: number[][] = []
  for (let i = 0; i < rows; i++) {
    const k = 1 + Math.floor(rnd() * 2)
    const off = rnd() * n
    joints.push(Array.from({ length: k }, (_, j) => (off + (j * n) / k + (rnd() - 0.5) * n * 0.1) % n).sort((x, y) => x - y))
    tones.push(Array.from({ length: k }, () => rnd()))
  }
  const pal = palette.map(hex)
  for (let y = 0; y < n; y++) {
    const row = Math.floor(y / rowH)
    const fy = (y - row * rowH) / rowH
    const js = joints[row]
    for (let x = 0; x < n; x++) {
      let b = js.findIndex((j) => x < j)
      if (b < 0) b = 0
      const tone = tones[row][b]
      const c = pal[Math.floor(tone * pal.length) % pal.length]
      const u = x / n
      const v = y / n
      const sd = seed + row * 31 + b * 7
      // Grain lines follow the board, bent by a slow warp; thin dark late-wood lines.
      const warp = vnoise2(u, v, 3, rows * 2, sd) * 0.9 + vnoise2(u, v, 9, rows * 4, sd + 1) * 0.25
      const line = Math.abs(Math.sin((fy * 9 + warp * 3 + tone * 5) * Math.PI))
      const late = Math.pow(1 - line, 6)
      const streak = vnoise2(u, v, 2, n / 4, sd + 2)
      const pore = vnoise2(u, v, n / 8, n / 2, seed + 3)
      let shade = 0.9 + (tone - 0.5) * 0.22 - 0.22 * late + 0.08 * (streak - 0.5) + 0.05 * (pore - 0.5)
      // A knot now and then, with rings around it.
      const kx = ((tone * 7919) % 1) * n
      const kdx = Math.min(Math.abs(x - kx), n - Math.abs(x - kx))
      const kd = Math.hypot(kdx * 0.45, (fy - 0.45) * rowH)
      const kr = rowH * 0.16
      if (tone > 0.7 && kd < kr * 2.2) {
        shade *= kd < kr ? 0.55 + 0.35 * (kd / kr) : 1 - 0.12 * Math.abs(Math.sin(kd * 0.9))
      }
      // Seams: dark gap with a soft bevel on both boards.
      const dEdge = Math.min(fy * rowH, (1 - fy) * rowH)
      let dEnd = Infinity
      for (const j of js) dEnd = Math.min(dEnd, Math.abs(x - j), n - Math.abs(x - j))
      const d = Math.min(dEdge, dEnd)
      const bevel = clamp01((d - 0.6) / 2.4)
      shade *= 0.38 + 0.62 * bevel
      const i = y * n + x
      rgb[i * 3] = c[0] * shade
      rgb[i * 3 + 1] = c[1] * shade
      rgb[i * 3 + 2] = c[2] * shade
      h[i] = bevel * 0.9 - late * 0.06 + pore * 0.03
      r[i] = 0.38 + 0.3 * (1 - bevel) + 0.12 * late + 0.08 * streak
    }
  }
  return 6
}

/** Glazed square tiles with grout; `colors` picks the tile colour from (i, j). */
function tiles(px: Pixels, count: number, grout: number, colors: (i: number, j: number) => number, seed: number, gloss: number): number {
  const { n, rgb, h, r } = px
  const cell = n / count
  const g = hex(grout)
  const gw = Math.max(2, cell * 0.045)
  for (let y = 0; y < n; y++) {
    for (let x = 0; x < n; x++) {
      const i = Math.floor(x / cell)
      const j = Math.floor(y / cell)
      const fx = x - i * cell
      const fy = y - j * cell
      const d = Math.min(fx, fy, cell - fx, cell - fy)
      const u = x / n
      const v = y / n
      const k = y * n + x
      const mottle = fbm(u, v, 6, 3, seed + i * 13 + j * 7)
      if (d < gw) {
        const gn = 0.9 + 0.15 * fbm(u, v, 64, 2, seed + 3)
        rgb[k * 3] = g[0] * gn
        rgb[k * 3 + 1] = g[1] * gn
        rgb[k * 3 + 2] = g[2] * gn
        h[k] = 0.1 * gn
        r[k] = 0.85
        continue
      }
      const c = hex(colors(i, j))
      const edge = clamp01((d - gw) / (cell * 0.08))
      const shade = 0.93 + 0.08 * mottle + 0.04 * (hash2(i, j, seed) - 0.5)
      rgb[k * 3] = c[0] * shade
      rgb[k * 3 + 1] = c[1] * shade
      rgb[k * 3 + 2] = c[2] * shade
      // Rounded tile edge, a faint wave in the glaze.
      h[k] = 0.35 + 0.65 * Math.sin(edge * Math.PI * 0.5) + 0.03 * mottle
      r[k] = gloss + 0.08 * mottle
    }
  }
  return 3.5
}

/** Lawn: thousands of short blades over a mottled base, clumps of lighter and darker grass. */
function lawn(px: Pixels, seed: number): number {
  const { n, rgb, h, r } = px
  for (let y = 0; y < n; y++) {
    for (let x = 0; x < n; x++) {
      const u = x / n
      const v = y / n
      const k = y * n + x
      const clump = fbm(u, v, 4, 4, seed)
      const fine = fbm(u, v, 96, 2, seed + 9)
      const base = [0.33 + 0.12 * clump, 0.6 + 0.16 * clump, 0.2 + 0.06 * clump]
      rgb[k * 3] = base[0] * (0.82 + 0.3 * fine)
      rgb[k * 3 + 1] = base[1] * (0.82 + 0.3 * fine)
      rgb[k * 3 + 2] = base[2] * (0.82 + 0.3 * fine)
      h[k] = fine * 0.5
      r[k] = 0.9
    }
  }
  const rnd = rng(seed + 1)
  const blades = Math.round(n * n * 0.06)
  for (let b = 0; b < blades; b++) {
    const x0 = rnd() * n
    const y0 = rnd() * n
    const len = 3 + rnd() * (n / 90)
    const ang = -Math.PI / 2 + (rnd() - 0.5) * 1.2
    const light = rnd()
    const tint: [number, number, number] = light > 0.6 ? [0.55, 0.86, 0.32] : light < 0.25 ? [0.2, 0.42, 0.12] : [0.36, 0.68, 0.2]
    for (let t = 0; t < len; t++) {
      const x = Math.round(x0 + Math.cos(ang) * t + n) % n
      const y = Math.round(y0 + Math.sin(ang) * t + n) % n
      const k = y * n + x
      const a = 0.55 * (1 - t / len) + 0.25
      rgb[k * 3] += (tint[0] * (0.7 + 0.5 * t / len) - rgb[k * 3]) * a
      rgb[k * 3 + 1] += (tint[1] * (0.7 + 0.5 * t / len) - rgb[k * 3 + 1]) * a
      rgb[k * 3 + 2] += (tint[2] * (0.7 + 0.5 * t / len) - rgb[k * 3 + 2]) * a
      h[k] = Math.max(h[k], 0.4 + 0.6 * (t / len))
    }
  }
  return 6
}

/** Garage concrete: pores, trowel clouds, hairline cracks, oil stains and saw-cut joints. */
function concrete(px: Pixels, seed: number): number {
  const { n, rgb, h, r } = px
  const rnd = rng(seed)
  const stains = Array.from({ length: 2 }, () => ({ x: rnd() * n, y: rnd() * n, s: n * (0.04 + rnd() * 0.05) }))
  for (let y = 0; y < n; y++) {
    for (let x = 0; x < n; x++) {
      const u = x / n
      const v = y / n
      const k = y * n + x
      const cloud = fbm(u, v, 5, 5, seed)
      const pores = vnoise((u * n) / 4, (v * n) / 4, n / 4, seed + 4)
      const crack = Math.abs(fbm(u, v, 3, 4, seed + 8) - 0.5)
      let shade = 0.82 + 0.14 * cloud - (pores > 0.95 ? 0.08 : 0)
      let height = 0.6 + 0.2 * cloud - (pores > 0.95 ? 0.3 : 0)
      // Hairline cracks only where a second, slower field allows (a few per slab, not a map).
      if (crack < 0.0035 && fbm(u, v, 2, 2, seed + 12) > 0.58) {
        shade *= 0.7
        height -= 0.4
      }
      for (const st of stains) {
        const dx = Math.min(Math.abs(x - st.x), n - Math.abs(x - st.x))
        const dy = Math.min(Math.abs(y - st.y), n - Math.abs(y - st.y))
        const d = Math.hypot(dx, dy * 1.3) / st.s
        if (d < 1) shade *= 0.8 + 0.2 * d * d
      }
      const joint = Math.min(x % (n / 2), y % (n / 2))
      if (joint < 2) {
        shade *= 0.55
        height = 0
      }
      rgb[k * 3] = 0.56 * shade
      rgb[k * 3 + 1] = 0.58 * shade
      rgb[k * 3 + 2] = 0.6 * shade
      h[k] = height
      r[k] = 0.75 + 0.15 * cloud - (shade < 0.6 ? 0.25 : 0)
    }
  }
  return 4
}

const FLOOR_PAINT: Readonly<Record<ZoneId, (px: Pixels) => number>> = {
  cocuk: (px) => oak(px, [0xc98e55, 0xbd8048, 0xd49a5e, 0xb87a44, 0xcf9458, 0xa96d3a], 11),
  mutfak: (px) => tiles(px, 4, 0xb8b0a4, (i, j) => ((i + j) % 2 === 0 ? 0xf3eee4 : 0x3e6f8f), 21, 0.32),
  banyo: (px) => tiles(px, 8, 0xd6e6e4, (i, j) => ((i * 3 + j * 5) % 7 === 0 ? 0x8fd6cf : (i + j) % 2 === 0 ? 0xe4f6f3 : 0xd3efeb), 31, 0.28),
  bahce: (px) => lawn(px, 41),
  garaj: (px) => concrete(px, 51),
}

export const floorSurface = (zone: ZoneId, n: number): SurfaceSet => surface(`floor-${zone}`, n, FLOOR_PAINT[zone])

/** Glazed wall tiles for the kitchen and the bathroom (lower walls). */
export const wallTileSurface = (zone: 'mutfak' | 'banyo', n: number): SurfaceSet => surface(`wall-${zone}`, n, (px) => zone === 'mutfak'
  ? tiles(px, 8, 0xc9c2b6, (i, j) => ((i * 7 + j * 3) % 11 === 0 ? 0xa9cbe2 : 0xf7f2e8), 61, 0.14)
  : tiles(px, 8, 0xc4dcd9, (i, j) => (j === 6 ? 0x58c7b8 : (i + j) % 2 === 0 ? 0xeaf7f5 : 0xdff2ef), 71, 0.12))

/** Close weave for rugs: tiny over-under loops (used as a detail normal map, repeated a lot). */
export const weaveSurface = (n: number): SurfaceSet => surface('weave', n, (px) => {
  const { n: N, rgb, h, r } = px
  const loops = N / 8
  for (let y = 0; y < N; y++) {
    for (let x = 0; x < N; x++) {
      const k = y * N + x
      const cx = (x / N) * loops
      const cy = (y / N) * loops
      const ix = Math.floor(cx)
      const iy = Math.floor(cy)
      const over = (ix + iy) % 2 === 0
      const fx = cx - ix
      const fy = cy - iy
      const along = over ? Math.sin(fx * Math.PI) : Math.sin(fy * Math.PI)
      const across = over ? Math.sin(fy * Math.PI) : Math.sin(fx * Math.PI)
      const fuzz = vnoise((x / N) * 128, (y / N) * 128, 128, 77)
      const v = 0.25 + 0.55 * along * across + 0.2 * fuzz
      rgb[k * 3] = rgb[k * 3 + 1] = rgb[k * 3 + 2] = 0.75 + 0.25 * v
      h[k] = v
      r[k] = 0.95
    }
  }
  return 7
})

/** Wallpaper paper grain and a faint embossed pattern, as a detail normal map. */
export const paperSurface = (n: number): SurfaceSet => surface('paper', n, (px) => {
  const { n: N, rgb, h, r } = px
  for (let y = 0; y < N; y++) {
    for (let x = 0; x < N; x++) {
      const k = y * N + x
      const g = fbm(x / N, y / N, 64, 3, 91)
      rgb[k * 3] = rgb[k * 3 + 1] = rgb[k * 3 + 2] = 0.94 + 0.06 * g
      h[k] = g
      r[k] = 0.85 + 0.1 * g
    }
  }
  return 2
})

/**
 * Toy-track deck, one 16 m piece per tile along v: glossy violet moulded plastic with two lane
 * grooves, raised edge lips, a recessed joint with puzzle tabs and rivets, and dashes.
 */
export const deckSurface = (n: number): SurfaceSet => surface('deck', n, (px) => {
  const { n: N, rgb, h, r } = px
  const violet = hex(0x9a7ef8)
  const deep = hex(0x6a4fd8)
  const dash = hex(0xffd34d)
  const white = [1, 1, 1]
  for (let y = 0; y < N; y++) {
    const v = y / N
    for (let x = 0; x < N; x++) {
      const u = x / N
      const k = y * N + x
      // Across the deck: darker toward the edges.
      const edgeT = Math.min(u, 1 - u)
      const t = clamp01(edgeT / 0.14)
      let c = [deep[0] + (violet[0] - deep[0]) * t, deep[1] + (violet[1] - deep[1]) * t, deep[2] + (violet[2] - deep[2]) * t]
      let height = 0.5
      let rough = 0.42
      const grain = fbm(u, v, 24, 3, 7)
      // Edge lines.
      if (Math.abs(u - 0.05) < 0.012 || Math.abs(u - 0.95) < 0.012) c = white.map((w, i) => w * 0.92 + c[i] * 0.08)
      // Lane grooves: recessed with a light catch on one wall.
      for (const g of [0.3, 0.7]) {
        const d = Math.abs(u - g)
        if (d < 0.024) {
          height = 0.5 - 0.35 * Math.cos((d / 0.024) * Math.PI * 0.5)
          c = c.map((x2) => x2 * 0.72)
          rough = 0.35
        }
      }
      // Centre dashes.
      const dv = (v * 4) % 1
      if (Math.abs(u - 0.5) < 0.022 && dv > 0.1 && dv < 0.5) {
        c = [...dash]
        height = 0.56
      }
      // Joint at v = 0 with puzzle tabs.
      const dj = Math.min(v, 1 - v) * N
      const tabs = [0.18, 0.82].some((tx) => Math.hypot((u - tx) * N, v * N - 6) < 13 && v * N > 0)
      if (dj < 3 && !tabs) {
        c = c.map((x2) => x2 * 0.42)
        height = 0.05
        rough = 0.6
      } else if (tabs) {
        const dd = Math.min(...[0.18, 0.82].map((tx) => Math.hypot((u - tx) * N, v * N - 6)))
        if (dd > 10.5) {
          c = c.map((x2) => x2 * 0.5)
          height = 0.15
        }
      }
      // Rivets.
      for (const rx of [0.06, 0.94]) {
        for (const ry of [26 / N, 1 - 20 / N]) {
          const dr = Math.hypot((u - rx) * N, (v - ry) * N)
          if (dr < 4.5) {
            c = c.map((x2) => x2 * 0.6 + 0.4)
            height = 0.5 + 0.4 * Math.cos((dr / 4.5) * Math.PI * 0.5)
          }
        }
      }
      const shade = 0.96 + 0.06 * grain
      rgb[k * 3] = c[0] * shade
      rgb[k * 3 + 1] = c[1] * shade
      rgb[k * 3 + 2] = c[2] * shade
      h[k] = height + grain * 0.015
      r[k] = rough + 0.06 * grain
    }
  }
  return 6
})
