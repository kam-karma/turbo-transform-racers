import { describe, expect, it, vi } from 'vitest'
import { createAdFlow, CRAZYGAMES_RULES } from './adFlow'
import type { AdsPlatform } from './ads'

function fakeAds(overrides: Partial<AdsPlatform> = {}): AdsPlatform & { readonly log: string[] } {
  const log: string[] = []
  return {
    log,
    init: () => Promise.resolve(),
    loadingFinished: () => undefined,
    gameplayStart: () => void log.push('start'),
    gameplayStop: () => void log.push('stop'),
    canReward: () => true,
    rewardedBreak: () => {
      log.push('rewarded')
      return Promise.resolve(true)
    },
    commercialBreak: () => {
      log.push('commercial')
      return Promise.resolve()
    },
    ...overrides,
  }
}

const settle = (): Promise<void> => new Promise((resolve) => setTimeout(resolve, 0))

/** Poki's rule: gameplayStart and gameplayStop must alternate, starting with a start. */
function alternates(log: readonly string[]): boolean {
  const marks = log.filter((entry) => entry === 'start' || entry === 'stop')
  return marks.every((entry, index) => entry === (index % 2 === 0 ? 'start' : 'stop'))
}

describe('ad flow', () => {
  it('reports gameplay start and stop once each, never twice in a row', () => {
    const ads = fakeAds()
    const flow = createAdFlow(ads)
    flow.gameplayStop()
    flow.gameplayStart()
    flow.gameplayStart()
    flow.gameplayStop()
    flow.gameplayStop()
    expect(ads.log).toEqual(['start', 'stop'])
  })

  it('stops gameplay around a commercial break and restarts it afterwards', async () => {
    const ads = fakeAds()
    const flow = createAdFlow(ads)
    flow.gameplayStart()
    const done = flow.commercialBreak()
    expect(flow.isAdRunning()).toBe(true)
    await done
    expect(flow.isAdRunning()).toBe(false)
    expect(ads.log).toEqual(['start', 'stop', 'commercial', 'start'])
  })

  it('does not restart gameplay after a break taken from a menu', async () => {
    const ads = fakeAds()
    const flow = createAdFlow(ads)
    await flow.commercialBreak()
    expect(ads.log).toEqual(['commercial'])
  })

  it('pauses around a rewarded video and grants it only when watched', async () => {
    const ads = fakeAds()
    const flow = createAdFlow(ads)
    flow.gameplayStart()
    expect(await flow.rewarded('continue')).toBe(true)
    expect(ads.log).toEqual(['start', 'stop', 'rewarded', 'start'])
    const skipped = createAdFlow(fakeAds({ rewardedBreak: () => Promise.resolve(false) }))
    expect(await skipped.rewarded('x2')).toBe(false)
  })

  it('passes the reason to the platform', async () => {
    const reasons: string[] = []
    const flow = createAdFlow(fakeAds({ rewardedBreak: (r) => (reasons.push(r ?? ''), Promise.resolve(true)) }))
    await flow.rewarded('chest')
    expect(reasons).toEqual(['chest'])
  })

  it('offers nothing when the platform cannot reward', async () => {
    const ads = fakeAds({ canReward: () => false })
    const flow = createAdFlow(ads)
    expect(flow.canReward()).toBe(false)
    expect(await flow.rewarded('x2')).toBe(false)
    expect(ads.log).toEqual([])
  })

  it('ignores every other ad request while one is on screen', async () => {
    let finish: (watched: boolean) => void = () => undefined
    const ads = fakeAds({
      rewardedBreak: () => {
        ads.log.push('rewarded')
        return new Promise<boolean>((resolve) => {
          finish = resolve
        })
      },
    })
    const flow = createAdFlow(ads)
    flow.gameplayStart()
    const first = flow.rewarded('mod')
    expect(await flow.rewarded('mod')).toBe(false)
    await flow.commercialBreak()
    flow.gameplayStart()
    flow.gameplayStop()
    flow.gameplayStart()
    await settle()
    expect(ads.log).toEqual(['start', 'stop', 'rewarded'])
    finish(true)
    expect(await first).toBe(true)
    // The game asked to be playing when the ad ended, so play goes on.
    expect(ads.log).toEqual(['start', 'stop', 'rewarded', 'start'])
  })

  it('stays stopped after an ad if the game stopped meanwhile', async () => {
    let finish: () => void = () => undefined
    const ads = fakeAds({
      commercialBreak: () =>
        new Promise<void>((resolve) => {
          finish = resolve
        }),
    })
    const flow = createAdFlow(ads)
    flow.gameplayStart()
    const done = flow.commercialBreak()
    flow.gameplayStop()
    finish()
    await done
    expect(ads.log).toEqual(['start', 'stop'])
  })

  it('tells listeners when an ad starts and ends, so audio can be muted', async () => {
    const flow = createAdFlow(fakeAds())
    const seen: boolean[] = []
    const stop = flow.onAdChange((running) => seen.push(running))
    await flow.rewarded('x2')
    stop()
    await flow.commercialBreak()
    expect(seen).toEqual([true, false])
  })

  it('lets the game go on when the ad call throws', async () => {
    const errors = vi.spyOn(console, 'error').mockImplementation(() => undefined)
    const ads = fakeAds({
      rewardedBreak: () => {
        throw new Error('sdk broke')
      },
      commercialBreak: () => Promise.reject(new Error('sdk broke')),
    })
    const flow = createAdFlow(ads)
    flow.gameplayStart()
    expect(await flow.rewarded('x2')).toBe(false)
    await expect(flow.commercialBreak()).resolves.toBeUndefined()
    expect(flow.isAdRunning()).toBe(false)
    expect(alternates(ads.log)).toBe(true)
    expect(ads.log.at(-1)).toBe('start')
    errors.mockRestore()
  })

  it('keeps start and stop alternating through a long, messy session', async () => {
    const ads = fakeAds()
    const flow = createAdFlow(ads)
    const moves = [
      () => flow.gameplayStop(),
      () => void flow.commercialBreak(),
      () => flow.gameplayStart(),
      () => void flow.rewarded('x2'),
      () => flow.gameplayStop(),
      () => flow.gameplayStart(),
      () => flow.gameplayStart(),
      () => void flow.rewarded('mod'),
    ]
    for (let round = 0; round < 6; round += 1) {
      for (const [index, move] of moves.entries()) {
        move()
        if ((index + round) % 3 === 0) await settle()
      }
    }
    await settle()
    expect(alternates(ads.log)).toBe(true)
    expect(ads.log.filter((entry) => entry === 'start').length).toBeGreaterThan(2)
  })
})

