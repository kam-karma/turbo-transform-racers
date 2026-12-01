/**
 * Hologram billboards: big screens framed by the Blender billboard rig (frame, back truss,
 * catwalk, spot lamps), hung on the tower faces that look at the circuit and standing beside
 * the deck on steel legs facing the traffic. The screens are one instanced draw over the
 * canvas atlas; the shader adds scanlines, a breathing glow and the odd hologram glitch.
 */
import * as THREE from 'three'
import type { Track } from '../../sim/track'
import type { KaosCircuit } from '../tracks/index'
import type { Tower } from './city'
import { WALK_OUT } from './deck'
import { kitMaterial, PropField, type Kit, type PropItem } from './kit'
import { rand, type RoadField } from './layout'
import { ATLAS_CELLS, ATLAS_COLS, ATLAS_ROWS, billboardAtlas } from './textures'

/** The kit rig's screen: 14 × 12 m, its bottom edge at the origin. */
const RIG_W = 14
const RIG_H = 12

export interface Board {
  /** Centre of the screen. */
  readonly pos: THREE.Vector3
  /** Facing direction (unit, horizontal). */
  readonly n: THREE.Vector3
  /** Screen width (m). */
  readonly size: number
  readonly cell: number
  /** Stands beside the deck on its own legs (not hung on a facade). */
  readonly free?: boolean
}

const VERT = /* glsl */ `
#include <common>
#include <fog_pars_vertex>
attribute float aCell;
attribute float aSeed;
varying vec2 vUv;
flat varying float vCell;
flat varying float vSeed;
void main() {
  vUv = uv;
  vCell = aCell;
  vSeed = aSeed;
  vec4 w = modelMatrix * instanceMatrix * vec4(position, 1.0);
  vec4 mvPosition = viewMatrix * w;
  gl_Position = projectionMatrix * mvPosition;
  #include <fog_vertex>
}
`

const FRAG = /* glsl */ `
#include <common>
#include <fog_pars_fragment>
uniform sampler2D uMap;
uniform float uTime;
varying vec2 vUv;
flat varying float vCell;
flat varying float vSeed;
float h(float n) { return fract(sin(n * 91.7) * 47453.5); }
void main() {
  // the square atlas art fills the screen's width; top and bottom are cropped evenly
  vec2 uv = vec2(vUv.x, 0.5 + (vUv.y - 0.5) * ${(RIG_H / RIG_W).toFixed(4)});
  float tick = floor(uTime * 8.0 + vSeed * 13.0);
  float g = step(0.93, h(tick + vSeed)) * step(0.6, h(floor(uv.y * 14.0) + tick));
  uv.x = clamp(uv.x + g * (h(tick * 3.1) - 0.5) * 0.12, 0.0, 1.0);
  float col = mod(vCell, ${ATLAS_COLS}.0);
  float row = floor(vCell / ${ATLAS_COLS}.0);
  vec2 a = vec2((uv.x + col) / ${ATLAS_COLS}.0, 1.0 - (1.0 - uv.y + row) / ${ATLAS_ROWS}.0);
  vec4 t = texture2D(uMap, a);
  float scan = 0.82 + 0.18 * sin(vUv.y * 260.0 + uTime * 6.0);
  float breathe = 0.8 + 0.2 * sin(uTime * 1.7 + vSeed * 6.0);
  // LED pixel grid, visible up close
  vec2 px = abs(fract(vUv * vec2(280.0, 240.0)) - 0.5);
  float led = 0.8 + 0.2 * smoothstep(0.5, 0.3, max(px.x, px.y));
  vec3 c = t.rgb * t.rgb * 1.9 * scan * breathe * led * (1.0 + g * 0.8) * t.a + vec3(0.006, 0.008, 0.018);
  gl_FragColor = vec4(c, 1.0);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
  #include <fog_fragment>
}
`

/** Boards on the shaft faces that look at the circuit, plus roadside boards beside the deck. */
export function placeBoards(track: Track, c: KaosCircuit, field: RoadField, towers: readonly Tower[], decor: number, groundY: number): { boards: Board[]; roadside: Board[] } {
  const r = rand(c.seed * 131 + 3)
  const boards: Board[] = []
  for (const t of towers) {
    if (t.clear > 120 || r() > 0.55 * decor + 0.2) continue
    const near = field.nearest(t.x, t.z)
    const f = track.frameAt(c.lapLen + near.s).pos
    const dx = f.x - t.x
    const dz = f.z - t.z
    const alongX = Math.abs(dx) > Math.abs(dz)
    const n = alongX ? new THREE.Vector3(Math.sign(dx), 0, 0) : new THREE.Vector3(0, 0, Math.sign(dz))
    const sw = t.w - 2 * t.inset
    const sd = t.d - 2 * t.inset
    const face = alongX ? sd : sw
    const size = Math.min(face * 0.8, 30)
    const hgt = size * (RIG_H / RIG_W)
    // on the lower shaft, between the podium roof and the setback
    const lo = groundY + t.podium + 2 + hgt / 2
    const hi = groundY + t.split - 1.5 - hgt / 2
    if (hi < lo) continue
    const y = Math.max(lo, Math.min(hi, near.y + 12 + r() * 35))
    const off = (alongX ? sw : sd) / 2 + 0.7 * (size / RIG_W)
    const pos = new THREE.Vector3(t.x + n.x * off, y, t.z + n.z * off)
    // keep clear of the neighbouring buildings
    const hit = towers.some((o) => o !== t && Math.abs(o.x - pos.x) < o.w / 2 + size / 2 && Math.abs(o.z - pos.z) < o.d / 2 + size / 2 && groundY + o.h > y - hgt / 2 && Math.hypot(o.x - pos.x, o.z - pos.z) < size)
    if (hit) continue
    boards.push({ pos, n, size, cell: Math.floor(r() * ATLAS_CELLS) })
  }
  const roadside: Board[] = []
  const hw = c.spec.width / 2
  const gap = 150 / Math.max(0.5, decor)
  for (let s = 60, k = 0; s < c.lapLen - 40; s += gap * (0.8 + r() * 0.4), k++) {
    const f = track.frameAt(c.lapLen + s)
    const side = k % 2 === 0 ? 1 : -1
    const d = side * (hw + WALK_OUT + 10)
    const p = new THREE.Vector3(f.pos.x + f.left.x * d, f.pos.y, f.pos.z + f.left.z * d)
    if (field.nearest(p.x, p.z).dist < hw + WALK_OUT + 7) continue
    if (towers.some((t) => Math.abs(t.x - p.x) < t.w / 2 + 9 && Math.abs(t.z - p.z) < t.d / 2 + 9)) continue
    const n = new THREE.Vector3(-f.t.x, 0, -f.t.z).normalize().addScaledVector(new THREE.Vector3(-f.left.x * side, 0, -f.left.z * side), 0.45).normalize()
    roadside.push({ pos: p.clone().setY(f.pos.y + 9 + RIG_H / 2), n, size: RIG_W, cell: Math.floor(r() * ATLAS_CELLS), free: true })
  }
  return { boards, roadside }
}

