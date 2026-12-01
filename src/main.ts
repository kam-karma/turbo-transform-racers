/**
 * Turbo Transform Racers: boots the portal (Poki or CrazyGames), renderer, audio, save and the
 * app shell (home, cup map, garage, races of all three cups). Races are built by
 * src/modes/registry.ts.
 */
import * as THREE from 'three'
import { App } from './app/app'
import { RaceAudio } from './game/audio'
import type { SongId } from './game/audioMusic'
import { guardContext } from './game/contextGuard'
import { createPostFx } from './game/postFx'
import { autoQuality, FpsGuard, profileFor } from './game/quality'
import type { CarDef } from './meta/catalog'
import { SaveStore } from './meta/save'
import { cloneModel, loadGhosts, loadModel, warmRivals } from './modes/assets'
import { createRace, currentRace, setPauseListener } from './modes/registry'
import { RearMirror } from './game/rearMirror'
import { createAds } from './platform/ads'
import { createAdFlow, CRAZYGAMES_RULES, POKI_RULES } from './platform/adFlow'
import { pullFromPortal, pushToPortal, usePortalStore } from './platform/storage'
import { L, locale, pickLocale, setLocale } from './i18n'
import { DevInput } from './dev/devInput'
import { Input } from './ui/input'
import { hasSettings, loadSettings, saveSettings, type Settings } from './ui/settings'

/** Must match KEY in src/ui/settings.ts: settings are mirrored to the portal store under it. */
const SETTINGS_KEY = 'kupa-avcilari-settings-v1'
/** Outer guard on the portal's start-up (the CrazyGames wrapper has its own, shorter one). */
const PORTAL_INIT_TIMEOUT_MS = 5000

/** Resolves when `p` settles or after `ms`, whichever comes first. Never rejects. */
function settleWithin(p: Promise<unknown>, ms: number): Promise<void> {
  return new Promise((resolve) => {
    const timer = window.setTimeout(resolve, ms)
    p.catch(() => undefined).finally(() => {
      window.clearTimeout(timer)
      resolve()
    })
  })
}

/** Phones and tablets: a coarse pointer and no mouse. Touch laptops keep the keyboard layout. */
const isTouch = (): boolean => window.matchMedia('(pointer: coarse)').matches && !window.matchMedia('(any-pointer: fine)').matches

function makeRenderer(canvas: HTMLCanvasElement, settings: Settings): THREE.WebGLRenderer {
  const profile = profileFor(settings.quality, window.devicePixelRatio)
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance', preserveDrawingBuffer: import.meta.env.DEV })
  renderer.setPixelRatio(profile.pixelRatio)
  renderer.setSize(window.innerWidth, window.innerHeight)
  renderer.toneMapping = THREE.ACESFilmicToneMapping
  renderer.toneMappingExposure = 1.05
  renderer.shadowMap.enabled = settings.quality === 'high'
  renderer.shadowMap.type = THREE.PCFSoftShadowMap
  return renderer
}

