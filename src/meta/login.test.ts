import { describe, expect, it } from 'vitest'
import { modById } from './catalog'
import { CALENDAR_PRIZES } from './exclusiveMods'
import { calendarGoldPerDay, claimLogin, loginReward, loginStatus, loginWeek, nextDayKey } from './login'
import { defaultSave, type SaveData } from './saveData'
import { grantMod, ownsMod } from './shop'

const played = (): SaveData => ({ ...defaultSave(), gold: 0, racesDone: 1, firstRun: false })

/** Claims on `days` in order, returning the final save and the claimed calendar days. */
function claimOn(days: string[], s: SaveData = played()): { save: SaveData; steps: number[] } {
  const steps: number[] = []
  let save = s
  for (const d of days) {
    const r = claimLogin(save, d)
    expect(r.ok).toBe(true)
    steps.push(r.day)
    save = r.save
  }
  return { save, steps }
}

describe('day keys', () => {
  it('steps over month and year ends', () => {
    expect(nextDayKey('2026-12-01')).toBe('2026-12-02')
    expect(nextDayKey('2026-11-30')).toBe('2026-12-01')
    expect(nextDayKey('2026-12-31')).toBe('2027-01-01')
    expect(nextDayKey('2028-02-28')).toBe('2028-02-29')
  })
})

describe('login calendar', () => {
  it('waits for the first finished race', () => {
    expect(loginStatus(defaultSave(), '2026-12-01').ready).toBe(false)
    expect(claimLogin(defaultSave(), '2026-12-01').ok).toBe(false)
    expect(loginStatus(played(), '2026-12-01')).toEqual({ ready: true, day: 1, claimed: 0, reset: false })
  })

  it('pays once a day and walks day 1..7, then starts a new week', () => {
    const days = ['2026-12-01', '2026-12-02', '2026-12-03', '2026-12-04', '2026-12-05', '2026-12-06', '2026-12-07', '2026-12-08']
    const { save, steps } = claimOn(days)
    expect(steps).toEqual([1, 2, 3, 4, 5, 6, 7, 1])
    expect(save.login?.weeks).toBe(1)
    expect(claimLogin(save, '2026-12-08').ok).toBe(false)
    expect(loginStatus(save, '2026-12-08')).toMatchObject({ ready: false, day: 1 })
  })

  it('resets to day 1 after a missed day', () => {
    const { save } = claimOn(['2026-12-01', '2026-12-02', '2026-12-03'])
    expect(loginStatus(save, '2026-12-05')).toEqual({ ready: true, day: 1, claimed: 0, reset: true })
    expect(claimLogin(save, '2026-12-05').day).toBe(1)
  })

  it('gives gold, then a cheap mod on day 2, a mid mod on day 4 and a calendar prize on day 7', () => {
    const s = played()
    const week = loginWeek(s, '2026-12-01')
    expect(week[0]).toEqual({ kind: 'gold', amount: 100 })
    const m2 = week[1]!
    const m4 = week[3]!
    expect(m2.kind === 'mod' && modById(m2.mod)?.videos).toBe(1)
    expect(m4.kind === 'mod' && modById(m4.mod)?.videos).toBe(2)
    expect(week[6]).toEqual({ kind: 'mod', mod: CALENDAR_PRIZES[0] })
    const { save } = claimOn(['2026-12-01', '2026-12-02', '2026-12-03', '2026-12-04', '2026-12-05', '2026-12-06', '2026-12-07'])
    expect(ownsMod(save, save.car, CALENDAR_PRIZES[0]!)).toBe(true)
    expect(save.gold).toBe(100 + 150 + 200 + 250)
    // The next week's day 7 is the next prize.
    expect(loginReward(save, 7, '2026-12-14')).toEqual({ kind: 'mod', mod: CALENDAR_PRIZES[1] })
  })

  it('falls back to gold when every calendar prize is owned', () => {
    let s = played()
    for (const id of CALENDAR_PRIZES) s = grantMod(s, s.car, id)
    expect(loginReward(s, 7, '2026-12-07')).toEqual({ kind: 'gold', amount: 500 })
  })

  it('stays small next to race gold', () => {
    expect(calendarGoldPerDay()).toBe(100)
    expect(calendarGoldPerDay(true)).toBeLessThan(230)
  })
})
