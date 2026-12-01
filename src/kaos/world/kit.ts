/**
 * The Neon Şehir prop kit modelled in Blender (tools/blender/neon_props.py →
 * public/models/neon/props.glb): street lamps, AC units, rooftop plant, water tanks, masts,
 * vending machines, balconies, billboard frames and blade signs. Each prop's primitives are
 * merged into one geometry painted by material name (colour, glow, per-instance tint), so a
 * whole prop type is one instanced draw with the kit material.
 */
import * as THREE from 'three'
import { DRACOLoader } from 'three/addons/loaders/DRACOLoader.js'
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'

export type PropName = 'lamp' | 'ac' | 'roofac' | 'tank' | 'mast' | 'vend' | 'balcony' | 'board' | 'sign'
const NAMES: readonly PropName[] = ['lamp', 'ac', 'roofac', 'tank', 'mast', 'vend', 'balcony', 'board', 'sign']

/** How each Blender material paints: base colour, glow strength, tinted by the instance colour. */
const PAINT: Readonly<Record<string, { readonly c: number; readonly glow: number; readonly tint: number }>> = {
  dark: { c: 0x0b0c14, glow: 0, tint: 0 },
  metal: { c: 0x5a5f6e, glow: 0, tint: 0 },
  paint: { c: 0xb8bccb, glow: 0, tint: 0.55 },
  glow: { c: 0xffffff, glow: 3.2, tint: 1 },
  lamp: { c: 0xfff1d6, glow: 5, tint: 0 },
  red: { c: 0xff1a12, glow: 4, tint: 0 },
  glass: { c: 0x0a1220, glow: 0, tint: 0 },
  grill: { c: 0x050507, glow: 0, tint: 0 },
  screen: { c: 0x000000, glow: 0, tint: 0 },
}

export interface Kit {
  readonly geo: Readonly<Record<PropName, THREE.BufferGeometry>>
  /** The billboard's screen quad (with UVs), drawn by the billboard shader. */
  readonly screen: THREE.BufferGeometry
}

let pending: Promise<Kit | null> | null = null

function paint(mesh: THREE.Mesh, root: THREE.Object3D): THREE.BufferGeometry {
  const g = mesh.geometry.clone()
  mesh.updateWorldMatrix(true, false)
  const rel = new THREE.Matrix4().copy(root.matrixWorld).invert().multiply(mesh.matrixWorld)
  g.applyMatrix4(rel)
  const name = (Array.isArray(mesh.material) ? mesh.material[0] : mesh.material).name.replace(/\.\d+$/, '')
  const p = PAINT[name] ?? PAINT.dark
  const n = g.getAttribute('position').count
  const c = new THREE.Color(p.c)
  const col = new Float32Array(n * 3)
  for (let i = 0; i < n; i++) col.set([c.r, c.g, c.b], i * 3)
  g.setAttribute('color', new THREE.BufferAttribute(col, 3))
  g.setAttribute('aGlow', new THREE.BufferAttribute(new Float32Array(n).fill(p.glow), 1))
  g.setAttribute('aTint', new THREE.BufferAttribute(new Float32Array(n).fill(p.tint), 1))
  for (const k of Object.keys(g.attributes)) if (!['position', 'normal', 'color', 'aGlow', 'aTint'].includes(k)) g.deleteAttribute(k)
  return g.index !== null ? g.toNonIndexed() : g
}

async function load(): Promise<Kit | null> {
  try {
    const draco = new DRACOLoader().setDecoderPath('./draco/')
    const gltf = await new GLTFLoader().setDRACOLoader(draco).loadAsync('./models/neon/props.glb')
    draco.dispose()
    gltf.scene.updateMatrixWorld(true)
    const geo: Partial<Record<PropName, THREE.BufferGeometry>> = {}
    let screen: THREE.BufferGeometry | null = null
    for (const name of NAMES) {
      const root = gltf.scene.getObjectByName(name)
      if (root === undefined) throw new Error(`prop ${name} missing`)
      const parts: THREE.BufferGeometry[] = []
      root.traverse((o) => {
        if (!(o instanceof THREE.Mesh)) return
        const mat = (Array.isArray(o.material) ? o.material[0] : o.material) as THREE.Material
        if (mat.name.startsWith('screen')) {
          const s = o.geometry.clone()
          o.updateWorldMatrix(true, false)
          s.applyMatrix4(new THREE.Matrix4().copy(root.matrixWorld).invert().multiply(o.matrixWorld))
          screen = s
          return
        }
        parts.push(paint(o, root))
      })
      const merged = mergeGeometries(parts, false)
      if (merged === null) throw new Error(`prop ${name} did not merge`)
      merged.computeBoundingSphere()
      geo[name] = merged
    }
    if (screen === null) throw new Error('billboard screen missing')
    gltf.scene.traverse((o) => {
      if (o instanceof THREE.Mesh) o.geometry.dispose()
    })
    return { geo: geo as Record<PropName, THREE.BufferGeometry>, screen }
  } catch (error) {
    console.warn('Neon prop kit unavailable, the city goes without street furniture:', error)
    return null
  }
}

