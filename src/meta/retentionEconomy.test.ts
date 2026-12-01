/**
 * Economy check for the retention systems (pilot levels, login calendar, daily challenge):
 * the gold they add must stay within ~30 % of what a player already earns per hour, so the
 * shop prices in economy.ts / catalog.ts keep their meaning. Cosmetics are the main new prize.
 *
 * Model (deliberately pessimistic: low race income, high new income):
 *  - a race with menus takes 2.5 minutes → 24 races an hour;
 *  - an average race pays 3rd place + 35 coins and no new stars (stars run out);
 *  - existing daily sources per play day: 3 tasks + one chest (average gold);
 *  - new sources per play day: calendar gold as if every mod prize were already owned (gold
 *    fallback), the daily challenge at the maximum streak bonus;
 *  - level rewards: gold of the levels reached, plus cars counted at their full shop price.
 */
import { describe, expect, it } from 'vitest'
import { carById } from './catalog'
import { CHALLENGE_STREAK_CAP, challengeGold } from './challenge'
import { CHEST_GOLD_MAX, CHEST_GOLD_MIN, DAILY_TASK_GOLD, placeGold } from './economy'
import { calendarGoldPerDay } from './login'
import { MAX_LEVEL, XP_CHALLENGE, levelGoldBetween, levelInfo, levelReward, raceXp } from './pilot'

const RACES_PER_HOUR = 24
const RACE_GOLD = placeGold(3) + 35
const RACE_XP = raceXp({ place: 3, stars: 2, coins: 35, boss: false, bossBeaten: false })
const DAILY_BASE = 3 * DAILY_TASK_GOLD + (CHEST_GOLD_MIN + CHEST_GOLD_MAX) / 2
const DAILY_NEW = calendarGoldPerDay(true) + challengeGold(CHALLENGE_STREAK_CAP)

function carValueBetween(from: number, to: number): number {
  let sum = 0
  for (let l = from + 1; l <= Math.min(MAX_LEVEL, to); l++) {
    const r = levelReward(l)
    if (r?.kind === 'car') sum += carById(r.car)?.price ?? 0
  }
  return sum
}

interface Hour {
  readonly base: number
  readonly gold: number
  readonly cars: number
}

/** `hours` play sessions of `perDay` hours each (daily sources once per session day). */
function simulate(days: number, perDay: number): Hour[] {
  const out: Hour[] = []
  let xp = 0
  for (let d = 0; d < days; d++) {
    for (let h = 0; h < perDay; h++) {
      const first = h === 0
      const before = levelInfo(xp).level
      xp += RACES_PER_HOUR * RACE_XP + (first ? XP_CHALLENGE : 0)
      const after = levelInfo(xp).level
      out.push({
        base: RACES_PER_HOUR * RACE_GOLD + (first ? DAILY_BASE : 0),
        gold: levelGoldBetween(before, after) + (first ? DAILY_NEW : 0),
        cars: carValueBetween(before, after),
      })
    }
  }
  return out
}

const ratio = (hs: readonly Hour[], withCars: boolean): number =>
  hs.reduce((n, h) => n + h.gold + (withCars ? h.cars : 0), 0) / hs.reduce((n, h) => n + h.base, 0)

describe('retention rewards vs. the gold economy', () => {
  it('a 1-hour-a-day player: every day stays within 30 % extra gold', () => {
    const hours = simulate(60, 1)
    for (const h of hours) expect(h.gold / h.base).toBeLessThanOrEqual(0.3)
    expect(ratio(hours, false)).toBeLessThan(0.2)
  })

  it('a 4-hours-a-day player (long sessions) stays well below', () => {
    const hours = simulate(30, 4)
    for (const h of hours) expect(h.gold / h.base).toBeLessThanOrEqual(0.3)
    expect(ratio(hours, false)).toBeLessThan(0.12)
  })

  it('cars from levels 15 / 30 / 45 / 50 included, the first 10, 25 and 50 hours stay within 30 %', () => {
    const hours = simulate(50, 1)
    for (const n of [10, 25, 50]) expect(ratio(hours.slice(0, n), true)).toBeLessThanOrEqual(0.3)
  })
})
