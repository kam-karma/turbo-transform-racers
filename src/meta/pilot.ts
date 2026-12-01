/**
 * Pilot level: XP from every finished race (place, stars, coins, boss), 50 levels on a gentle
 * curve (level 2 after about two races), and one reward per level: gold, mods, trails, horns,
 * and a car at levels 15, 30 and 45. Rewards are claimed explicitly (results screen
 * celebration, or the level card on the home page), so a skipped screen never loses one.
 */
import { type SaveData, type SavePilot } from './saveData'
import { grantReward, type Reward } from './grants'

export const MAX_LEVEL = 50

/** XP for finishing at all, then by place 1st..6th (later places get the last value). */
export const XP_FINISH = 25
export const XP_PLACE: readonly number[] = [40, 30, 22, 15, 10, 6]
export const XP_PER_STAR = 10
/** One XP per this many coins, capped. */
export const XP_COIN_DIV = 10
export const XP_COIN_CAP = 25
export const XP_BOSS_WIN = 80
/** Completing the Daily Challenge. */
export const XP_CHALLENGE = 100

export interface XpInput {
  readonly place: number
  /** Stars achieved in this run (not only new ones). */
  readonly stars: number
  readonly coins: number
  readonly boss: boolean
  readonly bossBeaten: boolean
}

const count = (n: number): number => (Number.isFinite(n) && n > 0 ? Math.floor(n) : 0)

export function raceXp(i: XpInput): number {
  const place = i.boss ? 0 : XP_PLACE[Math.min(XP_PLACE.length - 1, Math.max(0, count(i.place) - 1))]!
  const boss = i.boss && i.bossBeaten ? XP_BOSS_WIN : 0
  return XP_FINISH + place + Math.min(3, count(i.stars)) * XP_PER_STAR + Math.min(XP_COIN_CAP, Math.floor(count(i.coins) / XP_COIN_DIV)) + boss
}

/** XP needed to go from `level` to level + 1. */
export function xpToNext(level: number): number {
  const k = Math.max(0, Math.floor(level) - 1)
  return 100 + 30 * k + 2 * k * k
}

/** Total XP needed to reach `level` (level 1 = 0). */
export function xpForLevel(level: number): number {
  let sum = 0
  for (let l = 1; l < Math.min(level, MAX_LEVEL); l++) sum += xpToNext(l)
  return sum
}

export interface LevelInfo {
  readonly level: number
  /** XP inside the current level and the size of it (0 / 0 at max level). */
  readonly into: number
  readonly need: number
  /** 0..1 towards the next level (1 at max). */
  readonly fraction: number
  readonly max: boolean
}

export function levelInfo(xp: number): LevelInfo {
  let level = 1
  let rest = count(xp)
  while (level < MAX_LEVEL && rest >= xpToNext(level)) {
    rest -= xpToNext(level)
    level += 1
  }
  if (level >= MAX_LEVEL) return { level: MAX_LEVEL, into: 0, need: 0, fraction: 1, max: true }
  const need = xpToNext(level)
  return { level, into: rest, need, fraction: rest / need, max: false }
}

export function pilotOf(save: SaveData): SavePilot {
  return save.pilot ?? { xp: 0, claimed: 1 }
}

export const pilotLevel = (save: SaveData): number => levelInfo(pilotOf(save).xp).level

const gold = (amount: number): Reward => ({ kind: 'gold', amount })
const mod = (id: string): Reward => ({ kind: 'mod', mod: id })
const car = (id: string): Reward => ({ kind: 'car', car: id })

/** Reward for reaching levels 2..50 (index 0 = level 2). */
const LEVEL_TABLE: readonly Reward[] = [
  gold(100), mod('neon-mavi'), gold(150), mod('trail-kivilcim'), gold(150), mod('wheels-yildiz'), gold(200), mod('horn-ordek'), mod('trail-pilot'), // 2-10
  gold(200), mod('decal-alev'), gold(200), mod('horn-kedi'), car('kumbocegi'), gold(250), mod('spoiler-spor'), gold(250), mod('trail-yildiz'), mod('horn-yavrudino'), // 11-20
  gold(250), mod('neon-mor'), gold(300), mod('paint-zumrut'), mod('trail-kalp'), gold(300), mod('wheels-krom'), gold(300), mod('horn-tren'), car('tosbik'), // 21-30
  gold(300), mod('decal-dama'), gold(350), mod('trail-baloncuk'), mod('neon-gokkusagi'), gold(350), mod('spoiler-yarasa'), gold(350), mod('horn-gemi'), mod('trail-sampiyon'), // 31-40
  gold(400), mod('paint-altin'), gold(400), mod('wheels-altin'), car('nane'), gold(400), mod('trail-isik'), gold(500), mod('horn-dino'), car('simsek'), // 41-50
]

/** The reward for reaching `level` (2..50), or null. */
export function levelReward(level: number): Reward | null {
  return LEVEL_TABLE[Math.floor(level) - 2] ?? null
}

/** Pilot level that hands out a reward-only mod (garage lock text), or null. */
export function levelOfMod(modId: string): number | null {
  const i = LEVEL_TABLE.findIndex((r) => r.kind === 'mod' && r.mod === modId)
  return i < 0 ? null : i + 2
}

/** Adds XP; returns the new save and the levels gained (rewards still to claim). */
export function addXp(save: SaveData, xp: number): { save: SaveData; before: number; after: number } {
  const p = pilotOf(save)
  const before = levelInfo(p.xp).level
  const next = { ...p, xp: p.xp + count(xp) }
  return { save: { ...save, pilot: next }, before, after: levelInfo(next.xp).level }
}

/** Levels reached whose reward was not taken yet. */
export function pendingLevels(save: SaveData): number[] {
  const p = pilotOf(save)
  const level = levelInfo(p.xp).level
  const out: number[] = []
  for (let l = Math.max(2, p.claimed + 1); l <= level; l++) out.push(l)
  return out
}

export interface LevelClaim {
  readonly level: number
  readonly reward: Reward
}

/** Grants every pending level reward in order. */
export function claimLevelRewards(save: SaveData): { save: SaveData; claims: LevelClaim[] } {
  const levels = pendingLevels(save)
  let next = save
  const claims: LevelClaim[] = []
  for (const level of levels) {
    const r = levelReward(level)
    if (r !== null) {
      const g = grantReward(next, r)
      next = g.save
      claims.push({ level, reward: g.reward })
    }
  }
  if (levels.length === 0) return { save, claims }
  return { save: { ...next, pilot: { ...pilotOf(next), claimed: levels[levels.length - 1]! } }, claims }
}

/** The next level with a reward the player does not have yet, for the "next reward" preview. */
export function nextLevelReward(save: SaveData): LevelClaim | null {
  const level = levelInfo(pilotOf(save).xp).level
  for (let l = level + 1; l <= MAX_LEVEL; l++) {
    const r = levelReward(l)
    if (r !== null) return { level: l, reward: r }
  }
  return null
}

/** Gold handed out by the level table between two levels (economy check). */
export function levelGoldBetween(from: number, to: number): number {
  let sum = 0
  for (let l = Math.max(2, from + 1); l <= Math.min(MAX_LEVEL, to); l++) {
    const r = levelReward(l)
    if (r?.kind === 'gold') sum += r.amount
  }
  return sum
}
