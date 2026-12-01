import type { AdsPlatform, DeviceKind, RewardReason } from './ads'
import { browserStore, type KeyValueStore } from './storage'

/**
 * CrazyGames HTML5 SDK v3 wrapper (ported from İstanbul Taksi).
 * Docs: https://docs.crazygames.com/sdk/intro/ — the script tag is only in the CrazyGames build
 * (vite.config.ts, `--mode crazygames`).
 */

/** CrazyGames ad error (https://docs.crazygames.com/sdk/video-ads/). */
export interface CrazyAdError {
  readonly code: 'adsDisabled' | 'unfilled' | 'adblock' | 'adCooldown' | 'other' | string
  readonly message?: string
}

export interface CrazySettings {
  readonly muteAudio: boolean
  readonly disableChat?: boolean
}

export interface CrazyAdCallbacks {
  adStarted(): void
  adFinished(): void
  adError(error: CrazyAdError): void
}

/** The part of the CrazyGames SDK v3 this game uses. */
export interface CrazySdk {
  init(): Promise<void>
  /** 'disabled' off CrazyGames (every call then throws), 'local' on localhost (demo ads). */
  readonly environment: 'local' | 'crazygames' | 'disabled' | string
  readonly game: {
    gameplayStart(): void
    gameplayStop(): void
    loadingStart(): void
    loadingStop(): void
    readonly settings?: CrazySettings
    addSettingsChangeListener(listener: (settings: CrazySettings) => void): void
  }
  readonly ad: {
    requestAd(type: 'midgame' | 'rewarded', callbacks: CrazyAdCallbacks): void
    hasAdblock(): Promise<boolean>
  }
  readonly user?: {
    readonly systemInfo?: { readonly locale?: string; readonly device?: { readonly type?: string } }
  }
  /** Data module: synchronous after init (v3), synced with the player's account. */
  readonly data: KeyValueStore
}

declare global {
  interface Window {
    /** Set by the CrazyGames SDK script (CrazyGames build only); missing everywhere else. */
    CrazyGames?: { SDK: CrazySdk }
  }
}

export interface CrazyOptions {
  /** How long init may take before the game starts without the portal. */
  readonly initTimeoutMs?: number
  /** An ad that has not started (nor failed) after this long counts as not shown. */
  readonly adStartTimeoutMs?: number
}

/** Errors that mean no video will come this session (Basic Launch, ad blocker): stop offering. */
const NO_ADS: readonly string[] = ['adsDisabled', 'adblock']

/** Calls the SDK, logging instead of throwing: a portal hiccup must never stop the game. */
function guard(what: string, call: () => void): void {
  try {
    call()
  } catch (error) {
    console.error(`CrazyGames ${what} failed:`, error)
  }
}

/** Resolves `fallback` if `p` has not settled within `ms`. */
function withTimeout<T>(p: Promise<T>, ms: number, fallback: T): Promise<T> {
  return new Promise((resolve) => {
    const timer = setTimeout(() => resolve(fallback), ms)
    void p.then((value) => {
      clearTimeout(timer)
      resolve(value)
    })
  })
}

/**
 * The Data module. It only syncs when "Progress Save" is on for the game in the developer
 * portal; if a call throws, that call goes to localStorage so nobody loses progress.
 */
function dataStore(sdk: CrazySdk): KeyValueStore {
  const either = <T>(cloud: () => T, local: (s: KeyValueStore) => T, empty: T): T => {
    try {
      return cloud()
    } catch (error) {
      console.error('CrazyGames Data module unavailable, using localStorage:', error)
      const ls = browserStore()
      return ls === null ? empty : local(ls)
    }
  }
  return {
    getItem: (key) => either(() => sdk.data.getItem(key), (ls) => ls.getItem(key), null),
    setItem: (key, value) => either(() => sdk.data.setItem(key, value), (ls) => ls.setItem(key, value), undefined),
    removeItem: (key) => either(() => sdk.data.removeItem(key), (ls) => ls.removeItem(key), undefined),
  }
}

const DEVICES: readonly DeviceKind[] = ['desktop', 'tablet', 'mobile']

/**
 * Wraps the CrazyGames SDK in the shape the game expects. Off CrazyGames (environment
 * 'disabled', init failing or timing out) every call goes to `fallback` instead, for the
 * whole session: a late init never switches portals mid-game.
 */
