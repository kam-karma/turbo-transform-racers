/**
 * Regression: every Dev Ev track, normal and mirrored, driven start to finish at 30, 60 and
 * 144 fps by the bot and by blunt inputs (flat out, full lock, zig-zag), bare and with parts.
 * The car must never fall, never be put back, always finish, and its on-screen position
 * (track pose plus the detour lane offset, as the mode places it) must never jump.
 */
import { describe, expect, it } from 'vitest'
import { rng } from '../../sim/bot'
import { DEFAULT_PARAMS, type RaceInput } from '../../sim/racer'
import type { V3 } from '../../sim/vec'
import { KURGU_DEFS } from '../tracks'
import { kurguBotInput, kurguSkill, newKurguBotMemory } from './kurguBot'
import { newKurgu, stepKurgu, type KurguState } from './kurguRacer'
import { buildKurguTrack, mirrorKurgu, type KurguTrack } from './kurguTrack'
import { altPoint } from './layout'
import type { PartId } from './parts'

/** Where the mode draws the car: the track pose, moved onto the detour lane while on one. */
function shown(kt: KurguTrack, k: KurguState): V3 {
  const r = k.r
  const p = kt.main.toWorld(r.s, r.d, r.y)
  if (k.route?.alt !== true) return p
  const g = kt.def.gates[k.route.gate]
  if (r.s < g.s0 - 24 || r.s > g.s1 + 24) return p
  const a = altPoint(kt, g, r.s, 0, 0)
  const m = kt.main.toWorld(r.s, 0, 0)
  return { x: p.x + a.x - m.x, y: p.y + a.y - m.y, z: p.z + a.z - m.z }
}

type Driver = 'bot' | 'flat' | 'right' | 'zig'

function driveAll(kt: KurguTrack, dt: number, parts: PartId[], driver: Driver): string[] {
  const rand = rng(3)
  const mem = newKurguBotMemory()
  let k = newKurgu(kt, 0, 0, parts)
  let prev = shown(kt, k)
  const bad: string[] = []
  for (let t = 0; !k.r.finished && t < 400; t += dt) {
    const steer = driver === 'right' ? -1 : driver === 'zig' ? (Math.sin(t * 2) > 0 ? 1 : -1) : 0
    const inp: RaceInput = driver === 'bot' ? kurguBotInput(k, kt, kurguSkill(0), rand, mem, dt) : { throttle: 1, brake: 0, steer, form: null }
    const res = stepKurgu(k, inp, DEFAULT_PARAMS, kt, dt)
    k = res.st
    for (const e of res.events) if (e.kind === 'fall' || e.kind === 'respawn') bad.push(`${e.kind} at s=${k.r.s.toFixed(0)}`)
    if (k.r.y < -0.5) bad.push(`below the road at s=${k.r.s.toFixed(0)}`)
    const p = shown(kt, k)
    const jump = Math.hypot(p.x - prev.x, p.y - prev.y, p.z - prev.z)
    if (jump > k.r.speed * dt * 1.6 + 0.6) bad.push(`jumped ${jump.toFixed(1)} m at s=${k.r.s.toFixed(0)}`)
    prev = p
    if (bad.length > 3) break
  }
  if (!k.r.finished) bad.push(`did not finish (s=${k.r.s.toFixed(0)})`)
  return bad
}

describe('Dev Ev tracks drive clean', () => {
  for (const [id, def] of Object.entries(KURGU_DEFS)) {
    it(`${id}: no falls, put-backs or jumps at 30/60/144 fps`, () => {
      const out: string[] = []
      for (const mirror of [false, true]) {
        const kt = buildKurguTrack(mirror ? mirrorKurgu(def) : def)
        for (const dt of [1 / 30, 1 / 60, 1 / 144]) {
          for (const parts of [[], ['wing', 'rocket']] as PartId[][]) {
            for (const driver of ['bot', 'flat', 'right', 'zig'] as Driver[]) {
              for (const b of driveAll(kt, dt, parts, driver)) out.push(`${mirror ? 'mirror ' : ''}${Math.round(1 / dt)}fps ${parts.join('+') || 'bare'} ${driver}: ${b}`)
            }
          }
        }
      }
      expect(out).toEqual([])
    }, 60000)

    it(`${id}: one road width throughout (no steps in the rails)`, () => {
      const widths = new Set(def.sections.map((s) => s.width ?? 14))
      expect([...widths]).toEqual([14])
    })
  }
})
