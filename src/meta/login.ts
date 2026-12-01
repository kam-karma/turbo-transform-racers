/**
 * 7-day login calendar: one reward per calendar day, growing through the week, with a big
 * day-7 prize (a reward-only trail or horn). Missing a day starts the week again at day 1.
 * New players see it only after their first finished race. Pure: days are 'YYYY-MM-DD' keys.
 */
import { MODS, isForSale, modById } from './catalog'
import { dayKey } from './daily'
import { CALENDAR_PRIZES } from './exclusiveMods'
import { grantReward, type Reward } from './grants'
import { hashString, seededRng } from './rng'
import type { SaveData, SaveLogin } from './saveData'
import { ownsMod } from './shop'

export const CALENDAR_DAYS = 7

/** Gold for the plain days; days 2 and 4 give a mod (this gold if nothing is left to give). */
const DAY_GOLD: readonly number[] = [100, 150, 150, 250, 200, 250, 500]

/** The key of the day after `day`. */
export function nextDayKey(day: string): string {
  const [y, m, d] = day.split('-').map(Number)
  return dayKey(new Date(y!, (m ?? 1) - 1, (d ?? 1) + 1))
}

export function loginOf(save: SaveData): SaveLogin {
  return save.login ?? { last: '', step: 0, weeks: 0 }
}

export interface LoginStatus {
  /** A reward can be claimed today. */
  readonly ready: boolean
  /** The calendar day (1..7) claimed today, or the one to claim when ready. */
  readonly day: number
  /** Days already claimed in the current streak (shown as ticked). */
  readonly claimed: number
  /** The streak broke since the last claim (the week starts over). */
  readonly reset: boolean
}

export function loginStatus(save: SaveData, today: string): LoginStatus {
  const l = loginOf(save)
  if (save.firstRun || save.racesDone === 0) return { ready: false, day: 1, claimed: 0, reset: false }
  if (l.last === today) return { ready: false, day: Math.max(1, l.step), claimed: l.step, reset: false }
  const continues = l.last !== '' && nextDayKey(l.last) === today && l.step < CALENDAR_DAYS
  if (continues) return { ready: true, day: l.step + 1, claimed: l.step, reset: false }
  return { ready: true, day: 1, claimed: 0, reset: l.last !== '' && l.step < CALENDAR_DAYS && nextDayKey(l.last) !== today }
}

function pickMod(save: SaveData, today: string, videos: 1 | 2): string | null {
  const pool = MODS.filter((m) => isForSale(m) && m.videos === videos && !ownsMod(save, save.car, m.id))
  if (pool.length === 0) return null
  const rng = seededRng(hashString(`takvim:${today}:${save.car}`))
  return pool[Math.floor(rng() * pool.length)]!.id
}

/** The week's big prize: the next calendar trail/horn not owned yet, by week number. */
function bigPrize(save: SaveData, weeks: number): string | null {
  for (let i = 0; i < CALENDAR_PRIZES.length; i++) {
    const id = CALENDAR_PRIZES[(weeks + i) % CALENDAR_PRIZES.length]!
    if (modById(id) !== undefined && !ownsMod(save, save.car, id)) return id
  }
  return null
}

/** What calendar day `day` (1..7) gives today (mods fall back to gold when nothing is left). */
export function loginReward(save: SaveData, day: number, today: string): Reward {
  const d = Math.min(CALENDAR_DAYS, Math.max(1, Math.floor(day)))
  const gold: Reward = { kind: 'gold', amount: DAY_GOLD[d - 1]! }
  if (d === 2 || d === 4) {
    const id = pickMod(save, today, d === 2 ? 1 : 2)
    return id === null ? gold : { kind: 'mod', mod: id }
  }
  if (d === CALENDAR_DAYS) {
    const id = bigPrize(save, loginOf(save).weeks)
    return id === null ? gold : { kind: 'mod', mod: id }
  }
  return gold
}

/** All seven days for the calendar card (days already claimed show what this week's would be). */
export function loginWeek(save: SaveData, today: string): Reward[] {
  return Array.from({ length: CALENDAR_DAYS }, (_, i) => loginReward(save, i + 1, today))
}

export interface LoginClaim {
  readonly ok: boolean
  readonly save: SaveData
  readonly day: number
  readonly reward?: Reward
}

export function claimLogin(save: SaveData, today: string): LoginClaim {
  const st = loginStatus(save, today)
  if (!st.ready) return { ok: false, save, day: st.day }
  const reward = loginReward(save, st.day, today)
  const g = grantReward(save, reward)
  const l = loginOf(save)
  const login: SaveLogin = { last: today, step: st.day, weeks: st.day === CALENDAR_DAYS ? l.weeks + 1 : l.weeks }
  return { ok: true, save: { ...g.save, login }, day: st.day, reward: g.reward }
}

/**
 * Average calendar gold per day over a full week (economy check). Mod days count as 0, or as
 * their gold fallback with `allOwned` (a player who owns every prize).
 */
export function calendarGoldPerDay(allOwned = false): number {
  const days = allOwned ? [0, 1, 2, 3, 4, 5, 6] : [0, 2, 4, 5]
  return days.reduce((n, i) => n + DAY_GOLD[i]!, 0) / CALENDAR_DAYS
}
