/**
 * Street furniture on the deck's sidewalks, from the Blender kit: highway lamps leaning
 * over the lanes on both sides (staggered, clear of the arches) and vending-machine kiosks
 * against the parapet. The lamps also light the road: the nearest heads go to the road
 * shader every frame for light pools and wet reflections.
 */
import * as THREE from 'three'
import type { Track } from '../../sim/track'
import type { KaosCircuit } from '../tracks/index'
import { archZones, lampSites, LAMP_OUT, PARAPET_W, WALK_OUT, WALK_Y } from './deck'
import { kitMaterial, PropField, type Kit, type PropItem } from './kit'
import { rand } from './layout'
import { MAX_LAMPS } from './road'

/** The lamp head relative to the lamp's base (kit model, metres). */
const HEAD = new THREE.Vector3(0, 8.22, 3.36)
const KIOSK_STEP = 170

export interface Street {
  readonly group: THREE.Group
  /** The MAX_LAMPS lamp heads nearest the camera, intensity in w (fading at the edge of the set). */
  nearestLamps(cam: THREE.Vector3): THREE.Vector4[]
  update(cam: THREE.Vector3): void
  dispose(): void
}

/** A basis standing upright at the side of the road, its +Z facing the lanes. */
function facingRoad(track: Track, s: number, side: number, d: number, y: number): THREE.Matrix4 {
  const f = track.frameAt(s)
  const p = track.toWorld(s, d, y)
  const z = new THREE.Vector3(-f.left.x * side, 0, -f.left.z * side).normalize()
  const up = new THREE.Vector3(0, 1, 0)
  const x = new THREE.Vector3().crossVectors(up, z).normalize()
  return new THREE.Matrix4().makeBasis(x, up, z).setPosition(p.x, p.y, p.z)
}

export function buildStreet(track: Track, c: KaosCircuit, kit: Kit | null, decor: number): Street {
  const L = c.lapLen
  const hw = c.spec.width / 2
  const field = new PropField(decor)
  const mat = kitMaterial()
  const heads: THREE.Vector3[] = []
  const lampItems: PropItem[] = []
  const glowA = new THREE.Color(c.palette.a)
  const glowB = new THREE.Color(c.palette.b)
  const sites = lampSites(c, decor)
  for (const site of sites) {
    const m = facingRoad(track, L + site.s, site.side, site.side * (hw + LAMP_OUT), WALK_Y)
    lampItems.push({ m, c: site.side > 0 ? glowA : glowB })
    heads.push(HEAD.clone().applyMatrix4(m))
  }
  const kioskItems: PropItem[] = []
  const r = rand(c.seed * 53 + 1)
  const zones = archZones(c)
  const pal = [c.palette.a, c.palette.b, c.palette.c, 0xff9a1f].map((h) => new THREE.Color(h))
  for (let s = 60, k = 0; s < L - 30; s += KIOSK_STEP / Math.max(0.5, decor), k++) {
    if (zones.some(([a, b]) => s > a - 4 && s < b + 4)) continue
    const side = k % 2 === 0 ? 1 : -1
    const d = side * (hw + WALK_OUT - PARAPET_W - 0.45)
    for (const ds of [0, 1.15]) {
      if (sites.some((l) => l.side === side && Math.abs(l.s - (s + ds)) < 2.5)) continue
      kioskItems.push({ m: facingRoad(track, L + s + ds, side, d, WALK_Y), c: pal[Math.floor(r() * pal.length)] })
    }
  }
  if (kit !== null) {
    field.add(kit.geo.lamp, mat, lampItems, 520)
    if (decor >= 0.75) field.add(kit.geo.vend, mat, kioskItems, 260)
  }
  const sorted: { p: THREE.Vector3; dist: number }[] = heads.map((p) => ({ p, dist: 0 }))
  const out = Array.from({ length: MAX_LAMPS }, () => new THREE.Vector4())
  return {
    group: field.group,
    nearestLamps(cam) {
      if (kit === null) return []
      for (const h of sorted) h.dist = h.p.distanceToSquared(cam)
      sorted.sort((a, b) => a.dist - b.dist)
      const edge = Math.sqrt(sorted[Math.min(MAX_LAMPS, sorted.length - 1)]?.dist ?? 1)
      const n = Math.min(MAX_LAMPS, sorted.length)
      for (let i = 0; i < n; i++) {
        const dd = Math.sqrt(sorted[i].dist)
        const w = Math.min(1, Math.max(0, (edge - dd) / 25))
        out[i].set(sorted[i].p.x, sorted[i].p.y, sorted[i].p.z, w)
      }
      return out.slice(0, n)
    },
    update(cam) {
      field.update(cam)
    },
    dispose() {
      field.dispose()
      mat.dispose()
    },
  }
}
