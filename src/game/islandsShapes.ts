/**
 * The floating island body: a softly domed top whose frosting / snow / grass has a thick
 * rounded lip and drips over the rim, a soil band, and a sculpted, strata-banded rock
 * underside with stalactites (the classic "floating island" silhouette of the concept art).
 */
import * as THREE from 'three'
import type { ThemeId } from '../sim/track'
import { angleNoise, col, type Rng } from './islandsGeo'

export interface IslandStyle {
  readonly topCentre: string
  readonly top: string
  /** Colour of the rim coat that drips down the side (frosting, snow, grass). */
  readonly drip: string
  readonly side: string
  readonly under: string
  readonly tip: string
  /** How far the coat drips down the side band (0..1 of the band). */
  readonly dripLen: number
}

const STYLES: Readonly<Record<ThemeId, readonly IslandStyle[]>> = {
  candy: [
    { topCentre: '#ffd6ec', top: '#ffaad3', drip: '#fff4fa', side: '#cf9160', under: '#a5643f', tip: '#6e3e30', dripLen: 0.85 },
    { topCentre: '#d4ffe9', top: '#97ecc4', drip: '#ff8cc6', side: '#d39a68', under: '#a5643f', tip: '#6e3e30', dripLen: 0.8 },
    { topCentre: '#fff1c4', top: '#ffd98a', drip: '#b48cff', side: '#c98458', under: '#9a5a3e', tip: '#663a2c', dripLen: 0.75 },
  ],
  ice: [
    { topCentre: '#ffffff', top: '#eef8ff', drip: '#ffffff', side: '#a6dcff', under: '#6cb4ee', tip: '#3a78c8', dripLen: 0.7 },
    { topCentre: '#ffffff', top: '#e2f4ff', drip: '#f4fbff', side: '#8fd0fb', under: '#5aa4e6', tip: '#2f68bb', dripLen: 0.6 },
  ],
  volcano: [
    { topCentre: '#8a6656', top: '#6e4f46', drip: '#ff8a2e', side: '#8a5a44', under: '#6a4436', tip: '#3e2a26', dripLen: 0.4 },
    { topCentre: '#94705c', top: '#76564a', drip: '#ffb03a', side: '#7c4f3c', under: '#5e3c32', tip: '#352422', dripLen: 0.3 },
  ],
  water: [
    { topCentre: '#b5f07a', top: '#86d957', drip: '#5fc24a', side: '#c38c5c', under: '#91644a', tip: '#5e4032', dripLen: 0.55 },
    { topCentre: '#c4f58a', top: '#7fd35a', drip: '#58b844', side: '#b98052', under: '#8a5e44', tip: '#59402f', dripLen: 0.5 },
  ],
}

export function islandStyle(theme: ThemeId, r: Rng): IslandStyle {
  const list = STYLES[theme]
  return list[Math.floor(r() * list.length) % list.length]
}

export interface IslandBody {
  readonly geo: THREE.BufferGeometry
  /** Height of the top surface at a horizontal distance from the centre (local, y = 0 at rim). */
  topY(dist: number): number
  /** Radius of the rim. */
  readonly r: number
  /** Depth of the hanging cone below the rim. */
  readonly depth: number
  /** Height of the side band between rim and cone. */
  readonly band: number
  /** Actual rim radius at an angle (the outline is irregular). */
  rimAt(angle: number): number
}

const tmp = new THREE.Color()
const tmp2 = new THREE.Color()

/** Smooth 2D value noise: periodic over the angle `a` (freq cells), open along `t`. */
function ringNoise(a: number, t: number, freq: number, tCells: number, seed: number): number {
  const ti = t * tCells
  const i = Math.floor(ti)
  const f = ti - i
  const u = f * f * (3 - 2 * f)
  return angleNoise(a, freq, seed + i * 13.37) * (1 - u) + angleNoise(a, freq, seed + (i + 1) * 13.37) * u
}

/**
 * Builds a body of rim radius r with the top centre at y = dome, rim at y = 0, and the rock
 * tip at y = −depth − band. Centred on the origin.
 *
 * One smooth, seamless surface (shared vertices, smooth normals): a domed top whose coat
 * (frosting, grass, snow) has real thickness and a rounded, overhanging lip with a shadowed
 * tuck under it, a soil band, then a sculpted rock underside narrowing to a tip, its silhouette
 * pushed in and out by 2D noise and painted in wobbly sediment strata that darken with depth.
 * Coat drips and hanging stalactites are separate smooth pieces. `detail` 0 (Low) keeps
 * roughly the old triangle count; 1 adds rings and the extra pieces.
 */
