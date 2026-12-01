/**
 * Static road furniture merged into one neon-metal mesh: a jersey barrier along each lane
 * edge (concrete profile, neon reflector strip, steel top rail on posts with a glowing gold
 * cap), the sidewalk's outer parapet with a handrail, and the hammerhead piers that hold the
 * deck above the city floor. A pier never lands on a road that passes underneath.
 */
import * as THREE from 'three'
import type { Frame, Track } from '../../sim/track'
import type { KaosCircuit } from '../tracks/index'
import { BARRIER_IN, BARRIER_W, DEPTH, PARAPET_H, PARAPET_W, WALK_OUT, WALK_Y } from './deck'
import { neonMetal } from './materials'

const RAIL_STEP = 3.6
const PIER_STEP = 42
/** Jersey barrier profile from the lane edge: (across, up), inner face first. */
const JERSEY: readonly (readonly [number, number])[] = [
  [0, 0], [0.06, 0.08], [0.16, 0.32], [0.2, 0.8], [0.26, 0.86], [BARRIER_W - 0.12, 0.86], [BARRIER_W - 0.06, 0.8], [BARRIER_W, WALK_Y],
]

class Builder {
  readonly pos: number[] = []
  readonly nor: number[] = []
  readonly col: number[] = []
  readonly glow: number[] = []

  /** Quad a-b-c-d (counter-clockwise seen from outside). */
  quad(a: THREE.Vector3, b: THREE.Vector3, c: THREE.Vector3, d: THREE.Vector3, color: THREE.Color, g: number): void {
    const n = new THREE.Vector3().subVectors(b, a).cross(new THREE.Vector3().subVectors(d, a))
    if (n.lengthSq() < 1e-12) n.subVectors(c, b).cross(new THREE.Vector3().subVectors(d, b))
    n.normalize()
    for (const p of [a, b, c, a, c, d]) {
      this.pos.push(p.x, p.y, p.z)
      this.nor.push(n.x, n.y, n.z)
      this.col.push(color.r, color.g, color.b)
      this.glow.push(g)
    }
  }

  /** A box given its 8 corners: bottom 0-3 and top 4-7, both counter-clockwise from above. */
  box(c: readonly THREE.Vector3[], color: THREE.Color, g: number, topColor = color, topGlow = g): void {
    this.quad(c[4], c[5], c[6], c[7], topColor, topGlow)
    this.quad(c[3], c[2], c[1], c[0], color, g)
    for (let i = 0; i < 4; i++) {
      const j = (i + 1) % 4
      this.quad(c[i], c[j], c[j + 4], c[i + 4], color, g)
    }
  }

  geometry(): THREE.BufferGeometry {
    const geo = new THREE.BufferGeometry()
    geo.setAttribute('position', new THREE.Float32BufferAttribute(this.pos, 3))
    geo.setAttribute('normal', new THREE.Float32BufferAttribute(this.nor, 3))
    geo.setAttribute('color', new THREE.Float32BufferAttribute(this.col, 3))
    geo.setAttribute('aGlow', new THREE.Float32BufferAttribute(this.glow, 1))
    geo.computeBoundingSphere()
    return geo
  }
}

const at = (f: Frame, d: number, y: number): THREE.Vector3 =>
  new THREE.Vector3(f.pos.x + f.left.x * d + f.up.x * y, f.pos.y + f.left.y * d + f.up.y * y, f.pos.z + f.left.z * d + f.up.z * y)

/**
 * A continuous rail piece between two frames: top and both long sides only (the end caps of
 * consecutive pieces touch and the underside sits on the deck, so neither is ever seen).
 */
function sweep(b: Builder, fa: Frame, fb: Frame, d0: number, d1: number, y0: number, y1: number, color: THREE.Color, g: number, top = color, topGlow = g): void {
  const [lo, hi] = d0 < d1 ? [d0, d1] : [d1, d0]
  b.quad(at(fa, lo, y1), at(fa, hi, y1), at(fb, hi, y1), at(fb, lo, y1), top, topGlow)
  b.quad(at(fa, hi, y0), at(fb, hi, y0), at(fb, hi, y1), at(fa, hi, y1), color, g)
  b.quad(at(fb, lo, y0), at(fa, lo, y0), at(fa, lo, y1), at(fb, lo, y1), color, g)
}

