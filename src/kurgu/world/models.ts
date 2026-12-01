/**
 * Blender-modelled Dev Ev props (tools/blender/devev_props.py → public/models/devev/*.glb):
 * loaded once, split by material name into geometry the room batches take as-is, so a
 * modelled toy costs no extra draw call. Material names are the Dev Ev material keys; a
 * '.tint' suffix marks parts painted per instance. A missing file just leaves the procedural
 * builder in charge.
 */
import * as THREE from 'three'
import { DRACOLoader } from 'three/addons/loaders/DRACOLoader.js'
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js'
import type { MatKey, Placer } from './batch'

export const PROP_MODELS = ['brick', 'letter_block', 'rings', 'top', 'duck', 'mushroom', 'daisy', 'cone', 'tire', 'paint_can', 'watering_can', 'apple', 'teddy', 'tree', 'bush', 'fountain', 'coin',
  'bed_head', 'bed_foot', 'bed_body', 'desk', 'desk_lamp', 'pencil_cup', 'table', 'toy_box', 'toolbox', 'pot', 'counter', 'tub', 'shelf', 'bench',
  'wardrobe', 'bookcase', 'chair', 'fridge', 'stove', 'toilet', 'towel_rail', 'vanity', 'workbench', 'garage_shelf', 'boxes', 'trunk', 'castle',
  'dining_set', 'bicycle',
  'book', 'mug', 'plate_set', 'cooking_pot', 'beach_ball', 'domino', 'soap_bar', 'soda_can', 'bolt', 'pebble', 'train', 'crayon', 'pencil',
  'cereal_box', 'wrench', 'window', 'curtain', 'ceiling_lamp', 'pendant_lamp', 'wall_lamp', 'fern',
] as const
export type PropModelName = (typeof PROP_MODELS)[number]

export interface ModelPart { readonly key: MatKey; readonly tint: boolean; readonly geo: THREE.BufferGeometry }

const KEYS: readonly MatKey[] = ['plastic', 'matte', 'wood', 'fabric', 'metal', 'glow']

let draco: DRACOLoader | null = null
/** Loaded models per quality: High gets the full meshes, Low their decimated twins. */
const sets = new Map<boolean, Map<PropModelName, readonly ModelPart[]>>()
const pending = new Map<boolean, Promise<void>>()
let loaded: ReadonlyMap<PropModelName, readonly ModelPart[]> = new Map()

/** A GLB from public/models, or null when it is missing or broken. */
export async function tryLoadModel(url: string): Promise<THREE.Object3D | null> {
  try {
    draco ??= new DRACOLoader().setDecoderPath('./draco/')
    const head = await fetch(url, { method: 'HEAD' })
    const type = head.headers.get('content-type') ?? ''
    if (!head.ok || type.includes('text/html')) return null
    const gltf = await new GLTFLoader().setDRACOLoader(draco).loadAsync(url)
    return gltf.scene
  } catch (error) {
    console.warn(`Model ${url} could not be loaded:`, error)
    return null
  }
}

function split(root: THREE.Object3D): ModelPart[] {
  root.updateMatrixWorld(true)
  const parts: ModelPart[] = []
  root.traverse((o) => {
    if (!(o instanceof THREE.Mesh) || Array.isArray(o.material)) return
    const [name, flag] = String((o.material as THREE.Material).name).split('.')
    const key = KEYS.find((k) => k === name) ?? 'plastic'
    const geo = (o.geometry as THREE.BufferGeometry).clone().applyMatrix4(o.matrixWorld)
    if (geo.getAttribute('normal') === undefined) geo.computeVertexNormals()
    parts.push({ key, tint: flag === 'tint', geo })
  })
  return parts
}

/** Loads every prop model once per quality (later calls reuse them) and makes that set current. */
export async function loadPropModels(high: boolean): Promise<void> {
  let set = sets.get(high)
  if (set === undefined) {
    const fresh = new Map<PropModelName, readonly ModelPart[]>()
    set = fresh
    sets.set(high, fresh)
    pending.set(high, Promise.all(PROP_MODELS.map(async (name) => {
      const root = await tryLoadModel(`./models/devev/${name}${high ? '' : '_lo'}.glb`)
      if (root !== null) fresh.set(name, split(root))
    })).then(() => undefined))
  }
  await pending.get(high)
  loaded = set
}

/** The parts of a loaded model, or null (then the procedural builder draws the prop). */
export function propModel(name: PropModelName): readonly ModelPart[] | null {
  return loaded.get(name) ?? null
}

/** Like drawModel, scaled per axis (furniture stretched to the road it carries). */
export function drawModelS(p: Placer, name: PropModelName, tint: number, x: number, y: number, z: number, sx: number, sy: number, sz: number, ry = 0): boolean {
  const parts = loaded.get(name)
  if (parts === undefined) return false
  for (const m of parts) p.part(m.key, m.geo, m.tint ? tint : 0xffffff, x, y, z, sx, sy, sz, 0, ry, 0)
  return true
}

/**
 * Draws a model through a placer when it is loaded: uniform scale `s`, turned `ry`, tinted
 * parts in `tint`. Returns false when the model is missing, so the caller can fall back.
 */
export function drawModel(p: Placer, name: PropModelName, tint: number, x: number, y: number, z: number, s = 1, ry = 0, rx = 0, rz = 0): boolean {
  const parts = loaded.get(name)
  if (parts === undefined) return false
  for (const m of parts) p.part(m.key, m.geo, m.tint ? tint : 0xffffff, x, y, z, s, s, s, rx, ry, rz)
  return true
}