export function islandBody(r: number, depth: number, style: IslandStyle, rnd: Rng, segments?: number, detail = 1): IslandBody {
  const hi = detail >= 1
  const seg = segments ?? Math.max(12, Math.min(26, Math.round(r * 0.9)))
  const seed = rnd() * 1000
  const dome = r * 0.07
  const band = Math.max(1.4, r * 0.16)
  const topRings: [number, number][] = hi
    ? [[0, dome], [0.45, dome * 0.88], [0.72, dome * 0.62], [0.88, dome * 0.36], [0.96, dome * 0.14]]
    : [[0, dome], [0.45, dome * 0.88], [0.8, dome * 0.5], [0.95, dome * 0.15]]
  // The coat's rounded lip: over the edge, bulging out, then tucked back in.
  const lipRings: [number, number][] = hi
    ? [[1.01, -band * 0.05], [1.045, -band * 0.18], [1.035, -band * 0.34], [0.985, -band * 0.42]]
    : [[1.04, -band * 0.18], [0.985, -band * 0.42]]
  const soilRings: [number, number][] = hi ? [[1.0, -band * 0.6], [1.015, -band * 0.82], [1.0, -band]] : [[1.0, -band * 0.6], [1.0, -band]]
  const nUnder = hi ? 8 : 5
  const underRings: [number, number][] = []
  for (let i = 1; i <= nUnder; i++) {
    const t = i / nUnder
    // Full shoulders, then a long taper to a point: the classic floating-rock silhouette.
    const f = i === nUnder ? 0.015 : 0.98 * Math.pow(1 - t, 0.75) * (1 - 0.12 * Math.sin(t * Math.PI))
    underRings.push([f, -band - depth * t])
  }
  const rings = [...topRings, ...lipRings, ...soilRings, ...underRings]
  const nTop = topRings.length
  const nLip = lipRings.length
  const nSoil = soilRings.length
  const outline = (a: number): number => 0.86 + 0.24 * angleNoise(a, 7, seed)
  const dripFor = (a: number): number => style.dripLen * (0.35 + 0.65 * angleNoise(a, 11, seed + 3) ** 1.5)

  const cTopC = col(style.topCentre)
  const cTop = col(style.top)
  const cDrip = col(style.drip)
  const cSide = col(style.side)
  const cUnder = col(style.under)
  const cTip = col(style.tip)
  const pos: number[] = []
  const colArr: number[] = []
  const totalDepth = depth + band
  rings.forEach(([f, y], i) => {
    const under = i >= nTop + nLip + nSoil
    const t = under ? (-y - band) / depth : 0
    for (let j = 0; j < seg; j++) {
      const a = (j / seg) * Math.PI * 2
      let rr = r * f * outline(a)
      let yy = y
      if (under) {
        // Sculpt: big lumps and smaller knobs, strongest mid-way down, none at the tip.
        const k = Math.sin(Math.min(1, t * 1.15) * Math.PI) * 0.9 + 0.1
        const n1 = ringNoise(a, t, 6, 4, seed + 5) - 0.5
        const n2 = ringNoise(a, t, 15, 9, seed + 9) - 0.5
        // Vertical ridges (columnar rock) on top of the lumps.
        const ridge = 1 - Math.abs(angleNoise(a, 23, seed + 41) * 2 - 1)
        rr *= 1 + (n1 * 0.5 + n2 * 0.22 + (ridge - 0.5) * 0.12) * k
        yy += (ringNoise(a, t, 9, 5, seed + 17) - 0.5) * band * 0.6 * k
      }
      pos.push(Math.cos(a) * rr, yy, Math.sin(a) * rr)
      if (i < nTop) tmp.copy(cTopC).lerp(cTop, Math.min(1, f * 1.1))
      else if (i < nTop + nLip) {
        // The coat's edge: its own colour, a touch darker in the tuck underneath.
        tmp.copy(cDrip)
        if (i === nTop + nLip - 1) tmp.multiplyScalar(0.78)
      } else if (!under) {
        const depthIn = -y / band
        tmp.copy(depthIn < dripFor(a) ? cDrip : cSide)
        // Shadowed crevice right under the lip.
        if (i === nTop + nLip) tmp.multiplyScalar(0.72)
      } else {
        // Sediment strata: wobbly bands alternating tones, darkening towards the tip.
        const wob = (angleNoise(a, 5, seed + 21) - 0.5) * band * 0.9
        const layer = Math.floor((-yy + wob) / (band * 0.85))
        const shade = layer % 3 === 0 ? 1.08 : layer % 3 === 1 ? 0.9 : 1
        tmp.copy(cSide).lerp(cUnder, Math.min(1, t * 2.2))
        tmp2.copy(cUnder).lerp(cTip, Math.pow(Math.max(0, (t - 0.35) / 0.65), 1.2))
        if (t > 0.45) tmp.copy(tmp2)
        else tmp.lerp(tmp2, (t / 0.45) * 0.5)
        tmp.multiplyScalar(shade * (0.94 + 0.12 * ringNoise(a, t, 11, 6, seed + 33)))
        // Just under the soil band the rock sits in the island's own shade.
        if (t < 0.12) tmp.multiplyScalar(0.8 + t * 1.6)
      }
      colArr.push(tmp.r, tmp.g, tmp.b)
    }
  })
  const idx: number[] = []
  for (let i = 0; i < rings.length - 1; i++) {
    for (let j = 0; j < seg; j++) {
      const a = i * seg + j
      const b = (i + 1) * seg + j
      const c = i * seg + ((j + 1) % seg)
      const d = (i + 1) * seg + ((j + 1) % seg)
      idx.push(a, c, b, c, d, b)
    }
  }
  const body = new THREE.BufferGeometry()
  body.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3))
  body.setAttribute('color', new THREE.Float32BufferAttribute(colArr, 3))
  body.setIndex(idx)
  body.computeVertexNormals()
  const parts: THREE.BufferGeometry[] = [body]

  if (hi) {
    // Coat drips: rounded tongues running down over the lip and the soil band.
    const nd = Math.round(1 + r * 0.12 + rnd() * 2)
    for (let k = 0; k < nd; k++) {
      const a = rnd() * Math.PI * 2
      const R = r * outline(a)
      const len = band * (0.45 + style.dripLen * 0.6) * (0.6 + rnd() * 0.6)
      const w = Math.max(0.35, band * 0.16) * (0.7 + rnd() * 0.6)
      const g = new THREE.SphereGeometry(1, 6, 4)
      g.scale(w * 0.7, len * 0.5, w)
      g.translate(R * 1.02, -band * 0.3 - len * 0.42, 0)
      g.rotateY(-a)
      parts.push(paintSolid(g, cDrip))
    }
    // Stalactites hanging off the underside.
    const ns = Math.round(1 + rnd() * (r > 10 ? 3 : 1.5))
    for (let k = 0; k < ns; k++) {
      const a = rnd() * Math.PI * 2
      const t = 0.15 + rnd() * 0.45
      const ui = Math.min(nUnder - 1, Math.floor(t * nUnder))
      const [f, y] = underRings[ui]
      const R = r * f * outline(a) * 0.8
      const h = totalDepth * (0.18 + rnd() * 0.22)
      const w = Math.max(0.4, h * 0.16)
      const prof: [number, number][] = [[w, 0.6], [w * 0.9, -h * 0.1], [w * 0.45, -h * 0.55], [0.02, -h]]
      const g = new THREE.LatheGeometry(prof.map(([x, yy]) => new THREE.Vector2(x, yy)), 6)
      const pc = g.getAttribute('position')
      const cc = new Float32Array(pc.count * 3)
      for (let v = 0; v < pc.count; v++) {
        const kk = Math.min(1, Math.max(0, -pc.getY(v) / h))
        tmp.copy(cUnder).lerp(cTip, kk * 0.9)
        cc.set([tmp.r, tmp.g, tmp.b], v * 3)
      }
      g.setAttribute('color', new THREE.BufferAttribute(cc, 3))
      g.deleteAttribute('uv')
      g.translate(Math.cos(a) * R, y, Math.sin(a) * R)
      parts.push(g)
    }
  }
  const merged = mergeParts(parts)

  const topY = (dist: number): number => {
    const f = dist / r
    for (let i = 0; i < topRings.length - 1; i++) {
      const [f0, y0] = topRings[i]
      const [f1, y1] = topRings[i + 1]
      if (f <= f1) return y0 + ((y1 - y0) * (f - f0)) / (f1 - f0)
    }
    const [fl, yl] = topRings[topRings.length - 1]
    return yl * Math.max(0, (1 - f) / (1 - fl))
  }
  return { geo: merged, topY, r: r * 0.86, depth: totalDepth, band, rimAt: (a) => r * (0.86 + 0.24 * angleNoise(a, 7, seed)) }
}

