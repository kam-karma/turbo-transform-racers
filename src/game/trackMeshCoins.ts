/**
 * Coins: one InstancedMesh of modelled gold coins (bevelled rim, recessed face, embossed and
 * bevelled star on both sides) in polished gold that reflects its own small studio
 * environment, with a glint sweeping across. A second draw call twinkles little star sparkles
 * on the rims. Coins spin and bob above the road; a collected coin is pulled up into the car
 * (arc, fast spin, shrink) instead of just vanishing.
 */
import * as THREE from 'three'
import { PLAYER_SLOT } from '../sim/grid'
import type { Track } from '../sim/track'
import { WORLD_TIME } from './islandsMaterial'
import { coinEnvironment, coinSparkleTexture } from './trackMeshCoinsLook'
import { trackMatrix } from './trackMeshSweep'

const HOVER = 1.1
/** Coins farther along the track than this (metres) are not drawn. */
const VIEW_AHEAD = 380
const VIEW_BACK = 25
/** Seconds a collected coin takes to fly into the car. */
const POP_S = 0.42
const R = 0.74
const T = 0.13

/** sRGB → linear colour components for vertex colours. */
const lin = (hex: string): THREE.Color => new THREE.Color(hex)

/**
 * Lathe profile from the centre of the front face, over the rim and edge, to the centre of
 * the back face. Small fillets instead of hard creases keep the highlights rolling.
 */
function profile(): THREE.Vector2[] {
  const face = T * 0.5
  const half: [number, number][] = [
    [0, face], [R * 0.71, face], [R * 0.77, T * 0.86], [R * 0.83, T], [R * 0.9, T], [R * 0.965, T * 0.86], [R, T * 0.5],
  ]
  const pts = half.map(([r, z]) => new THREE.Vector2(r, z))
  for (let i = half.length - 1; i >= 0; i--) pts.push(new THREE.Vector2(half[i][0], -half[i][1]))
  // Lathe sweeps x around y; the profile's y is the coin's thickness axis.
  return pts.reverse()
}

function starShape(outer: number, inner: number): THREE.Shape {
  const s = new THREE.Shape()
  for (let k = 0; k < 10; k++) {
    const a = (k / 10) * Math.PI * 2 + Math.PI / 2
    const r = k % 2 === 0 ? outer : inner
    if (k === 0) s.moveTo(Math.cos(a) * r, Math.sin(a) * r)
    else s.lineTo(Math.cos(a) * r, Math.sin(a) * r)
  }
  s.closePath()
  return s
}

function paint(g: THREE.BufferGeometry, c: THREE.Color): THREE.BufferGeometry {
  const n = g.getAttribute('position').count
  const col = new Float32Array(n * 3)
  for (let i = 0; i < n; i++) {
    col[i * 3] = c.r
    col[i * 3 + 1] = c.g
    col[i * 3 + 2] = c.b
  }
  g.setAttribute('color', new THREE.BufferAttribute(col, 3))
  return g
}

/** The coin, standing up and facing along the road (±Z), centred on the origin. */
export function coinGeometry(segments: number, bevelSegments: number): THREE.BufferGeometry {
  const body = new THREE.LatheGeometry(profile(), segments)
  // Lathe axis is Y: lay it along Z so the faces look down the road.
  body.rotateX(Math.PI / 2)
  // Face (recessed field) a deeper gold than the polished rim.
  const pos = body.getAttribute('position')
  const col = new Float32Array(pos.count * 3)
  const field = lin('#ffb92e')
  const rim = lin('#ffd45a')
  for (let i = 0; i < pos.count; i++) {
    const r = Math.hypot(pos.getX(i), pos.getY(i))
    const c = r < R * 0.72 ? field : rim
    col[i * 3] = c.r
    col[i * 3 + 1] = c.g
    col[i * 3 + 2] = c.b
  }
  body.setAttribute('color', new THREE.BufferAttribute(col, 3))
  const parts: THREE.BufferGeometry[] = [body.toNonIndexed()]
  body.dispose()
  const star = starShape(R * 0.5, R * 0.22)
  const depth = T * 0.28
  for (const side of [1, -1]) {
    const g = new THREE.ExtrudeGeometry(star, {
      depth, bevelEnabled: true, bevelThickness: T * 0.22, bevelSize: R * 0.045, bevelSegments, curveSegments: 1,
    })
    // Sit the star's base just under the face so no gap shows at the bevel's foot.
    g.translate(0, 0, T * 0.5 - T * 0.22 - 0.004)
    if (side < 0) g.rotateY(Math.PI)
    parts.push(paint(g.index === null ? g : g.toNonIndexed(), lin('#fff0a6')))
    g.dispose()
  }
  const out = mergeNonIndexed(parts)
  parts.forEach((p) => p.dispose())
  return out
}

