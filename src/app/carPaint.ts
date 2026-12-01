/**
 * Car materials. The car GLBs (tools/blender/clean_cars.py) split every Tripo car into role
 * materials sharing one texture: paint, glass, trim, chrome, tyre, rim, lamp_front, lamp_rear.
 * dressCar() swaps them for game materials (car-owned, so nothing leaks into the GLB cache):
 * clear-coated paint (MeshPhysicalMaterial; plain standard on low quality), dark reflective
 * glass, rubber, chrome and glowing lamps.
 *
 * The paint shader flattens the texture's body-coloured texels (blotchy AI shading) to one clean
 * colour — the measured factory colour (GLB extra `kupaBody`) or the paint mod's — keeps stripes
 * and other details, and draws the decal by planar projection (carLookDecals.ts). Only the
 * body's paint material carries decals, so they can never land on tyres, glass, lamps or the wing.
 * Legacy models with a `body_paint` mesh simply get a new colour.
 */
import * as THREE from 'three'
import { PAINT_FRAG, PAINT_FRAG_EMISSIVE, PAINT_HEAD_FRAG, PAINT_HEAD_VERT, PAINT_VERT_NORMAL, PAINT_VERT_POS } from './carLookGlsl'

export type Finish = string
export type CarQuality = 'high' | 'low'

export interface PaintSpec {
  /** Target colour (0xRRGGBB) for every finish but 'factory'. */
  readonly color: number
  readonly finish: Finish
}

export const ROLES = ['paint', 'glass', 'trim', 'chrome', 'tyre', 'rim', 'lamp_front', 'lamp_rear'] as const
export type Role = (typeof ROLES)[number]

/** Role of a GLB material by name ('paint', 'glass.001', …); unknown names count as paint. */
export function roleOf(name: string): Role {
  const key = name.replace(/\.\d+$/, '')
  return (ROLES as readonly string[]).includes(key) ? (key as Role) : 'paint'
}

export interface FinishProps {
  readonly roughness: number
  readonly metalness: number
  readonly clearcoat: number
  readonly clearcoatRoughness: number
  readonly iridescence: number
}

/** Physical look per paint finish: base layer under a clear coat (gloss, metal, pearl…). */
export function finishProps(finish: Finish): FinishProps {
  switch (finish) {
    case 'metal': return { roughness: 0.34, metalness: 0.55, clearcoat: 1, clearcoatRoughness: 0.07, iridescence: 0 }
    case 'chrome': return { roughness: 0.12, metalness: 1, clearcoat: 0.3, clearcoatRoughness: 0.05, iridescence: 0 }
    case 'pearl': return { roughness: 0.3, metalness: 0.18, clearcoat: 1, clearcoatRoughness: 0.06, iridescence: 0.55 }
    case 'matte': return { roughness: 0.78, metalness: 0.05, clearcoat: 0, clearcoatRoughness: 0.5, iridescence: 0 }
    case 'rainbow': return { roughness: 0.3, metalness: 0.2, clearcoat: 1, clearcoatRoughness: 0.06, iridescence: 0.8 }
    default: return { roughness: 0.4, metalness: 0.02, clearcoat: 1, clearcoatRoughness: 0.06, iridescence: 0 }
  }
}

let quality: CarQuality = 'high'

/** Low quality uses cheaper standard materials for new cars (the showroom sets this at start). */
export function setCarQuality(q: CarQuality): void {
  quality = q
}

/** Paint shader inputs; one set per paint material. */
export interface PaintUniforms {
  uBodyHsv: { value: THREE.Vector3 }
  uWhite: { value: number }
  uPaint: { value: THREE.Color }
  uRainbow: { value: number }
  uBoxMin: { value: THREE.Vector3 }
  uBoxSize: { value: THREE.Vector3 }
  uSideMap: { value: THREE.Texture | null }
  uSideRect: { value: THREE.Vector4 }
  uTopMap: { value: THREE.Texture | null }
  uTopRect: { value: THREE.Vector4 }
  /** x: side decal on, y: top decal on, z: glow, w: flip the +X flank (text). */
  uDecal: { value: THREE.Vector4 }
}

