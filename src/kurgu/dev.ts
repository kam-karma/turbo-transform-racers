/**
 * Throwaway dev page for Kurgu Kupası: runs the mode standalone with a minimal fake RaceHud.
 * http://localhost:5185/src/kurgu/dev.html?track=devev1&q=high&variant=normal&boss=0
 * The Browser pane may be hidden (no rAF): add &manual=1, drive it with
 * window.__k.tick(seconds) and save frames with window.__k.snap(name) through the local
 * relay (assets/snaps/).
 */
import * as THREE from 'three'
import { RaceAudio } from '../game/audio'
import { createPostFx } from '../game/postFx'
import { profileFor } from '../game/quality'
import { cloneModel, raceSized, rivalModel, warmRivals } from '../modes/assets'
import { rng } from '../sim/bot'
import type { FormId } from '../sim/forms'
import { DEFAULT_PARAMS, type RaceInput } from '../sim/racer'
import type { RaceHud, RaceHudView } from '../ui/raceHud'
import { DEFAULT_SETTINGS } from '../ui/settings'
import { createKurguMode } from './mode'
import { auditOverlaps, type AuditOptions } from './world/audit'
import { PROP_MODELS, propModel } from './world/models'
import { houseLayout } from './sim/layout'
import type { DevEvWorld } from './world'
import { kurguBotInput, kurguSkill, newKurguBotMemory } from './sim/kurguBot'
import type { KurguState } from './sim/kurguRacer'
import type { KurguTrack } from './sim/kurguTrack'

const qs = new URLSearchParams(location.search)
/** Local asset relay that saves snapshots (tools/relay/relay.mjs); ?relay=<port> to pick another. */
const RELAY = qs.get('relay') ?? '5199'
interface DevK {
  tick(seconds: number): number
  snap(name: string): Promise<string>
  view(x: number, y: number, z: number, lx: number, ly: number, lz: number): void
}
const quality = qs.get('q') === 'low' ? 'low' : 'high'
const q = profileFor(quality, window.devicePixelRatio)
const canvas = document.getElementById('c') as HTMLCanvasElement
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, preserveDrawingBuffer: true })
renderer.setPixelRatio(q.pixelRatio)
renderer.setSize(window.innerWidth, window.innerHeight)
renderer.toneMapping = THREE.ACESFilmicToneMapping
renderer.toneMappingExposure = 1.05
renderer.shadowMap.enabled = q.bloom
renderer.shadowMap.type = THREE.PCFSoftShadowMap
const camera = new THREE.PerspectiveCamera(62, window.innerWidth / window.innerHeight, 0.3, 6000)

const $ = (s: string): HTMLElement => document.querySelector(s) as HTMLElement
const hud: RaceHud = {
  show: () => undefined,
  hide: () => undefined,
  countdown: (n) => {
    $('#hud .cd').textContent = n > 0 ? String(n) : 'BAŞLA!'
    if (n === 0) setTimeout(() => { $('#hud .cd').textContent = '' }, 700)
  },
  update: (v: RaceHudView) => { $('#hud .top').textContent = `${v.place}/${v.of} · ${v.time.toFixed(1)} s · ${v.kmh.toFixed(0)} km/s · ${v.coins} altın` },
  pop: (text) => {
    const e = $('#hud .pop')
    e.textContent = text
    setTimeout(() => { if (e.textContent === text) e.textContent = '' }, 900)
  },
  flash: (c) => {
    const e = $('#hud .flash')
    e.style.background = c
    e.style.opacity = '0.35'
    setTimeout(() => { e.style.opacity = '0' }, 120)
  },
  setModePanel: (el) => { $('#hud .panel').replaceChildren(...(el === null ? [] : [el])) },
  formButtons: () => ({ el: document.createElement('div'), setActive: () => undefined, hint: () => undefined }),
  meter: (_label, color) => {
    const m = document.createElement('div')
    m.className = 'meter'
    const i = document.createElement('i')
    i.style.background = color
    m.appendChild(i)
    $('#hud').appendChild(m)
    return { el: m, set: (v) => { i.style.width = `${Math.round(v * 100)}%` } }
  },
}