function mergeNonIndexed(parts: THREE.BufferGeometry[]): THREE.BufferGeometry {
  let n = 0
  for (const p of parts) n += p.getAttribute('position').count
  const pos = new Float32Array(n * 3)
  const nor = new Float32Array(n * 3)
  const col = new Float32Array(n * 3)
  let o = 0
  for (const p of parts) {
    const c = p.getAttribute('position').count
    pos.set(p.getAttribute('position').array as Float32Array, o * 3)
    nor.set(p.getAttribute('normal').array as Float32Array, o * 3)
    col.set(p.getAttribute('color').array as Float32Array, o * 3)
    o += c
  }
  const g = new THREE.BufferGeometry()
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3))
  g.setAttribute('normal', new THREE.BufferAttribute(nor, 3))
  g.setAttribute('color', new THREE.BufferAttribute(col, 3))
  return g
}

/** Polished gold with its own studio reflections and a glint that sweeps across now and then. */
function coinMaterial(): THREE.MeshStandardMaterial {
  const m = new THREE.MeshStandardMaterial({
    vertexColors: true,
    color: 0xffffff,
    metalness: 1,
    roughness: 0.2,
    envMap: coinEnvironment(),
    envMapIntensity: 1.35,
    emissive: new THREE.Color('#ff9a1a'),
    emissiveIntensity: 0.1,
  })
  m.onBeforeCompile = (shader) => {
    shader.uniforms.uTime = WORLD_TIME
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vCoinW;')
      .replace('#include <worldpos_vertex>', '#include <worldpos_vertex>\nvCoinW = (modelMatrix * instanceMatrix * vec4(transformed, 1.0)).xyz;')
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', '#include <common>\nuniform float uTime;\nvarying vec3 vCoinW;')
      .replace(
        '#include <emissivemap_fragment>',
        `#include <emissivemap_fragment>
        {
          // A diagonal glint band runs over each coin about every 1.6 s (phase by position).
          float ph = fract(uTime * 0.62 + dot(floor(vCoinW.xz * 0.2), vec2(0.37, 0.71)));
          float band = (vCoinW.y * 1.3 + vCoinW.x * 0.6 + vCoinW.z * 0.6) - (ph * 6.0 - 3.0) * 1.0;
          float glint = exp(-band * band * 18.0) * step(ph, 0.55);
          totalEmissiveRadiance += vec3(1.6, 1.15, 0.45) * glint * 1.4;
        }`,
      )
  }
  m.customProgramCacheKey = () => 'coin-gold-v2'
  return m
}

const SPARK_VERT = /* glsl */ `
attribute float aPhase;
uniform float uTime;
uniform float uScale;
varying float vA;
void main() {
  vec4 mv = modelViewMatrix * vec4(position, 1.0);
  float tw = sin(uTime * 3.1 + aPhase * 6.283);
  vA = smoothstep(0.55, 1.0, tw);
  gl_PointSize = 0.75 * vA * uScale / max(0.5, -mv.z);
  gl_Position = projectionMatrix * mv;
}`

const SPARK_FRAG = /* glsl */ `
uniform sampler2D uMap;
varying float vA;
void main() {
  vec4 t = texture2D(uMap, gl_PointCoord);
  float a = t.a * vA;
  if (a < 0.01) discard;
  gl_FragColor = vec4(vec3(2.2, 1.9, 1.2) * a, a * 0.6);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}`

export interface Coins {
  readonly mesh: THREE.InstancedMesh
  /** Twinkling star glints riding on the coin rims (one draw call). */
  readonly sparkles: THREE.Points
  /** `playerS` lets collected coins fly into the car. */
  update(timeS: number, playerS?: number): void
  collect(index: number): void
  /** Shows every coin again (race restart). */
  reset(): void
}

const drawSize = new THREE.Vector2()