/** Box spanning two frames across [d0, d1] and up [y0, y1]. */
function span(b: Builder, fa: Frame, fb: Frame, d0: number, d1: number, y0: number, y1: number, color: THREE.Color, g: number, top?: THREE.Color, topGlow?: number): void {
  const [lo, hi] = d0 < d1 ? [d0, d1] : [d1, d0]
  const corners = [at(fa, lo, y0), at(fa, hi, y0), at(fb, hi, y0), at(fb, lo, y0), at(fa, lo, y1), at(fa, hi, y1), at(fb, hi, y1), at(fb, lo, y1)]
  // keep the corners counter-clockwise from above whichever way the frames run
  b.box(corners, color, g, top, topGlow)
}

/** The jersey profile swept between two frames on one side (side = +1 left, −1 right). */
function jersey(b: Builder, fa: Frame, fb: Frame, edge: number, side: number, concrete: THREE.Color, strip: THREE.Color): void {
  for (let i = 0; i < JERSEY.length - 1; i++) {
    const [e0, y0] = JERSEY[i]
    const [e1, y1] = JERSEY[i + 1]
    const d0 = side * (edge + e0)
    const d1 = side * (edge + e1)
    const p = [at(fa, d0, y0), at(fb, d0, y0), at(fb, d1, y1), at(fa, d1, y1)]
    if (side > 0) b.quad(p[0], p[1], p[2], p[3], concrete, 0)
    else b.quad(p[3], p[2], p[1], p[0], concrete, 0)
  }
  // the reflector strip: a thin glowing band set into the sloped face
  const s0 = side * (edge + 0.11)
  const s1 = side * (edge + 0.135)
  const q = [at(fa, s0 + side * 0.012, 0.2), at(fb, s0 + side * 0.012, 0.2), at(fb, s1 + side * 0.012, 0.27), at(fa, s1 + side * 0.012, 0.27)]
  if (side > 0) b.quad(q[0], q[1], q[2], q[3], strip, 2.4)
  else b.quad(q[3], q[2], q[1], q[0], strip, 2.4)
}

/** True when a road passes under (x, z) within `r` metres, lower than `top`. */
function roadBelow(track: Track, c: KaosCircuit, s: number, x: number, z: number, top: number, r: number): boolean {
  const L = c.lapLen
  for (let q = 0; q < L; q += 4) {
    const along = Math.min(Math.abs(q - s), L - Math.abs(q - s))
    if (along < 30) continue
    const p = track.frameAt(L + q).pos
    if (p.y < top && Math.hypot(p.x - x, p.z - z) < r) return true
  }
  return false
}

/** Lap-relative s of every pier: one each PIER_STEP, unless a road passes underneath. */
export function pierSites(track: Track, c: KaosCircuit, groundY: number): number[] {
  const L = c.lapLen
  const hw = c.spec.width / 2
  const out: number[] = []
  for (let s = 10; s < L; s += PIER_STEP) {
    const f = track.frameAt(L + s)
    const top = f.pos.y - DEPTH
    if (top - groundY < 4) continue
    if (roadBelow(track, c, s, f.pos.x, f.pos.z, top, hw + WALK_OUT + 4)) continue
    out.push(s)
  }
  return out
}

