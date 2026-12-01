/**
 * Sky for the floating-island world: a gradient dome with a warm sun (or moon and stars at
 * night), a sea of clouds far below the track, big cumulus around the horizon, the lights,
 * fog and a soft sky environment map. Colours are graded live per island zone (skyPalette).
 *
 * The sky owns the scene-level settings (background, fog, environment): call attach(scene)
 * once, or let update() find the scene the group was added to.
 */
import * as THREE from 'three'
import type { ThemeId } from '../sim/track'
import type { PostLook } from './postFx'
import type { QualityProfile } from './quality'
import { makeRng, range } from './islandsGeo'
import { WORLD_TIME } from './islandsMaterial'
import { cloudAtlas, cloudLayer, type CloudSpec } from './skyClouds'
import { blendPalette, livePalette, paletteFor, type LivePalette } from './skyPalette'
import type { LivePaletteRef } from './skyLifeShaders'
import { DOME_FRAG, DOME_VERT, SEA_FRAG, SEA_VERT } from './skyShaders'

export interface SkyView {
  readonly group: THREE.Group
  readonly night: boolean
  /** Live light colours for custom shaders (sky life). */
  readonly light: LivePaletteRef
  /** Sets background, fog and environment on the scene (idempotent). */
  attach(scene: THREE.Scene): void
  update(camera: THREE.Camera, timeS: number): void
  /** Grades towards a zone's palette; k = share of the way per call (1 = snap). */
  grade(theme: ThemeId, k: number): void
  dispose(): void
}

export interface SkyOptions {
  readonly night?: boolean
  readonly theme?: ThemeId
  /**
   * Follow whatever camera renders the scene (dome, cloud sea, shadow frustum) from the
   * dome's onBeforeRender, so callers without a camera hook need not call update().
   */
  readonly autoFollow?: boolean
}

/** Height of the cloud sea (the track's lowest point is about −60 m). */
export const SEA_Y = -175
/** Golden-hour sun about 24° up: long soft shadows and warm rim light on the slabs. */
export const SUN_DIR = new THREE.Vector3(-0.55, 0.44, -0.71).normalize()
const MOON_DIR = new THREE.Vector3(0.35, 0.5, -0.79).normalize()
const DOME_R = 3600

/**
 * The sky painted as an equirectangular image (dome gradient, the sun's warm glow, a band of
 * bright clouds at the horizon, the cloud sea below); three PMREM-filters it, so glossy paint,
 * gold and ice reflect a sky that matches the one on screen.
 */
function skyEnvironment(p: LivePalette, sunDir: THREE.Vector3, night: boolean): THREE.CanvasTexture {
  const W = 256
  const H = 128
  const c = document.createElement('canvas')
  c.width = W
  c.height = H
  const ctx = c.getContext('2d')
  if (ctx !== null) {
    const hex = (col: THREE.Color): string => `#${col.getHexString(THREE.SRGBColorSpace)}`
    const g = ctx.createLinearGradient(0, 0, 0, H)
    g.addColorStop(0, hex(p.zenith))
    g.addColorStop(0.3, hex(p.mid))
    g.addColorStop(0.48, hex(p.horizon))
    g.addColorStop(0.52, hex(p.seaTop))
    g.addColorStop(0.7, hex(p.seaShade))
    g.addColorStop(1, hex(p.seaShade))
    ctx.fillStyle = g
    ctx.fillRect(0, 0, W, H)
    // Puffy horizon band: bright cloud tops catching the light all around.
    for (let i = 0; i < 26; i++) {
      const x = (i / 26) * W + Math.sin(i * 7.1) * 6
      const r = 7 + Math.abs(Math.sin(i * 3.3)) * 9
      const cg = ctx.createRadialGradient(x, H * 0.47, 0, x, H * 0.47, r)
      cg.addColorStop(0, night ? 'rgba(150,160,230,0.5)' : 'rgba(255,255,255,0.85)')
      cg.addColorStop(1, 'rgba(255,255,255,0)')
      ctx.fillStyle = cg
      ctx.fillRect(x - r, H * 0.47 - r, r * 2, r * 2)
    }
    // The sun (moon): equirect position from its direction (three's equirect convention).
    const u = 0.5 + Math.atan2(sunDir.z, sunDir.x) / (2 * Math.PI)
    const v = 0.5 - Math.asin(sunDir.y) / Math.PI
    const sx = u * W
    const sy = v * H
    for (const dx of [-W, 0, W]) {
      const sg = ctx.createRadialGradient(sx + dx, sy, 0, sx + dx, sy, 40)
      sg.addColorStop(0, night ? 'rgba(220,230,255,0.9)' : 'rgba(255,250,235,1)')
      sg.addColorStop(0.15, night ? 'rgba(190,200,255,0.4)' : 'rgba(255,214,150,0.85)')
      sg.addColorStop(1, 'rgba(255,200,140,0)')
      ctx.fillStyle = sg
      ctx.fillRect(sx + dx - 40, sy - 40, 80, 80)
    }
  }
  const tex = new THREE.CanvasTexture(c)
  tex.mapping = THREE.EquirectangularReflectionMapping
  tex.colorSpace = THREE.SRGBColorSpace
  return tex
}

