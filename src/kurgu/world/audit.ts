/**
 * Overlap audit for the Dev Ev world: finds faces that lie in the same plane (within `tol`
 * metres, facing the same way) and overlap each other — the surfaces that z-fight on screen.
 * Works on any built Object3D (meshes and instanced meshes, in world space); a triangle's
 * owner is its mesh name plus, for room batches, the prop label recorded by the Batch.
 * Dev tool: run from the Kurgu dev page (window.__k.audit()).
 */
import * as THREE from 'three'
import type { LabelRange } from './batch'

export interface OverlapHit { readonly a: string; readonly b: string; readonly area: number; readonly at: readonly [number, number, number]; readonly atB: readonly [number, number, number]; readonly n: readonly [number, number, number] }

interface Tri { readonly p: Float64Array; readonly n: THREE.Vector3; readonly d: number; readonly owner: string; readonly area: number }

const IDENTITY = new THREE.Matrix4()
const va = new THREE.Vector3()
const vb = new THREE.Vector3()
const vc = new THREE.Vector3()
const e1 = new THREE.Vector3()
const e2 = new THREE.Vector3()

function labelAt(labels: readonly LabelRange[] | undefined, vertex: number): string {
  if (labels === undefined || labels.length === 0) return ''
  let lo = 0
  let hi = labels.length - 1
  while (lo < hi) {
    const mid = (lo + hi + 1) >> 1
    if (labels[mid].from <= vertex) lo = mid
    else hi = mid - 1
  }
  return labels[lo].label
}

function collect(root: THREE.Object3D, ownerOf: (m: THREE.Mesh) => string, minArea: number, hidden: { ceiling: number; walls: readonly [number, number] | null }): Tri[] {
  const out: Tri[] = []
  root.updateMatrixWorld(true)
  const inst = new THREE.Matrix4()
  const full = new THREE.Matrix4()
  root.traverse((o) => {
    if (!(o instanceof THREE.Mesh)) return
    const mat = o.material as THREE.Material
    if (Array.isArray(o.material) || mat.transparent || mat.depthWrite === false) return
    const g = o.geometry as THREE.BufferGeometry
    const pos = g.getAttribute('position')
    if (pos === undefined) return
    const idx = g.getIndex()
    const labels = g.userData.labels as LabelRange[] | undefined
    const base = ownerOf(o)
    const count = o instanceof THREE.InstancedMesh ? o.count : 1
    const triCount = (idx === null ? pos.count : idx.count) / 3
    for (let k = 0; k < count; k++) {
      if (o instanceof THREE.InstancedMesh) {
        o.getMatrixAt(k, inst)
        // Instances not placed yet (identity) or hidden (zero scale) are not on screen.
        if (inst.equals(IDENTITY) || inst.determinant() === 0) continue
        full.multiplyMatrices(o.matrixWorld, inst)
      } else full.copy(o.matrixWorld)
      for (let t = 0; t < triCount; t++) {
        const i0 = idx === null ? t * 3 : idx.getX(t * 3)
        const i1 = idx === null ? t * 3 + 1 : idx.getX(t * 3 + 1)
        const i2 = idx === null ? t * 3 + 2 : idx.getX(t * 3 + 2)
        va.fromBufferAttribute(pos, i0).applyMatrix4(full)
        vb.fromBufferAttribute(pos, i1).applyMatrix4(full)
        vc.fromBufferAttribute(pos, i2).applyMatrix4(full)
        e1.subVectors(vb, va)
        e2.subVectors(vc, va)
        const n = new THREE.Vector3().crossVectors(e1, e2)
        const area = n.length() / 2
        if (area < minArea) continue
        n.normalize()
        // Faces nobody can see: undersides lying on the floor, tops pressed against the ceiling.
        const y = (va.y + vb.y + vc.y) / 3
        if ((n.y < -0.9 && y < 0.05) || (n.y > 0.9 && y > hidden.ceiling - 0.15)) continue
        // ...and backs turned to the house's side walls, right against them.
        const x = (va.x + vb.x + vc.x) / 3
        if (hidden.walls !== null && ((n.x < -0.9 && x < hidden.walls[0] + 0.6) || (n.x > 0.9 && x > hidden.walls[1] - 0.6))) continue
        const label = labelAt(labels, i0)
        out.push({
          p: new Float64Array([va.x, va.y, va.z, vb.x, vb.y, vb.z, vc.x, vc.y, vc.z]),
          n, d: n.dot(va), owner: label === '' ? base : `${base}/${label}${count > 1 ? `#${k}` : ''}`, area,
        })
      }
    }
  })
  return out
}

