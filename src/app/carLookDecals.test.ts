import { describe, expect, it } from 'vitest'
import { MODS } from '../meta/catalog'
import { canvasSize, colorDistance, decalColors, decalLayout, decalStyle, DECAL_STYLES } from './carLookDecals'

const HERO = { x: 0.73, y: 0.53, z: 1 }
const BAND = { wheelTop: 0.49, belt: 0.62, paintLow: 0.12 }

describe('decalStyle', () => {
  it('gives every catalog decal its own art', () => {
    const parts = MODS.filter((m) => m.category === 'decal' && m.value.part !== 'none').map((m) => String(m.value.part))
    const styles = parts.map(decalStyle)
    expect(new Set(styles).size).toBe(parts.length)
    for (const s of styles) expect(DECAL_STYLES).toContain(s)
  })
  it('hashes unknown ids stably', () => {
    expect(decalStyle('decal-mystery')).toBe(decalStyle('decal-mystery'))
  })
})

describe('decalLayout', () => {
  it('keeps every rect inside the car box and above the lowest panels', () => {
    for (const style of DECAL_STYLES) {
      const l = decalLayout(style, BAND, HERO)
      for (const p of [l.side, l.top]) {
        if (p === null) continue
        for (const v of p.rect) {
          expect(v).toBeGreaterThanOrEqual(0)
          expect(v).toBeLessThanOrEqual(1)
        }
      }
      if (l.side !== null) expect(l.side.rect[2]).toBeGreaterThanOrEqual(BAND.paintLow)
    }
  })
  it('draws canvases at the covered area aspect (no stretching)', () => {
    const l = decalLayout('number', BAND, HERO)
    const [z0, z1, y0, y1] = l.side!.rect
    const world = ((z1 - z0) * HERO.z) / ((y1 - y0) * HERO.y)
    expect(l.side!.w / l.side!.h).toBeCloseTo(world, 1)
    expect(world).toBeCloseTo(1, 2)
    expect(l.flip).toBe(true)
  })
  it('puts racing stripes on top and neon circuits glowing', () => {
    expect(decalLayout('stripes', BAND, HERO).top).not.toBeNull()
    expect(decalLayout('circuit', BAND, HERO).glow).toBeGreaterThan(0)
  })
})

describe('canvasSize', () => {
  it('keeps the long side at 1024 and a 64 px minimum', () => {
    expect(canvasSize(4, 1)).toEqual({ w: 1024, h: 256 })
    expect(canvasSize(1, 2)).toEqual({ w: 512, h: 1024 })
    expect(canvasSize(100, 1).h).toBe(64)
  })
})

describe('decalColors', () => {
  it('keeps the catalog colours on a contrasting paint', () => {
    expect(decalColors(0xffffff, 0x1f2433, 0xe8283c)).toEqual([0xffffff, 0x1f2433])
  })
  it('swaps a main colour that would vanish into the paint', () => {
    const [main] = decalColors(0xffe23c, 0x1f2433, 0xffd21f)
    expect(main).toBe(0x1f2433)
    expect(colorDistance(main, 0xffd21f)).toBeGreaterThan(0.3)
  })
})
