import type { AdsPlatform, RewardReason } from './ads'

export type { RewardReason } from './ads'

/**
 * Where a commercial break is asked from. 'next-race': results → another race (Retry / Next).
 * 'menu': results → map, garage or any other screen.
 */
export type BreakKind = 'next-race' | 'menu'

/** Portal ad rules. Poki decides itself whether a break shows; CrazyGames is stricter. */
export interface AdRules {
  /** Midgame ads only on the results → next race transition (never resume / menus). */
  readonly breakOnlyBetweenRaces: boolean
  /** No midgame on a transition where the player just watched (or tried) a rewarded video. */
  readonly noBreakAfterReward: boolean
}

export const POKI_RULES: AdRules = { breakOnlyBetweenRaces: false, noBreakAfterReward: false }
export const CRAZYGAMES_RULES: AdRules = { breakOnlyBetweenRaces: true, noBreakAfterReward: true }

/**
 * The one place that talks to the portal about playing and ads (ported from İstanbul Taksi).
 * It keeps the portal's rules in one spot:
 *  - gameplayStart / gameplayStop strictly alternate, starting with a start;
 *  - nothing reaches the portal while an ad is on screen, however long it runs;
 *    gameplay is stopped for the ad and restored afterwards only if the game still wants it;
 *  - a rewarded video only by the player's choice (call `rewarded` from a button), the promise
 *    resolves true once, and only when the video was watched to the end;
 *  - a failing SDK never blocks the game: the ad just counts as not shown.
 * Spec §13 UI rules stay with the UI: reward buttons are never green, and the normal
 * "continue" button is at least as large as the reward button.
 */
export interface AdFlow {
  /** A race (or other real play) is running. */
  gameplayStart(): void
  /** Play stopped: pause menu, results, menus. */
  gameplayStop(): void
  /**
   * Natural break after results. Poki decides whether an ad shows. With CRAZYGAMES_RULES an ad
   * is offered only for `kind === 'next-race'` (no kind counts as 'menu' there) and not when a
   * rewarded video ran since the race ended. Always resolves when play can go on.
   */
  commercialBreak(kind?: BreakKind): Promise<void>
  /** Rewarded video. True only when watched; false when busy, unavailable or skipped. */
  rewarded(reason: RewardReason): Promise<boolean>
  /** Show reward offers only when this is true. */
  canReward(): boolean
  isAdRunning(): boolean
  /** Ad shown / ad over (mute and unmute audio here). Returns an unsubscribe function. */
  onAdChange(listener: (running: boolean) => void): () => void
}

export function createAdFlow(ads: AdsPlatform, rules: AdRules = POKI_RULES): AdFlow {
  let wantPlay = false
  let playing = false
  let adRunning = false
  /** A rewarded video ran since the game last started or stopped play (the results card). */
  let rewardedSinceRace = false
  const listeners = new Set<(running: boolean) => void>()

  const play = (): void => {
    if (playing) return
    playing = true
    ads.gameplayStart()
  }
  const halt = (): void => {
    if (!playing) return
    playing = false
    ads.gameplayStop()
  }
  const emit = (running: boolean): void => {
    for (const listener of [...listeners]) {
      try {
        listener(running)
      } catch (error) {
        console.error('Ad listener failed:', error)
      }
    }
  }

  /**
   * Shows an ad with gameplay stopped. There is deliberately no timeout: restarting under a
   * running video would break every rule above at once.
   */
  const runAd = async (show: (onStart: () => void) => Promise<boolean>): Promise<boolean> => {
    adRunning = true
    halt()
    // Portals that report the real ad start (CrazyGames) get silence only while an ad plays;
    // the others are silenced from the request on.
    let shown = false
    const onStart = (): void => {
      if (shown || !adRunning) return
      shown = true
      emit(true)
    }
    if (ads.reportsAdStart !== true) onStart()
    let watched = false
    try {
      watched = (await show(onStart)) === true
    } catch (error) {
      console.error('Ad break failed:', error)
    }
    adRunning = false
    if (shown) emit(false)
    if (wantPlay) play()
    return watched
  }

  const breakAllowed = (kind: BreakKind | undefined): boolean => {
    if (rules.breakOnlyBetweenRaces && kind !== 'next-race') return false
    if (rules.noBreakAfterReward && rewardedSinceRace) return false
    return true
  }

  return {
    gameplayStart(): void {
      wantPlay = true
      rewardedSinceRace = false
      if (!adRunning) play()
    },
    gameplayStop(): void {
      wantPlay = false
      rewardedSinceRace = false
      if (!adRunning) halt()
    },
    async commercialBreak(kind?: BreakKind): Promise<void> {
      if (adRunning || !breakAllowed(kind)) return
      await runAd((onStart) => ads.commercialBreak(onStart).then(() => false))
    },
    rewarded(reason: RewardReason): Promise<boolean> {
      if (adRunning || !safeCanReward(ads)) return Promise.resolve(false)
      rewardedSinceRace = true
      return runAd((onStart) => ads.rewardedBreak(reason, onStart))
    },
    canReward: (): boolean => safeCanReward(ads),
    isAdRunning: (): boolean => adRunning,
    onAdChange(listener: (running: boolean) => void): () => void {
      listeners.add(listener)
      return () => {
        listeners.delete(listener)
      }
    },
  }
}

function safeCanReward(ads: AdsPlatform): boolean {
  try {
    return ads.canReward()
  } catch {
    return false
  }
}
