/**
 * Procedural canvas textures for the track surfaces. u runs across the road (left edge 0,
 * right edge 1), v runs along it; each texture covers TEX_LEN metres of road.
 */
import * as THREE from 'three'
import { makeRng } from './islandsGeo'

/** Metres of road one texture repeat covers. */
export const TEX_LEN = 8

function canvas(w: number, h: number): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const c = document.createElement('canvas')
  c.width = w
  c.height = h
  const ctx = c.getContext('2d')
  if (ctx === null) throw new Error('2D canvas unavailable')
  return [c, ctx]
}

function toTexture(c: HTMLCanvasElement, srgb = true): THREE.CanvasTexture {
  const t = new THREE.CanvasTexture(c)
  t.wrapS = THREE.RepeatWrapping
  t.wrapT = THREE.RepeatWrapping
  t.anisotropy = 8
  if (srgb) t.colorSpace = THREE.SRGBColorSpace
  t.generateMipmaps = true
  t.minFilter = THREE.LinearMipmapLinearFilter
  return t
}

/** Rounded paint bar with slightly ragged edges (hand-laid road paint). */
function paintBar(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, color: string, seed: number): void {
  const r = makeRng(seed)
  ctx.fillStyle = color
  ctx.beginPath()
  ctx.roundRect(x, y, w, h, Math.min(w, h) * 0.35)
  ctx.fill()
  // Chipped edges: small bites taken out along both long sides.
  ctx.save()
  ctx.globalCompositeOperation = 'destination-out'
  for (let i = 0; i < h / 6; i++) {
    const yy = y + r() * h
    const side = r() < 0.5 ? x : x + w
    ctx.beginPath()
    ctx.arc(side, yy, 0.6 + r() * 1.6, 0, Math.PI * 2)
    ctx.fill()
  }
  ctx.restore()
}

/**
 * Road paint on transparent: white edge lines, thin pink pin-stripes, a yellow centre dash
 * (4 m on, 4 m off) and faint darker tyre lanes. The asphalt itself is the surface shader's.
 */
export function roadTexture(): THREE.CanvasTexture {
  const W = 512
  const H = 512
  const [c, ctx] = canvas(W, H)
  ctx.clearRect(0, 0, W, H)
  // Tyre lanes: rubber laid down by every racer, a little darker and smoother.
  for (const u of [0.27, 0.38, 0.62, 0.73]) {
    const g = ctx.createLinearGradient(W * (u - 0.05), 0, W * (u + 0.05), 0)
    g.addColorStop(0, 'rgba(14,12,18,0)')
    g.addColorStop(0.5, 'rgba(14,12,18,0.22)')
    g.addColorStop(1, 'rgba(14,12,18,0)')
    ctx.fillStyle = g
    ctx.fillRect(W * (u - 0.05), 0, W * 0.1, H)
  }
  paintBar(ctx, W * 0.03, -20, W * 0.034, H + 40, '#f7f4ee', 1)
  paintBar(ctx, W * 0.936, -20, W * 0.034, H + 40, '#f7f4ee', 2)
  ctx.fillStyle = 'rgba(255,79,150,0.95)'
  ctx.fillRect(W * 0.078, 0, W * 0.009, H)
  ctx.fillRect(W * 0.913, 0, W * 0.009, H)
  paintBar(ctx, W * 0.5 - 9, H * 0.04, 18, H * 0.42, '#ffcc2e', 3)
  return toTexture(c)
}

/** Ice: frosty white edge lines and a faint blue centre guide. */
export function iceTexture(): THREE.CanvasTexture {
  const W = 512
  const H = 512
  const [c, ctx] = canvas(W, H)
  ctx.clearRect(0, 0, W, H)
  paintBar(ctx, W * 0.035, -20, W * 0.03, H + 40, 'rgba(255,255,255,0.95)', 4)
  paintBar(ctx, W * 0.935, -20, W * 0.03, H + 40, 'rgba(255,255,255,0.95)', 5)
  paintBar(ctx, W * 0.5 - 5, H * 0.1, 10, H * 0.3, 'rgba(120,200,255,0.55)', 6)
  return toTexture(c)
}

/** Climbing wall: yellow chevrons that say "climb here" before the ribs are seen. */
export function climbTexture(): THREE.CanvasTexture {
  const W = 512
  const H = 512
  const [c, ctx] = canvas(W, H)
  ctx.clearRect(0, 0, W, H)
  ctx.fillStyle = 'rgba(255,206,54,0.95)'
  for (let k = 0; k < 4; k++) {
    const y = k * (H / 4) + 20
    ctx.beginPath()
    ctx.moveTo(W * 0.36, y + 60)
    ctx.lineTo(W * 0.5, y)
    ctx.lineTo(W * 0.64, y + 60)
    ctx.lineTo(W * 0.64, y + 88)
    ctx.lineTo(W * 0.5, y + 28)
    ctx.lineTo(W * 0.36, y + 88)
    ctx.closePath()
    ctx.fill()
  }
  return toTexture(c)
}

/**
 * Stripe mask for candy canes and kerbs: diagonal bands of fract(u + v). A strip whose u is
 * constant (kerbs) therefore gets straight bands, a tube (rails) gets a spiral.
 */
export function stripeMask(): THREE.CanvasTexture {
  const N = 128
  const [c, ctx] = canvas(N, N)
  const img = ctx.createImageData(N, N)
  for (let y = 0; y < N; y++) {
    for (let x = 0; x < N; x++) {
      const f = ((x + y) / N) % 1
      // Soft edges so the stripes stay crisp under mipmapping instead of shimmering.
      const edgeTexels = Math.min(f, Math.abs(f - 0.5), 1 - f) * N
      const v = 0.5 + (f < 0.5 ? 0.5 : -0.5) * Math.min(1, edgeTexels / 1.2)
      const k = Math.round(v * 255)
      const i = (y * N + x) * 4
      img.data[i] = k
      img.data[i + 1] = k
      img.data[i + 2] = k
      img.data[i + 3] = 255
    }
  }
  ctx.putImageData(img, 0, 0)
  return toTexture(c, false)
}