/** sRGB 0xRRGGBB → HSV (h, s, v in 0..1) of the encoded values, as the shader compares them. */
export function hexHsv(hex: number): THREE.Vector3 {
  const r = ((hex >> 16) & 255) / 255
  const g = ((hex >> 8) & 255) / 255
  const b = (hex & 255) / 255
  const max = Math.max(r, g, b)
  const d = max - Math.min(r, g, b)
  let h = 0
  if (d > 0) {
    if (max === r) h = ((g - b) / d) % 6
    else if (max === g) h = (b - r) / d + 2
    else h = (r - g) / d + 4
  }
  return new THREE.Vector3((((h / 6) % 1) + 1) % 1, max === 0 ? 0 : d / max, max)
}

/** The car's paint parts and the measurements decals are placed with. */
export interface CarDress {
  /** Every paint material of the car (body and stock wing): repainted together. */
  readonly paints: readonly { readonly mat: THREE.MeshStandardMaterial; readonly u: PaintUniforms }[]
  /** The body's paint (decal target), or null. */
  readonly body: PaintUniforms | null
  /** Factory body colour (sRGB hex). */
  readonly factory: number
  /** Normalised heights (0 = lowest point, 1 = top): wheel tops, window line, lowest body panels. */
  readonly band: { readonly wheelTop: number; readonly belt: number; readonly paintLow: number }
  /** Body size in its own units (x width, y height, z length). */
  readonly size: THREE.Vector3
  /** All materials made here (dispose with the car look). */
  readonly owned: readonly THREE.Material[]
}

const isAttachment = (o: THREE.Object3D): boolean => o.userData.kupaAttachment === true

function underSpoiler(o: THREE.Object3D): boolean {
  for (let p: THREE.Object3D | null = o; p !== null; p = p.parent) if (p.name === 'stock_spoiler') return true
  return false
}

/** Box of the car (attachments excluded) in `space`-local coordinates. */
function boxIn(root: THREE.Object3D, space: THREE.Object3D): THREE.Box3 {
  const inv = new THREE.Matrix4().copy(space.matrixWorld).invert()
  const box = new THREE.Box3()
  const tmp = new THREE.Box3()
  root.traverse((o) => {
    const m = o as THREE.Mesh
    if (!m.isMesh || isAttachment(m)) return
    if (m.geometry.boundingBox === null) m.geometry.computeBoundingBox()
    tmp.copy(m.geometry.boundingBox!).applyMatrix4(new THREE.Matrix4().multiplyMatrices(inv, m.matrixWorld))
    box.union(tmp)
  })
  return box
}

/** Heights (in `space`, normalised to `box`) of a role's vertices at the given quantile. */
function roleHeight(meshes: readonly THREE.Mesh[], space: THREE.Object3D, box: THREE.Box3, q: number): number | null {
  const inv = new THREE.Matrix4().copy(space.matrixWorld).invert()
  const ys: number[] = []
  const v = new THREE.Vector3()
  for (const m of meshes) {
    const pos = m.geometry.getAttribute('position')
    const toSpace = new THREE.Matrix4().multiplyMatrices(inv, m.matrixWorld)
    const step = Math.max(1, Math.floor(pos.count / 400))
    for (let i = 0; i < pos.count; i += step) ys.push(v.fromBufferAttribute(pos, i).applyMatrix4(toSpace).y)
  }
  if (ys.length === 0) return null
  ys.sort((a, b) => a - b)
  const y = ys[Math.min(ys.length - 1, Math.floor(q * ys.length))]
  return (y - box.min.y) / Math.max(1e-6, box.max.y - box.min.y)
}