function paintSolid(g: THREE.BufferGeometry, c: THREE.Color): THREE.BufferGeometry {
  const n = g.getAttribute('position').count
  const cc = new Float32Array(n * 3)
  for (let i = 0; i < n; i++) cc.set([c.r, c.g, c.b], i * 3)
  g.setAttribute('color', new THREE.BufferAttribute(cc, 3))
  g.deleteAttribute('uv')
  return g
}

/** Non-indexed merge of position / normal / colour parts. */
function mergeParts(parts: THREE.BufferGeometry[]): THREE.BufferGeometry {
  const flat = parts.map((g) => (g.index !== null ? g.toNonIndexed() : g))
  let n = 0
  for (const g of flat) n += g.getAttribute('position').count
  const P = new Float32Array(n * 3)
  const N = new Float32Array(n * 3)
  const C = new Float32Array(n * 3)
  let o = 0
  for (const g of flat) {
    P.set(g.getAttribute('position').array as Float32Array, o * 3)
    N.set(g.getAttribute('normal').array as Float32Array, o * 3)
    C.set(g.getAttribute('color').array as Float32Array, o * 3)
    o += g.getAttribute('position').count
  }
  for (const g of new Set([...parts, ...flat])) g.dispose()
  const out = new THREE.BufferGeometry()
  out.setAttribute('position', new THREE.BufferAttribute(P, 3))
  out.setAttribute('normal', new THREE.BufferAttribute(N, 3))
  out.setAttribute('color', new THREE.BufferAttribute(C, 3))
  return out
}

