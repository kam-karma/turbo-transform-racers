/**
 * Room finishing that sells "a real house, seen from a toy's height": wainscot panels and
 * chair rails on the long walls, crown moulding, and what hangs from each ceiling — glow
 * stars and a planet mobile in the kid's room, pendant lamps over the kitchen, round lights
 * in the bathroom, long tube lights in the garage.
 */
import * as THREE from 'three'
import type { ZoneId } from '../sim/kurguTrack'
import type { HouseLayout, Room } from '../sim/layout'
import { BOX, type BatchSink, CONE, CYL, Placer, RBOX, SPHERE, TORUS } from './batch'
import { drawModel } from './models'

const WAINSCOT: Partial<Record<ZoneId, number>> = { cocuk: 0x7fb6f0, garaj: 0x8a96a6 }
/** Kitchen and bathroom walls are tiled up to here (house.ts); a rounded cap tops the tiles. */
export const TILE_H = 34
const TILED: ReadonlySet<ZoneId> = new Set(['mutfak', 'banyo'])

let starGeo: THREE.BufferGeometry | null = null
function star(): THREE.BufferGeometry {
  if (starGeo !== null) return starGeo
  const s = new THREE.Shape()
  for (let i = 0; i < 10; i++) {
    const a = (i * Math.PI) / 5 - Math.PI / 2
    const r = i % 2 === 0 ? 0.5 : 0.22
    if (i === 0) s.moveTo(Math.cos(a) * r, Math.sin(a) * r)
    else s.lineTo(Math.cos(a) * r, Math.sin(a) * r)
  }
  starGeo = new THREE.ExtrudeGeometry(s, { depth: 0.12, bevelEnabled: false })
  starGeo.rotateX(Math.PI / 2)
  return starGeo
}

/**
 * Wall finishes. Every piece stands clear of what it is fixed to (wall, wainscot, tiles) by at
 * least 10 cm and no two pieces share a face, so nothing z-fights (world/audit.ts checks it).
 */
function walls(p: Placer, lay: HouseLayout, room: Room, side: number, windowWall: boolean): void {
  const D = room.z1 - room.z0
  const c = WAINSCOT[room.zone]
  const x = side < 0 ? lay.x0 : lay.x1
  const local = (dx: number): number => (x === lay.x0 ? dx : -dx)
  /** Wall face plus what is laid on it at socket height (wainscot 1.1, tiles 0.15). */
  const finish = c !== undefined ? 1.1 : TILED.has(room.zone) ? 0.15 : 0
  if (c !== undefined) {
    p.part('wood', BOX(), c, local(0.65) + x, 15.2, 0, 1.0, 25.6, D)
    for (let z = -D / 2 + 20; z < D / 2 - 10; z += 24) p.part('wood', RBOX(0.1), c, local(1.35) + x, 15, z, 0.5, 18, 18)
    p.part('wood', RBOX(0.2), 0xfffaf0, local(1.55) + x, 28.6, 0, 2.1, 2.2, D)
  }
  if (TILED.has(room.zone)) p.part('plastic', RBOX(0.45), 0xf4f1ea, local(0.95) + x, TILE_H + 0.6, 0, 1.4, 1.4, D)
  // Crown moulding: a cove and a fillet below it.
  p.part('wood', RBOX(0.2), 0xfffaf0, local(1.75) + x, lay.height - 2.05, 0, 3.3, 3.9, D)
  p.part('wood', RBOX(0.3), 0xfffaf0, local(0.95) + x, lay.height - 4.8, 0, 1.4, 1.4, D)
  // Sockets low on the wall, light switches and brass wall lamps higher up.
  for (let z = -D / 2 + 40; z < D / 2 - 30; z += 70) {
    p.part('plastic', RBOX(0.25), 0xfbf8f2, local(finish + 0.35) + x, 9, z, 0.5, 4.6, 4.6)
    for (const dz of [-0.9, 0.9]) p.part('matte', CYL(8), 0x3a3a40, local(finish + 0.62) + x, 9, z + dz, 0.5, 0.2, 0.5, 0, 0, Math.PI / 2)
  }
  for (let z = -D / 2 + 75; z < D / 2 - 40; z += 140) {
    const underWindow = windowWall && [-D / 4, D / 4].some((w) => Math.abs(z - w) < 42)
    if (!underWindow) {
      p.part('plastic', RBOX(0.25), 0xfbf8f2, local(0.35) + x, 40, z, 0.5, 5.6, 3.6)
      p.part('plastic', RBOX(0.3), 0xe8e2d6, local(0.7) + x, 40, z, 0.5, 2.2, 1.2)
    }
    if (room.zone === 'garaj') continue
    const lz = z + 70
    if (lz > D / 2 - 30) continue
    // Lamps hang between the windows (window wall) or between the pictures (opposite wall).
    if (windowWall ? [-D / 4, D / 4].some((w) => Math.abs(lz - w) < 70) : artNear(room, D, lz)) continue
    const sconce = new Placer(p.batches, local(0.12) + x, 0, room.z0 + D / 2 + lz, local(1) > 0 ? Math.PI / 2 : -Math.PI / 2)
    if (drawModel(sconce, 'wall_lamp', 0xffffff, 0, 60, 0, 1.7)) continue
    p.part('metal', CYL(12), 0xd9b36a, local(0.45) + x, 62, lz, 3, 0.7, 3, 0, 0, Math.PI / 2)
    p.part('metal', CYL(8), 0xd9b36a, local(2.6) + x, 63.6, lz, 0.5, 4.6, 0.5, 0, 0, local(1) > 0 ? -1.1 : 1.1)
    p.part('glow', SPHERE(12), 0xfff0c8, local(4.6) + x, 64.5, lz, 2.6, 2.6, 2.6)
    p.part('fabric', CONE(16), 0xf6ead2, local(4.6) + x, 66.2, lz, 6.4, 5.4, 6.4)
  }
}

