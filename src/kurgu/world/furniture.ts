/**
 * Giant furniture the road rests on (the track's anchors): the bed, the desk, book stacks as
 * ramps, toy shelves, the toy chest, kitchen cabinets and sink, the dining table, the bathtub,
 * a flower pot, a toolbox, a garden bench. Each is sized from the road above it: its top sits
 * just under the deck. Curved spans are built from modules that follow the bend.
 */
import * as THREE from 'three'
import type { Anchor, AnchorKind, KurguTrack } from '../sim/kurguTrack'
import { batchLabel, BOX, type BatchSink, CONE, CYL, Placer, RBOX, SPHERE, TORUS } from './batch'
import { drawModel, drawModelS, propModel } from './models'

export interface Blob { x: number; z: number; w: number; l: number; yaw: number }

const BOOK_COLORS = [0xe8473f, 0x2f7de1, 0xf2b532, 0x36b37e, 0x8e5bd6, 0xff8a3d, 0x1fb5b0, 0xd94f8a]
const PAGES = 0xfbf1dc

function rand(seed: number): () => number {
  let a = (seed * 9301 + 49297) % 233280
  return () => (a = (a * 9301 + 49297) % 233280) / 233280
}

interface Span { cx: number; cz: number; yaw: number; len: number; top: number; straight: boolean }

function spanOf(kt: KurguTrack, a: Anchor): Span {
  const mid = kt.main.frameAt((a.s0 + a.s1) / 2)
  let top = Infinity
  let hMin = Infinity
  let hMax = -Infinity
  for (let s = a.s0; s <= a.s1; s += 4) {
    const f = kt.main.frameAt(s)
    top = Math.min(top, f.pos.y - 0.9)
    const h = Math.atan2(f.t.x, f.t.z)
    hMin = Math.min(hMin, h)
    hMax = Math.max(hMax, h)
  }
  const p0 = kt.main.frameAt(a.s0).pos
  const p1 = kt.main.frameAt(a.s1).pos
  return { cx: mid.pos.x, cz: mid.pos.z, yaw: Math.atan2(mid.t.x, mid.t.z), len: Math.hypot(p1.x - p0.x, p1.z - p0.z), top, straight: hMax - hMin < 0.25 }
}

/** A hero piece of furniture `l` long (along the road), its top at T. */
type Hero = (p: Placer, l: number, T: number, r: () => number) => { w: number; l: number }

/** How much longer than the road span over it each hero is (overhang, minimum length). */
const HERO_LEN: Readonly<Partial<Record<AnchorKind, (L: number) => number>>> = {
  bed: (L) => Math.max(L + 26, 86), desk: (L) => Math.max(L + 18, 56), table: (L) => Math.max(L + 24, 70), sink: (L) => Math.max(L + 24, 70),
  box: (L) => Math.max(L + 14, 34), toolbox: (L) => Math.max(L + 12, 40), pot: (L) => Math.max(L + 16, 44),
}

