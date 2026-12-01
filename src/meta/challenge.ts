/**
 * Daily Challenge: one date-seeded race a day from the player's unlocked (non-boss) races, with
 * a rule set and three goals: always "top 3", then coins or time targets. It only uses what a
 * race already reports (place, coins, time, stars) and the race's own variant (reverse /
 * mirror / night) as the twist, so the race modes need no change. Goals reached in any attempt
 * that day count; finishing all three pays gold + XP and grows the challenge streak.
 */
import { CUPS, raceById, type RaceDef } from './cups'
import { nextDayKey } from './login'
import { raceUnlocked } from './progress'
import { hashString, seededRng } from './rng'
import { emptyChallenge, type ChallengeGoal, type SaveChallenge, type SaveData } from './saveData'

export type ChallengeRule = 'podium' | 'coins' | 'time'

export const CHALLENGE_GOLD = 120
/** Extra gold per streak day after the first, up to CHALLENGE_STREAK_CAP days. */
export const CHALLENGE_STREAK_GOLD = 15
export const CHALLENGE_STREAK_CAP = 7

/**
 * Coins laid on each track (all laps), checked against the real track data in
 * challenge.test.ts. Targets are fractions of these.
 */
export const TRACK_COINS: Readonly<Record<string, number>> = {
  adalar1: 86, adalar2: 82, adalar3: 83, adalar4: 84, adalar5: 71, adalar6: 83,
  devev1: 71, devev2: 71, devev3: 56, devev4: 83, devev5: 49, devev6: 63,
  neon1: 51, neon2: 36, neon3: 36, neon4: 48, neon5: 48, neon6: 48,
}

export interface ChallengeRun {
  readonly place: number
  readonly coins: number
  /** Finish time in seconds. */
  readonly time: number
  /** Stars achieved in this run. */
  readonly stars: number
}

export function challengeOf(save: SaveData): SaveChallenge {
  return save.challenge ?? emptyChallenge()
}

function openRaces(save: SaveData): RaceDef[] {
  return CUPS.flatMap((c) => c.races).filter((r) => !r.boss && raceUnlocked(save, r))
}

const coinTarget = (trackId: string, f: number): number => Math.max(5, Math.round((TRACK_COINS[trackId] ?? 40) * f))
/** Seconds rounded up to the next half second. */
const halfUp = (s: number): number => Math.ceil(s * 2) / 2

export function goalsFor(rule: ChallengeRule, race: RaceDef, best: number | undefined): ChallengeGoal[] {
  const top3: ChallengeGoal = { kind: 'place', target: 3 }
  if (rule === 'time' && best !== undefined) {
    return [top3, { kind: 'time', target: halfUp(best * 1.06) }, { kind: 'time', target: halfUp(best * 1.02) }]
  }
  if (rule === 'coins') return [top3, { kind: 'coins', target: coinTarget(race.trackId, 0.5) }, { kind: 'coins', target: coinTarget(race.trackId, 0.7) }]
  return [top3, { kind: 'coins', target: coinTarget(race.trackId, 0.4) }, { kind: 'place', target: 1 }]
}

/** Rolls the day's challenge (null when no race is open yet). */
export function rollChallenge(save: SaveData, day: string): Omit<SaveChallenge, 'streak' | 'lastDone'> | null {
  const open = openRaces(save)
  if (open.length === 0) return null
  const rng = seededRng(hashString(`meydan:${day}`))
  const twisted = open.filter((r) => r.variant !== 'normal')
  const pool = twisted.length > 0 && rng() < 0.6 ? twisted : open
  const race = pool[Math.floor(rng() * pool.length)]!
  const best = save.bestTimes[race.id]
  const rules: ChallengeRule[] = best === undefined ? ['podium', 'coins'] : ['podium', 'coins', 'time']
  const rule = rules[Math.floor(rng() * rules.length)]!
  const goals = goalsFor(rule, race, best)
  return { day, raceId: race.id, rule, goals, got: goals.map(() => false), done: false, attempts: 0 }
}

/** Rolls a new challenge when the day changed; returns the same save otherwise. */
export function ensureChallenge(save: SaveData, day: string): SaveData {
  const c = challengeOf(save)
  if (c.day === day && c.raceId !== '') return save
  const rolled = rollChallenge(save, day)
  if (rolled === null) return save
  return { ...save, challenge: { ...rolled, streak: c.streak, lastDone: c.lastDone } }
}

/** Today's challenge, or null when none is rolled for `day`. */
export function todayChallenge(save: SaveData, day: string): SaveChallenge | null {
  const c = challengeOf(save)
  return c.day === day && raceById(c.raceId) !== undefined ? c : null
}

/** The streak as it stands today (0 once a day was missed). */
export function challengeStreak(save: SaveData, today: string): number {
  const c = challengeOf(save)
  if (c.lastDone === '') return 0
  return c.lastDone === today || nextDayKey(c.lastDone) === today ? c.streak : 0
}

export function goalMet(goal: ChallengeGoal, run: ChallengeRun): boolean {
  switch (goal.kind) {
    case 'place': return run.place >= 1 && run.place <= goal.target
    case 'coins': return run.coins >= goal.target
    case 'stars': return run.stars >= goal.target
    case 'time': return run.time > 0 && run.time <= goal.target
  }
}

/** Gold for completing the challenge with `streak` days in a row (this one included). */
export function challengeGold(streak: number): number {
  return CHALLENGE_GOLD + CHALLENGE_STREAK_GOLD * Math.min(CHALLENGE_STREAK_CAP - 1, Math.max(0, streak - 1))
}

export interface ChallengeStep {
  readonly save: SaveData
  /** Goals reached for the first time today in this run. */
  readonly newly: readonly boolean[]
  readonly got: readonly boolean[]
  /** This run completed the challenge (reward paid). */
  readonly completed: boolean
  readonly gold: number
  readonly streak: number
}

/** Records a run of today's challenge race. No-op (completed false) for any other race or day. */
export function applyChallengeRun(save: SaveData, day: string, raceId: string, run: ChallengeRun): ChallengeStep {
  const c = todayChallenge(save, day)
  if (c === null || c.raceId !== raceId) return { save, newly: [], got: [], completed: false, gold: 0, streak: challengeStreak(save, day) }
  const got = c.goals.map((g, i) => c.got[i] === true || goalMet(g, run))
  const newly = got.map((g, i) => g && c.got[i] !== true)
  const completed = !c.done && got.every(Boolean)
  let next: SaveChallenge = { ...c, got, attempts: c.attempts + 1 }
  let gold = 0
  if (completed) {
    const streak = challengeStreak(save, day) + 1
    gold = challengeGold(streak)
    next = { ...next, done: true, streak, lastDone: day }
  }
  return { save: { ...save, gold: save.gold + gold, challenge: next }, newly, got, completed, gold, streak: completed ? next.streak : challengeStreak(save, day) }
}
