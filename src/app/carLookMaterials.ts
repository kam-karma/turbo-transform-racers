/**
 * The game materials for each car role (carPaint.ts dresses the car with them): clear-coated
 * paint, tinted glass, lens-like lamps with chrome bezels, rubber/metal wheels with a sidewall
 * and tread bump, chrome, trim and painted details. Shaders: carLookGlsl.ts.
 */
import * as THREE from 'three'
import {
  GLASS_FRAG, GLASS_FRAG_EMISSIVE, GLASS_FRAG_ROUGH, GLASS_HEAD_FRAG, LAMP_FRAG, LAMP_FRAG_EMISSIVE, LAMP_FRAG_ROUGH, LAMP_HEAD_FRAG,
  PAINT_FRAG, PAINT_FRAG_EMISSIVE, PAINT_FRAG_ROUGH, PAINT_HEAD_FRAG, PAINT_HEAD_VERT, PAINT_VERT_NORMAL, PAINT_VERT_POS,
  WHEEL_FRAG, WHEEL_FRAG_NORMAL, WHEEL_FRAG_ROUGH, WHEEL_HEAD_FRAG, WHEEL_HEAD_VERT, WHEEL_VERT,
} from './carLookGlsl'

export const ROLES = ['paint', 'glass', 'trim', 'chrome', 'tyre', 'rim', 'lamp_front', 'lamp_rear', 'detail'] as const
export type Role = (typeof ROLES)[number]

/**
 * Role of a GLB material by name ('paint', 'glass.001', 'detail-stripe', …): the name, or the
 * part before the first '-' (kit cars: docs/cars/ARAC-KITI.md); unknown names count as paint.
 */
export function roleOf(name: string): Role {
  const key = name.replace(/\.\d+$/, '')
  const roles = ROLES as readonly string[]
  if (roles.includes(key)) return key as Role
  const head = key.split('-')[0]
  return roles.includes(head) ? (head as Role) : 'paint'
}

/** Body colour inputs shared by every paint and glass material of one car (repainted together). */
export interface CarColors {
  uBodyHsv: { value: THREE.Vector3 }
  uWhite: { value: number }
  uPaint: { value: THREE.Color }
}

/** Paint shader inputs; one set per paint material (colours shared through CarColors). */
export interface PaintUniforms extends CarColors {
  uRainbow: { value: number }
  uBoxMin: { value: THREE.Vector3 }
  uBoxSize: { value: THREE.Vector3 }
  uSideMap: { value: THREE.Texture | null }
  uSideRect: { value: THREE.Vector4 }
  uTopMap: { value: THREE.Texture | null }
  uTopRect: { value: THREE.Vector4 }
  /** x: side decal on, y: top decal on, z: glow, w: flip the +X flank (text). */
  uDecal: { value: THREE.Vector4 }
  /** Normalised window-line height (dark texels above it get a glassy finish); 2 = off. */
  uBelt: { value: number }
}

export function paintUniforms(colors: CarColors): PaintUniforms {
  return {
    ...colors,
    uRainbow: { value: 0 },
    uBoxMin: { value: new THREE.Vector3() },
    uBoxSize: { value: new THREE.Vector3(1, 1, 1) },
    uSideMap: { value: null },
    uSideRect: { value: new THREE.Vector4(0, 1, 0, 1) },
    uTopMap: { value: null },
    uTopRect: { value: new THREE.Vector4(0, 1, 0, 1) },
    uDecal: { value: new THREE.Vector4(0, 0, 0, 0) },
    uBelt: { value: 2 },
  }
}

const AFTER_ROUGH = '#include <metalnessmap_fragment>'

