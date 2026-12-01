/**
 * Cars, performance upgrades and (re-exported) visual mods — spec §10.
 * Pure data and lookups; prices follow spec §11.1.
 */
import { L } from '../i18n'
import type { CarDef, CarStats } from './cars'
import type { ModDef } from './mods'

export type { ExclusiveSource, ModCategory, ModDef } from './mods'
export {
  MOD_CATEGORIES,
  MOD_CATEGORY_NAMES,
  MODS,
  defaultModId,
  isForSale,
  isModCategory,
  modById,
  modsOf,
  videosForPrice,
} from './mods'

export type { CarDef, CarId, CarStats } from './cars'
export { CARS, STARTER_CAR, carById } from './cars'

export type PerfId = 'engine' | 'nitro' | 'handling'
export const PERF_IDS: readonly PerfId[] = ['engine', 'nitro', 'handling']
/** Upgrade names (getters: L() runs when read). */
export const PERF_NAMES: Readonly<Record<PerfId, string>> = {
  get engine() { return L('Motor', 'Engine') },
  get nitro() { return L('Nitro', 'Nitro') },
  get handling() { return L('Yol Tutuş', 'Handling') },
}
/** Which car stat each upgrade raises. */
export const PERF_STAT: Readonly<Record<PerfId, keyof CarStats>> = { engine: 'speed', nitro: 'accel', handling: 'handling' }
/** Gold for level 1..5 of each upgrade, per car. */
export const PERF_PRICES: readonly number[] = [200, 400, 800, 1500, 2500]
export const MAX_PERF_LEVEL = 5
/** Stat points one upgrade level adds (5 levels = +2). */
export const PERF_STEP = 0.4

/** A car's stats with its performance levels added (each level +0.4; may exceed 10 when maxed). */
export function effectiveStats(car: CarDef, levels: Partial<Record<PerfId, number>>): CarStats {
  const add = (perf: PerfId): number => Math.max(0, Math.min(MAX_PERF_LEVEL, levels[perf] ?? 0)) * PERF_STEP
  return {
    speed: car.stats.speed + add('engine'),
    accel: car.stats.accel + add('nitro'),
    handling: car.stats.handling + add('handling'),
  }
}

/**
 * Degrees to rotate a textured car's hue so its body reads as the paint's target hue
 * (in -180..180). Factory paint → 0. The UI also gets the paint's sat/light multipliers.
 */
export function paintHueShift(car: CarDef, paint: ModDef): number {
  const target = paint.value.hue
  if (paint.category !== 'paint' || typeof target !== 'number') return 0
  const d = (((target - car.hue) % 360) + 540) % 360 - 180
  return d === -180 ? 180 : d
}
