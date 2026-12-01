/**
 * Kit props on the buildings, laid out on the same window grid the facade shader draws:
 * AC units under residential windows and stacks of balconies on the faces that look at the
 * circuit (around road height, where they are seen), blade signs on the shafts, rooftop
 * plant and water tanks on the low roofs the deck looks down on, and beacon masts on the
 * skyscrapers. Nothing goes where a facade billboard hangs.
 */
import * as THREE from 'three'
import { isMechFloor, type Block, type Tower } from './city'
import { kitMaterial, PropField, type Kit, type PropItem } from './kit'
import { rand, type RoadField } from './layout'

export interface FacadeBoard {
  readonly pos: THREE.Vector3
  readonly n: THREE.Vector3
  readonly size: number
}

/** Floor height and bay width per facade style (must match the city shader). */
const FLOOR_H = [3.2, 3.2, 3.6] as const
const BAY_W = [1.6, 2.6, 2.0] as const

interface Face {
  /** Outward normal (axis aligned), the face centre, its width and the lateral axis. */
  readonly n: THREE.Vector3
  readonly centre: THREE.Vector3
  readonly width: number
  readonly lat: THREE.Vector3
}

function facesOf(b: Block): Face[] {
  const out: Face[] = []
  for (const [nx, nz] of [[1, 0], [-1, 0], [0, 1], [0, -1]] as const) {
    const alongX = nx !== 0
    const width = alongX ? b.d : b.w
    const off = alongX ? b.w / 2 : b.d / 2
    out.push({
      n: new THREE.Vector3(nx, 0, nz),
      centre: new THREE.Vector3(b.x + nx * off, b.y, b.z + nz * off),
      width,
      // matches the shader's u axis: z on ±x faces, x on ±z faces
      lat: alongX ? new THREE.Vector3(0, 0, 1) : new THREE.Vector3(1, 0, 0),
    })
  }
  return out
}

/** A basis whose +Z is the face normal, standing upright at p. */
function onFace(n: THREE.Vector3, p: THREE.Vector3, scale = 1): THREE.Matrix4 {
  const up = new THREE.Vector3(0, 1, 0)
  const x = new THREE.Vector3().crossVectors(up, n).normalize()
  return new THREE.Matrix4().makeBasis(x.multiplyScalar(scale), up.clone().multiplyScalar(scale), n.clone().multiplyScalar(scale)).setPosition(p)
}

const upright = (p: THREE.Vector3, rotY: number, scale = 1): THREE.Matrix4 =>
  new THREE.Matrix4().makeRotationY(rotY).scale(new THREE.Vector3(scale, scale, scale)).setPosition(p)

function underBoard(p: THREE.Vector3, boards: readonly FacadeBoard[]): boolean {
  const v = new THREE.Vector3()
  for (const b of boards) {
    v.subVectors(p, b.pos)
    if (Math.abs(v.dot(b.n)) > 3) continue
    const lat = Math.hypot(v.x - b.n.x * v.dot(b.n), v.z - b.n.z * v.dot(b.n))
    if (lat < b.size / 2 + 2 && Math.abs(v.y) < b.size / 2 + 2.5) return true
  }
  return false
}

export interface CityProps {
  readonly group: THREE.Group
  update(cam: THREE.Vector3): void
  dispose(): void
}