function cloudSpecs(q: QualityProfile): { sky: CloudSpec[]; high: CloudSpec[]; sea: CloudSpec[] } {
  const r = makeRng(99)
  const sky: CloudSpec[] = []
  const high: CloudSpec[] = []
  const sea: CloudSpec[] = []
  // A ring of towering cumulus around the horizon frames every view like the concept art.
  const ring = Math.round(52 * (0.6 + 0.4 * q.decor))
  for (let i = 0; i < ring; i++) {
    const a = (i / ring) * Math.PI * 2 + r() * 0.1
    const d = range(r, 2300, 3100)
    const w = range(r, 900, 1700)
    sky.push({ x: Math.cos(a) * d, y: range(r, 30, 280), z: Math.sin(a) * d, w, h: w * range(r, 0.6, 0.85), tile: Math.floor(r() * 4) })
  }
  const highCount = Math.round(34 * q.decor)
  for (let i = 0; i < highCount; i++) {
    const w = range(r, 140, 340)
    high.push({ x: range(r, -1700, 1700), y: range(r, 210, 420), z: range(r, -1700, 1700), w, h: w * 0.6, tile: Math.floor(r() * 4) })
  }
  const mounds = Math.round(120 * (0.5 + 0.5 * q.decor))
  for (let i = 0; i < mounds; i++) {
    const w = range(r, 220, 440)
    // Centre high enough that the billboard never dips through the sea plane (that cut a hard
    // line across the mound when seen from above); the faded base still meets the sea.
    sea.push({ x: range(r, -2600, 2600), y: SEA_Y + w * 0.34 * 0.42, z: range(r, -2600, 2600), w, h: w * 0.34, tile: Math.floor(r() * 4) })
  }
  return { sky, high, sea }
}

