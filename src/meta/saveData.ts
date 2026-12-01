/**
 * The persisted game state (shape fixed by the stage-B contract) and a new player's save.
 * Treat SaveData as immutable: change it only through SaveStore.update with a new object.
 */
import { MOD_CATEGORIES, PERF_IDS, STARTER_CAR, defaultModId, type CarId, type ModCategory, type PerfId } from './catalog'
import type { CupId } from './cups'
import { START_GOLD } from './economy'

export type StarSet = [boolean, boolean, boolean]

export interface DailyTask {
  id: string
  progress: number
  goal: number
  done: boolean
  /** Reward taken (DAILY_TASK_GOLD). */
  claimed: boolean
}

/** Per-day limits for rewarded offers (spec §13). */
export interface SaveOffers {
  /** Day key the counters below belong to. */
  day: string
  /** "Try a locked car for one race" videos used today (limit CAR_TRIALS_PER_DAY). */
  carTrials: number
  /** Day key on which the "mod of the day" was last claimed. */
  dailyModDay: string
}

/** 7-day login calendar (login.ts). */
export interface SaveLogin {
  /** Day key of the last claimed calendar reward ('' = never). */
  last: string
  /** Calendar days claimed in the current streak, 0..7 (day 7 = the big prize). */
  step: number
  /** Full 7-day weeks completed (rotates the day-7 prize). */
  weeks: number
}

/** Pilot level (pilot.ts): total XP and the highest level whose reward was taken. */
export interface SavePilot {
  xp: number
  /** Level rewards up to and including this level were granted (starts at 1). */
  claimed: number
}

export type ChallengeGoalKind = 'place' | 'coins' | 'time' | 'stars'

export interface ChallengeGoal {
  kind: ChallengeGoalKind
  /** place: finish at or above; coins / stars: at least; time: seconds, at most. */
  target: number
}

/** Today's Daily Challenge (challenge.ts), rolled once per day and kept for that day. */
export interface SaveChallenge {
  day: string
  raceId: string
  /** Rule set id: 'podium' | 'coins' | 'time'. */
  rule: string
  goals: ChallengeGoal[]
  /** Goals reached in any attempt today. */
  got: boolean[]
  /** All goals reached and the reward paid. */
  done: boolean
  /** Days in a row the challenge was completed (ends with `lastDone`). */
  streak: number
  lastDone: string
  attempts: number
}

export interface SaveData {
  v: 1
  gold: number
  /** The car currently driven; always one of `owned`. */
  car: CarId
  owned: CarId[]
  /** Performance levels 0..5 per owned car. */
  perf: Record<CarId, Record<PerfId, number>>
  /** Equipped mod id per category, per owned car (free defaults when nothing bought). */
  mods: Record<CarId, Record<ModCategory, string>>
  /** Car-specific mods bought/unlocked per car (not trails/horns, not free defaults). */
  ownedMods: Record<CarId, string[]>
  /** Account-wide mods (trails, horns). */
  accountMods: string[]
  /** Videos watched towards a mod; key from `modProgressKey` in shop.ts. */
  modVideoProgress: Record<string, number>
  /** Best star set per race id. A race counts as finished once it has an entry. */
  stars: Record<string, StarSet>
  /** Best time in seconds per race id. */
  bestTimes: Record<string, number>
  bossBeaten: Partial<Record<CupId, boolean>>
  /** Finished races of any kind, ever. */
  racesDone: number
  chest: { readyAt: number }
  daily: { day: string; tasks: DailyTask[] }
  /** True until the first race is finished. */
  firstRun: boolean
  /** Optional extras (always filled by repairSave). */
  offers?: SaveOffers
  /** Boss losses in a row per cup: 3+ → offer the "easy boss" (spec §9.4). */
  bossFails?: Partial<Record<CupId, number>>
  /** Kurgu parts kept with a rewarded video: the next Dev Ev race starts with them (max 2). */
  kurguKeep?: string[]
  /** Retention systems (2026-12): always filled by repairSave. */
  login?: SaveLogin
  pilot?: SavePilot
  challenge?: SaveChallenge
  /** Finished races per car (car mastery). */
  mastery?: Record<CarId, number>
}

export const SAVE_VERSION = 1

export function defaultPerf(): Record<PerfId, number> {
  return Object.fromEntries(PERF_IDS.map((p) => [p, 0])) as Record<PerfId, number>
}

export function defaultLook(): Record<ModCategory, string> {
  return Object.fromEntries(MOD_CATEGORIES.map((c) => [c, defaultModId(c)])) as Record<ModCategory, string>
}

export function emptyChallenge(): SaveChallenge {
  return { day: '', raceId: '', rule: '', goals: [], got: [], done: false, streak: 0, lastDone: '', attempts: 0 }
}

export function defaultSave(): SaveData {
  return {
    v: SAVE_VERSION,
    gold: START_GOLD,
    car: STARTER_CAR,
    owned: [STARTER_CAR],
    perf: { [STARTER_CAR]: defaultPerf() },
    mods: { [STARTER_CAR]: defaultLook() },
    ownedMods: {},
    accountMods: [],
    modVideoProgress: {},
    stars: {},
    bestTimes: {},
    bossBeaten: {},
    racesDone: 0,
    chest: { readyAt: 0 },
    daily: { day: '', tasks: [] },
    firstRun: true,
    offers: { day: '', carTrials: 0, dailyModDay: '' },
    bossFails: {},
    kurguKeep: [],
    login: { last: '', step: 0, weeks: 0 },
    pilot: { xp: 0, claimed: 1 },
    challenge: emptyChallenge(),
    mastery: {},
  }
}
