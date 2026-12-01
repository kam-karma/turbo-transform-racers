import { describe, expect, it } from 'vitest'
import { buildTrack } from '../../sim/track'
import { KAOS_CIRCUITS, KAOS_TRACK_IDS } from '../tracks/index'
import { placeBoards } from './billboards'
import { placeTowers, towerBlocks } from './city'
import { ARCH_OUT, archZones, lampSites, LAMP_OUT, PARAPET_W, WALK_OUT, BARRIER_IN, BARRIER_W } from './deck'
import { LANDMARK_CLEAR, landmarkSpot } from './landmark'
import { roadField } from './layout'
import { pierSites } from './structures'

describe('Neon Şehir layout', () => {
  for (const id of KAOS_TRACK_IDS) {
    describe(id, () => {
      const c = KAOS_CIRCUITS[id]
      const track = buildTrack(c.def)
      const field = roadField(track, c)
      const groundY = Math.floor(field.minY - 34)
      const hw = c.spec.width / 2
      const spot = landmarkSpot(field, hw)
      const towers = placeTowers(field, c, 1, groundY, { ...spot, r: LANDMARK_CLEAR })

      it('buildings never overlap each other, the roads or the landmark', () => {
        for (let i = 0; i < towers.length; i++) {
          const a = towers[i]
          expect(field.nearest(a.x, a.z).dist - Math.hypot(a.w, a.d) / 2).toBeGreaterThanOrEqual(hw + 30)
          expect(Math.hypot(a.x - spot.x, a.z - spot.z)).toBeGreaterThanOrEqual(LANDMARK_CLEAR)
          for (let j = i + 1; j < towers.length; j++) {
            const b = towers[j]
            const apart = Math.abs(a.x - b.x) >= (a.w + b.w) / 2 || Math.abs(a.z - b.z) >= (a.d + b.d) / 2
            expect(apart, `${i} / ${j}`).toBe(true)
          }
        }
      })

      it('every block of a building sits on the one below, inside the footprint', () => {
        for (const b of towerBlocks(towers, groundY)) {
          expect(b.h).toBeGreaterThan(0)
          expect(Math.abs(b.x - b.t.x) + b.w / 2).toBeLessThanOrEqual(b.t.w / 2 + 1e-6)
          expect(b.d).toBeLessThanOrEqual(b.t.d + 1e-6)
          expect(b.y + b.h).toBeLessThanOrEqual(groundY + b.t.h + 1e-6)
        }
      })

      it('no pier stands on a road passing underneath', () => {
        const L = c.lapLen
        for (const s of pierSites(track, c, groundY)) {
          const p = track.frameAt(L + s).pos
          for (let q = 0; q < L; q += 2) {
            const along = Math.min(Math.abs(q - s), L - Math.abs(q - s))
            if (along < 30) continue
            const o = track.frameAt(L + q).pos
            if (o.y < p.y) expect(Math.hypot(o.x - p.x, o.z - p.z), `pier ${s} over road ${q}`).toBeGreaterThan(hw + WALK_OUT + 1.4)
          }
        }
      })

      it('facade boards hang on their own building, clear of the neighbours', () => {
        const { boards, roadside } = placeBoards(track, c, field, towers, 1, groundY)
        for (const b of boards) {
          const inside = towers.filter((t) => Math.abs(t.x - b.pos.x) < t.w / 2 - 0.3 && Math.abs(t.z - b.pos.z) < t.d / 2 - 0.3 && b.pos.y < groundY + t.h)
          expect(inside.length).toBeLessThanOrEqual(1)
        }
        for (const b of roadside) expect(field.nearest(b.pos.x, b.pos.z).dist).toBeGreaterThan(hw + WALK_OUT + 6)
      })

      it('lamps stand on the sidewalk and keep out of the arch tunnels', () => {
        const zones = archZones(c)
        expect(LAMP_OUT - 0.35).toBeGreaterThan(BARRIER_IN + BARRIER_W)
        expect(LAMP_OUT + 0.35).toBeLessThan(WALK_OUT - PARAPET_W)
        for (const l of lampSites(c)) expect(zones.some(([a, b]) => l.s > a && l.s < b)).toBe(false)
        // arch feet land on the sidewalk, between the barrier and the parapet
        expect(ARCH_OUT - 0.6).toBeGreaterThan(BARRIER_IN + BARRIER_W)
        expect(ARCH_OUT + 0.25 + 0.6).toBeLessThan(WALK_OUT - PARAPET_W)
      })
    })
  }
})