function ceiling(batches: BatchSink, lay: HouseLayout, room: Room): void {
  const H = lay.height
  const cx = (lay.x0 + lay.x1) / 2
  const W = lay.x1 - lay.x0
  const D = room.z1 - room.z0
  let a = Math.floor(room.z0 * 13 + 7) >>> 0
  const rnd = (): number => ((a = (a * 1103515245 + 12345) >>> 0) % 10000) / 10000
  const p = new Placer(batches, cx, 0, (room.z0 + room.z1) / 2, 0)
  // Ceiling beams across the room: the ceiling reads as a ceiling from a toy's height.
  const beam = room.zone === 'garaj' ? 0x9aa3ad : room.zone === 'cocuk' ? 0xfdf6ea : 0xf8f3ea
  for (let z = -D / 2 + 60; z < D / 2 - 30; z += 90) p.part(room.zone === 'garaj' ? 'metal' : 'wood', RBOX(0.15), beam, 0, H - 3.05, z, W - 7.4, 5.9, 5)
  switch (room.zone) {
    case 'cocuk': {
      for (let i = 0; i < 46; i++) {
        const s = 3 + rnd() * 5
        p.part('glow', star(), [0xfff3a0, 0xd8ffb0, 0xffd0f0][i % 3], (rnd() - 0.5) * W * 0.9, H - 0.4, (rnd() - 0.5) * D * 0.9, s, 1, s, 0, rnd() * 6)
      }
      // A planet mobile.
      for (const mz of [-D * 0.22, D * 0.24]) {
        p.part('wood', CYL(8), 0xc98a52, 0, H - 9, mz, 0.6, 18, 0.6)
        p.part('wood', CYL(8), 0xc98a52, 0, H - 18, mz, 0.5, 40, 0.5, 0, 0, Math.PI / 2)
        const planets: [number, number, number][] = [[-18, 0xff8a3d, 7], [18, 0x5aaeff, 6], [0, 0xffd23f, 9]]
        for (const [px, col, r] of planets) {
          const drop = 12 + Math.abs(px) * 0.4
          p.part('matte', CYL(6), 0xffffff, px, H - 18 - drop / 2, mz, 0.15, drop, 0.15)
          p.part('plastic', SPHERE(20), col, px, H - 18 - drop - r / 2, mz, r, r, r)
          if (px === 18) p.part('plastic', TORUS(0.06), 0xffffff, px, H - 18 - drop - r / 2, mz, r * 1.9, r * 1.9, r * 1.9, 1.2)
        }
      }
      break
    }
    case 'mutfak':
      for (const z of [-D * 0.25, 0, D * 0.25]) for (const x of [-W * 0.2, W * 0.2]) {
        if (drawModel(p, 'pendant_lamp', 0xe86a5a, x, H - 0.1, z, 1.15)) continue
        p.part('matte', CYL(6), 0x333333, x, H - 10, z, 0.3, 20, 0.3)
        p.part('plastic', CONE(24), 0xe86a5a, x, H - 23, z, 14, 8, 14)
        p.part('glow', SPHERE(12), 0xfff0c8, x, H - 27.5, z, 4, 4, 4)
      }
      break
    case 'banyo':
      for (const z of [-D * 0.25, D * 0.25]) for (const x of [-W * 0.18, W * 0.18]) {
        if (drawModel(p, 'ceiling_lamp', 0xffffff, x, H - 0.1, z, 0.75)) continue
        p.part('plastic', CYL(24), 0xffffff, x, H - 1, z, 18, 2, 18)
        p.part('glow', CYL(24), 0xf0fbff, x, H - 2.2, z, 14, 0.6, 14)
      }
      break
    case 'garaj':
      for (const z of [-D * 0.3, -D * 0.1, D * 0.1, D * 0.3]) for (const x of [-W * 0.22, W * 0.22]) {
        p.part('metal', BOX(), 0xb8c0ca, x, H - 3, z, 6, 2, 60)
        p.part('glow', CYL(10), 0xf4fbff, x, H - 4.3, z, 2, 56, 2, Math.PI / 2)
      }
      break
    default:
      break
  }
}

/** True when a framed drawing (decor.ts buildArt: every 120 m from z0 + 70) hangs near lz. */
function artNear(room: Room, D: number, lz: number): boolean {
  if (room.zone === 'bahce' || room.zone === 'garaj') return false
  for (let z = 70; z < D - 60; z += 120) if (Math.abs(-D / 2 + z - lz) < 32) return true
  return false
}

export function buildRoomDetail(lay: HouseLayout, batches: BatchSink, sunFromLeft: boolean): void {
  for (const room of lay.rooms) {
    const cz = (room.z0 + room.z1) / 2
    if (room.zone !== 'bahce') {
      for (const side of [-1, 1]) walls(new Placer(batches, 0, 0, cz, 0), lay, room, side, (side < 0) === sunFromLeft)
      ceiling(batches, lay, room)
    }
  }
}
