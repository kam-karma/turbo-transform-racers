import { describe, expect, it } from 'vitest'
import { KURGU_DEFS, kurguDefFor } from '../kurgu/tracks'
import { KAOS_TRACKS } from '../kaos/tracks'
import { TRACKS, adalarTrack } from '../sim/tracks'
import { CHALLENGE_GOLD, TRACK_COINS, applyChallengeRun, challengeGold, challengeStreak, ensureChallenge, goalMet, goalsFor, rollChallenge, todayChallenge } from './challenge'
import { CUPS, raceById } from './cups'
import { defaultSave, type SaveData } from './saveData'

const D1 = '2026-12-01'
const D2 = '2026-12-02'
const fresh = (): SaveData => ({ ...defaultSave(), gold: 0, racesDone: 1, firstRun: false })
const win = { place: 1, coins: 999, time: 1, stars: 3 }

describe('track coin table', () => {
  it('matches the coins laid on the real tracks (every variant)', () => {
    for (const id of Object.keys(TRACKS)) {
      expect(TRACK_COINS[id]).toBe(TRACKS[id]!.coins.length)
      for (const v of ['reverse', 'mirror'] as const) expect(adalarTrack(id, v).coins.length).toBeGreaterThanOrEqual(TRACK_COINS[id]! * 0.75)
    }
    for (const id of Object.keys(KURGU_DEFS).filter((k) => k !== 'devevboss')) {
      expect(TRACK_COINS[id]).toBe(KURGU_DEFS[id]!.coins.length)
      expect(kurguDefFor(id, 'mirror', false).coins.length).toBe(TRACK_COINS[id])
    }
    for (const id of Object.keys(KAOS_TRACKS)) expect(TRACK_COINS[id]).toBe(KAOS_TRACKS[id]!.coins.length)
    for (const cup of CUPS) for (const r of cup.races) if (!r.boss) expect(TRACK_COINS[r.trackId]).toBeGreaterThan(0)
  })
})

describe('daily challenge', () => {
  it('rolls a date-seeded open race that stays fixed for the day', () => {
    const a = rollChallenge(fresh(), D1)!
    expect(rollChallenge(fresh(), D1)).toEqual(a)
    const race = raceById(a.raceId)!
    expect(race.boss).toBe(false)
    expect(a.goals).toHaveLength(3)
    expect(a.goals[0]).toEqual({ kind: 'place', target: 3 })
    const s = ensureChallenge(fresh(), D1)
    expect(ensureChallenge(s, D1)).toBe(s)
    expect(todayChallenge(s, D1)?.raceId).toBe(a.raceId)
    expect(todayChallenge(s, D2)).toBeNull()
  })

  it('only picks races the player has unlocked', () => {
    for (let d = 1; d <= 20; d++) {
      const c = rollChallenge(fresh(), `2026-12-${String(d).padStart(2, '0')}`)!
      // A new player has only the first race of each open cup.
      expect(raceById(c.raceId)!.index).toBe(0)
    }
  })

  it('builds time goals from the best time and coin goals from the track', () => {
    const race = raceById('adalar-bronz-1')!
    expect(goalsFor('time', race, 60)).toEqual([{ kind: 'place', target: 3 }, { kind: 'time', target: 64 }, { kind: 'time', target: 61.5 }])
    expect(goalsFor('coins', race, undefined)).toEqual([{ kind: 'place', target: 3 }, { kind: 'coins', target: 43 }, { kind: 'coins', target: 60 }])
    expect(goalsFor('podium', race, undefined)[2]).toEqual({ kind: 'place', target: 1 })
    expect(goalMet({ kind: 'time', target: 60 }, { place: 1, coins: 0, time: 0, stars: 0 })).toBe(false)
    expect(goalMet({ kind: 'place', target: 3 }, { place: 3, coins: 0, time: 9, stars: 0 })).toBe(true)
  })

  it('keeps goals across attempts and pays once when all three are met', () => {
    let s = ensureChallenge(fresh(), D1)
    const c = todayChallenge(s, D1)!
    const first = applyChallengeRun(s, D1, c.raceId, { place: 2, coins: 0, time: 0, stars: 0 })
    expect(first.newly).toEqual([true, false, false])
    expect(first.completed).toBe(false)
    s = first.save
    const second = applyChallengeRun(s, D1, c.raceId, win)
    expect(second.completed).toBe(true)
    expect(second.gold).toBe(CHALLENGE_GOLD)
    expect(second.save.gold).toBe(CHALLENGE_GOLD)
    expect(second.newly[0]).toBe(false)
    const third = applyChallengeRun(second.save, D1, c.raceId, win)
    expect(third.completed).toBe(false)
    expect(third.save.gold).toBe(CHALLENGE_GOLD)
    expect(applyChallengeRun(s, D1, 'neon-bronz-1' === c.raceId ? 'adalar-bronz-1' : 'neon-bronz-1', win).completed).toBe(false)
  })

  it('counts a streak of days in a row and resets after a missed day', () => {
    const finish = (s: SaveData, day: string): SaveData => {
      const t = ensureChallenge(s, day)
      return applyChallengeRun(t, day, todayChallenge(t, day)!.raceId, win).save
    }
    let s = finish(fresh(), D1)
    expect(challengeStreak(s, D1)).toBe(1)
    expect(challengeStreak(s, D2)).toBe(1)
    s = finish(s, D2)
    expect(challengeStreak(s, D2)).toBe(2)
    expect(challengeStreak(s, '2026-12-04')).toBe(0)
    s = finish(s, '2026-12-04')
    expect(challengeStreak(s, '2026-12-04')).toBe(1)
    expect(challengeGold(1)).toBe(CHALLENGE_GOLD)
    expect(challengeGold(99)).toBe(challengeGold(7))
  })
})
