import { describe, expect, it } from 'vitest'
import { CARS, MODS, modById } from './catalog'
import { MASTERY_RACES, MASTERY_TIERS, addMasteryRace, masteryInfo, masteryModId, masteryTier } from './mastery'
import { defaultSave, type SaveData } from './saveData'
import { buyMod, ownsMod, watchModVideo } from './shop'
import { repairSave } from './saveRepair'

const run = (s: SaveData, car: string, n: number): SaveData => {
  let out = s
  for (let i = 0; i < n; i++) out = addMasteryRace(out, car).save
  return out
}

describe('mastery mods', () => {
  it('gives every car five reward-only paints and neons that cannot be bought', () => {
    for (const car of CARS) {
      for (let t = 1; t <= MASTERY_TIERS; t++) {
        const m = modById(masteryModId(car.id, t))!
        expect(m).toBeDefined()
        expect(m.exclusive).toEqual({ kind: 'mastery', car: car.id, tier: t })
        expect(m.videos).toBe(0)
        expect(m.price).toBeGreaterThan(0)
        expect(m.category).toBe(t % 2 === 0 ? 'neon' : 'paint')
        expect(m.name.length).toBeGreaterThan(3)
      }
    }
    const s = { ...defaultSave(), gold: 99999 }
    const id = masteryModId('kivilcim', 1)
    expect(buyMod(s, 'kivilcim', id).ok).toBe(false)
    expect(watchModVideo(s, 'kivilcim', id).ok).toBe(false)
    expect(MODS.filter((m) => m.exclusive?.kind === 'mastery')).toHaveLength(CARS.length * MASTERY_TIERS)
  })
})

describe('car mastery', () => {
  it('maps races to tiers', () => {
    expect(masteryTier(0)).toBe(0)
    expect(masteryTier(MASTERY_RACES[0]!)).toBe(1)
    expect(masteryTier(999)).toBe(MASTERY_TIERS)
  })

  it('counts races per owned car and unlocks the tier mod for that car only', () => {
    let s = run(defaultSave(), 'kivilcim', 2)
    expect(masteryInfo(s, 'kivilcim')).toMatchObject({ races: 2, tier: 0, nextAt: 3, nextMod: masteryModId('kivilcim', 1) })
    const step = addMasteryRace(s, 'kivilcim')
    expect(step.mods).toEqual([masteryModId('kivilcim', 1)])
    s = step.save
    expect(ownsMod(s, 'kivilcim', masteryModId('kivilcim', 1))).toBe(true)
    expect(ownsMod(s, 'roket', masteryModId('kivilcim', 1))).toBe(false)
    s = run(s, 'kivilcim', 100)
    expect(masteryInfo(s, 'kivilcim')).toMatchObject({ tier: 5, nextAt: null, fraction: 1, nextMod: null })
    for (let t = 1; t <= 5; t++) expect(ownsMod(s, 'kivilcim', masteryModId('kivilcim', t))).toBe(true)
  })

  it('ignores cars the player does not own (one-race trials)', () => {
    const step = addMasteryRace(defaultSave(), 'simsek')
    expect(step.save.mastery).toEqual({})
    expect(step.mods).toEqual([])
  })

  it('survives a save repair, mods included', () => {
    const s = run(defaultSave(), 'kivilcim', 8)
    const r = repairSave(JSON.parse(JSON.stringify(s)))
    expect(r.mastery).toEqual({ kivilcim: 8 })
    expect(ownsMod(r, 'kivilcim', masteryModId('kivilcim', 2))).toBe(true)
  })
})
