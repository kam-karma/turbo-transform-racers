/**
 * Pure view-models for the retention systems on the home, results and garage screens: the
 * Daily Challenge card, the pilot level badge, notification dots and the "next step" line.
 * No DOM; unit tested in retentionVM.test.ts.
 */
import { L } from '../i18n'
import { carById } from '../meta/catalog'
import { challengeGold, challengeStreak, todayChallenge, type ChallengeRule } from '../meta/challenge'
import { raceById, type RaceDef, type Variant } from '../meta/cups'
import { chestState, dayKey } from '../meta/daily'
import { loginStatus } from '../meta/login'
import { masteryInfo, masteryModName } from '../meta/mastery'
import { levelInfo, nextLevelReward, pendingLevels, pilotOf, type LevelClaim, type LevelInfo } from '../meta/pilot'
import { nextGoal } from '../meta/progress'
import type { ChallengeGoal, SaveData } from '../meta/saveData'
import { formatTime } from '../ui/format'

/** Average XP of a race, for "about N races" estimates. */
const XP_PER_RACE_GUESS = 70

export function goalText(goal: ChallengeGoal): string {
  switch (goal.kind) {
    case 'place':
      return goal.target <= 1 ? L('Birinci bitir', 'Finish 1st') : L(`İlk ${goal.target} içinde bitir`, `Finish in the top ${goal.target}`)
    case 'coins':
      return L(`${goal.target} altın topla`, `Collect ${goal.target} coins`)
    case 'time':
      return L(`${formatTime(goal.target)} altında bitir`, `Finish under ${formatTime(goal.target)}`)
    case 'stars':
      return L(`${goal.target} yıldız al`, `Earn ${goal.target} stars`)
  }
}

export function ruleName(rule: string): string {
  switch (rule as ChallengeRule) {
    case 'coins': return L('Altın Yağmuru', 'Coin Rush')
    case 'time': return L('Zamana Karşı', 'Time Attack')
    default: return L('Kürsü Avı', 'Podium Hunt')
  }
}

/** The race's own variant, shown as the challenge twist ('' for a normal race). */
export function variantTwist(v: Variant): string {
  switch (v) {
    case 'night': return L('Gece', 'Night')
    case 'mirror': return L('Ayna', 'Mirror')
    case 'reverse': return L('Ters Yön', 'Reverse')
    default: return ''
  }
}

export interface ChallengeVM {
  readonly race: RaceDef
  readonly rule: string
  readonly title: string
  readonly twist: string
  readonly goals: readonly { readonly text: string; readonly got: boolean }[]
  readonly gotCount: number
  readonly done: boolean
  /** Days in a row so far (today included once done). */
  readonly streak: number
  /** Gold paid on completion today. */
  readonly gold: number
}

export function challengeVM(save: SaveData, now: number): ChallengeVM | null {
  const day = dayKey(new Date(now))
  const c = todayChallenge(save, day)
  const race = c === null ? undefined : raceById(c.raceId)
  if (c === null || race === undefined) return null
  const streak = challengeStreak(save, day)
  const goals = c.goals.map((g, i) => ({ text: goalText(g), got: c.got[i] === true }))
  return {
    race,
    rule: c.rule,
    title: ruleName(c.rule),
    twist: variantTwist(race.variant),
    goals,
    gotCount: goals.filter((g) => g.got).length,
    done: c.done,
    streak,
    gold: challengeGold(c.done ? streak : streak + 1),
  }
}

export interface LevelBadgeVM {
  readonly info: LevelInfo
  readonly pending: readonly number[]
  readonly next: LevelClaim | null
}

export function levelBadge(save: SaveData): LevelBadgeVM {
  return { info: levelInfo(pilotOf(save).xp), pending: pendingLevels(save), next: nextLevelReward(save) }
}

export interface HomeAlerts {
  readonly calendar: boolean
  readonly chest: boolean
  readonly tasks: boolean
  readonly level: boolean
  readonly challenge: boolean
}

export function homeAlerts(save: SaveData, now: number): HomeAlerts {
  const day = dayKey(new Date(now))
  const c = todayChallenge(save, day)
  const tasksDay = save.daily.day === day
  return {
    calendar: loginStatus(save, day).ready,
    chest: chestState(save, now).ready,
    tasks: tasksDay && save.daily.tasks.some((t) => t.done && !t.claimed),
    level: pendingLevels(save).length > 0,
    challenge: c !== null && !c.done,
  }
}

export type StepKind = 'calendar' | 'level' | 'chest' | 'tasks' | 'challenge' | 'mastery' | 'xp' | 'goal'

export interface NextStepVM {
  readonly kind: StepKind
  readonly text: string
  readonly icon: string
}

/** One short line: the most useful thing to do now on the home page. */
export function nextStep(save: SaveData, now: number): NextStepVM {
  const a = homeAlerts(save, now)
  const day = dayKey(new Date(now))
  if (a.calendar) {
    const d = loginStatus(save, day).day
    return { kind: 'calendar', text: L(`Takvim: ${d}. gün ödülün hazır!`, `Calendar: your day ${d} reward is ready!`), icon: 'gift' }
  }
  if (a.level) return { kind: 'level', text: L('Seviye ödülün seni bekliyor!', 'Your level reward is waiting!'), icon: 'medal' }
  if (a.chest) return { kind: 'chest', text: L('Günlük sandığın hazır, aç!', 'Your daily chest is ready!'), icon: 'chest' }
  if (a.tasks) return { kind: 'tasks', text: L('Bitmiş görevin ödülünü al!', 'Collect your finished task reward!'), icon: 'flag' }
  const ch = challengeVM(save, now)
  if (ch !== null && !ch.done) {
    return { kind: 'challenge', text: L(`Günün Meydan Okuması: ${ch.gotCount}/3 hedef`, `Daily Challenge: ${ch.gotCount}/3 goals`), icon: 'timer' }
  }
  const m = masteryInfo(save, save.car)
  if (m.nextAt !== null && m.nextAt - m.races <= 2) {
    const left = m.nextAt - m.races
    const name = carById(save.car)?.name ?? ''
    return { kind: 'mastery', text: L(`${name} ile ${left} yarış daha: ${masteryModName(m.tier + 1)}`, `${left} more ${left === 1 ? 'race' : 'races'} with ${name}: ${masteryModName(m.tier + 1)}`), icon: m.tier % 2 === 0 ? 'paint' : 'neon' }
  }
  const lv = levelInfo(pilotOf(save).xp)
  if (!lv.max) {
    const races = Math.max(1, Math.ceil((lv.need - lv.into) / XP_PER_RACE_GUESS))
    if (races <= 3) return { kind: 'xp', text: L(`Seviye ${lv.level + 1} için yaklaşık ${races} yarış`, `About ${races} ${races === 1 ? 'race' : 'races'} to level ${lv.level + 1}`), icon: 'medal' }
  }
  const g = nextGoal(save)
  return { kind: 'goal', text: g.label, icon: g.kind === 'car' ? 'garage' : g.kind === 'boss' ? 'boss' : 'lock' }
}