describe('ad flow with CrazyGames rules', () => {
  /** A race ends: play stops, the results card is up. */
  const finishRace = (flow: ReturnType<typeof createAdFlow>): void => {
    flow.gameplayStart()
    flow.gameplayStop()
  }

  it('shows a midgame ad only on results → next race', async () => {
    const ads = fakeAds()
    const flow = createAdFlow(ads, CRAZYGAMES_RULES)
    finishRace(flow)
    await flow.commercialBreak('menu')
    await flow.commercialBreak()
    expect(ads.log.filter((e) => e === 'commercial')).toEqual([])
    await flow.commercialBreak('next-race')
    expect(ads.log.filter((e) => e === 'commercial')).toEqual(['commercial'])
  })

  it('skips the midgame ad when a rewarded video ran on that results card', async () => {
    const ads = fakeAds()
    const flow = createAdFlow(ads, CRAZYGAMES_RULES)
    finishRace(flow)
    await flow.rewarded('x2')
    await flow.commercialBreak('next-race')
    expect(ads.log).toEqual(['start', 'stop', 'rewarded'])
    // The next race's results card may have its ad again.
    finishRace(flow)
    await flow.commercialBreak('next-race')
    expect(ads.log.at(-1)).toBe('commercial')
  })

  it('a reward early in a race does not cancel the ad after its results', async () => {
    const ads = fakeAds()
    const flow = createAdFlow(ads, CRAZYGAMES_RULES)
    flow.gameplayStart()
    await flow.rewarded('rocket-start')
    flow.gameplayStop()
    await flow.commercialBreak('next-race')
    expect(ads.log.at(-1)).toBe('commercial')
  })

  it('keeps Poki behaviour without rules: any break is offered', async () => {
    const ads = fakeAds()
    const flow = createAdFlow(ads)
    await flow.rewarded('x2')
    await flow.commercialBreak()
    await flow.commercialBreak('menu')
    expect(ads.log.filter((e) => e === 'commercial')).toHaveLength(2)
  })

  it('silences audio only from the real ad start when the portal reports it', async () => {
    let start: () => void = () => undefined
    let end: (watched: boolean) => void = () => undefined
    const ads = fakeAds({
      reportsAdStart: true,
      rewardedBreak: (_reason, onStart) =>
        new Promise<boolean>((resolve) => {
          start = onStart ?? (() => undefined)
          end = resolve
        }),
    })
    const flow = createAdFlow(ads, CRAZYGAMES_RULES)
    const seen: boolean[] = []
    flow.onAdChange((running) => seen.push(running))
    const watched = flow.rewarded('x2')
    expect(seen).toEqual([])
    start()
    start()
    expect(seen).toEqual([true])
    end(true)
    expect(await watched).toBe(true)
    expect(seen).toEqual([true, false])
  })

  it('never mutes when the ad fails before it starts (ad blocker, no fill)', async () => {
    const ads = fakeAds({ reportsAdStart: true, rewardedBreak: () => Promise.resolve(false) })
    const flow = createAdFlow(ads, CRAZYGAMES_RULES)
    const seen: boolean[] = []
    flow.onAdChange((running) => seen.push(running))
    expect(await flow.rewarded('x2')).toBe(false)
    expect(seen).toEqual([])
    expect(flow.isAdRunning()).toBe(false)
  })

  it('keeps start and stop alternating through ads and rule skips', async () => {
    const ads = fakeAds()
    const flow = createAdFlow(ads, CRAZYGAMES_RULES)
    for (let i = 0; i < 5; i += 1) {
      flow.gameplayStart()
      void flow.rewarded('continue')
      flow.gameplayStop()
      flow.gameplayStop()
      void flow.commercialBreak(i % 2 === 0 ? 'next-race' : 'menu')
      await settle()
    }
    expect(alternates(ads.log)).toBe(true)
  })
})