async function boot(): Promise<void> {
  // The public demo (VITE_DEMO=1, GitHub Pages) has no ad portal: rewarded videos are granted.
  const demo = import.meta.env.VITE_DEMO === '1'
  const ads = createAds(demo ? { sdk: null, crazy: null, dev: true } : {})
  const adsReady = ads.init()
  // CrazyGames decides language, device and where saves live, so wait for it (briefly) before
  // anything is read or built. Poki keeps loading in parallel (awaited in preload below).
  if (!demo && window.CrazyGames?.SDK !== undefined) await settleWithin(adsReady, PORTAL_INIT_TIMEOUT_MS)
  usePortalStore(ads.storage?.() ?? null)
  // src/ui/settings.ts reads localStorage directly: give it the synced copy first.
  pullFromPortal([SETTINGS_KEY])
  pushToPortal(SETTINGS_KEY) // settings stored before the portal store existed go up once
  setLocale(pickLocale(ads.locale?.() ?? navigator.language, location.search))
  document.documentElement.lang = locale()
  const adFlow = createAdFlow(ads, ads.portal === 'crazygames' ? CRAZYGAMES_RULES : POKI_RULES)

  // The portal knows the device class; guessing from touch support misreads touchscreen laptops.
  const device = ads.device?.() ?? null
  const touch = device === null ? isTouch() : device !== 'desktop'
  // The GPU probe opens a throwaway WebGL context: only when no choice is stored yet.
  let settings: Settings = loadSettings(hasSettings() ? 'high' : autoQuality(touch))
  const canvas = document.getElementById('game') as HTMLCanvasElement
  const renderer = makeRenderer(canvas, settings)
  guardContext(canvas, () => settings.quality, () => {
    saveSettings({ ...settings, quality: 'low' })
    pushToPortal(SETTINGS_KEY)
  })
  const camera = new THREE.PerspectiveCamera(62, window.innerWidth / window.innerHeight, 0.3, 6000)
  const post = createPostFx(renderer, new THREE.Scene(), camera)
  post.setEnabled(profileFor(settings.quality, window.devicePixelRatio).bloom)

  const audio = new RaceAudio()
  // The portal's mute setting (CrazyGames `muteAudio`) overrides the in-game sound switch.
  const applyMute = (): void => audio.setMuted(!settings.sound || ads.forcedMute?.() === true)
  applyMute()
  ads.onForcedMute?.(applyMute)
  // Ads and a hidden tab both silence the game (and stop the music scheduler bursting).
  let adRunning = false
  const syncSuspend = (): void => audio.suspend(adRunning || document.hidden)
  adFlow.onAdChange((running) => {
    adRunning = running
    syncSuspend()
  })
  document.addEventListener('visibilitychange', syncSuspend)

  const input = import.meta.env.DEV ? new DevInput(() => settings) : new Input(() => settings)
  const save = new SaveStore()
  const guard = new FpsGuard()
  let racing = false
  /** The race is paused (menu, modal, hidden tab): the FPS guard must not measure. */
  let racePaused = false
  setPauseListener((on) => {
    racePaused = on
  })
  /** Set while the game lowers its own quality, so onSettings does not reload the page. */
  let autoDrop = false
  let app: App | null = null
  const mirror = new RearMirror(renderer, document.getElementById('ui') as HTMLElement)

  const startAudio = (): void => audio.start()
  input.onAny(startAudio)
  window.addEventListener('pointerdown', startAudio)

  app = new App({
    root: document.getElementById('ui') as HTMLElement,
    renderer,
    camera,
    render: (scene, cam) => {
      racing = true
      post.renderScene(scene, cam)
      const race = currentRace()
      mirror.draw(scene, race !== null && race.scene === scene ? race.rear : null)
      const verdict = guard.frame(performance.now(), !racePaused && !document.hidden && !adRunning, settings.quality)
      if (verdict === 'lower-quality') {
        // Through the app, so its settings screen (and the next save) know about the drop.
        autoDrop = true
        app?.applySettings({ ...settings, quality: 'low' })
        autoDrop = false
        post.dispose()
        renderer.shadowMap.enabled = false
        renderer.setPixelRatio(profileFor('low', window.devicePixelRatio).pixelRatio)
      } else if (verdict === 'lower-resolution') {
        renderer.setPixelRatio(profileFor('low', window.devicePixelRatio, 0.75).pixelRatio)
      }
    },
    save,
    ads: adFlow,
    input,
    touch,
    settings,
    createRace: (spec, kit) => createRace({
      renderer,
      audio,
      setNight: (n) => post.setNight(n),
      takeKurguParts: () => {
        const keep = save.get().kurguKeep ?? []
        if (keep.length > 0) save.update((s) => ({ ...s, kurguKeep: [] }))
        return keep
      },
      quality: () => profileFor(settings.quality, window.devicePixelRatio) }, spec, kit),
    loadCar: (car: CarDef) => cloneModel(car.model, true),
    preload: async (progress) => {
      let done = 0
      const steps: Promise<unknown>[] = [adsReady, loadModel('./models/hero.glb', true), warmRivals(), loadGhosts('adalar1')]
      await Promise.all(steps.map((p) => p.then(() => progress(++done / steps.length))))
      ads.loadingFinished()
    },
    onSettings: (s, prev) => {
      settings = s
      pushToPortal(SETTINGS_KEY)
      applyMute()
      if (s.quality !== prev.quality && !autoDrop) window.location.reload()
    },
    sound: (cue) => audio.ui(cue),
    horn: (id, pitch) => audio.horn(id, pitch),
    music: (track) => {
      if (track !== 'race') {
        racing = false
        guard.frame(performance.now(), false, settings.quality)
        audio.idle()
        mirror.hide()
      }
      const song: SongId | null = track === null ? null : track === 'menu' ? 'menu' : (app?.hud.world ?? 'adalar')
      audio.playMusic(song)
    },
  })

  window.addEventListener('resize', () => {
    camera.aspect = window.innerWidth / window.innerHeight
    camera.updateProjectionMatrix()
    renderer.setSize(window.innerWidth, window.innerHeight)
    post.setSize(window.innerWidth, window.innerHeight)
  })

  app.start()

  if (import.meta.env.DEV) {
    const { installDevHooks } = await import('./dev/appHooks')
    installDevHooks({ app, renderer, input: input as DevInput, fps: () => guard.fps, racing: () => racing })
  }
}

boot().catch((error: unknown) => {
  console.error('Boot failed:', error)
  const ui = document.getElementById('ui')
  if (ui !== null) ui.textContent = L('Oyun yüklenemedi. Sayfayı yenilemeyi dene.', 'The game could not load. Try reloading the page.')
})
