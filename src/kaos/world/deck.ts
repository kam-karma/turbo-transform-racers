/**
 * The elevated deck's cross-section and the street furniture rhythm, shared by the road
 * mesh, the barriers, the lamps and the arches so nothing overlaps: the roadway (±half
 * width), a jersey barrier on its edge, a raised sidewalk with lamps and an outer parapet.
 */
import type { KaosCircuit } from '../tracks/index'

/** A gutter between the lane edge and the barrier: car bodies at the wall line stay clear of it. */
export const BARRIER_IN = 0.35
/** Barrier footprint width; the road surface runs under it. */
export const BARRIER_W = 0.55
/** Sidewalk: top height and outer edge (from the lane edge). */
export const WALK_Y = 0.16
export const WALK_OUT = 3.4
/** Outer parapet thickness and height above the sidewalk. */
export const PARAPET_W = 0.32
export const PARAPET_H = 0.95
/** Deck thickness under the road. */
export const DEPTH = 1.6
/** Lamps stand this far from the lane edge (on the sidewalk, by the parapet). */
export const LAMP_OUT = WALK_OUT - PARAPET_W - 0.45
export const LAMP_STEP = 46

/** Arch tunnels: lap fractions, arches per tunnel and their spacing (m). */
export const ARCH_TUNNELS: readonly number[] = [0.3, 0.63, 0.93]
export const ARCH_N = 7
export const ARCH_STEP = 9
/** Arch radius over the lane half width: the feet land on the sidewalk. */
export const ARCH_OUT = 1.75
/** The start / finish gate arches (s offsets from the line). */
export const GATE_S: readonly number[] = [-3, 3]

/** Lap-relative stretches (s0, s1) kept clear of lamps and kiosks: the arches and the gate. */
export function archZones(c: KaosCircuit): [number, number][] {
  const L = c.lapLen
  const zones: [number, number][] = ARCH_TUNNELS.map((u) => [u * L - 4, u * L + (ARCH_N - 1) * ARCH_STEP + 4])
  zones.push([L - 8, L], [0, 8])
  return zones
}

export interface LampSite {
  /** Lap-relative s and side (+1 left, −1 right). */
  readonly s: number
  readonly side: number
}

/** Lamps on both sidewalks, staggered, skipping the arch zones (half as many on low quality). */
export function lampSites(c: KaosCircuit, decor = 1): LampSite[] {
  const zones = archZones(c)
  const out: LampSite[] = []
  const n = Math.floor((c.lapLen / LAMP_STEP) * (decor < 0.75 ? 0.5 : 1))
  const step = c.lapLen / n
  for (let k = 0; k < n; k++) {
    for (const side of [1, -1]) {
      const s = k * step + (side > 0 ? 0 : step / 2) + 10
      if (zones.some(([a, b]) => s > a - 2 && s < b + 2)) continue
      out.push({ s: s % c.lapLen, side })
    }
  }
  return out
}