export function createCrazyAds(sdk: CrazySdk, fallback: AdsPlatform, options: CrazyOptions = {}): AdsPlatform {
  const { initTimeoutMs = 4000, adStartTimeoutMs = 20000 } = options
  let live = false
  let rewardsOff = false
  let initOnce: Promise<void> | null = null
  const muteListeners: ((muted: boolean) => void)[] = []

  const requestAd = (type: 'midgame' | 'rewarded', onStart?: () => void): Promise<boolean> =>
    new Promise((resolve) => {
      let settled = false
      const finish = (watched: boolean): void => {
        if (settled) return
        settled = true
        clearTimeout(timer)
        resolve(watched)
      }
      // The SDK always answers; this only keeps the game alive if it ever does not.
      const timer = setTimeout(() => {
        console.error(`CrazyGames ${type} ad never started; going on without it.`)
        finish(false)
      }, adStartTimeoutMs)
      try {
        sdk.ad.requestAd(type, {
          adStarted: () => {
            if (settled) return
            clearTimeout(timer)
            guard('adStarted handler', () => onStart?.())
          },
          adFinished: () => finish(true),
          adError: (error) => {
            if (NO_ADS.includes(error?.code ?? '')) rewardsOff = true
            finish(false)
          },
        })
      } catch (error) {
        console.error('CrazyGames ad request failed:', error)
        finish(false)
      }
    })

  const connect = async (): Promise<void> => {
    const ok = await withTimeout(
      Promise.resolve()
        .then(() => sdk.init())
        .then(
          () => true,
          (error: unknown) => {
            console.error('CrazyGames SDK could not initialise:', error)
            return false
          },
        ),
      initTimeoutMs,
      false,
    )
    try {
      live = ok && sdk.environment !== 'disabled'
    } catch {
      live = false
    }
    if (!live) {
      await fallback.init()
      return
    }
    guard('loadingStart', () => sdk.game.loadingStart())
    guard('settings listener', () =>
      sdk.game.addSettingsChangeListener((s) => {
        for (const fn of [...muteListeners]) guard('mute listener', () => fn(s?.muteAudio === true))
      }),
    )
    // Players with an ad blocker keep playing normally; they just never see a reward offer.
    Promise.resolve()
      .then(() => sdk.ad.hasAdblock())
      .then((blocked) => {
        rewardsOff = rewardsOff || blocked === true
      })
      .catch(() => undefined)
  }

  const systemInfo = (): { locale?: string; device?: { type?: string } } | undefined => {
    try {
      return sdk.user?.systemInfo
    } catch {
      return undefined
    }
  }

  return {
    get portal() {
      return live ? 'crazygames' : fallback.portal
    },
    get reportsAdStart() {
      return live
    },
    init(): Promise<void> {
      initOnce ??= connect()
      return initOnce
    },
    loadingFinished: (): void => (live ? guard('loadingStop', () => sdk.game.loadingStop()) : fallback.loadingFinished()),
    gameplayStart: (): void => (live ? guard('gameplayStart', () => sdk.game.gameplayStart()) : fallback.gameplayStart()),
    gameplayStop: (): void => (live ? guard('gameplayStop', () => sdk.game.gameplayStop()) : fallback.gameplayStop()),
    canReward: (): boolean => (live ? !rewardsOff : fallback.canReward()),
    rewardedBreak: (reason?: RewardReason, onStart?: () => void): Promise<boolean> =>
      live ? requestAd('rewarded', onStart) : fallback.rewardedBreak(reason, onStart),
    commercialBreak: (onStart?: () => void): Promise<void> =>
      live ? requestAd('midgame', onStart).then(() => undefined) : fallback.commercialBreak(onStart),
    device(): DeviceKind | null {
      if (!live) return null
      const type = systemInfo()?.device?.type
      return DEVICES.find((d) => d === type) ?? null
    },
    locale(): string | null {
      if (!live) return null
      const code = systemInfo()?.locale
      return typeof code === 'string' && code.length > 0 ? code : null
    },
    forcedMute(): boolean {
      if (!live) return false
      try {
        return sdk.game.settings?.muteAudio === true
      } catch {
        return false
      }
    },
    onForcedMute(listener: (muted: boolean) => void): void {
      muteListeners.push(listener)
    },
    storage: (): KeyValueStore | null => (live ? dataStore(sdk) : null),
  }
}