const bed: Hero = (p, l, T) => {
  if (drawModelS(p, 'bed_body', 0xffffff, 0, 0, 0, 1, T / 30, (l - 4) / 100)) {
    drawModelS(p, 'bed_head', 0xffffff, 0, 0, l / 2, 1, T / 30, 1)
    drawModelS(p, 'bed_foot', 0xffffff, 0, 0, -l / 2, 1, T / 30, 1)
    drawModel(p, 'teddy', 0xffffff, -17, T - 0.5, -l * 0.22, 0.2, Math.PI / 2)
    return { w: 58, l: l + 6 }
  }
  const w = 50
  const leg = T * 0.38
  for (const [x, z] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) {
    p.part('wood', CYL(16), 0x9a5a2e, x * (w / 2 - 2), T * 0.45, z * (l / 2 - 2), 3.6, T * 0.9 + 6, 3.6)
    p.part('wood', SPHERE(14), 0xb06c38, x * (w / 2 - 2), T * 0.9 + 4.5, z * (l / 2 - 2), 5, 5, 5)
  }
  p.part('wood', RBOX(0.1), 0xa8642f, 0, leg + T * 0.1, 0, w, T * 0.2, l)
  p.part('wood', RBOX(0.15), 0xb87440, 0, T * 0.55, l / 2 - 1, w - 2, T * 0.75, 2.4)
  p.part('fabric', RBOX(0.25), 0xf4f7ff, 0, T * 0.72, 0, w - 3, T * 0.32, l - 3)
  // Quilt: red with a folded light-blue sheet edge, draping over the sides.
  p.part('fabric', RBOX(0.2), 0xd8443c, 0, T * 0.82, -l * 0.06, w + 1.5, T * 0.36, l * 0.86)
  p.part('fabric', RBOX(0.4), 0x9fd2ff, 0, T * 0.99, l * 0.36, w + 1, 1.6, 6)
  for (const x of [-16, 16]) p.part('fabric', RBOX(0.45), x < 0 ? 0xffd04a : 0x9fd2ff, x, T + 2.2, l / 2 - 8, 13, 5, 9, 0.15, 0, x < 0 ? 0.1 : -0.12)
  // A teddy bear sitting on the corner.
  const bx = -17
  const bz = -l * 0.25
  p.part('fabric', SPHERE(14), 0xc98b4f, bx, T + 3.4, bz, 6.5, 7, 6)
  p.part('fabric', SPHERE(14), 0xc98b4f, bx, T + 9, bz, 5.2, 5, 5)
  for (const sx of [-1, 1]) p.part('fabric', SPHERE(10), 0xa8703c, bx + sx * 2.2, T + 11.6, bz, 1.9, 1.9, 1.4)
  p.part('fabric', SPHERE(10), 0xf1d2a8, bx, T + 8.4, bz + 2.3, 2.2, 1.6, 1.6)
  return { w: w + 8, l: l + 6 }
}

const desk: Hero = (p, l, T, r) => {
  if (drawModelS(p, 'desk', 0xffffff, 0, 0, 0, 1, T / 40, l / 56)) {
    drawModel(p, 'desk_lamp', 0xffffff, 17, T, -l / 2 + 10, 1, Math.PI)
    drawModel(p, 'pencil_cup', 0xffffff, 17, T, l / 2 - 10, 1, r() * 6)
    return { w: 52, l: l + 4 }
  }
  const w = 48
  p.part('wood', RBOX(0.08), 0xc98a52, 0, T - 1.2, 0, w, 2.4, l)
  for (const [x, z] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) p.part('wood', RBOX(0.15), 0xb8773f, x * (w / 2 - 2.5), (T - 2.4) / 2, z * (l / 2 - 2.5), 3.2, T - 2.4, 3.2)
  p.part('wood', RBOX(0.08), 0xb8773f, -w / 2 + 10, T - 8, 0, 18, 10, l - 8)
  p.part('metal', RBOX(0.4), 0xe8c27a, -w / 2 + 1, T - 8, 0, 1.2, 1.6, 6)
  // Lamp, pencil cup and crayons on the side of the road.
  const lx = 17
  const lz = -l / 2 + 10
  p.part('plastic', CYL(20), 0x2ab3c9, lx, T + 0.8, lz, 9, 1.6, 9)
  p.part('plastic', CYL(10), 0x2ab3c9, lx, T + 8, lz, 1.2, 14, 1.2, 0, 0, -0.35)
  p.part('plastic', CONE(20), 0x2ab3c9, lx - 6, T + 15, lz, 9, 7, 9, 0, 0, 0.9)
  p.part('glow', SPHERE(12), 0xfff0c0, lx - 4.3, T + 13.2, lz, 3.4, 3.4, 3.4)
  const cz = l / 2 - 10
  p.part('plastic', CYL(18), 0x5ccf4a, 17, T + 4, cz, 7, 8, 7)
  for (let k = 0; k < 5; k++) {
    const a = (k / 5) * Math.PI * 2
    const c = BOOK_COLORS[k]
    p.part('wood', CYL(6), c, 17 + Math.cos(a) * 1.8, T + 9.5, cz + Math.sin(a) * 1.8, 0.8, 11, 0.8, Math.sin(a) * 0.15, 0, Math.cos(a) * 0.15)
    p.part('wood', CONE(6), 0xf3d9a6, 17 + Math.cos(a) * 2.2, T + 15.5, cz + Math.sin(a) * 2.2, 0.8, 1.4, 0.8)
  }
  p.part('plastic', RBOX(0.3), 0xff9ec0, -18, T + 1, l / 2 - 14, 5, 2, 3, 0, r() * 2, 0)
  return { w: w + 4, l: l + 4 }
}