const keys = new Set<string>()
addEventListener('keydown', (e) => keys.add(e.key))
addEventListener('keyup', (e) => keys.delete(e.key))
let auto: ((dt: number) => RaceInput) | null = null
const input = {
  read(dt: number): RaceInput {
    if (auto !== null) return auto(dt)
    const steer = (keys.has('ArrowLeft') ? 1 : 0) - (keys.has('ArrowRight') ? 1 : 0)
    return { throttle: keys.has('ArrowDown') ? 0 : 1, brake: keys.has('ArrowDown') ? 1 : 0, steer, form: null }
  },
  pressForm: (_f: FormId) => undefined,
}

async function boot(): Promise<void> {
  const [model] = await Promise.all([cloneModel('./models/hero.glb', true), warmRivals()])
  const mode = await createKurguMode({
    renderer, camera, quality: q, hud, input, audio: new RaceAudio(),
    playerCar: { model: raceSized(model), carId: 'kivilcim', params: DEFAULT_PARAMS },
    settings: () => DEFAULT_SETTINGS,
    modelFor: (car) => rivalModel(car),
  }, {
    raceId: 'dev', cupId: 'dev-ev-bronz', trackId: qs.get('track') ?? 'devev1', variant: (qs.get('variant') ?? 'normal') as 'normal',
    boss: qs.get('boss') === '1', world: 'dev-ev', firstRace: false,
  })
  const post = createPostFx(renderer, mode.scene, camera)
  post.setEnabled(q.bloom)
  const render = (): void => post.render()
  const dev = (mode as unknown as { dev: { kurgu: KurguState; kt: KurguTrack; teleport(s: number): void } }).dev
  mode.start()
  let last = performance.now()
  let frames = 0
  let fps = 0
  let fpsT = last
  const info = $('#info')
  const loop = (): void => {
    const now = performance.now()
    const dt = Math.min(0.05, (now - last) / 1000)
    last = now
    mode.frame(dt)
    renderer.info.autoReset = false
    renderer.info.reset()
    render()
    frames++
    if (now - fpsT > 500) {
      fps = (frames * 1000) / (now - fpsT)
      frames = 0
      fpsT = now
    }
    const k = dev.kurgu
    info.textContent = `${quality} s=${k.r.s.toFixed(0)} calls=${renderer.info.render.calls} tris=${(renderer.info.render.triangles / 1000).toFixed(0)}k fps=${fps.toFixed(0)} zone=${dev.kt.zoneAt(k.r.s)}`
  }
  if (!qs.has('manual')) renderer.setAnimationLoop(loop)
  ;(window as unknown as { __k: unknown }).__k = {
    mode, dev, camera, renderer,
    tick(seconds: number): number {
      for (let i = 0; i < Math.round(seconds * 60); i++) mode.frame(1 / 60)
      render()
      return dev.kurgu.r.s
    },
    autopilot(on: boolean, pilot = 0): void {
      if (!on) {
        auto = null
        return
      }
      const rand = rng(5)
      const mem = newKurguBotMemory()
      auto = (dt) => kurguBotInput(dev.kurgu, dev.kt, kurguSkill(pilot), rand, mem, dt)
    },
    teleport: (s: number) => dev.teleport(s),
    /** Renders from a free camera (overview shots); the next tick puts the chase camera back. */
    view(x: number, y: number, z: number, lx: number, ly: number, lz: number): void {
      camera.position.set(x, y, z)
      camera.up.set(0, 1, 0)
      camera.lookAt(lx, ly, lz)
      render()
    },
    calls(): number {
      renderer.info.autoReset = false
      renderer.info.reset()
      render()
      return renderer.info.render.calls
    },
    async snap(name: string): Promise<string> {
      render()
      const blob = await new Promise<Blob | null>((res) => renderer.domElement.toBlob(res, 'image/jpeg', 0.86))
      if (blob === null) return 'no blob'
      const r = await fetch(`http://127.0.0.1:${RELAY}/?name=${encodeURIComponent(name)}.jpg`, { method: 'POST', body: blob })
      return r.text()
    },
  }
  const k = (window as unknown as { __k: DevK }).__k
  /** Draw calls and triangles of one rendered frame. */
  const frameInfo = (): { calls: number; tris: number; s: number } => {
    renderer.info.autoReset = false
    renderer.info.reset()
    render()
    return { calls: renderer.info.render.calls, tris: renderer.info.render.triangles, s: Math.round(dev.kurgu.r.s) }
  }
  const world = (mode as unknown as { world: DevEvWorld }).world
  Object.assign(k, {
    /** Coplanar overlapping faces in the whole Dev Ev world (see world/audit.ts). */
    audit(opts: AuditOptions = {}) {
      const owner = (m: THREE.Mesh): string => {
        for (let o: THREE.Object3D | null = m; o !== null; o = o.parent) {
          if (o === world.road.group) return 'road'
          if (o === world.house.group) return `house:${(m.material as THREE.Material).name || (m.material as THREE.MeshStandardMaterial).map?.uuid.slice(0, 4) || 'plain'}`
          if (o === world.items.group) return 'items'
          if (o === world.pickups.group) return 'pickups'
        }
        return m.name || 'room'
      }
      const t0 = performance.now()
      const lay = houseLayout(dev.kt)
      const hits = auditOverlaps(world.group, owner, { walls: [lay.x0, lay.x1], ...opts })
      return { ms: Math.round(performance.now() - t0), count: hits.length, hits: hits.slice(0, 80).map((h) => `${h.area.toFixed(1)} ${h.a} | ${h.b} @${h.at.join(',')} / ${h.atB.join(',')} n${h.n.join(',')}`) }
    },
    /** The same audit over every Blender prop on its own (overlaps inside one model). */
    auditModels(opts: AuditOptions = {}) {
      const g = new THREE.Group()
      PROP_MODELS.forEach((name, i) => {
        for (const part of propModel(name) ?? []) {
          const m = new THREE.Mesh(part.geo, new THREE.MeshBasicMaterial())
          m.name = `${name}:${part.key}`
          m.position.set((i % 8) * 300, 0, Math.floor(i / 8) * 300)
          g.add(m)
        }
      })
      const hits = auditOverlaps(g, (m) => m.name, { ceiling: 1e9, ...opts })
      return { count: hits.length, hits: hits.map((h) => `${h.area.toFixed(1)} ${h.a} | ${h.b} @${h.at.join(',')} n${h.n.join(',')}`) }
    },
    info: frameInfo,
    /** Average and worst calls / triangles at five points along the track. */
    measure() {
      const res = [0.02, 0.25, 0.5, 0.75, 0.95].map((f) => {
        dev.teleport(dev.kt.length * f)
        k.tick(0.6)
        return frameInfo()
      })
      const avg = (key: 'calls' | 'tris'): number => Math.round(res.reduce((a, b) => a + b[key], 0) / res.length)
      return { calls: avg('calls'), tris: avg('tris'), maxCalls: Math.max(...res.map((r) => r.calls)), maxTris: Math.max(...res.map((r) => r.tris)) }
    },
    /** Chase-camera shots at the given s values. */
    async tour(prefix: string, ss: number[]) {
      const out: string[] = []
      for (const s of ss) {
        dev.teleport(s)
        k.tick(1.2)
        out.push(`${await k.snap(`${prefix}-${Math.round(s)}`)} ${JSON.stringify(frameInfo())}`)
      }
      return out
    },
    /** Start, each zone and just before each gate. */
    keyS(): number[] {
      return [60, ...dev.kt.def.zones.slice(1).map((z) => z.from + 80), ...dev.kt.def.gates.map((g) => g.s0 - 12)]
    },
    /** One wide shot per room from inside, under the ceiling. */
    async rooms(prefix: string, y = 82) {
      const kt = dev.kt
      const out: string[] = []
      for (const [i, z] of kt.def.zones.entries()) {
        const a = kt.main.toWorld(z.from + 10, 0, 0)
        const b = kt.main.toWorld((kt.def.zones[i + 1]?.from ?? kt.length) - 10, 0, 0)
        dev.teleport(z.from + 40)
        k.tick(0.3)
        k.view(a.x - 30, y, a.z + 12, (a.x + b.x) / 2, 0, (a.z + b.z) / 2)
        out.push(await k.snap(`${prefix}-room${i}-${z.zone}`))
      }
      return out
    },
  })
  // ?audit=1: run the overlap audit once the world is up (result in window.__audit).
  if (qs.has('audit')) {
    k.tick(0.1)
    ;(window as unknown as { __audit: unknown }).__audit = (k as unknown as { audit(): unknown }).audit()
  }
  addEventListener('resize', () => {
    camera.aspect = innerWidth / innerHeight
    camera.updateProjectionMatrix()
    renderer.setSize(innerWidth, innerHeight)
    post.setSize(innerWidth, innerHeight)
  })
}

boot().catch((error: unknown) => {
  console.error('Kurgu dev page failed:', error)
  $('#info').textContent = `Hata: ${String(error)}`
})