/** Board origin (bottom centre of the screen, kit rig frame) for a board. */
function rigMatrix(b: Board): THREE.Matrix4 {
  const k = b.size / RIG_W
  const up = new THREE.Vector3(0, 1, 0)
  const x = new THREE.Vector3().crossVectors(up, b.n).normalize()
  const base = b.pos.clone().setY(b.pos.y - (RIG_H * k) / 2)
  return new THREE.Matrix4().makeBasis(x.multiplyScalar(k), up.multiplyScalar(k), b.n.clone().multiplyScalar(k)).setPosition(base)
}

/** A unit steel leg (height 1) for the kit material. */
function legGeometry(): THREE.BufferGeometry {
  const g = new THREE.CylinderGeometry(0.32, 0.42, 1, 10, 1, true).toNonIndexed()
  g.translate(0, 0.5, 0)
  const n = g.getAttribute('position').count
  const col = new Float32Array(n * 3).fill(0.06)
  g.setAttribute('color', new THREE.BufferAttribute(col, 3))
  g.setAttribute('aGlow', new THREE.BufferAttribute(new Float32Array(n), 1))
  g.setAttribute('aTint', new THREE.BufferAttribute(new Float32Array(n), 1))
  g.deleteAttribute('uv')
  return g
}

export interface BoardView {
  readonly group: THREE.Group
  readonly material: THREE.ShaderMaterial
  update(cam: THREE.Vector3): void
  dispose(): void
}

export function buildBoards(all: readonly Board[], kit: Kit | null, groundY: number, palette: readonly number[], decor = 1): BoardView {
  const group = new THREE.Group()
  const n = Math.max(1, all.length)
  const geo = kit !== null ? kit.screen.clone() : new THREE.PlaneGeometry(RIG_W, RIG_H).translate(0, RIG_H / 2, 0.32)
  if (kit !== null) {
    // glTF stores V flipped; the atlas lookup wants v = 1 at the top
    const uv = geo.getAttribute('uv')
    for (let i = 0; i < uv.count; i++) uv.setY(i, 1 - uv.getY(i))
  }
  const cells = new Float32Array(n)
  const seeds = new Float32Array(n)
  all.forEach((b, i) => {
    cells[i] = b.cell
    seeds[i] = i * 0.37
  })
  geo.setAttribute('aCell', new THREE.InstancedBufferAttribute(cells, 1))
  geo.setAttribute('aSeed', new THREE.InstancedBufferAttribute(seeds, 1))
  const material = new THREE.ShaderMaterial({
    uniforms: { uMap: { value: billboardAtlas() }, uTime: { value: 0 }, ...THREE.UniformsLib.fog },
    vertexShader: VERT,
    fragmentShader: FRAG,
    fog: true,
  })
  const screens = new THREE.InstancedMesh(geo, material, n)
  all.forEach((b, i) => screens.setMatrixAt(i, rigMatrix(b)))
  screens.count = all.length
  screens.frustumCulled = false
  group.add(screens)
  const props = new PropField(decor)
  const kitMat = kitMaterial()
  const legGeo = legGeometry()
  if (kit !== null) {
    const pal = palette.map((h) => new THREE.Color(h))
    props.add(kit.geo.board, kitMat, all.map((b, i): PropItem => ({ m: rigMatrix(b), c: pal[i % pal.length] })), 800)
    // steel legs under the free-standing boards (those not hung on a wall)
    const legs: PropItem[] = []
    for (const b of all) {
      if (b.free !== true) continue
      const m = rigMatrix(b)
      for (const lx of [-RIG_W / 4, RIG_W / 4]) {
        const foot = new THREE.Vector3(lx, 0, -0.6).applyMatrix4(m)
        const h = foot.y - 0.5 - groundY
        legs.push({ m: new THREE.Matrix4().makeScale(1, h, 1).setPosition(foot.x, groundY, foot.z) })
      }
    }
    props.add(legGeo, kitMat, legs, 800)
    group.add(props.group)
  }
  return {
    group, material,
    update(cam) {
      props.update(cam)
    },
    dispose() {
      props.dispose()
      kitMat.dispose()
      legGeo.dispose()
    },
  }
}