const table: Hero = (p, l, T, r) => {
  const modelled = drawModelS(p, 'table', 0xffffff, 0, 0, 0, 1, T / 40, l / 70)
  const w = 56
  if (!modelled) {
    p.part('wood', RBOX(0.06), 0xd3a26a, 0, T - 1.3, 0, w, 2.6, l)
    for (const [x, z] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) p.part('wood', CYL(14), 0xb8803f, x * (w / 2 - 4), (T - 2.6) / 2, z * (l / 2 - 4), 3.4, T - 2.6, 3.4)
  }
  // Place settings either side of the road, a jug in the middle of one side.
  for (const z of [-l / 4, l / 4]) {
    for (const x of [-20, 20]) {
      const c = [0xff8a65, 0x7cc6ff][Math.floor(r() * 2)]
      if (drawModel(p, 'plate_set', c, x, T + 0.05, z, 0.8, x < 0 ? Math.PI / 2 : -Math.PI / 2)) continue
      p.part('plastic', CYL(24), 0xffffff, x, T + 0.4, z, 12, 0.8, 12)
      p.part('plastic', CYL(24), c, x, T + 0.9, z, 8, 0.4, 8)
    }
  }
  if (!drawModel(p, 'mug', 0xffcc4d, -20, T + 0.05, 0, 1.4)) p.part('plastic', CYL(18), 0xffcc4d, -20, T + 4, 0, 5, 8, 5)
  return { w: w + 6, l: l + 6 }
}

const box: Hero = (p, l, T) => {
  if (drawModelS(p, 'toy_box', 0xffffff, 0, 0, 0, 1, T / 30, l / 34)) return { w: 40, l: l + 6 }
  const w = 34
  p.part('wood', RBOX(0.06), 0x3f7fd0, 0, T / 2 - 1, 0, w, T - 2, l)
  p.part('wood', RBOX(0.08), 0x2f63ad, 0, T - 0.8, 0, w + 2, 1.8, l + 2)
  for (const z of [-l / 2, l / 2]) for (const x of [-w / 2, w / 2]) p.part('metal', BOX(), 0xe8c06a, x, T / 2, z, 1, T, 1)
  p.part('plastic', SPHERE(14), 0xffd23f, w / 2 + 0.2, T * 0.55, 0, 0.6, 8, 8)
  return { w: w + 6, l: l + 6 }
}

const pot: Hero = (p, l, T) => {
  const R = l / 2
  if (!drawModelS(p, 'pot', 0xffffff, 0, 0, 0, R / 22, T / 30, R / 22)) {
    const g = new THREE.CylinderGeometry(R, R * 0.78, 1, 28)
    p.part('matte', g, 0xc8643c, 0, T / 2, 0, 1, T, 1)
    p.part('matte', TORUS(0.22), 0xd67450, 0, T - 0.5, 0, R * 2.1, R * 2.1, 6, Math.PI / 2)
    p.part('matte', CYL(28), 0x5a3a22, 0, T - 0.8, 0, R * 1.9, 0.6, R * 1.9)
  }
  // A fern each side of the road in the pot.
  if (propModel('fern') !== null) {
    for (const sx of [-1, 1]) drawModel(p, 'fern', 0xffffff, sx * R * 0.62, T - 1.4, 0, Math.max(0.8, R / 22), sx * 1.3)
    return { w: R * 2.2, l: R * 2.2 }
  }
  for (let k = 0; k < 6; k++) {
    const a = (k / 6) * Math.PI * 2
    const side = Math.cos(a) > 0 ? 1 : -1
    const x = side * (R * 0.65)
    p.part('matte', CYL(8), 0x3f8f2f, x, T + 9, Math.sin(a) * R * 0.5, 1.2, 20, 1.2, 0, 0, side * 0.2)
    p.part('matte', SPHERE(12), 0x58b23e, x + side * 6, T + 20, Math.sin(a) * R * 0.5, 16, 2, 9, 0, a, side * 0.4)
  }
  return { w: R * 2.2, l: R * 2.2 }
}

const toolbox: Hero = (p, l, T) => {
  if (drawModelS(p, 'toolbox', 0xffffff, 0, 0, 0, 1, T / 30, l / 40)) return { w: 36, l: l + 4 }
  const w = 32
  p.part('metal', RBOX(0.05), 0xd8342c, 0, T / 2, 0, w, T, l)
  for (let y = T * 0.25; y < T - 2; y += T * 0.25) p.part('metal', BOX(), 0x9c1f1a, 0, y, 0, w + 0.4, 0.6, l + 0.4)
  for (const z of [-l / 3, l / 3]) p.part('metal', RBOX(0.3), 0xc9ced6, w / 2 + 0.6, T * 0.6, z, 1.2, 2, 8)
  return { w: w + 4, l: l + 4 }
}