/** The kit, loaded once; null when the file cannot be loaded (the world then skips the props). */
export function loadKit(): Promise<Kit | null> {
  pending ??= load()
  return pending
}

/**
 * Standard material for kit props: vertex colour, glowing vertices (aGlow) emit their colour,
 * and the instance colour tints only the vertices marked aTint (neon strips, painted bodies).
 */
export function kitMaterial(): THREE.MeshStandardMaterial {
  const m = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.42, metalness: 0.55 })
  m.onBeforeCompile = (sh) => {
    sh.vertexShader = sh.vertexShader
      .replace('#include <common>', '#include <common>\nattribute float aGlow;\nattribute float aTint;\nvarying float vGlow;')
      .replace('#include <color_vertex>', `
        vColor = vec4(1.0);
        vColor.rgb = color.rgb;
        #ifdef USE_INSTANCING_COLOR
        vColor.rgb = mix(color.rgb, color.rgb * instanceColor.rgb, aTint);
        #endif
        vGlow = aGlow;`)
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <common>', '#include <common>\nvarying float vGlow;')
      .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\ntotalEmissiveRadiance += vColor.rgb * vGlow;\ndiffuseColor.rgb *= 1.0 - min(vGlow, 1.0);')
  }
  m.customProgramCacheKey = () => 'neonKit'
  return m
}

export interface PropItem {
  readonly m: THREE.Matrix4
  readonly c?: THREE.Color
}

const CHUNK = 340

/**
 * Many instances of kit props split into spatial chunks (one instanced draw each), so the
 * frustum skips what is behind the camera and far chunks drop out entirely.
 */
export class PropField {
  readonly group = new THREE.Group()
  private readonly chunks: { mesh: THREE.InstancedMesh; centre: THREE.Vector3; radius: number; range: number }[] = []

  /** `decor` < 1 (low quality) pulls every prop's draw range in. */
  constructor(private readonly decor = 1) {}

  /** `range`: how far from the camera this prop type is still drawn. */
  add(geo: THREE.BufferGeometry, mat: THREE.Material, items: readonly PropItem[], range = 600): void {
    const cells = new Map<string, PropItem[]>()
    const p = new THREE.Vector3()
    // bigger chunks on low quality: fewer draw calls, coarser culling
    const size = this.decor < 0.75 ? CHUNK * 1.8 : CHUNK
    for (const it of items) {
      p.setFromMatrixPosition(it.m)
      const key = `${Math.floor(p.x / size)},${Math.floor(p.z / size)}`
      const list = cells.get(key) ?? []
      list.push(it)
      cells.set(key, list)
    }
    for (const list of cells.values()) {
      const mesh = new THREE.InstancedMesh(geo, mat, list.length)
      list.forEach((it, i) => {
        mesh.setMatrixAt(i, it.m)
        mesh.setColorAt(i, it.c ?? WHITE)
      })
      mesh.computeBoundingSphere()
      const bs = mesh.boundingSphere ?? new THREE.Sphere()
      this.chunks.push({ mesh, centre: bs.center.clone(), radius: bs.radius, range: range * (this.decor < 0.75 ? 0.65 : 1) })
      this.group.add(mesh)
    }
  }

  /** Hides chunks beyond their prop's range from the camera (small props vanish into the fog first). */
  update(cam: THREE.Vector3): void {
    for (const ch of this.chunks) ch.mesh.visible = ch.centre.distanceTo(cam) - ch.radius < ch.range
  }

  /** Instances drawn per prop type, for the budget. */
  get count(): number {
    return this.chunks.reduce((n, ch) => n + ch.mesh.count, 0)
  }

  dispose(): void {
    for (const ch of this.chunks) ch.mesh.dispose()
  }
}

const WHITE = new THREE.Color(1, 1, 1)
