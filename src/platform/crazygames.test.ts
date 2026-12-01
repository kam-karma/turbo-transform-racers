import { afterEach, describe, expect, it, vi } from 'vitest'
import { createAdFlow, CRAZYGAMES_RULES } from './adFlow'
import { createAds, createLocalAds } from './ads'
import type { PokiSdk } from './poki'
import { createCrazyAds, type CrazyAdError, type CrazySdk, type CrazySettings } from './crazygames'

type AdOutcome = 'finish' | 'adblock' | 'adsDisabled' | 'unfilled' | 'throw' | 'silent'

interface FakeOptions {
  readonly environment?: string
  readonly outcome?: AdOutcome
  readonly init?: () => Promise<void>
  readonly adblock?: boolean
  readonly brokenData?: boolean
}

function fakeSdk(o: FakeOptions = {}) {
  const log: string[] = []
  const store = new Map<string, string>()
  let settingsListener: ((s: CrazySettings) => void) | null = null
  const sdk: CrazySdk = {
    init: o.init ?? (() => Promise.resolve()),
    environment: o.environment ?? 'crazygames',
    game: {
      gameplayStart: () => void log.push('start'),
      gameplayStop: () => void log.push('stop'),
      loadingStart: () => void log.push('loadingStart'),
      loadingStop: () => void log.push('loadingStop'),
      settings: { muteAudio: true },
      addSettingsChangeListener: (fn) => {
        settingsListener = fn
      },
    },
    ad: {
      requestAd: (type, cb) => {
        log.push(type)
        const outcome = o.outcome ?? 'finish'
        if (outcome === 'throw') throw new Error('sdk broke')
        if (outcome === 'silent') return
        if (outcome === 'finish') {
          cb.adStarted()
          log.push('playing')
          cb.adFinished()
        } else {
          const error: CrazyAdError = { code: outcome, message: '' }
          cb.adError(error)
        }
      },
      hasAdblock: () => Promise.resolve(o.adblock === true),
    },
    user: { systemInfo: { locale: 'tr-TR', device: { type: 'mobile' } } },
    data: {
      getItem: (k) => {
        if (o.brokenData === true) throw new Error('progress save off')
        return store.get(k) ?? null
      },
      setItem: (k, v) => {
        if (o.brokenData === true) throw new Error('progress save off')
        store.set(k, v)
      },
      removeItem: (k) => void store.delete(k),
    },
  }
  return { sdk, log, store, changeSettings: (muteAudio: boolean) => settingsListener?.({ muteAudio }) }
}

const quiet = (): void => {
  vi.spyOn(console, 'error').mockImplementation(() => undefined)
}

afterEach(() => {
  vi.restoreAllMocks()
  vi.useRealTimers()
})