export function buildCoins(track: Track, coarse = false): Coins {
  const defs = track.def.coins
  const mesh = new THREE.InstancedMesh(coinGeometry(coarse ? 20 : 32, coarse ? 1 : 2), coinMaterial(), Math.max(1, defs.length))
  mesh.name = 'coins'
  mesh.count = defs.length
  mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage)
  mesh.castShadow = false
  const bases = defs.map((c) => trackMatrix(track, c.s, c.d, HOVER))
  const collectedAt = new Float64Array(defs.length).fill(-1)
  const pending = new Set<number>()
  const spin = new THREE.Matrix4()
  const lift = new THREE.Matrix4()
  const sc = new THREE.Matrix4()
  const m = new THREE.Matrix4()
  const zero = new THREE.Matrix4().makeScale(0, 0, 0)
  const from = new THREE.Vector3()
  const to = new THREE.Vector3()
  const target = new THREE.Matrix4()
  // Coins behind the player's grid slot can never be picked up (the racer starts past them):
  // left in place they would sit inside the player's car on the start line.
  const unreachable = defs.map((c) => c.s < PLAYER_SLOT.s)
  bases.forEach((b, i) => mesh.setMatrixAt(i, unreachable[i] ? zero : b))
  mesh.computeBoundingSphere()

  // Sparkles: one point per coin on the upper rim, twinkling out of phase.
  const sp = new Float32Array(defs.length * 3)
  const phase = new Float32Array(defs.length)
  const tmp = new THREE.Vector3()
  bases.forEach((b, i) => {
    tmp.set(R * 0.62 * (i % 2 === 0 ? 1 : -1), R * 0.7, 0).applyMatrix4(b)
    sp[i * 3] = tmp.x
    sp[i * 3 + 1] = tmp.y
    sp[i * 3 + 2] = tmp.z
    phase[i] = (i * 0.618) % 1
    if (unreachable[i]) sp[i * 3 + 1] = -1e5
  })
  const sGeo = new THREE.BufferGeometry()
  const sPos = new THREE.BufferAttribute(sp, 3)
  sGeo.setAttribute('position', sPos)
  sGeo.setAttribute('aPhase', new THREE.BufferAttribute(phase, 1))
  const uScale = { value: 600 }
  const sMat = new THREE.ShaderMaterial({
    uniforms: { uMap: { value: coinSparkleTexture() }, uTime: WORLD_TIME, uScale },
    vertexShader: SPARK_VERT,
    fragmentShader: SPARK_FRAG,
    transparent: true,
    depthWrite: false,
    blending: THREE.CustomBlending,
    blendSrc: THREE.OneFactor,
    blendDst: THREE.OneMinusSrcAlphaFactor,
  })
  const sparkles = new THREE.Points(sGeo, sMat)
  sparkles.name = 'coinSparkles'
  sparkles.renderOrder = 9
  sparkles.frustumCulled = false
  sparkles.onBeforeRender = (renderer, _s, camera) => {
    renderer.getDrawingBufferSize(drawSize)
    const fov = camera instanceof THREE.PerspectiveCamera ? camera.fov : 60
    uScale.value = (drawSize.y * 0.5) / Math.tan((fov * Math.PI) / 360)
  }
  const hideSpark = (i: number): void => {
    // Pushed far below the world: cheaper than a visibility attribute.
    sp[i * 3 + 1] = -1e5
  }
  const sparkHome = new Float32Array(sp)

  return {
    mesh,
    sparkles,
    collect(index) {
      if (index >= 0 && index < defs.length && collectedAt[index] < 0) pending.add(index)
    },
    reset() {
      collectedAt.fill(-1)
      pending.clear()
      bases.forEach((b, i) => mesh.setMatrixAt(i, unreachable[i] ? zero : b))
      mesh.instanceMatrix.needsUpdate = true
      sp.set(sparkHome)
      sPos.needsUpdate = true
    },
    update(t, playerS) {
      let sparkDirty = false
      // Only coins near the player are drawn: they are packed into the first instance slots
      // (the far ones are a few pixels in the haze), which keeps the triangle count low.
      let slot = 0
      for (let i = 0; i < defs.length; i++) {
        if (pending.has(i) && unreachable[i]) pending.delete(i)
        if (unreachable[i]) continue
        if (playerS !== undefined && collectedAt[i] < 0 && !pending.has(i) && (defs[i].s < playerS - VIEW_BACK || defs[i].s > playerS + VIEW_AHEAD)) continue
        if (pending.has(i)) {
          collectedAt[i] = t
          pending.delete(i)
          hideSpark(i)
          sparkDirty = true
        }
        const c = collectedAt[i]
        const rise = Math.sin(t * 2.6 + i * 0.9) * 0.14
        let scale = 1
        let rate = 2.6
        m.copy(bases[i])
        if (c >= 0) {
          const k = (t - c) / POP_S
          if (k >= 1) continue
          // Pulled up and into the car: ease-in towards a point above the roof, a little
          // pop first, then shrink to nothing while spinning hard.
          from.setFromMatrixPosition(bases[i])
          trackMatrix(track, (playerS ?? defs[i].s) + 1.2, defs[i].d, 1.6, target)
          to.setFromMatrixPosition(target)
          const e = k * k * (3 - 2 * k)
          from.lerp(to, e)
          from.y += Math.sin(k * Math.PI) * 1.4
          m.setPosition(from)
          scale = k < 0.25 ? 1 + k * 1.2 : 1.3 * (1 - (k - 0.25) / 0.75) ** 1.5
          rate = 16
        }
        spin.makeRotationY(t * rate + i * 0.7)
        lift.makeTranslation(0, c >= 0 ? 0 : rise, 0)
        sc.makeScale(scale, scale, scale)
        m.multiply(lift).multiply(spin).multiply(sc)
        mesh.setMatrixAt(slot++, m)
      }
      mesh.count = slot
      mesh.instanceMatrix.needsUpdate = true
      if (sparkDirty) sPos.needsUpdate = true
    },
  }
}