function boxesTouch(a: Float64Array, b: Float64Array): boolean {
  for (let ax = 0; ax < 3; ax++) {
    const amin = Math.min(a[ax], a[ax + 3], a[ax + 6])
    const amax = Math.max(a[ax], a[ax + 3], a[ax + 6])
    const bmin = Math.min(b[ax], b[ax + 3], b[ax + 6])
    const bmax = Math.max(b[ax], b[ax + 3], b[ax + 6])
    if (amax < bmin - 0.01 || bmax < amin - 0.01) return false
  }
  return true
}

/** Area of the overlap of two triangles projected on the plane with normal n. */
function overlapArea(a: Float64Array, b: Float64Array, n: THREE.Vector3): number {
  const ax = Math.abs(n.x)
  const ay = Math.abs(n.y)
  const az = Math.abs(n.z)
  // Drop the dominant axis.
  const [i, j] = ax >= ay && ax >= az ? [1, 2] : ay >= az ? [0, 2] : [0, 1]
  const scale = 1 / Math.max(ax, ay, az)
  const poly = (t: Float64Array): [number, number][] => [[t[i], t[j]], [t[3 + i], t[3 + j]], [t[6 + i], t[6 + j]]]
  let subject = poly(a)
  const clip = poly(b)
  const signed = (q: [number, number][]): number => {
    let s = 0
    for (let k = 0; k < q.length; k++) {
      const [x0, y0] = q[k]
      const [x1, y1] = q[(k + 1) % q.length]
      s += x0 * y1 - x1 * y0
    }
    return s / 2
  }
  if (signed(clip) < 0) clip.reverse()
  for (let k = 0; k < 3 && subject.length > 0; k++) {
    const [cx0, cy0] = clip[k]
    const [cx1, cy1] = clip[(k + 1) % 3]
    const inside = (p: [number, number]): boolean => (cx1 - cx0) * (p[1] - cy0) - (cy1 - cy0) * (p[0] - cx0) >= 0
    const cut = (p: [number, number], q: [number, number]): [number, number] => {
      const dx = q[0] - p[0]
      const dy = q[1] - p[1]
      const den = (cx1 - cx0) * dy - (cy1 - cy0) * dx
      const t = den === 0 ? 0 : -((cx1 - cx0) * (p[1] - cy0) - (cy1 - cy0) * (p[0] - cx0)) / den
      return [p[0] + dx * t, p[1] + dy * t]
    }
    const input = subject
    subject = []
    for (let m = 0; m < input.length; m++) {
      const cur = input[m]
      const prev = input[(m + input.length - 1) % input.length]
      if (inside(cur)) {
        if (!inside(prev)) subject.push(cut(prev, cur))
        subject.push(cur)
      } else if (inside(prev)) subject.push(cut(prev, cur))
    }
  }
  return subject.length < 3 ? 0 : Math.abs(signed(subject)) * scale
}

export interface AuditOptions {
  /** Faces closer than this along their normal count as the same plane (metres). */
  readonly tol?: number
  /** Overlaps smaller than this are ignored (m²). */
  readonly minOverlap?: number
  /** Triangles smaller than this are skipped (m²). */
  readonly minArea?: number
  /** Ceiling height: upward faces pressed against it are not seen. */
  readonly ceiling?: number
  /** x of the house's side walls: faces turned to them from close by are not seen. */
  readonly walls?: readonly [number, number]
}