const HEROES: Partial<Record<AnchorKind, Hero>> = { bed, desk, table, box, pot, toolbox }

/**
 * Repeated modules overlap a little where the road bends; every second one sits a few cm lower
 * so their tops (and every other face) never lie in one plane.
 */
const LIFT = 0.12
const lifted = (T: number, i: number): number => T - LIFT * (i % 2)
const narrowed = (i: number): number => 1 - 0.007 * (i % 2)

type Module = (p: Placer, T: number, r: () => number, i: number) => void

const books: Module = (p, T0, r, i) => {
  // Neighbouring stacks overlap on bends: their tops never share a plane.
  const T = T0 - LIFT * (i % 3)
  let y = 0
  while (y < T - 0.4) {
    const th = Math.min(T - y, 1.6 + r() * 1.4)
    const w = 23 + r() * 4
    const l = 14 + r() * 2
    const yaw = (r() - 0.5) * 0.14
    const c = BOOK_COLORS[Math.floor(r() * BOOK_COLORS.length)]
    // Hardcover books, spines out either side, each a hair narrower than the last few.
    if (!drawModelS(p, 'book', c, (r() - 0.5) * 1.5, y, 0, w / 24, th / 2.6, l / 16, yaw + (r() < 0.5 ? 0 : Math.PI))) {
      p.part('wood', RBOX(0.1), c, (r() - 0.5) * 1.5, y + th / 2, 0, w, th, l, 0, yaw)
      p.part('matte', BOX(), PAGES, (r() - 0.5) * 1.5 - 0.6, y + th / 2, 0.4, w - 1.4, th * 0.8, l - 0.2, 0, yaw)
    }
    y += th
  }
}

const shelf: Module = (p, T, r, i) => {
  if (drawModelS(p, 'shelf', 0xffffff, 0, 0, 0, narrowed(i), lifted(T, i) / 40, narrowed(i))) {
    if (r() < 0.4) p.part('plastic', SPHERE(16), BOOK_COLORS[Math.floor(r() * BOOK_COLORS.length)], (r() - 0.5) * 6, T + 4, 0, 8, 8, 8)
    return
  }
  const w = 30
  p.part('wood', BOX(), 0xf2e3c8, 0, T - 0.8, 0, w, 1.6, 22)
  p.part('wood', BOX(), 0xf2e3c8, 0, T * 0.5, 0, w, 1.2, 22)
  for (const x of [-w / 2, w / 2]) p.part('wood', BOX(), 0xe6d2b0, x, T / 2, 0, 1.6, T, 22)
  p.part('wood', BOX(), 0xd9c39c, 0, T / 2, -10.5, w, T, 1)
  const c = BOOK_COLORS[Math.floor(r() * BOOK_COLORS.length)]
  p.part('plastic', SPHERE(16), c, (r() - 0.5) * 10, T * 0.5 + 4.6, 2, 8, 8, 8)
  p.part('plastic', RBOX(0.2), BOOK_COLORS[Math.floor(r() * 8)], (r() - 0.5) * 12, 3, 3, 6, 5, 6, 0, r())
}

const counter: Module = (p, T, r, i) => {
  const modelled = drawModelS(p, 'counter', 0xffffff, 0, 0, 0, narrowed(i), lifted(T, i) / 40, narrowed(i))
  const w = 36
  if (!modelled) {
    p.part('matte', BOX(), 0x4a3b33, 0, 1.5, 0, w - 4, 3, 23)
    p.part('wood', BOX(), 0xfaf6ee, 0, (T - 2) / 2 + 1.5, 0, w, T - 5, 24)
    for (const x of [-1, 1]) {
      p.part('plastic', RBOX(0.06), 0x8fc9e8, x * (w / 2 + 0.3), (T - 2) / 2 + 1.5, 0, 0.8, T - 8, 21.5)
      p.part('metal', RBOX(0.4), 0xd9dde3, x * (w / 2 + 1), T - 7, 0, 1, 1.4, 8)
    }
    p.part('wood', RBOX(0.05), 0xe7d3b3, 0, T - 1, 0, w + 3, 2, 24.2)
  }
  if (i % 3 === 1) {
    const side = r() < 0.5 ? -1 : 1
    const c = [0xff6b5a, 0x3fa9ff, 0xffd23f][Math.floor(r() * 3)]
    if (!drawModel(p, i % 2 === 0 ? 'mug' : 'cooking_pot', c, side * 13.5, lifted(T, i) + 0.05, 0, i % 2 === 0 ? 1.15 : 0.6, r() * 6)) {
      p.part('plastic', CYL(18), c, side * 13, T + 3.5, 0, 6, 7, 6)
      p.part('plastic', TORUS(0.3), c, side * 16.6, T + 3.8, 0, 3.4, 3.4, 3.4, 0, Math.PI / 2)
    }
  }
}

