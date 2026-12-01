/**
 * Car mastery: every race finished with an owned car counts towards that car's mastery. Five
 * tiers, each unlocking that car's own reward-only paint or neon (exclusiveMods.ts), so trying
 * all twelve cars pays off in looks, not in raw gold.
 */
import { carById, modById, type CarId } from './catalog'
import { MASTERY_TIERS, masteryModId } from './exclusiveMods'
import type { SaveData } from './saveData'
import { grantMod } from './shop'

export { MASTERY_TIERS, masteryModId, masteryModName } from './exclusiveMods'

/** Finished races needed for tiers 1..5. */
export const MASTERY_RACES: readonly number[] = [3, 8, 15, 25, 40]

export function masteryRaces(save: SaveData, carId: CarId): number {
  return save.mastery?.[carId] ?? 0
}

export function masteryTier(races: number): number {
  return MASTERY_RACES.filter((n) => races >= n).length
}

export interface MasteryInfo {
  readonly car: CarId
  readonly races: number
  readonly tier: number
  /** Races needed for the next tier (null at max). */
  readonly nextAt: number | null
  /** Progress 0..1 from the previous tier to the next (1 at max). */
  readonly fraction: number
  /** The mod the next tier unlocks (null at max). */
  readonly nextMod: string | null
}

export function masteryInfo(save: SaveData, carId: CarId): MasteryInfo {
  const races = masteryRaces(save, carId)
  const tier = masteryTier(races)
  if (tier >= MASTERY_TIERS) return { car: carId, races, tier, nextAt: null, fraction: 1, nextMod: null }
  const from = tier === 0 ? 0 : MASTERY_RACES[tier - 1]!
  const nextAt = MASTERY_RACES[tier]!
  return { car: carId, races, tier, nextAt, fraction: (races - from) / (nextAt - from), nextMod: masteryModId(carId, tier + 1) }
}

export interface MasteryStep {
  readonly save: SaveData
  readonly car: CarId
  readonly before: number
  readonly after: number
  /** Mods unlocked by tiers reached in this race. */
  readonly mods: readonly string[]
}

/** Counts one finished race for `carId` (owned cars only) and grants new tier mods. */
export function addMasteryRace(save: SaveData, carId: CarId): MasteryStep {
  const races = masteryRaces(save, carId)
  const before = masteryTier(races)
  if (carById(carId) === undefined || !save.owned.includes(carId)) return { save, car: carId, before, after: before, mods: [] }
  let next: SaveData = { ...save, mastery: { ...(save.mastery ?? {}), [carId]: races + 1 } }
  const after = masteryTier(races + 1)
  const mods: string[] = []
  for (let t = before + 1; t <= after; t++) {
    const id = masteryModId(carId, t)
    if (modById(id) === undefined) continue
    next = grantMod(next, carId, id)
    mods.push(id)
  }
  return { save: next, car: carId, before, after, mods }
}