function paintUniforms(factoryHex: number, white: boolean): PaintUniforms {
  return {
    uBodyHsv: { value: hexHsv(factoryHex) },
    uWhite: { value: white ? 1 : 0 },
    uPaint: { value: new THREE.Color(factoryHex) },
    uRainbow: { value: 0 },
    uBoxMin: { value: new THREE.Vector3() },
    uBoxSize: { value: new THREE.Vector3(1, 1, 1) },
    uSideMap: { value: null },
    uSideRect: { value: new THREE.Vector4(0, 1, 0, 1) },
    uTopMap: { value: null },
    uTopRect: { value: new THREE.Vector4(0, 1, 0, 1) },
    uDecal: { value: new THREE.Vector4(0, 0, 0, 0) },
  }
}

function hookPaint(mat: THREE.MeshStandardMaterial, u: PaintUniforms): void {
  mat.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, u)
    shader.vertexShader = shader.vertexShader
      .replace('void main() {', `${PAINT_HEAD_VERT}\nvoid main() {`)
      .replace('#include <beginnormal_vertex>', `#include <beginnormal_vertex>\n${PAINT_VERT_NORMAL}`)
      .replace('#include <begin_vertex>', `#include <begin_vertex>\n${PAINT_VERT_POS}`)
    shader.fragmentShader = shader.fragmentShader
      .replace('void main() {', `${PAINT_HEAD_FRAG}\nvoid main() {`)
      .replace('#include <map_fragment>', `#include <map_fragment>\n${PAINT_FRAG}`)
      .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>\n${PAINT_FRAG_EMISSIVE}`)
  }
  mat.customProgramCacheKey = () => 'kupa-paint-v4'
}

/** The game material for a role, built from the GLB's (map kept, roughness/normal maps dropped). */
function roleMaterial(role: Role, src: THREE.MeshStandardMaterial): THREE.MeshStandardMaterial {
  const high = quality === 'high'
  const map = src.map
  const base = { map, side: THREE.DoubleSide, name: role }
  switch (role) {
    case 'paint':
      return high ? new THREE.MeshPhysicalMaterial(base) : new THREE.MeshStandardMaterial({ ...base, roughness: 0.32, metalness: 0.05 })
    case 'glass':
      return high
        ? new THREE.MeshPhysicalMaterial({ ...base, color: 0x8a94aa, roughness: 0.03, metalness: 0.15, clearcoat: 1, clearcoatRoughness: 0.01, envMapIntensity: 2.6 })
        : new THREE.MeshStandardMaterial({ ...base, color: 0x5a6478, roughness: 0.08, metalness: 0.3 })
    case 'chrome':
      return new THREE.MeshStandardMaterial({ ...base, color: 0xd0d6e0, roughness: 0.16, metalness: 1, envMapIntensity: 1.4 })
    case 'rim':
      return new THREE.MeshStandardMaterial({ ...base, roughness: 0.3, metalness: 0.65, envMapIntensity: 1.2 })
    case 'tyre':
      return new THREE.MeshStandardMaterial({ ...base, color: 0xb8b8b8, roughness: 0.9, metalness: 0, envMapIntensity: 0.6 })
    case 'trim':
      return new THREE.MeshStandardMaterial({ ...base, roughness: 0.55, metalness: 0.05 })
    case 'lamp_front':
      return new THREE.MeshStandardMaterial({ ...base, roughness: 0.12, metalness: 0, emissive: 0xfff4dc, emissiveMap: map, emissiveIntensity: 1.1 })
    case 'lamp_rear':
      return new THREE.MeshStandardMaterial({ ...base, roughness: 0.15, metalness: 0, emissive: 0xffffff, emissiveMap: map, emissiveIntensity: 1.4 })
  }
}

/**
 * Gives the car its game materials (once per model instance; marks meshes `kupaOwned`).
 * `hueHint` (catalog hue) colours untagged models without a measured body colour.
 */
export function dressCar(root: THREE.Object3D, hueHint: number): CarDress {
  root.updateMatrixWorld(true)
  const owned: THREE.Material[] = []
  const paints: { mat: THREE.MeshStandardMaterial; u: PaintUniforms }[] = []
  const byRole = new Map<Role, THREE.Mesh[]>()
  let body: PaintUniforms | null = null
  let bodyMesh: THREE.Mesh | null = null
  let factory = new THREE.Color().setHSL(hueHint / 360, 0.85, 0.55).getHex()
  root.traverse((o) => {
    const m = o as THREE.Mesh
    if (!m.isMesh || isAttachment(m) || Array.isArray(m.material)) return
    const src = m.material as THREE.MeshStandardMaterial
    const tagged = typeof src.userData.kupaBody === 'string'
    if (tagged) factory = new THREE.Color(src.userData.kupaBody as string).getHex(THREE.SRGBColorSpace)
    const legacy = m.name === 'body_paint'
    const role = legacy ? 'paint' : roleOf(src.name)
    byRole.set(role, [...(byRole.get(role) ?? []), m])
    if (m.userData.kupaOwned === true || (!legacy && src.map === null && role === 'paint' && !tagged)) return
    m.userData.kupaOwned = true
    const mat = legacy ? (src.clone() as THREE.MeshStandardMaterial) : roleMaterial(role, src)
    owned.push(mat)
    m.material = mat
  })
  const white = hexHsv(factory).y < 0.2
  for (const m of byRole.get('paint') ?? []) {
    if (m.userData.kupaOwned !== true) continue
    const mat = m.material as THREE.MeshStandardMaterial
    const u = paintUniforms(factory, white)
    hookPaint(mat, u)
    paints.push({ mat, u })
    if (body === null && !underSpoiler(m)) {
      body = u
      bodyMesh = m
    }
  }
  const size = new THREE.Vector3(1, 1, 1)
  let band = { wheelTop: 0.45, belt: 0.72, paintLow: 0.1 }
  if (bodyMesh !== null && body !== null) {
    const space: THREE.Mesh = bodyMesh
    const box = boxIn(root, space)
    if (!box.isEmpty()) {
      box.getSize(size)
      ;(body as PaintUniforms).uBoxMin.value.copy(box.min)
      ;(body as PaintUniforms).uBoxSize.value.copy(size).max(new THREE.Vector3(1e-4, 1e-4, 1e-4))
      const wheelTop = roleHeight(byRole.get('tyre') ?? [], space, box, 0.985) ?? 0.45
      const belt = roleHeight(byRole.get('glass') ?? [], space, box, 0.1) ?? 0.75
      const paintLow = roleHeight([space], space, box, 0.06) ?? 0.1
      band = { wheelTop: Math.min(0.6, wheelTop), belt: Math.max(Math.min(0.85, belt), Math.min(0.6, wheelTop) + 0.14), paintLow }
    }
  }
  return { paints, body, factory, band, size, owned }
}

/** Applies (or re-applies) the paint finish and colour to a dressed car. */
export function applyPaint(dress: CarDress, spec: PaintSpec): void {
  const factory = spec.finish === 'factory'
  const f = finishProps(spec.finish)
  for (const { mat, u } of dress.paints) {
    u.uPaint.value.setHex(factory ? dress.factory : spec.color)
    u.uRainbow.value = spec.finish === 'rainbow' ? 1 : 0
    mat.roughness = f.roughness
    mat.metalness = f.metalness
    const phys = mat as THREE.MeshPhysicalMaterial
    if (phys.isMeshPhysicalMaterial === true) {
      phys.clearcoat = f.clearcoat
      phys.clearcoatRoughness = f.clearcoatRoughness
      phys.iridescence = f.iridescence
      phys.iridescenceIOR = 1.45
    }
    if (mat.map === null) mat.color.setHex(factory ? dress.factory : spec.color)
  }
}