export function buildSky(scene: THREE.Scene | null, q: QualityProfile, o: SkyOptions = {}): SkyView {
  const night = o.night ?? false
  const theme = o.theme ?? 'candy'
  const live = livePalette(paletteFor(theme, night))
  const group = new THREE.Group()
  group.name = 'sky'
  const background = live.horizon.clone()
  const fog = new THREE.Fog(live.fog, live.fogNear, live.fogFar)
  const env = skyEnvironment(live, night ? MOON_DIR : SUN_DIR, night)

  const hemi = new THREE.HemisphereLight(live.hemiSky, live.hemiGround, live.hemiI)
  hemi.color = live.hemiSky
  hemi.groundColor = live.hemiGround
  group.add(hemi)
  const sun = new THREE.DirectionalLight(live.sun, live.sunI)
  sun.color = live.sun
  const lightDir = night ? MOON_DIR : SUN_DIR
  sun.position.copy(lightDir).multiplyScalar(300)
  group.add(sun, sun.target)
  if (q.bloom) {
    sun.castShadow = true
    sun.shadow.mapSize.set(2048, 2048)
    const c = sun.shadow.camera
    c.left = -48
    c.right = 48
    c.top = 48
    c.bottom = -48
    c.near = 10
    c.far = 700
    sun.shadow.bias = -0.0004
    sun.shadow.normalBias = 0.05
    // Soft penumbra (PCFSoft) instead of a hard cut-out.
    sun.shadow.radius = 2
  }

  const domeMat = new THREE.ShaderMaterial({
    uniforms: {
      uZenith: { value: live.zenith }, uMid: { value: live.mid }, uHorizon: { value: live.horizon }, uBelow: { value: live.seaTop },
      uSunDir: { value: lightDir }, uSunColor: { value: live.sun }, uNight: { value: night ? 1 : 0 }, uTime: WORLD_TIME,
    },
    vertexShader: DOME_VERT,
    fragmentShader: DOME_FRAG,
    side: THREE.BackSide,
    depthWrite: false,
  })
  const dome = new THREE.Mesh(new THREE.SphereGeometry(DOME_R, 32, 16), domeMat)
  dome.name = 'skyDome'
  dome.renderOrder = -10
  dome.frustumCulled = false
  group.add(dome)

  const seaMat = new THREE.ShaderMaterial({
    uniforms: { uTop: { value: live.seaTop }, uShade: { value: live.seaShade }, uHaze: { value: live.horizon }, uSunDir: { value: night ? MOON_DIR : SUN_DIR }, uTime: WORLD_TIME },
    vertexShader: SEA_VERT,
    fragmentShader: SEA_FRAG,
  })
  const sea = new THREE.Mesh(new THREE.CircleGeometry(DOME_R, 48).rotateX(-Math.PI / 2), seaMat)
  sea.name = 'cloudSea'
  sea.position.y = SEA_Y
  sea.frustumCulled = false
  group.add(sea)

  const atlas = cloudAtlas()
  const specs = cloudSpecs(q)
  // Clouds take a touch of the warm low sun by day.
  const tint = night ? new THREE.Color('#6f78c8') : new THREE.Color('#fff7ef')
  const skyClouds = cloudLayer(specs.sky, atlas, live.horizon, WORLD_TIME, { hazeFar: 4200, wrap: 0, follow: true, tint })
  const highClouds = cloudLayer(specs.high, atlas, live.horizon, WORLD_TIME, { hazeFar: 3000, wrap: 3400, follow: false, tint })
  highClouds.mesh.name = 'highClouds'
  skyClouds.mesh.name = 'clouds'
  skyClouds.mesh.renderOrder = 1
  const seaClouds = cloudLayer(specs.sea, atlas, live.horizon, WORLD_TIME, { hazeFar: 3600, wrap: 5200, follow: false, tint })
  seaClouds.mesh.name = 'seaClouds'
  group.add(skyClouds.mesh, highClouds.mesh, seaClouds.mesh)

  let attached: THREE.Scene | null = null
  const attach = (s: THREE.Scene): void => {
    if (attached === s) return
    attached = s
    s.background = background
    s.fog = fog
    s.environment = env
    s.environmentIntensity = night ? 0.4 : 0.5
    // High quality's post chain: bloom on glossy highlights, a touch of saturation, vignette.
    const look: PostLook = night
      ? { bloomThreshold: 1.1, bloomStrength: 0.5, bloomRadius: 0.4, saturation: 1.08, vignette: 0.25 }
      : { bloomThreshold: 1.3, bloomStrength: 0.4, bloomRadius: 0.45, saturation: 1.14, vignette: 0.2, contrast: 1.1 }
    s.userData.postLook = look
  }
  if (scene !== null) attach(scene)

  const camPos = new THREE.Vector3()
  const fwd = new THREE.Vector3()
  const lastSort = new THREE.Vector3(Infinity, 0, 0)
  const follow = (camera: THREE.Camera): void => {
    if (attached === null) {
      let root: THREE.Object3D = group
      while (root.parent !== null) root = root.parent
      if (root instanceof THREE.Scene) attach(root)
    }
    camera.getWorldPosition(camPos)
    dome.position.copy(camPos)
    sea.position.set(camPos.x, SEA_Y, camPos.z)
    if (camPos.distanceToSquared(lastSort) > 40 * 40) {
      skyClouds.sort(camPos)
      highClouds.sort(camPos)
      seaClouds.sort(camPos)
      lastSort.copy(camPos)
    }
    // Keep the shadow frustum on what the camera is looking at.
    camera.getWorldDirection(fwd)
    fwd.y = 0
    fwd.normalize()
    sun.target.position.copy(camPos).addScaledVector(fwd, 30)
    sun.target.position.y -= 3
    sun.position.copy(sun.target.position).addScaledVector(lightDir, 300)
  }
  if (o.autoFollow === true) {
    dome.onBeforeRender = (_r, _s, camera) => {
      // A rear-view mirror camera must not drag the sun's shadow box behind the car.
      if (camera.userData.noFollow === true) return
      follow(camera)
      dome.updateMatrixWorld()
      sea.updateMatrixWorld()
      sun.updateMatrixWorld()
      sun.target.updateMatrixWorld()
    }
  }
  return {
    group,
    night,
    light: { hemiSky: live.hemiSky, hemiGround: live.hemiGround, sun: live.sun, sunDir: lightDir, level: { value: night ? 0.6 : 1 } },
    attach,
    update(camera, timeS) {
      WORLD_TIME.value = timeS
      follow(camera)
    },
    grade(th, k) {
      blendPalette(live, paletteFor(th, night), k)
      background.copy(live.horizon)
      fog.near = live.fogNear
      fog.far = live.fogFar
      hemi.intensity = live.hemiI
      sun.intensity = live.sunI
    },
    dispose() {
      group.traverse((x) => {
        if (x instanceof THREE.Mesh) {
          x.geometry.dispose()
          ;(x.material as THREE.Material).dispose()
        }
      })
      atlas.dispose()
      env.dispose()
      sun.shadow.map?.dispose()
      if (attached !== null && attached.fog === fog) {
        attached.fog = null
        attached.environment = null
        attached.background = null
        delete attached.userData.postLook
      }
    },
  }
}