describe('CrazyGames platform', () => {
  it('reports loading and gameplay to the SDK', async () => {
    const { sdk, log } = fakeSdk()
    const ads = createCrazyAds(sdk, createLocalAds())
    await ads.init()
    ads.loadingFinished()
    ads.gameplayStart()
    ads.gameplayStop()
    expect(log).toEqual(['loadingStart', 'loadingStop', 'start', 'stop'])
    expect(ads.portal).toBe('crazygames')
    expect(ads.reportsAdStart).toBe(true)
  })

  it('initialises once even if asked twice', async () => {
    const init = vi.fn(() => Promise.resolve())
    const { sdk, log } = fakeSdk({ init })
    const ads = createCrazyAds(sdk, createLocalAds())
    await Promise.all([ads.init(), ads.init()])
    expect(init).toHaveBeenCalledTimes(1)
    expect(log).toEqual(['loadingStart'])
  })

  it('passes on device, locale, the mute setting and its changes', async () => {
    const { sdk, changeSettings } = fakeSdk()
    const ads = createCrazyAds(sdk, createLocalAds())
    await ads.init()
    expect(ads.device?.()).toBe('mobile')
    expect(ads.locale?.()).toBe('tr-TR')
    expect(ads.forcedMute?.()).toBe(true)
    const seen: boolean[] = []
    ads.onForcedMute?.((m) => seen.push(m))
    changeSettings(false)
    changeSettings(true)
    expect(seen).toEqual([false, true])
  })

  it('rewards only a finished video and calls onStart when the ad really starts', async () => {
    const { sdk, log } = fakeSdk()
    const ads = createCrazyAds(sdk, createLocalAds())
    await ads.init()
    const starts: string[] = []
    expect(await ads.rewardedBreak('x2', () => starts.push('rewarded'))).toBe(true)
    await ads.commercialBreak(() => starts.push('midgame'))
    expect(starts).toEqual(['rewarded', 'midgame'])
    expect(log).toEqual(['loadingStart', 'rewarded', 'playing', 'midgame', 'playing'])
  })

  it('grants nothing on an ad error, and keeps offering after a mere no-fill', async () => {
    const ads = createCrazyAds(fakeSdk({ outcome: 'unfilled' }).sdk, createLocalAds())
    await ads.init()
    let started = false
    expect(await ads.rewardedBreak('mod', () => (started = true))).toBe(false)
    expect(started).toBe(false)
    expect(ads.canReward()).toBe(true)
  })

  it.each(['adblock', 'adsDisabled'] as const)('stops offering rewards after %s', async (outcome) => {
    const ads = createCrazyAds(fakeSdk({ outcome }).sdk, createLocalAds())
    await ads.init()
    expect(await ads.rewardedBreak('x2')).toBe(false)
    expect(ads.canReward()).toBe(false)
  })

  it('offers no rewards when the SDK detects an ad blocker at start', async () => {
    const ads = createCrazyAds(fakeSdk({ adblock: true }).sdk, createLocalAds())
    await ads.init()
    await new Promise((resolve) => setTimeout(resolve, 0))
    expect(ads.canReward()).toBe(false)
  })

  it('turns a throwing ad call into a missed reward', async () => {
    quiet()
    const ads = createCrazyAds(fakeSdk({ outcome: 'throw' }).sdk, createLocalAds())
    await ads.init()
    expect(await ads.rewardedBreak('x2')).toBe(false)
    await expect(ads.commercialBreak()).resolves.toBeUndefined()
  })

  it('gives up on an ad that never starts, so the game cannot hang', async () => {
    quiet()
    vi.useFakeTimers()
    const ads = createCrazyAds(fakeSdk({ outcome: 'silent' }).sdk, createLocalAds(), { adStartTimeoutMs: 500 })
    await ads.init()
    let result: boolean | null = null
    void ads.rewardedBreak('x2').then((r) => (result = r))
    await vi.advanceTimersByTimeAsync(499)
    expect(result).toBeNull()
    await vi.advanceTimersByTimeAsync(1)
    expect(result).toBe(false)
  })

  it('starts the game without the portal when init hangs, and stays off the portal', async () => {
    quiet()
    vi.useFakeTimers()
    let finishInit: () => void = () => undefined
    const { sdk, log } = fakeSdk({ init: () => new Promise((resolve) => (finishInit = resolve)) })
    const ads = createCrazyAds(sdk, createLocalAds({ grantRewards: false, log: () => undefined }), { initTimeoutMs: 1000 })
    let ready = false
    void ads.init().then(() => (ready = true))
    await vi.advanceTimersByTimeAsync(1000)
    expect(ready).toBe(true)
    finishInit()
    await vi.advanceTimersByTimeAsync(0)
    ads.gameplayStart()
    expect(log).toEqual([])
    expect(ads.storage?.()).toBeNull()
    expect(ads.portal).toBe('local')
  })

  it('starts the game without the portal when init fails', async () => {
    quiet()
    const { sdk } = fakeSdk({ init: () => Promise.reject(new Error('blocked')) })
    const ads = createCrazyAds(sdk, createLocalAds({ grantRewards: false, log: () => undefined }))
    await expect(ads.init()).resolves.toBeUndefined()
    expect(ads.canReward()).toBe(false)
    expect(ads.locale?.()).toBeNull()
  })

  it('falls back to the stand-in off CrazyGames, where SDK calls would throw', async () => {
    const { sdk, log } = fakeSdk({ environment: 'disabled' })
    const ads = createCrazyAds(sdk, createLocalAds({ grantRewards: false, log: () => undefined }))
    await ads.init()
    ads.gameplayStart()
    expect(await ads.rewardedBreak('x2')).toBe(false)
    expect(ads.canReward()).toBe(false)
    expect(ads.device?.()).toBeNull()
    expect(ads.forcedMute?.()).toBe(false)
    expect(ads.storage?.()).toBeNull()
    expect(ads.reportsAdStart).toBe(false)
    expect(log).toEqual([])
  })

  it('saves through the Data module', async () => {
    const { sdk, store } = fakeSdk()
    const ads = createCrazyAds(sdk, createLocalAds())
    await ads.init()
    const kv = ads.storage?.()
    kv?.setItem('k', 'v')
    expect(store.get('k')).toBe('v')
    expect(kv?.getItem('k')).toBe('v')
    kv?.removeItem('k')
    expect(kv?.getItem('k')).toBeNull()
  })

  it('never throws from storage when the Data module refuses (and no localStorage in node)', async () => {
    quiet()
    const ads = createCrazyAds(fakeSdk({ brokenData: true }).sdk, createLocalAds())
    await ads.init()
    const kv = ads.storage?.()
    expect(() => kv?.setItem('k', 'v')).not.toThrow()
    expect(kv?.getItem('k')).toBeNull()
  })

  it('is picked by createAds over Poki when the page has it', async () => {
    const { sdk, log } = fakeSdk()
    const poki = { init: vi.fn(() => Promise.resolve()) } as unknown as PokiSdk
    const ads = createAds({ crazy: sdk, sdk: poki, dev: false })
    await ads.init()
    expect(ads.portal).toBe('crazygames')
    expect(log).toEqual(['loadingStart'])
  })
})