/** Every pair of owners with coplanar, same-facing, overlapping faces (largest overlap first). */
export function auditOverlaps(root: THREE.Object3D, ownerOf: (m: THREE.Mesh) => string, opts: AuditOptions = {}): OverlapHit[] {
  const tol = opts.tol ?? 0.06
  const minOverlap = opts.minOverlap ?? 0.05
  const tris = collect(root, ownerOf, opts.minArea ?? 0.01, { ceiling: opts.ceiling ?? 100, walls: opts.walls ?? null })
  // Bucket by plane: quantised normal and offset (each triangle also lands in the next offset
  // bucket, so two faces straddling a bucket edge still meet).
  const buckets = new Map<string, number[]>()
  const q = (x: number): number => Math.round(x * 20)
  tris.forEach((t, k) => {
    const nk = `${q(t.n.x)},${q(t.n.y)},${q(t.n.z)}`
    const dk = Math.floor(t.d / (tol * 2))
    for (const dd of [dk, dk + 1]) {
      const key = `${nk}|${dd}`
      const list = buckets.get(key) ?? []
      list.push(k)
      buckets.set(key, list)
    }
  })
  // Faces in contact with an opposite face (a book on a book, a cabinet on its plinth) are
  // pressed together and never seen: drop them before pairing.
  const hidden = new Set<number>()
  tris.forEach((t, k) => {
    const nk = `${q(-t.n.x)},${q(-t.n.y)},${q(-t.n.z)}`
    const dk = Math.floor(-t.d / (tol * 2))
    let covered = 0
    const met = new Set<number>()
    for (const dd of [dk, dk + 1]) {
      for (const j of buckets.get(`${nk}|${dd}`) ?? []) {
        if (met.has(j)) continue
        met.add(j)
        const o = tris[j]
        if (Math.abs(o.d + t.d) > tol || o.n.dot(t.n) > -0.995) continue
        if (!boxesTouch(t.p, o.p)) continue
        covered += overlapArea(t.p, o.p, t.n)
        if (covered > t.area * 0.6) break
      }
      if (covered > t.area * 0.6) break
    }
    if (covered > t.area * 0.6) hidden.add(k)
  })
  const best = new Map<string, OverlapHit>()
  const seen = new Set<number>()
  const CELL = 12
  for (const list of buckets.values()) {
    if (list.length < 2) continue
    // A coarse 3D grid inside the bucket keeps the pair count down.
    const grid = new Map<string, number[]>()
    for (const k of list) {
      const p = tris[k].p
      const x0 = Math.floor(Math.min(p[0], p[3], p[6]) / CELL)
      const x1 = Math.floor(Math.max(p[0], p[3], p[6]) / CELL)
      const y0 = Math.floor(Math.min(p[1], p[4], p[7]) / CELL)
      const y1 = Math.floor(Math.max(p[1], p[4], p[7]) / CELL)
      const z0 = Math.floor(Math.min(p[2], p[5], p[8]) / CELL)
      const z1 = Math.floor(Math.max(p[2], p[5], p[8]) / CELL)
      if ((x1 - x0 + 1) * (y1 - y0 + 1) * (z1 - z0 + 1) > 4000) continue
      for (let x = x0; x <= x1; x++) for (let y = y0; y <= y1; y++) for (let z = z0; z <= z1; z++) {
        const key = `${x},${y},${z}`
        const c = grid.get(key) ?? []
        c.push(k)
        grid.set(key, c)
      }
    }
    for (const cell of grid.values()) {
      for (let i = 0; i < cell.length; i++) {
        for (let j = i + 1; j < cell.length; j++) {
          const A = tris[cell[i]]
          const B = tris[cell[j]]
          const pair = cell[i] < cell[j] ? cell[i] * 4194304 + cell[j] : cell[j] * 4194304 + cell[i]
          if (seen.has(pair)) continue
          seen.add(pair)
          if (A.n.dot(B.n) < 0.995 || Math.abs(A.d - B.d) > tol) continue
          if (hidden.has(cell[i]) || hidden.has(cell[j])) continue
          const area = overlapArea(A.p, B.p, A.n)
          if (area < minOverlap) continue
          const [a, b] = A.owner < B.owner ? [A.owner, B.owner] : [B.owner, A.owner]
          const key = `${a.replace(/#\d+/, '')}||${b.replace(/#\d+/, '')}`
          const prev = best.get(key)
          const c = (t: Float64Array, i: number): number => Math.round(((t[i] + t[i + 3] + t[i + 6]) / 3) * 10) / 10
          const at: [number, number, number] = [c(A.p, 0), c(A.p, 1), c(A.p, 2)]
          const atB: [number, number, number] = [c(B.p, 0), c(B.p, 1), c(B.p, 2)]
          const n: [number, number, number] = [Math.round(A.n.x * 100) / 100, Math.round(A.n.y * 100) / 100, Math.round(A.n.z * 100) / 100]
          if (prev === undefined) best.set(key, { a, b, area, at, atB, n })
          else best.set(key, { ...prev, area: prev.area + area })
        }
      }
    }
  }
  return [...best.values()].sort((x, y) => y.area - x.area)
}