export function buildCityProps(towers: readonly Tower[], blocks: readonly Block[], field: RoadField, groundY: number, boards: readonly FacadeBoard[], kit: Kit | null, decor: number): CityProps {
  const props = new PropField(decor)
  const mat = kitMaterial()
  if (kit === null) return { group: props.group, update() {}, dispose() {} }
  const ac: PropItem[] = []
  const balc: PropItem[] = []
  const signs: PropItem[] = []
  const roofac: PropItem[] = []
  const tanks: PropItem[] = []
  const masts: PropItem[] = []
  const acCol = new THREE.Color(0.78, 0.8, 0.86)
  const tankCols = [new THREE.Color(0.55, 0.58, 0.66), new THREE.Color(0.42, 0.36, 0.33), new THREE.Color(0.3, 0.36, 0.44)]
  const shafts = new Map<Tower, Block>()
  for (const b of blocks) if (b.kind === 0 && !shafts.has(b.t)) shafts.set(b.t, b)
  const byClear = [...towers].sort((a, b) => a.clear - b.clear)
  for (const t of byClear) {
    const r = rand(Math.floor(t.seed * 7919) + 3)
    const near = field.nearest(t.x, t.z)
    const roadY = near.y
    const shaft = shafts.get(t)
    if (shaft === undefined) continue
    const toRoad = new THREE.Vector3(near.dist > 0 ? 1 : 0, 0, 0)
    // direction to the road: from the field's nearest centre-line point
    const probe = (dx: number, dz: number): number => field.nearest(t.x + dx, t.z + dz).dist
    const gx = probe(-10, 0) - probe(10, 0)
    const gz = probe(0, -10) - probe(0, 10)
    toRoad.set(-gx, 0, -gz).normalize()
    if (t.clear < 110 && decor > 0) {
      const fh = FLOOR_H[t.style]
      for (const face of facesOf(shaft)) {
        if (face.n.dot(toRoad) < 0.3) continue
        const nCells = Math.max(1, Math.floor((face.width - 1.6) / BAY_W[t.style]))
        const cwF = (face.width - 1.6) / nCells
        const k0 = Math.ceil((shaft.y - groundY) / fh) + 1
        const k1 = Math.floor((Math.min(shaft.y + shaft.h, roadY + 22) - groundY) / fh) - 1
        const kLo = Math.max(k0, Math.floor((roadY - 18 - groundY) / fh))
        // balconies span a pair of bays (i, i + 1), centred on the mullion between them
        const balcPairs = new Set<number>()
        if (t.style === 1 && cwF * 2 >= 3.1) for (let i = 0; i + 1 < nCells; i += 2) if (r() < 0.3) balcPairs.add(i)
        for (let i = 0; i < nCells; i++) {
          const lat = -face.width / 2 + 0.8 + (i + 0.5) * cwF
          const inPair = balcPairs.has(i) || balcPairs.has(i - 1)
          for (let k = kLo; k <= k1; k++) {
            if (isMechFloor(t, k)) continue
            const base = face.centre.clone().addScaledVector(face.lat, lat).setY(groundY + k * fh)
            if (underBoard(base, boards)) continue
            if (inPair) {
              if (balcPairs.has(i) && r() < 0.9) balc.push({ m: onFace(face.n, base.clone().addScaledVector(face.lat, cwF / 2).addScaledVector(face.n, 0.01)) })
            } else if (t.style === 1 && r() < 0.11) {
              ac.push({ m: onFace(face.n, base.clone().setY(base.y + 0.02).addScaledVector(face.n, 0.31)), c: acCol })
            }
          }
        }
        // one big blade sign near a corner, at road height
        if (t.podium > 0 && r() < 0.75) {
          const y = Math.max(shaft.y + 1, Math.min(roadY - 4, shaft.y + shaft.h - 10))
          const side = r() < 0.5 ? -1 : 1
          const p = face.centre.clone().addScaledVector(face.lat, side * (face.width / 2 - 1.2)).setY(y).addScaledVector(face.n, 1.1 * 1.5)
          if (!underBoard(p, boards)) signs.push({ m: onFace(face.n, p, 1.5), c: t.color })
        }
      }
    }
    // roofs: plant and tanks on the free half beside the crown, a beacon mast on the tall ones
    const tw = (t.w - 2 * t.inset) * t.setback
    const td = (t.d - 2 * t.inset) * t.setback
    const roofY = groundY + t.h - t.crown
    if (t.h > 95 && r() < 0.4) {
      masts.push({ m: upright(new THREE.Vector3(t.x - tw * 0.25, roofY, t.z), r() * Math.PI * 2), c: t.color })
    } else if (t.clear < 260 && roofY < roadY + 40) {
      const x0 = t.x - tw / 2 + 0.8
      const x1 = t.crown > 0 ? t.x - tw * 0.05 - 0.8 : t.x + tw / 2 - 0.8
      const z0 = t.z - td / 2 + 0.8
      const z1 = t.z + td / 2 - 0.8
      const placed: { x: number; z: number; r: number }[] = []
      for (let k = 0; k < 8 && placed.length < 3; k++) {
        const tank = r() < 0.35
        const rad = tank ? 1.7 : 1.85
        if (x1 - x0 < rad * 2 || z1 - z0 < rad * 2) break
        const x = x0 + rad + r() * (x1 - x0 - 2 * rad)
        const z = z0 + rad + r() * (z1 - z0 - 2 * rad)
        if (placed.some((p) => Math.hypot(p.x - x, p.z - z) < p.r + rad + 0.4)) continue
        placed.push({ x, z, r: rad })
        const m = upright(new THREE.Vector3(x, roofY, z), Math.floor(r() * 4) * (Math.PI / 2))
        if (tank) tanks.push({ m, c: tankCols[Math.floor(r() * tankCols.length)] })
        else roofac.push({ m, c: acCol })
      }
    }
  }
  // budgets: the nearest facades keep their detail, the rest is dropped
  const cap = (xs: PropItem[], n: number): PropItem[] => xs.slice(0, Math.round(n * decor * decor))
  // low quality keeps the signs and masts; facade and rooftop clutter is high only
  const high = decor >= 0.75
  if (high) props.add(kit.geo.ac, mat, cap(ac, 320), 300)
  if (high) props.add(kit.geo.balcony, mat, cap(balc, 320), 320)
  props.add(kit.geo.sign, mat, cap(signs, 60), 500)
  if (high) props.add(kit.geo.roofac, mat, cap(roofac, 70), 450)
  if (high) props.add(kit.geo.tank, mat, cap(tanks, 50), 450)
  props.add(kit.geo.mast, mat, cap(masts, 24), 1400)
  return {
    group: props.group,
    update(cam) {
      props.update(cam)
    },
    dispose() {
      props.dispose()
      mat.dispose()
    },
  }
}