const tub: Module = (p, T, r, i) => {
  const modelled = drawModelS(p, 'tub', 0xffffff, 0, 0, 0, narrowed(i), (lifted(T, i) + 2) / 32, narrowed(i))
  if (!modelled) {
    p.part('plastic', RBOX(0.1), 0xffffff, 0, 1.5, 0, 34, 3, 24)
    for (const x of [-1, 1]) p.part('plastic', RBOX(0.3), 0xffffff, x * 13.5, (T + 2) / 2, 0, 5, T + 2, 24)
  }
  for (let k = 0; k < 3; k++) p.part('plastic', SPHERE(12), 0xffffff, (r() < 0.5 ? -1 : 1) * (10 + r() * 2), T + 0.5 + r() * 2, (r() - 0.5) * 20, 3 + r() * 3, 2.4 + r() * 2, 3 + r() * 3)
  if (i % 4 === 2) {
    const x = r() < 0.5 ? -13.5 : 13.5
    if (drawModel(p, 'duck', 0xffffff, x, lifted(T, i) + 2.2, 0, 0.5, r() * 6)) return
    p.part('plastic', SPHERE(14), 0xffd21f, x, T + 4.6, 0, 5, 4.2, 6)
    p.part('plastic', SPHERE(14), 0xffd21f, x, T + 8.4, 2, 3.6, 3.6, 3.6)
    p.part('plastic', CONE(10), 0xff8a1f, x, T + 8.2, 4.4, 1.6, 2.4, 1.6, Math.PI / 2)
  }
}

const bench: Module = (p, T, _r, i) => {
  if (drawModelS(p, 'bench', 0xffffff, 0, 0, 0, narrowed(i), lifted(T, i) / 20, narrowed(i))) return
  for (let k = -2; k <= 2; k++) p.part('wood', RBOX(0.2), 0x9b6337, k * 6.4, T - 0.8, 0, 5.6, 1.6, 25)
  if (i % 2 === 0) for (const x of [-14, 14]) p.part('metal', BOX(), 0x2d3a35, x, (T - 1.6) / 2, 0, 1.6, T - 1.6, 2)
  p.part('wood', RBOX(0.2), 0x9b6337, 18, T + 8, 0, 1.6, 6, 25, 0, 0, 0.15)
}

const MODULES: Readonly<Record<AnchorKind, Module>> = {
  books, shelf, counter, tub, bench, bed: books, desk: books, table: books, box: books, pot: books, toolbox: counter, sink: counter,
}

/** Kinds that may come as a Tripo model (public/models/devev-<kind>.glb). */
export const MODEL_KINDS: readonly AnchorKind[] = ['bed', 'desk', 'table', 'box', 'pot', 'toolbox']

/** A loaded model stretched over the span: footprint w × l, its top at T. */
function placeModel(model: THREE.Object3D, sp: Span, w: number, l: number): THREE.Object3D {
  const o = model.clone(true)
  const box = new THREE.Box3().setFromObject(o)
  const size = box.getSize(new THREE.Vector3())
  const inner = new THREE.Group()
  o.position.set(-(box.min.x + box.max.x) / 2, -box.min.y, -(box.min.z + box.max.z) / 2)
  inner.add(o)
  inner.scale.set(w / Math.max(1e-3, size.x), sp.top / Math.max(1e-3, size.y), l / Math.max(1e-3, size.z))
  const outer = new THREE.Group()
  outer.add(inner)
  outer.position.set(sp.cx, 0, sp.cz)
  outer.rotation.y = sp.yaw
  outer.traverse((x) => { if (x instanceof THREE.Mesh) x.receiveShadow = true })
  return outer
}

