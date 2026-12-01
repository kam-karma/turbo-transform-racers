/**
 * Builds the whole Dev Ev world for one Kurgu track: house shell, furniture under the road,
 * scattered giant toys, the toy-track road, pickups, coins, obstacles, walls and signs, light
 * and air. Static geometry is batched per material and per room so the frustum culls whole
 * rooms; the result is ~40-70 draw calls for the world.
 */
import * as THREE from 'three'
import type { QualityProfile } from '../../game/quality'
import type { AnchorKind, KurguTrack } from '../sim/kurguTrack'
import { houseLayout } from '../sim/layout'
import { buildAtmosphere, type Atmosphere } from './atmosphere'
import { batchLabel, Batches, type BatchSink } from './batch'
import { buildBlobs, buildDecor } from './decor'
import { buildAnchors, MODEL_KINDS } from './furniture'
import { buildHouse, type HouseView } from './house'
import { buildItems, type ItemsView } from './items'
import { createMaterials, disposeMaterials } from './materials'
import { loadPropModels, tryLoadModel } from './models'
import { buildPickups, type PickupsView } from './pickups'
import { buildRoad, type RoadView } from './road'
import { buildRoomDetail } from './roomDetail'

/** Metres into a room during which the room behind is still drawn. */
const BEHIND_M = 120
/** On Low, metres of road before a room's end from which the next room is drawn. */
const AHEAD_LOW_M = 700

export interface DevEvWorld {
  readonly group: THREE.Group
  readonly road: RoadView
  readonly pickups: PickupsView
  readonly items: ItemsView
  readonly atmosphere: Atmosphere
  readonly house: HouseView
  update(t: number, dt: number, camera: THREE.Camera, focus: THREE.Vector3, playerS: number): void
  dispose(): void
}

async function loadAnchorModels(kt: KurguTrack): Promise<Map<AnchorKind, THREE.Object3D>> {
  const kinds = [...new Set(kt.def.anchors.map((a) => a.kind))].filter((k) => MODEL_KINDS.includes(k))
  const loaded = await Promise.all(kinds.map(async (k) => [k, await tryLoadModel(`./models/devev-${k}.glb`)] as const))
  const out = new Map<AnchorKind, THREE.Object3D>()
  for (const [k, m] of loaded) if (m !== null) out.set(k, m)
  return out
}

/** Splits batched geometry into per-room meshes so whole rooms are culled at once. */
function roomMeshes(batchesByRoom: readonly Batches[], mats: ReturnType<typeof createMaterials>, group: THREE.Group): THREE.Mesh[][] {
  return batchesByRoom.map((b) => b.entries().map(([key, batch]) => {
    const mesh = new THREE.Mesh(batch.build(), mats[key])
    mesh.name = `room:${key}`
    mesh.receiveShadow = key !== 'glow'
    group.add(mesh)
    return mesh
  }))
}

export async function buildDevEvWorld(kt: KurguTrack, scene: THREE.Scene, renderer: THREE.WebGLRenderer, q: QualityProfile, night: boolean): Promise<DevEvWorld> {
  const group = new THREE.Group()
  const mats = createMaterials()
  const lay = houseLayout(kt)
  const sunFromLeft = kt.def.id.length % 2 === 0
  const [models] = await Promise.all([loadAnchorModels(kt), loadPropModels(q.bloom)])
  // One batch set per room (by z) so culling works per room.
  const rooms = lay.rooms.map(() => new Batches())
  const roomOf = (z: number): Batches => {
    const i = lay.rooms.findIndex((r) => z >= r.z0 && z < r.z1)
    return rooms[i < 0 ? (z < lay.z0 ? 0 : rooms.length - 1) : i]
  }
  const router: BatchSink = { of: (key) => ({ add: (g, m, c) => roomOf(m.elements[14]).of(key).add(g, m, c) }) }
  const objects: THREE.Object3D[] = []
  const furniture = buildAnchors(kt, router, models, objects)
  batchLabel('house')
  const house = buildHouse(lay, router, 2, sunFromLeft, q.bloom)
  batchLabel('roomDetail')
  buildRoomDetail(lay, router, sunFromLeft)
  const decor = buildDecor(kt, lay, router, furniture, q.decor, sunFromLeft)
  batchLabel('items')
  const items = buildItems(kt, router)
  batchLabel('')
  const roomSets = roomMeshes(rooms, mats, group)
  for (const o of objects) group.add(o)
  group.add(house.group)
  if (decor.art !== null) group.add(decor.art)
  group.add(buildBlobs([...furniture, ...decor.blobs]))
  const road = buildRoad(kt, mats, q.decor)
  group.add(road.group)
  const pickups = buildPickups(kt)
  group.add(pickups.group, items.group)
  const atmosphere = buildAtmosphere(scene, renderer, q, night, sunFromLeft)
  group.add(atmosphere.group)
  house.setNight(night)

  return {
    group, road, pickups, items, atmosphere, house,
    update(t, dt, camera, focus, playerS) {
      // Walls hide everything but this room and its neighbours (seen through the doors).
      const here = Math.max(0, lay.rooms.findIndex((r) => playerS >= r.s0 && playerS < r.s1))
      // The room behind stays drawn only just after its door (the chase camera still sees it).
      const behind = playerS < lay.rooms[here].s0 + BEHIND_M
      // On Low the next room appears only once its door is near (the triangle budget).
      const ahead = q.bloom || playerS > lay.rooms[here].s1 - AHEAD_LOW_M
      roomSets.forEach((set, i) => { for (const m of set) m.visible = i === here || (i === here + 1 && ahead) || (i === here - 1 && behind) })
      road.update(t)
      pickups.update(t, dt, playerS)
      items.update(t, dt, focus)
      atmosphere.update(t, dt, camera, focus)
    },
    dispose() {
      road.dispose()
      pickups.dispose()
      items.dispose()
      house.dispose()
      atmosphere.dispose()
      group.traverse((o) => {
        if (o instanceof THREE.Mesh && Object.values(mats).includes(o.material as THREE.Material)) o.geometry.dispose()
      })
      if (decor.art !== null) {
        decor.art.geometry.dispose()
        const m = decor.art.material as THREE.MeshStandardMaterial
        m.map?.dispose()
        m.dispose()
      }
      disposeMaterials(mats)
    },
  }
}

