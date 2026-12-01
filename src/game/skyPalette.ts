/**
 * Colour grading of the Uçan Adalar sky per island zone, by day and by night: sky gradient,
 * cloud sea, fog, hemisphere and sun (moon) light. The world blends towards the palette of
 * the zone the player is in, so candy feels warm and pink, ice cool and crisp, volcano hazy
 * orange, water fresh and teal.
 */
import * as THREE from 'three'
import type { ThemeId } from '../sim/track'

export interface SkyPalette {
  readonly zenith: THREE.Color
  readonly mid: THREE.Color
  readonly horizon: THREE.Color
  readonly seaTop: THREE.Color
  readonly seaShade: THREE.Color
  readonly fog: THREE.Color
  readonly hemiSky: THREE.Color
  readonly hemiGround: THREE.Color
  readonly sun: THREE.Color
  /** Light intensities. */
  readonly hemiI: number
  readonly sunI: number
  readonly fogNear: number
  readonly fogFar: number
}

type Raw = { [K in keyof SkyPalette]: SkyPalette[K] extends THREE.Color ? string : number }

const c = (hex: string): THREE.Color => new THREE.Color(hex)
const make = (r: Raw): SkyPalette => ({
  zenith: c(r.zenith), mid: c(r.mid), horizon: c(r.horizon), seaTop: c(r.seaTop), seaShade: c(r.seaShade), fog: c(r.fog),
  hemiSky: c(r.hemiSky), hemiGround: c(r.hemiGround), sun: c(r.sun), hemiI: r.hemiI, sunI: r.sunI, fogNear: r.fogNear, fogFar: r.fogFar,
})

// Golden hour (the key art's light): a deep saturated zenith, a warm golden horizon, a low
// warm sun with a clear light / shadow ratio, and fog only far away, tinted warm blue.
const DAY_BASE: Raw = {
  zenith: '#0d47c2', mid: '#3a8ff0', horizon: '#ffd6aa', seaTop: '#fbe8d2', seaShade: '#7488c2', fog: '#c6d2ec',
  hemiSky: '#a9c8ff', hemiGround: '#d9a27c', sun: '#ffcf8c', hemiI: 0.72, sunI: 3.2, fogNear: 1500, fogFar: 6500,
}

const NIGHT_BASE: Raw = {
  zenith: '#060a2e', mid: '#152463', horizon: '#3e3a8c', seaTop: '#4c5596', seaShade: '#232a5e', fog: '#2a2d6e',
  hemiSky: '#7c8ae8', hemiGround: '#4a3466', sun: '#bccbff', hemiI: 0.75, sunI: 1.25, fogNear: 420, fogFar: 2600,
}

const DAY: Readonly<Record<ThemeId, SkyPalette>> = {
  candy: make({ ...DAY_BASE, horizon: '#ffcfc4', fog: '#d2cbe8', hemiGround: '#f0a8bc', mid: '#3f93f2' }),
  ice: make({ ...DAY_BASE, horizon: '#ffe2c4', fog: '#c4d6f0', hemiSky: '#b4d6ff', hemiGround: '#c8d8ee', sun: '#ffdcae', mid: '#44a0f4', sunI: 3 }),
  volcano: make({ ...DAY_BASE, zenith: '#1c47a8', mid: '#5b8fdc', horizon: '#ffb47e', fog: '#dcc2bc', hemiSky: '#ffd2b4', hemiGround: '#f0906a', sun: '#ffbc78', sunI: 3.1 }),
  water: make({ ...DAY_BASE, mid: '#3a9cf0', horizon: '#ffdcb4', fog: '#c2d8ea', hemiSky: '#b0dcff', hemiGround: '#c8e4cc', sun: '#ffd49c' }),
}

const NIGHT: Readonly<Record<ThemeId, SkyPalette>> = {
  candy: make({ ...NIGHT_BASE, horizon: '#6a3a8e', fog: '#3e2c72', hemiGround: '#5a3070' }),
  ice: make({ ...NIGHT_BASE, horizon: '#2e4c96', fog: '#24356e', hemiSky: '#8aa6ff' }),
  volcano: make({ ...NIGHT_BASE, horizon: '#7a3a4a', fog: '#4a2a4a', hemiGround: '#7a3a2a', sun: '#ffc8a8' }),
  water: make({ ...NIGHT_BASE, horizon: '#1f5a7e', fog: '#1e3e6a', hemiSky: '#7ad0ff' }),
}

export function paletteFor(theme: ThemeId, night: boolean): SkyPalette {
  return (night ? NIGHT : DAY)[theme]
}

/** A mutable palette the shaders and lights read from (uniform values share these colours). */
export interface LivePalette {
  zenith: THREE.Color
  mid: THREE.Color
  horizon: THREE.Color
  seaTop: THREE.Color
  seaShade: THREE.Color
  fog: THREE.Color
  hemiSky: THREE.Color
  hemiGround: THREE.Color
  sun: THREE.Color
  hemiI: number
  sunI: number
  fogNear: number
  fogFar: number
}

export function livePalette(p: SkyPalette): LivePalette {
  return {
    zenith: p.zenith.clone(), mid: p.mid.clone(), horizon: p.horizon.clone(), seaTop: p.seaTop.clone(), seaShade: p.seaShade.clone(), fog: p.fog.clone(),
    hemiSky: p.hemiSky.clone(), hemiGround: p.hemiGround.clone(), sun: p.sun.clone(), hemiI: p.hemiI, sunI: p.sunI, fogNear: p.fogNear, fogFar: p.fogFar,
  }
}

const COLORS = ['zenith', 'mid', 'horizon', 'seaTop', 'seaShade', 'fog', 'hemiSky', 'hemiGround', 'sun'] as const
const NUMBERS = ['hemiI', 'sunI', 'fogNear', 'fogFar'] as const

/** Moves `live` a share k (0..1) of the way towards `target`, in place (colours are shared uniforms). */
export function blendPalette(live: LivePalette, target: SkyPalette, k: number): void {
  for (const key of COLORS) live[key].lerp(target[key], k)
  for (const key of NUMBERS) live[key] += (target[key] - live[key]) * k
}
