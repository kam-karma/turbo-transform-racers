/**
 * Textures for the coins: a small painted "studio" environment the gold reflects (bright
 * soft boxes, a warm horizon and a dark floor give metal its contrast, which the pale sky
 * environment alone cannot) and a star glint for the rim sparkles. Built once and cached.
 */
import * as THREE from 'three'

let env: THREE.CanvasTexture | null = null
let spark: THREE.CanvasTexture | null = null

function ctx2d(w: number, h: number): CanvasRenderingContext2D {
  const c = document.createElement('canvas')
  c.width = w
  c.height = h
  const g = c.getContext('2d')
  if (g === null) throw new Error('2D canvas is not available for coin textures')
  return g
}

/** Equirectangular studio: three PMREM-filters it on first use as an envMap. */
export function coinEnvironment(): THREE.CanvasTexture {
  if (env !== null) return env
  const W = 256
  const H = 128
  const g = ctx2d(W, H)
  const sky = g.createLinearGradient(0, 0, 0, H)
  sky.addColorStop(0, '#fff6e0')
  sky.addColorStop(0.3, '#ffe2a8')
  sky.addColorStop(0.47, '#fff8ea')
  sky.addColorStop(0.53, '#7a4a1e')
  sky.addColorStop(0.75, '#3a2210')
  sky.addColorStop(1, '#1e120a')
  g.fillStyle = sky
  g.fillRect(0, 0, W, H)
  // Soft boxes: long bright strips make the classic rolling highlight on a rim.
  const box = (x: number, y: number, w: number, h: number, a: number): void => {
    const grad = g.createRadialGradient(x + w / 2, y + h / 2, 0, x + w / 2, y + h / 2, Math.max(w, h) / 2)
    grad.addColorStop(0, `rgba(255,255,255,${a})`)
    grad.addColorStop(0.6, `rgba(255,250,235,${a * 0.8})`)
    grad.addColorStop(1, 'rgba(255,250,235,0)')
    g.fillStyle = grad
    g.fillRect(x, y, w, h)
  }
  box(20, 14, 70, 26, 1)
  box(150, 8, 60, 34, 0.95)
  box(100, 40, 40, 14, 0.7)
  box(215, 46, 40, 12, 0.8)
  // A cool fill from one side so the gold is not all one hue.
  const fill = g.createRadialGradient(W * 0.75, H * 0.35, 0, W * 0.75, H * 0.35, 50)
  fill.addColorStop(0, 'rgba(170,210,255,0.55)')
  fill.addColorStop(1, 'rgba(170,210,255,0)')
  g.fillStyle = fill
  g.fillRect(0, 0, W, H)
  const t = new THREE.CanvasTexture(g.canvas)
  t.mapping = THREE.EquirectangularReflectionMapping
  t.colorSpace = THREE.SRGBColorSpace
  env = t
  return t
}

/** Four-point twinkle with a halo (white, alpha). */
export function coinSparkleTexture(): THREE.CanvasTexture {
  if (spark !== null) return spark
  const S = 64
  const g = ctx2d(S, S)
  const c = S / 2
  const halo = g.createRadialGradient(c, c, 0, c, c, c * 0.45)
  halo.addColorStop(0, 'rgba(255,255,255,1)')
  halo.addColorStop(1, 'rgba(255,255,255,0)')
  g.fillStyle = halo
  g.fillRect(0, 0, S, S)
  g.fillStyle = '#ffffff'
  for (const [len, waist, rot] of [[c * 0.98, c * 0.07, 0], [c * 0.5, c * 0.05, Math.PI / 4]] as const) {
    g.save()
    g.translate(c, c)
    g.rotate(rot)
    g.beginPath()
    for (let i = 0; i < 8; i++) {
      const a = (i * Math.PI) / 4 - Math.PI / 2
      const r = i % 2 === 0 ? len : waist
      if (i === 0) g.moveTo(Math.cos(a) * r, Math.sin(a) * r)
      else g.lineTo(Math.cos(a) * r, Math.sin(a) * r)
    }
    g.closePath()
    g.fill()
    g.restore()
  }
  const t = new THREE.CanvasTexture(g.canvas)
  t.colorSpace = THREE.NoColorSpace
  spark = t
  return t
}
