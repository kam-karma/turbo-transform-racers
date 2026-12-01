import { describe, expect, it } from 'vitest'
import { carById, modById } from './catalog'
import { MAX_LEVEL, addXp, claimLevelRewards, levelInfo, levelOfMod, levelReward, nextLevelReward, pendingLevels, pilotLevel, raceXp, xpForLevel, xpToNext } from './pilot'
import { defaultSave, type SaveData } from './saveData'
import { ownsCar, ownsMod } from './shop'

const typical = raceXp({ place: 3, stars: 2, coins: 50, boss: false, bossBeaten: false })
const withXp = (xp: number, claimed = 1): SaveData => ({ ...defaultSave(), pilot: { xp, claimed } })

describe('race XP', () => {
  it('rewards place, stars, coins and a boss win', () => {
    expect(raceXp({ place: 1, stars: 3, coins: 80, boss: false, bossBeaten: false })).toBe(25 + 40 + 30 + 8)
    expect(raceXp({ place: 6, stars: 0, coins: 0, boss: false, bossBeaten: false })).toBe(25 + 6)
    expect(raceXp({ place: 9, stars: 0, coins: 0, boss: false, bossBeaten: false })).toBe(25 + 6)
    expect(raceXp({ place: 1, stars: 0, coins: 1000, boss: false, bossBeaten: false })).toBe(25 + 40 + 25)
    expect(raceXp({ place: 1, stars: 1, coins: 0, boss: true, bossBeaten: true })).toBe(25 + 10 + 80)
    expect(raceXp({ place: Number.NaN, stars: -2, coins: Number.NaN, boss: false, bossBeaten: false })).toBe(25 + 40)
  })
})

describe('level curve', () => {
  it('reaches level 2 after about two races and grows gently', () => {
    expect(xpToNext(1)).toBe(100)
    expect(Math.ceil(xpForLevel(2) / typical)).toBe(2)
    for (let l = 2; l < MAX_LEVEL; l++) expect(xpToNext(l)).toBeGreaterThan(xpToNext(l - 1))
    // Level 50 is a long-term goal: well over 1,000 typical races.
    expect(xpForLevel(MAX_LEVEL) / typical).toBeGreaterThan(1000)
  })

  it('turns XP into level and progress', () => {
    expect(levelInfo(0)).toEqual({ level: 1, into: 0, need: 100, fraction: 0, max: false })
    expect(levelInfo(150).level).toBe(2)
    expect(levelInfo(150).into).toBe(50)
    expect(levelInfo(xpForLevel(10)).level).toBe(10)
    expect(levelInfo(xpForLevel(10) - 1).level).toBe(9)
    expect(levelInfo(10 ** 9)).toMatchObject({ level: MAX_LEVEL, max: true, fraction: 1 })
  })
})

describe('level rewards', () => {
  it('has a valid reward for every level 2..50, with cars at 15, 30, 45 and 50', () => {
    for (let l = 2; l <= MAX_LEVEL; l++) {
      const r = levelReward(l)
      expect(r).not.toBeNull()
      if (r!.kind === 'mod') expect(modById(r!.mod)).toBeDefined()
      if (r!.kind === 'car') expect(carById(r!.car)).toBeDefined()
      if (r!.kind === 'gold') expect(r!.amount).toBeLessThanOrEqual(500)
    }
    expect(levelReward(1)).toBeNull()
    expect(levelReward(51)).toBeNull()
    const cars = Array.from({ length: 49 }, (_, i) => i + 2).filter((l) => levelReward(l)?.kind === 'car')
    expect(cars).toEqual([15, 30, 45, 50])
    expect(levelOfMod('trail-pilot')).toBe(10)
    expect(levelOfMod('paint-kiraz')).toBeNull()
  })

  it('gains levels from XP and claims each pending reward once', () => {
    const a = addXp(defaultSave(), xpForLevel(4) + 5)
    expect(a.before).toBe(1)
    expect(a.after).toBe(4)
    expect(pendingLevels(a.save)).toEqual([2, 3, 4])
    const c = claimLevelRewards({ ...a.save, gold: 0 })
    expect(c.claims.map((x) => x.level)).toEqual([2, 3, 4])
    expect(c.save.gold).toBe(100 + 150)
    expect(ownsMod(c.save, c.save.car, 'neon-mavi')).toBe(true)
    expect(pendingLevels(c.save)).toEqual([])
    expect(claimLevelRewards(c.save).claims).toEqual([])
  })

  it('grants cars and pays gold for a car or mod already owned', () => {
    const s = withXp(xpForLevel(15), 14)
    const c = claimLevelRewards(s)
    expect(ownsCar(c.save, 'kumbocegi')).toBe(true)
    const owned = { ...s, gold: 0, owned: [...s.owned, 'kumbocegi'] }
    const c2 = claimLevelRewards(owned)
    expect(c2.claims[0]!.reward).toEqual({ kind: 'gold', amount: 300 })
    expect(c2.save.gold).toBe(300)
  })

  it('previews the next reward', () => {
    expect(nextLevelReward(defaultSave())).toEqual({ level: 2, reward: { kind: 'gold', amount: 100 } })
    expect(nextLevelReward(withXp(10 ** 9))).toBeNull()
    expect(pilotLevel(withXp(xpForLevel(7)))).toBe(7)
  })
})