/** True when s is within reach of another anchor built as a hero piece (its overhang). */
function nearHero(kt: KurguTrack, self: number, s: number, step: number): boolean {
  return kt.def.anchors.some((b, bi) => {
    const len = HERO_LEN[b.kind]
    if (bi === self || HEROES[b.kind] === undefined || len === undefined) return false
    const over = (len(b.s1 - b.s0) - (b.s1 - b.s0)) / 2 + step / 2 + 2
    return s > b.s0 - over && s < b.s1 + over
  })
}

/** Builds every anchor of the track into the batches (or as models); returns contact shadows. */
/**
 * Along-road room for a piece of furniture around the middle of its span: it must stay out of
 * gaps (the detour lane dips there) with a little air, metres back and forward from the middle.
 */
function room(kt: KurguTrack, mid: number): { back: number; fwd: number } {
  let back = Infinity
  let fwd = Infinity
  for (const g of kt.def.gates) {
    if (g.kind !== 'gap') continue
    if (g.s1 <= mid) back = Math.min(back, mid - g.s1 - GAP_AIR)
    if (g.s0 >= mid) fwd = Math.min(fwd, g.s0 - mid - GAP_AIR)
  }
  return { back: Math.max(0, back), fwd: Math.max(0, fwd) }
}

const GAP_AIR = 2

/** The s ranges really covered by furniture (the road needs no piers there). */
export function furnitureCover(kt: KurguTrack): [number, number][] {
  return kt.def.anchors.map((a) => {
    const mid = (a.s0 + a.s1) / 2
    const r = room(kt, mid)
    return [Math.max(a.s0, mid - r.back), Math.min(a.s1, mid + r.fwd)]
  })
}

/** Builds every anchor of the track into the batches (or as models); returns contact shadows. */
export function buildAnchors(kt: KurguTrack, batches: BatchSink, models: ReadonlyMap<AnchorKind, THREE.Object3D>, objects: THREE.Object3D[]): Blob[] {
  const blobs: Blob[] = []
  kt.def.anchors.forEach((a, ai) => {
    const r = rand(ai + 3)
    const sp = spanOf(kt, a)
    const hero = HEROES[a.kind]
    const want = HERO_LEN[a.kind]
    if (hero !== undefined && want !== undefined && sp.straight && sp.top > 3) {
      // Long enough to carry the road, never reaching into a gap: shift it back if it would.
      const fit = room(kt, (a.s0 + a.s1) / 2)
      const l = Math.min(want(sp.len), fit.back + fit.fwd)
      const shift = Math.max(-fit.back + l / 2, Math.min(fit.fwd - l / 2, 0))
      const tx = Math.sin(sp.yaw)
      const tz = Math.cos(sp.yaw)
      const at = { ...sp, cx: sp.cx + tx * shift, cz: sp.cz + tz * shift }
      const model = models.get(a.kind)
      if (model !== undefined) {
        const w = a.kind === 'pot' ? l : 50
        objects.push(placeModel(model, at, w, l))
        blobs.push({ x: at.cx, z: at.cz, w: w * 1.15, l: l * 1.1, yaw: sp.yaw })
        return
      }
      batchLabel(`anchor:${a.kind}`)
      const size = hero(new Placer(batches, at.cx, 0, at.cz, sp.yaw), l, sp.top, r)
      blobs.push({ x: at.cx, z: at.cz, w: size.w * 1.15, l: size.l * 1.1, yaw: sp.yaw })
      return
    }
    const mod = MODULES[a.kind]
    const step = a.kind === 'books' || MODULES[a.kind] === books ? 16.5 : 24
    const [c0, c1] = furnitureCover(kt)[ai]
    let i = 0
    for (let s = c0 + step / 2; s < c1; s += step) {
      const f = kt.main.frameAt(s)
      const T = f.pos.y - 0.9
      if (T < 1.5) continue
      // Stacks and cabinets stop short of a neighbouring hero piece (bed, desk...) instead of
      // running into it.
      if (nearHero(kt, ai, s, step)) continue
      const yaw = Math.atan2(f.t.x, f.t.z)
      batchLabel(`module:${a.kind}`)
      mod(new Placer(batches, f.pos.x, 0, f.pos.z, yaw), T, r, i++)
      blobs.push({ x: f.pos.x, z: f.pos.z, w: 36, l: step * 1.3, yaw })
    }
  })
  return blobs
}