/** Glowing lava veins running from the rim down the rocky cone of a volcano island. */
export function lavaVeins(body: IslandBody, rnd: Rng): THREE.BufferGeometry[] {
  const out: THREE.BufferGeometry[] = []
  const hot = col('#ffcf3a')
  const warm = col('#ff4a12')
  const n = 2 + Math.floor(rnd() * 3)
  for (let i = 0; i < n; i++) {
    const a = rnd() * Math.PI * 2
    const R = body.rimAt(a)
    const prof: [number, number, number][] = [
      [R * 1.03, 0.05, 1],
      [R * 1.06, -body.band * 0.6, 0.85],
      [R * 0.95, -body.band - (body.depth - body.band) * 0.12, 0.6],
      [R * 0.78, -body.band - (body.depth - body.band) * 0.3, 0.3],
    ]
    const w = 0.5 + rnd() * 0.5 + R * 0.025
    const pos: number[] = []
    const cl: number[] = []
    const side = new THREE.Vector3(-Math.sin(a), 0, Math.cos(a))
    const pt = (k: number, sgn: number): THREE.Vector3 => {
      const [rr, y, ww] = prof[k]
      return new THREE.Vector3(Math.cos(a) * rr, y, Math.sin(a) * rr).addScaledVector(side, sgn * w * ww)
    }
    for (let k = 0; k < prof.length - 1; k++) {
      const quad = [pt(k, 1), pt(k, -1), pt(k + 1, 1), pt(k, -1), pt(k + 1, -1), pt(k + 1, 1)]
      quad.forEach((p, qi) => {
        pos.push(p.x, p.y, p.z)
        const kk = qi === 2 || qi === 4 || qi === 5 ? k + 1 : k
        tmp.copy(hot).lerp(warm, kk / (prof.length - 1))
        cl.push(tmp.r, tmp.g, tmp.b)
      })
    }
    const g = new THREE.BufferGeometry()
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3))
    g.setAttribute('color', new THREE.Float32BufferAttribute(cl, 3))
    out.push(g)
  }
  return out
}