/** `low`: rails swept in longer pieces (half the triangles). */
export function buildStructures(track: Track, c: KaosCircuit, groundY: number, low = false): THREE.Mesh {
  const b = new Builder()
  const L = c.lapLen
  const hw = c.spec.width / 2
  const concrete = new THREE.Color(0x2b2e3d)
  const steel = new THREE.Color(0x3a3f52)
  const dark = new THREE.Color(0x15172a)
  const gold = new THREE.Color(0xffb02e)
  const pa = new THREE.Color(c.palette.a)
  const pb = new THREE.Color(c.palette.b)
  const n = Math.floor(L / (RAIL_STEP * (low ? 1.6 : 1)))
  const step = L / n
  for (let i = 0; i < n; i++) {
    const fa = track.frameAt(L + i * step)
    const fb = track.frameAt(L + (i + 1) * step)
    for (const side of [1, -1]) {
      jersey(b, fa, fb, hw + BARRIER_IN, side, concrete, side > 0 ? pa : pb)
      // steel top rail on posts, gold cap
      const r0 = side * (hw + BARRIER_IN + 0.24)
      const r1 = side * (hw + BARRIER_IN + 0.36)
      sweep(b, fa, fb, r0, r1, 1.06, 1.16, steel, 0, gold, 2.4)
      if (i % 2 === 0) {
        const fp = track.frameAt(L + i * step + 0.12)
        span(b, fa, fp, side * (hw + BARRIER_IN + 0.26), side * (hw + BARRIER_IN + 0.34), 0.86, 1.06, steel, 0)
      }
      // outer parapet with a handrail and a low glow line on its inner face
      const o1 = side * (hw + WALK_OUT)
      const o0 = side * (hw + WALK_OUT - PARAPET_W)
      sweep(b, fa, fb, o0, o1, WALK_Y, WALK_Y + PARAPET_H, concrete, 0, steel, 0)
      const g0 = o0 - side * 0.02
      if (side > 0) b.quad(at(fb, g0, WALK_Y + 0.1), at(fa, g0, WALK_Y + 0.1), at(fa, g0, WALK_Y + 0.14), at(fb, g0, WALK_Y + 0.14), pa, 1.6)
      else b.quad(at(fa, g0, WALK_Y + 0.1), at(fb, g0, WALK_Y + 0.1), at(fb, g0, WALK_Y + 0.14), at(fa, g0, WALK_Y + 0.14), pb, 1.6)
    }
  }
  // hammerhead piers: a chamfered column, a cap beam under the deck, bearings and a glow collar
  for (const s of pierSites(track, c, groundY)) {
    const f = track.frameAt(L + s)
    const top = f.pos.y - DEPTH
    const fa = track.frameAt(L + s - 1.4)
    const fb = track.frameAt(L + s + 1.4)
    const flat = (fr: Frame, d: number, y: number): THREE.Vector3 => new THREE.Vector3(fr.pos.x + fr.left.x * d, y, fr.pos.z + fr.left.z * d)
    const box = (a: Frame, z: Frame, w: number, y0: number, y1: number): THREE.Vector3[] => [flat(a, -w, y0), flat(a, w, y0), flat(z, w, y0), flat(z, -w, y0), flat(a, -w, y1), flat(a, w, y1), flat(z, w, y1), flat(z, -w, y1)]
    const capY = top - 1.4
    b.box(box(track.frameAt(L + s - 2.4), track.frameAt(L + s + 2.4), 2.4, groundY, groundY + 0.6), concrete, 0)
    b.box(box(fa, fb, 1.3, groundY + 0.6, capY), concrete, 0)
    // chamfer strips on the column's four corners read as an octagon from afar
    b.box(box(track.frameAt(L + s - 1.55), track.frameAt(L + s + 1.55), 1.05, groundY + 0.6, capY), concrete, 0)
    b.box(box(track.frameAt(L + s - 1.8), track.frameAt(L + s + 1.8), hw * 0.72, capY, top - 0.25), concrete, 0, concrete, 0)
    for (const d of [-hw * 0.5, 0, hw * 0.5]) {
      const ba = track.frameAt(L + s - 0.6)
      const bb = track.frameAt(L + s + 0.6)
      b.box([flat(ba, d - 0.6, top - 0.25), flat(ba, d + 0.6, top - 0.25), flat(bb, d + 0.6, top - 0.25), flat(bb, d - 0.6, top - 0.25), flat(ba, d - 0.6, top), flat(ba, d + 0.6, top), flat(bb, d + 0.6, top), flat(bb, d - 0.6, top)], steel, 0)
    }
    b.box(box(track.frameAt(L + s - 1.85), track.frameAt(L + s + 1.85), hw * 0.72 + 0.04, capY + 0.35, capY + 0.55), pa, 2.2)
    b.box(box(track.frameAt(L + s - 1.5), track.frameAt(L + s + 1.5), 1.38, groundY + 3, groundY + 3.35), pb, 1.4)
    b.box(box(track.frameAt(L + s - 1.5), track.frameAt(L + s + 1.5), 1.36, groundY + 0.6, groundY + 0.9), dark, 0)
  }
  const mesh = new THREE.Mesh(b.geometry(), neonMetal({ roughness: 0.55, metalness: 0.35, side: THREE.DoubleSide }))
  mesh.frustumCulled = false
  return mesh
}
