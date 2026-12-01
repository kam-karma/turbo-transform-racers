/**
 * Decal art and placement. Each decal is drawn on a canvas at the aspect of the body area it
 * covers (no stretching), then projected by the paint shader (carLookGlsl.ts): side art on both
 * flanks between the wheel tops and the window line, top art (stripes, hood flames) from above.
 * Coordinates are fractions of the car box: x across, y up, z from the tail (0) to the nose (1);
 * side canvases have the nose on the right.
 */
import * as THREE from 'three'
import { decalArt } from './carLookDecalArt'

export const DECAL_STYLES = ['stripes', 'number', 'stars', 'flames', 'bolt', 'checker', 'whale', 'screws', 'circuit', 'scales'] as const
export type DecalStyle = (typeof DECAL_STYLES)[number]

const BY_PART: Readonly<Record<string, DecalStyle>> = {
  'decal-serit': 'stripes', 'decal-numara': 'number', 'decal-yildiz': 'stars', 'decal-alev': 'flames',
  'decal-yildirim': 'bolt', 'decal-dama': 'checker', 'decal-balina': 'whale', 'decal-vida': 'screws',
  'decal-devre': 'circuit', 'decal-ejderha': 'scales',
}

/** Catalog decal id → art style (unknown ids hash to a stable style). */
export function decalStyle(part: string): DecalStyle {
  const known = BY_PART[part]
  if (known !== undefined) return known
  let h = 0
  for (let i = 0; i < part.length; i++) h = (h * 33 + part.charCodeAt(i)) >>> 0
  return DECAL_STYLES[h % DECAL_STYLES.length]
}

export interface DecalBand {
  /** Normalised height of the wheel tops and of the window line (0 = lowest point, 1 = top). */
  readonly wheelTop: number
  readonly belt: number
  /** Height of the lowest body panels (decals stay above them). */
  readonly paintLow?: number
}

interface Size3 {
  readonly x: number
  readonly y: number
  readonly z: number
}

export interface DecalPart {
  /** Side: [z0, z1, y0, y1]; top: [x0, x1, z0, z1] (box fractions). */
  readonly rect: readonly [number, number, number, number]
  /** Canvas size in pixels (aspect = the covered area's aspect). */
  readonly w: number
  readonly h: number
}

export interface DecalLayout {
  readonly side: DecalPart | null
  readonly top: DecalPart | null
  /** Emissive strength of the art (neon). */
  readonly glow: number
  /** Side art with text: drawn un-mirrored on both flanks. */
  readonly flip: boolean
}

const MAX_PX = 1024

/** Canvas size for an area `worldW` × `worldH` (long side MAX_PX, short side ≥ 64). */
export function canvasSize(worldW: number, worldH: number): { w: number; h: number } {
  const a = worldW / Math.max(1e-6, worldH)
  return a >= 1
    ? { w: MAX_PX, h: Math.max(64, Math.round(MAX_PX / a)) }
    : { w: Math.max(64, Math.round(MAX_PX * a)), h: MAX_PX }
}

function sidePart(z0: number, z1: number, y0: number, y1: number, size: Size3): DecalPart {
  return { rect: [z0, z1, y0, y1], ...canvasSize((z1 - z0) * size.z, (y1 - y0) * size.y) }
}

/** A side rect centred on the doors with the given width/height aspect. */
function doorPart(y0: number, y1: number, aspect: number, size: Size3): DecalPart {
  const dz = ((y1 - y0) * size.y * aspect) / size.z
  return sidePart(0.5 - dz / 2, 0.5 + dz / 2, y0, y1, size)
}

function topPart(x0: number, x1: number, z0: number, z1: number, size: Size3): DecalPart {
  // Top canvases run along the car: width = length.
  return { rect: [x0, x1, z0, z1], ...canvasSize((z1 - z0) * size.z, (x1 - x0) * size.x) }
}

/** Where a style goes on a car with this band and size. */
export function decalLayout(style: DecalStyle, band: DecalBand, size: Size3): DecalLayout {
  const lo = Math.max(0.16, band.wheelTop - 0.16, (band.paintLow ?? 0) + 0.04)
  const hi = Math.max(lo + 0.1, band.belt - 0.02)
  const mid = (lo + hi) / 2
  const full = sidePart(0.04, 0.96, lo, hi, size)
  const base = { side: full, top: null, glow: 0, flip: false }
  switch (style) {
    case 'stripes':
      return { ...base, side: sidePart(0.03, 0.97, hi - Math.min(0.09, (hi - lo) * 0.5), hi - 0.01, size), top: topPart(0.35, 0.65, 0, 1, size) }
    case 'number': {
      const h = Math.max(0.24, hi - lo) / 2
      return { ...base, side: doorPart(mid - h, mid + h, 1, size), flip: true }
    }
    case 'flames':
      return { ...base, side: sidePart(0.02, 0.98, lo, hi, size) }
    case 'whale': {
      const h = Math.max(0.34, hi - lo + 0.08) / 2
      return { ...base, side: doorPart(mid - h, mid + h, 1.6, size) }
    }
    case 'circuit':
      return { ...base, glow: 1.2 }
    default:
      return base
  }
}

export interface DecalTextures {
  readonly side: THREE.CanvasTexture | null
  readonly top: THREE.CanvasTexture | null
  dispose(): void
}

const css = (c: number): string => `#${(c & 0xffffff).toString(16).padStart(6, '0')}`

function texture(style: DecalStyle, part: DecalPart, which: 'side' | 'top', c1: number, c2: number): THREE.CanvasTexture {
  const c = document.createElement('canvas')
  c.width = part.w
  c.height = part.h
  const x = c.getContext('2d')!
  decalArt(x, style, which, part.w, part.h, css(c1), css(c2))
  const t = new THREE.CanvasTexture(c)
  t.colorSpace = THREE.SRGBColorSpace
  t.anisotropy = 4
  return t
}

const rgb = (c: number): [number, number, number] => [((c >> 16) & 255) / 255, ((c >> 8) & 255) / 255, (c & 255) / 255]

/** Colour distance (0..~1.7) of two 0xRRGGBB colours. */
export function colorDistance(a: number, b: number): number {
  const [r1, g1, b1] = rgb(a)
  const [r2, g2, b2] = rgb(b)
  return Math.hypot(r1 - r2, g1 - g2, b1 - b2)
}

/**
 * The decal's two colours, readable on `paint`: a main colour too close to the paint gives way
 * to the second colour, then cherry red, white or ink.
 */
export function decalColors(color: number, color2: number, paint: number): [number, number] {
  const c2 = color2 === 0 ? 0x1f2433 : color2
  const options = [color, c2, 0xe8283c, 0xffffff, 0x1f2433]
  const main = options.find((c) => colorDistance(c, paint) >= 0.3) ?? color
  const second = options.find((c) => c !== main && colorDistance(c, main) >= 0.3) ?? c2
  return [main, second]
}

/** Draws the textures for a layout. */
export function decalTextures(style: DecalStyle, layout: DecalLayout, color: number, c2: number): DecalTextures {
  const side = layout.side === null ? null : texture(style, layout.side, 'side', color, c2)
  const top = layout.top === null ? null : texture(style, layout.top, 'top', color, c2)
  return {
    side,
    top,
    dispose() {
      side?.dispose()
      top?.dispose()
    },
  }
}
