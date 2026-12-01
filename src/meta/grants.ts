/**
 * One reward shape for the retention systems (pilot levels, login calendar, daily challenge):
 * gold, a mod or a car. Granting is pure; a reward the player already owns turns into gold so
 * a prize is never an empty box.
 */
import { L } from '../i18n'
import { carById, modById, type CarId } from './catalog'
import type { SaveData } from './saveData'
import { grantCar, grantMod, ownsCar, ownsMod } from './shop'

export type Reward =
  | { readonly kind: 'gold'; readonly amount: number }
  /** Car mods go to the car being driven; trails and horns are account-wide. */
  | { readonly kind: 'mod'; readonly mod: string }
  | { readonly kind: 'car'; readonly car: CarId }

export interface Granted {
  readonly save: SaveData
  /** What the player actually got (an owned mod/car becomes gold). */
  readonly reward: Reward
}

/** Gold paid instead of a mod or car the player already has. */
export function fallbackGold(reward: Reward): number {
  if (reward.kind === 'gold') return reward.amount
  if (reward.kind === 'mod') return Math.max(50, Math.min(500, Math.round((modById(reward.mod)?.price ?? 0) * 0.3 / 10) * 10))
  return Math.max(200, Math.min(1500, Math.round((carById(reward.car)?.price ?? 0) * 0.3 / 50) * 50))
}

/** True when granting would hand over the item itself (not the gold fallback). */
export function rewardIsNew(save: SaveData, reward: Reward): boolean {
  if (reward.kind === 'gold') return reward.amount > 0
  if (reward.kind === 'mod') return modById(reward.mod) !== undefined && !ownsMod(save, save.car, reward.mod)
  return carById(reward.car) !== undefined && !ownsCar(save, reward.car)
}

export function grantReward(save: SaveData, reward: Reward): Granted {
  if (reward.kind === 'gold') {
    const amount = Math.max(0, Math.floor(reward.amount))
    return { save: { ...save, gold: save.gold + amount }, reward: { kind: 'gold', amount } }
  }
  if (!rewardIsNew(save, reward)) return grantReward(save, { kind: 'gold', amount: fallbackGold(reward) })
  if (reward.kind === 'mod') return { save: grantMod(save, save.car, reward.mod), reward }
  return { save: grantCar(save, reward.car), reward }
}

/** Short player-facing name: "250 altın", "Pilot Dumanı", "Kum Böceği". */
export function rewardName(reward: Reward): string {
  if (reward.kind === 'gold') return L(`${reward.amount} altın`, `${reward.amount} gold`)
  if (reward.kind === 'mod') return modById(reward.mod)?.name ?? reward.mod
  return carById(reward.car)?.name ?? reward.car
}

/** UI icon for a reward (public/ui/icons). */
export function rewardIcon(reward: Reward): string {
  if (reward.kind === 'gold') return 'coin'
  if (reward.kind === 'car') return 'garage'
  const cat = modById(reward.mod)?.category
  switch (cat) {
    case 'paint': return 'paint'
    case 'wheels': return 'wheel'
    case 'spoiler': return 'spoiler'
    case 'neon': return 'neon'
    case 'trail': return 'trail'
    case 'horn': return 'horn'
    default: return 'gift'
  }
}
