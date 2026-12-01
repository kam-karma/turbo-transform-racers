import { describe, expect, it } from 'vitest'
import { finishProps, hexHsv, roleOf, ROLES } from './carPaint'

describe('roleOf', () => {
  it('reads the Blender role names, with or without a numeric suffix', () => {
    for (const r of ROLES) expect(roleOf(r)).toBe(r)
    expect(roleOf('glass.001')).toBe('glass')
    expect(roleOf('detail')).toBe('detail')
  })
  it('reads kit names: role, a dash and a free label', () => {
    expect(roleOf('detail-stripe')).toBe('detail')
    expect(roleOf('detail-pinstripe.002')).toBe('detail')
    expect(roleOf('trim-dark')).toBe('trim')
    expect(roleOf('lamp_front')).toBe('lamp_front')
    expect(roleOf('pink-thing')).toBe('paint')
  })
  it('treats untagged Tripo materials as paint', () => {
    expect(roleOf('tripo_mat_1234')).toBe('paint')
  })
})

describe('hexHsv', () => {
  it('converts sRGB hex to hue/saturation/value', () => {
    const y = hexHsv(0xffd21f)
    expect(y.x * 360).toBeCloseTo(48, 0)
    expect(y.z).toBeCloseTo(1, 5)
    expect(hexHsv(0xffffff).y).toBe(0)
    expect(hexHsv(0x000000).y).toBe(0)
  })
})

describe('finishProps', () => {
  it('clear-coats gloss paint and keeps matte paint rough', () => {
    expect(finishProps('factory').clearcoat).toBe(1)
    expect(finishProps('matte').clearcoat).toBe(0)
    expect(finishProps('matte').roughness).toBeGreaterThan(0.6)
    expect(finishProps('chrome').metalness).toBe(1)
    expect(finishProps('pearl').iridescence).toBeGreaterThan(0)
  })
})