export function hookPaint(mat: THREE.MeshStandardMaterial, u: PaintUniforms): void {
  mat.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, u)
    shader.vertexShader = shader.vertexShader
      .replace('void main() {', `${PAINT_HEAD_VERT}\nvoid main() {`)
      .replace('#include <beginnormal_vertex>', `#include <beginnormal_vertex>\n${PAINT_VERT_NORMAL}`)
      .replace('#include <begin_vertex>', `#include <begin_vertex>\n${PAINT_VERT_POS}`)
    shader.fragmentShader = shader.fragmentShader
      .replace('void main() {', `${PAINT_HEAD_FRAG}\nvoid main() {`)
      .replace('#include <map_fragment>', `#include <map_fragment>\n${PAINT_FRAG}`)
      .replace(AFTER_ROUGH, `${AFTER_ROUGH}\n${PAINT_FRAG_ROUGH}`)
      .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>\n${PAINT_FRAG_EMISSIVE}`)
  }
  mat.customProgramCacheKey = () => 'kupa-paint-v5'
}

function hookGlass(mat: THREE.MeshStandardMaterial, colors: CarColors): void {
  mat.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, colors)
    shader.fragmentShader = shader.fragmentShader
      .replace('void main() {', `${GLASS_HEAD_FRAG}\nvoid main() {`)
      .replace('#include <map_fragment>', `#include <map_fragment>\n${GLASS_FRAG}`)
      .replace(AFTER_ROUGH, `${AFTER_ROUGH}\n${GLASS_FRAG_ROUGH}`)
      .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>\n${GLASS_FRAG_EMISSIVE}`)
  }
  mat.customProgramCacheKey = () => 'kupa-glass-v4'
}

function hookLamp(mat: THREE.MeshStandardMaterial, colors: CarColors): void {
  mat.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, colors)
    shader.fragmentShader = shader.fragmentShader
      .replace('void main() {', `${LAMP_HEAD_FRAG}
void main() {`)
      .replace('#include <map_fragment>', `#include <map_fragment>\n${LAMP_FRAG}`)
      .replace(AFTER_ROUGH, `${AFTER_ROUGH}\n${LAMP_FRAG_ROUGH}`)
      .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>\n${LAMP_FRAG_EMISSIVE}`)
  }
  mat.customProgramCacheKey = () => 'kupa-lamp-v2'
}

/** Tyre/rim shader; the sidewall/tread bump needs the GLB's 'wheel' UV channel (uv1). */
function hookWheel(mat: THREE.MeshStandardMaterial, geo: THREE.BufferGeometry): void {
  const uv1 = geo.getAttribute('uv1')
  if (uv1 !== undefined) {
    if (geo.getAttribute('kWheel') === undefined) geo.setAttribute('kWheel', uv1)
    mat.defines = { ...mat.defines, K_WHEEL_UV: '' }
  }
  const uBump = { value: 0.06 }
  mat.onBeforeCompile = (shader) => {
    shader.uniforms.uBump = uBump
    shader.vertexShader = shader.vertexShader
      .replace('void main() {', `${WHEEL_HEAD_VERT}\nvoid main() {`)
      .replace('#include <beginnormal_vertex>', `#include <beginnormal_vertex>\n${WHEEL_VERT}`)
    shader.fragmentShader = shader.fragmentShader
      .replace('void main() {', `${WHEEL_HEAD_FRAG}\nvoid main() {`)
      .replace('#include <map_fragment>', `#include <map_fragment>\n${WHEEL_FRAG}`)
      .replace(AFTER_ROUGH, `${AFTER_ROUGH}\n${WHEEL_FRAG_ROUGH}`)
      .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>\n${WHEEL_FRAG_NORMAL}`)
  }
  mat.customProgramCacheKey = () => 'kupa-wheel-v3'
}

/**
 * The game material for a role, built from the GLB's (map kept, roughness/normal maps dropped).
 * `high` picks physical materials (clear coats); paint gets its shader from the caller.
 */
export function roleMaterial(role: Role, src: THREE.MeshStandardMaterial, geo: THREE.BufferGeometry, colors: CarColors, high: boolean): THREE.MeshStandardMaterial {
  if (src.map === null) return cleanMaterial(role, src, colors, high)
  const map = src.map
  const base = { map, side: THREE.DoubleSide, name: role }
  const phys = (p: THREE.MeshPhysicalMaterialParameters): THREE.MeshStandardMaterial => {
    if (high) return new THREE.MeshPhysicalMaterial(p)
    const { clearcoat: _c, clearcoatRoughness: _r, ior: _i, ...standard } = p
    return new THREE.MeshStandardMaterial(standard)
  }
  switch (role) {
    case 'paint':
      return high ? new THREE.MeshPhysicalMaterial(base) : new THREE.MeshStandardMaterial({ ...base, roughness: 0.32, metalness: 0.05 })
    case 'glass': {
      const m = phys({ ...base, roughness: 0.03, metalness: 0.1, ior: 2.33, clearcoat: 1, clearcoatRoughness: 0.02, envMapIntensity: 5 })
      hookGlass(m, colors)
      return m
    }
    case 'lamp_front':
    case 'lamp_rear': {
      const front = role === 'lamp_front'
      const m = phys({
        ...base, roughness: 0.08, metalness: 0, clearcoat: 1, clearcoatRoughness: 0.03, envMapIntensity: 1.6,
        emissive: front ? 0xfff0d6 : 0xffffff, emissiveMap: map, emissiveIntensity: front ? 1.25 : 1.8,
      })
      hookLamp(m, colors)
      return m
    }
    case 'tyre':
    case 'rim': {
      const m = new THREE.MeshStandardMaterial({ ...base, color: role === 'tyre' ? 0xc4c4c4 : 0xffffff, envMapIntensity: 1.1 })
      hookWheel(m, geo)
      return m
    }
    case 'chrome':
      return new THREE.MeshStandardMaterial({ ...base, color: 0xd0d6e0, roughness: 0.16, metalness: 1, envMapIntensity: 1.4 })
    case 'trim':
      return new THREE.MeshStandardMaterial({ ...base, roughness: 0.55, metalness: 0.05 })
    case 'detail':
      return phys({ ...base, roughness: 0.32, metalness: 0.05, clearcoat: 0.8, clearcoatRoughness: 0.08 })
  }
}

/** A domed lens glow for untextured kit lamps (every texel is lens). */
function hookCleanLamp(mat: THREE.MeshStandardMaterial): void {
  mat.onBeforeCompile = (shader) => {
    shader.fragmentShader = shader.fragmentShader.replace(
      '#include <emissivemap_fragment>',
      `#include <emissivemap_fragment>
float kCore = 1.0;
${LAMP_FRAG_EMISSIVE}`,
    )
  }
  mat.customProgramCacheKey = () => 'kupa-lamp-clean-v1'
}

/**
 * Materials for kit cars (docs/cars/ARAC-KITI.md): untextured, one material per role, the GLB
 * colour is the design colour. Paint gets the paint shader from the caller (solid colour,
 * decals); glass keeps its sheen; lamps glow.
 */
function cleanMaterial(role: Role, src: THREE.MeshStandardMaterial, colors: CarColors, high: boolean): THREE.MeshStandardMaterial {
  const color = src.color.clone()
  const base = { color, name: src.name }
  const phys = (p: THREE.MeshPhysicalMaterialParameters): THREE.MeshStandardMaterial => {
    if (high) return new THREE.MeshPhysicalMaterial(p)
    const { clearcoat: _c, clearcoatRoughness: _r, ior: _i, ...standard } = p
    return new THREE.MeshStandardMaterial(standard)
  }
  switch (role) {
    case 'paint':
      return high ? new THREE.MeshPhysicalMaterial({ name: src.name }) : new THREE.MeshStandardMaterial({ name: src.name, roughness: 0.32, metalness: 0.05 })
    case 'detail':
      return phys({ ...base, roughness: 0.34, metalness: 0.02, clearcoat: 1, clearcoatRoughness: 0.06 })
    case 'glass': {
      // Tinted, glossy, no texture tricks: the studio reflection alone reads as glass.
      return phys({ ...base, roughness: 0.1, metalness: 0.3, ior: 1.6, clearcoat: 1, clearcoatRoughness: 0.03, envMapIntensity: 1.1 })
    }
    case 'lamp_front':
    case 'lamp_rear': {
      const front = role === 'lamp_front'
      const m = phys({ ...base, roughness: 0.08, metalness: 0, clearcoat: 1, clearcoatRoughness: 0.03, emissive: color.clone(), emissiveIntensity: front ? 1.15 : 1.5 })
      hookCleanLamp(m)
      return m
    }
    case 'tyre':
      return new THREE.MeshStandardMaterial({ ...base, roughness: 0.86, metalness: 0, envMapIntensity: 0.7 })
    case 'rim':
      return phys({ ...base, roughness: 0.28, metalness: 0.1, clearcoat: 0.8, clearcoatRoughness: 0.08 })
    case 'chrome':
      return new THREE.MeshStandardMaterial({ ...base, roughness: 0.14, metalness: 1, envMapIntensity: 1.5 })
    case 'trim':
      return new THREE.MeshStandardMaterial({ ...base, roughness: 0.62, metalness: 0.02 })
  }
}