describe('CrazyGames end to end through the ad flow', () => {
  it('never sends two starts or two stops in a row, across ads and errors', async () => {
    for (const outcome of ['finish', 'unfilled', 'adblock', 'throw'] as const) {
      quiet()
      const { sdk, log } = fakeSdk({ outcome })
      const ads = createCrazyAds(sdk, createLocalAds())
      await ads.init()
      const flow = createAdFlow(ads, CRAZYGAMES_RULES)
      for (let race = 0; race < 4; race += 1) {
        flow.gameplayStart()
        flow.gameplayStart()
        await flow.rewarded('rocket-start')
        flow.gameplayStop()
        flow.gameplayStop()
        if (race % 2 === 0) await flow.rewarded('x2')
        await flow.commercialBreak(race === 3 ? 'menu' : 'next-race')
      }
      const marks = log.filter((e) => e === 'start' || e === 'stop')
      marks.forEach((e, i) => expect(e).toBe(i % 2 === 0 ? 'start' : 'stop'))
      expect(marks.at(-1)).toBe('stop')
      // Race 0/2 had x2 on the card, race 3 went to a menu: only race 1 gets a midgame.
      // Behind an ad blocker no x2 is ever offered, so races 0-2 all get one.
      expect(log.filter((e) => e === 'midgame')).toHaveLength(outcome === 'adblock' ? 3 : 1)
    }
  })

  it('mutes exactly while an ad plays', async () => {
    const { sdk } = fakeSdk()
    const ads = createCrazyAds(sdk, createLocalAds())
    await ads.init()
    const flow = createAdFlow(ads, CRAZYGAMES_RULES)
    const seen: boolean[] = []
    flow.onAdChange((r) => seen.push(r))
    await flow.rewarded('x2')
    expect(seen).toEqual([true, false])
    const failing = createCrazyAds(fakeSdk({ outcome: 'unfilled' }).sdk, createLocalAds())
    await failing.init()
    const flow2 = createAdFlow(failing, CRAZYGAMES_RULES)
    const seen2: boolean[] = []
    flow2.onAdChange((r) => seen2.push(r))
    await flow2.rewarded('x2')
    expect(seen2).toEqual([])
  })
})
