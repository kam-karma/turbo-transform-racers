import { describe, expect, it } from 'vitest'
import { ensureChallenge, applyChallengeRun, todayChallenge } from '../meta/challenge'
import { dayKey } from '../meta/daily'
import { claimLogin } from '../meta/login'
import { masteryModId } from '../meta/mastery'
import { addXp, xpForLevel } from '../meta/pilot'
import { defaultSave, type SaveData } from '../meta/saveData'
import { challengeVM, goalText, homeAlerts, levelBadge, nextStep } from './retentionVM'
import { modItems } from './viewModels'

const NOW = new Date(2026, 11, 1, 12).getTime()
const DAY = dayKey(new Date(NOW))
/** A player who has raced, with chest waiting and today's tasks + challenge rolled. */
const played = (): SaveData => ensureChallenge({ ...defaultSave(), racesDone: 3, firstRun: false, chest: { readyAt: NOW + 60_000 }, daily: { day: DAY, tasks: [] } }, DAY)

describe('goal texts', () => {
  it('describes each goal kind', () => {
    expect(goalText({ kind: 'place', target: 1 })).toBe('Birinci bitir')
    expect(goalText({ kind: 'place', target: 3 })).toContain('3')
    expect(goalText({ kind: 'coins', target: 40 })).toBe('40 altın topla')
    expect(goalText({ kind: 'time', target: 61.5 })).toContain('1:01.5')
  })
})

describe('home alerts and next step', () => {
  it('puts the calendar first, then level rewards, then the challenge', () => {
    let s = played()
    expect(homeAlerts(s, NOW)).toMatchObject({ calendar: true, level: false, chest: false, tasks: false, challenge: true })
    expect(nextStep(s, NOW).kind).toBe('calendar')
    s = claimLogin(s, DAY).save
    s = addXp(s, xpForLevel(3)).save
    expect(homeAlerts(s, NOW).level).toBe(true)
    expect(nextStep(s, NOW).kind).toBe('level')
    s = { ...s, pilot: { ...s.pilot!, claimed: 3 } }
    expect(nextStep(s, NOW).kind).toBe('challenge')
    const c = todayChallenge(s, DAY)!
    s = applyChallengeRun(s, DAY, c.raceId, { place: 1, coins: 999, time: 1, stars: 3 }).save
    expect(homeAlerts(s, NOW).challenge).toBe(false)
    expect(['mastery', 'xp', 'goal']).toContain(nextStep(s, NOW).kind)
  })

  it('shows the chest and finished tasks', () => {
    const s = { ...claimLogin(played(), DAY).save, chest: { readyAt: 0 } }
    expect(nextStep(s, NOW).kind).toBe('chest')
    const t = { ...s, chest: { readyAt: NOW + 1e6 }, daily: { day: DAY, tasks: [{ id: 'yaris3', progress: 3, goal: 3, done: true, claimed: false }] } }
    expect(homeAlerts(t, NOW).tasks).toBe(true)
    expect(nextStep(t, NOW).kind).toBe('tasks')
  })

  it('points at the next mastery reward when it is close', () => {
    const s = { ...claimLogin(played(), DAY).save, mastery: { kivilcim: 2 } }
    const done = applyChallengeRun(s, DAY, todayChallenge(s, DAY)!.raceId, { place: 1, coins: 999, time: 1, stars: 3 }).save
    expect(nextStep(done, NOW)).toMatchObject({ kind: 'mastery', icon: 'paint' })
  })
})

describe('challenge card and level badge', () => {
  it('lists the goals and the completion gold', () => {
    const vm = challengeVM(played(), NOW)!
    expect(vm.goals).toHaveLength(3)
    expect(vm.gotCount).toBe(0)
    expect(vm.done).toBe(false)
    expect(vm.gold).toBe(120)
    expect(challengeVM(defaultSave(), NOW)).toBeNull()
  })

  it('shows level progress and the next reward', () => {
    const vm = levelBadge(defaultSave())
    expect(vm.info.level).toBe(1)
    expect(vm.pending).toEqual([])
    expect(vm.next?.level).toBe(2)
  })
})

describe('garage tiles for reward-only mods', () => {
  it('shows only this car\'s mastery mods, locked with how to earn them', () => {
    const items = modItems(defaultSave(), 'kivilcim', 'paint')
    const mastery = items.filter((i) => i.mod.exclusive?.kind === 'mastery')
    expect(mastery.map((i) => i.mod.id)).toEqual([1, 3, 5].map((t) => masteryModId('kivilcim', t)))
    expect(mastery[0]!.lockText).toContain('Ustalık 1')
    expect(mastery[0]!.lockTag).toBe('USTA 1')
    expect(items.find((i) => i.mod.id === 'paint-kiraz')!.lockText).toBeNull()
    const trail = modItems(defaultSave(), 'kivilcim', 'trail').find((i) => i.mod.id === 'trail-pilot')!
    expect(trail.lockTag).toBe('SV 10')
  })
})
