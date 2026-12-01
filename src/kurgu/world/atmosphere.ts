/**
 * Light and air of the giant house: warm sunlight from the windows (one shadow-casting sun
 * that follows the player on High), a soft room-bounce hemisphere, an interior environment
 * map for glossy toy plastic, warm depth haze, a sky dome for the garden, and drifting dust
 * motes glinting around the camera. A 'night' preset dims it all to lamp light.
 */
import * as THREE from 'three'
import type { QualityProfile } from '../../game/quality'
import { dotTexture } from './textures'

export interface Atmosphere {
  readonly group: THREE.Group
  readonly sun: THREE.DirectionalLight
  update(t: number, dt: number, camera: THREE.Camera, focus: THREE.Vector3): void
  dispose(): void
}

const DUST = 420
const DUST_BOX = 70
const MOTE_NEAR = 14

function skyDome(night: boolean): THREE.Mesh {
  const g = new THREE.SphereGeometry(4000, 32, 16)
  const m = new THREE.ShaderMaterial({
    side: THREE.BackSide,
    depthWrite: false,
    fog: false,
    uniforms: { top: { value: new THREE.Color(night ? 0x0b1640 : 0x4aa8ff) }, bottom: { value: new THREE.Color(night ? 0x2a3470 : 0xd7f0ff) } },
    vertexShader: 'varying vec3 vP; void main(){ vP = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }',
    fragmentShader: 'uniform vec3 top; uniform vec3 bottom; varying vec3 vP; void main(){ float h = clamp(vP.y * 1.4 + 0.2, 0.0, 1.0); gl_FragColor = vec4(mix(bottom, top, h), 1.0); }',
  })
  const mesh = new THREE.Mesh(g, m)
  mesh.renderOrder = -10
  return mesh
}

/**
 * What glossy toys reflect: a warm room with bright windows on the sun side, a ceiling lamp
 * and a honey floor (instead of a neutral studio), so plastic and the track pick up the
 * house's own light. At night the windows go blue-dark and the lamps carry the room.
 */
function houseEnvironment(night: boolean, sunFromLeft: boolean): THREE.Scene {
  const scene = new THREE.Scene()
  const box = new THREE.BoxGeometry(1, 1, 1)
  const mat = (c: THREE.ColorRepresentation, k: number): THREE.MeshBasicMaterial => new THREE.MeshBasicMaterial({ color: new THREE.Color(c).multiplyScalar(k), side: THREE.BackSide })
  const room = new THREE.Mesh(box, mat(night ? 0x1c2040 : 0xe9cfa4, night ? 0.5 : 0.85))
  room.scale.set(20, 8, 20)
  room.position.y = 3
  scene.add(room)
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(20, 20), new THREE.MeshBasicMaterial({ color: new THREE.Color(night ? 0x2a1c18 : 0xb07a48).multiplyScalar(night ? 0.6 : 0.8) }))
  floor.rotation.x = -Math.PI / 2
  floor.position.y = -0.9
  scene.add(floor)
  const glowMat = (c: THREE.ColorRepresentation, k: number): THREE.MeshBasicMaterial => new THREE.MeshBasicMaterial({ color: new THREE.Color(c).multiplyScalar(k), side: THREE.DoubleSide })
  const side = sunFromLeft ? -1 : 1
  for (const z of [-4.5, 4.5]) {
    const win = new THREE.Mesh(new THREE.PlaneGeometry(5, 4), glowMat(night ? 0x3a4c9a : 0xfff1d6, night ? 0.6 : 3.5))
    win.position.set(side * 9.9, 3.5, z)
    win.rotation.y = Math.PI / 2
    scene.add(win)
  }
  const lamp = new THREE.Mesh(new THREE.CircleGeometry(1.6, 24), glowMat(0xffe2b0, night ? 5 : 2))
  lamp.position.y = 6.9
  lamp.rotation.x = Math.PI / 2
  scene.add(lamp)
  return scene
}

function disposeEnvScene(scene: THREE.Scene): void {
  scene.traverse((o) => {
    if (o instanceof THREE.Mesh) {
      o.geometry.dispose()
      ;(o.material as THREE.Material).dispose()
    }
  })
}

export function buildAtmosphere(scene: THREE.Scene, renderer: THREE.WebGLRenderer, q: QualityProfile, night: boolean, sunFromLeft: boolean): Atmosphere {
  const group = new THREE.Group()
  const pmrem = new THREE.PMREMGenerator(renderer)
  const envScene = houseEnvironment(night, sunFromLeft)
  const env = pmrem.fromScene(envScene, 0.03).texture
  disposeEnvScene(envScene)
  pmrem.dispose()
  scene.environment = env
  scene.environmentIntensity = night ? 0.3 : 0.62
  scene.background = new THREE.Color(night ? 0x10142e : 0xf6e3c4)
  scene.fog = new THREE.Fog(night ? 0x1c2148 : 0xecd2ac, 380, night ? 1200 : 1900)

  const hemi = new THREE.HemisphereLight(night ? 0x5a6ab8 : 0xfff0d8, night ? 0x1a1428 : 0x7a5236, night ? 0.35 : 0.62)
  const sun = new THREE.DirectionalLight(night ? 0x8fa8ff : 0xffd49a, night ? 0.75 : 2.5)
  const sunDir = new THREE.Vector3(sunFromLeft ? -0.75 : 0.75, 0.62, -0.25).normalize()
  sun.castShadow = q.bloom
  if (sun.castShadow) {
    sun.shadow.mapSize.set(2048, 2048)
    const c = sun.shadow.camera
    c.left = -60
    c.right = 60
    c.top = 60
    c.bottom = -60
    c.near = 1
    c.far = 400
    sun.shadow.bias = -0.0006
    sun.shadow.normalBias = 0.04
    sun.shadow.radius = 4
  }
  const fill = new THREE.DirectionalLight(night ? 0xffa860 : 0xdfe8ff, night ? 0.55 : 0.32)
  fill.position.set(-sunDir.x, 0.8, 0.4)
  group.add(hemi, sun, sun.target, fill)
  // At night the room's ceiling lamp is on: a warm pool of light that travels with the player.
  const lamp = night ? new THREE.PointLight(0xffc27a, 9000, 0, 2) : null
  if (lamp !== null) group.add(lamp)
  group.add(skyDome(night))

  const dustGeo = new THREE.BufferGeometry()
  const p = new Float32Array(DUST * 3)
  for (let i = 0; i < DUST; i++) {
    p[i * 3] = (Math.random() - 0.5) * DUST_BOX * 2
    p[i * 3 + 1] = Math.random() * DUST_BOX
    p[i * 3 + 2] = (Math.random() - 0.5) * DUST_BOX * 2
  }
  dustGeo.setAttribute('position', new THREE.BufferAttribute(p, 3))
  const dustTex = dotTexture()
  const dustMat = new THREE.PointsMaterial({ map: dustTex, size: 0.45, sizeAttenuation: true, transparent: true, opacity: night ? 0.25 : 0.75, depthWrite: false, blending: THREE.AdditiveBlending, color: 0xfff0d0 })
  dustGeo.setDrawRange(0, Math.round(DUST * Math.min(1, Math.max(0.3, q.particles))))
  const dust = new THREE.Points(dustGeo, dustMat)
  dust.frustumCulled = false
  group.add(dust)
  const base = new Float32Array(p)

  return {
    group,
    sun,
    update(t, _dt, camera, focus) {
      sun.position.copy(focus).addScaledVector(sunDir, 160)
      sun.target.position.copy(focus)
      sun.target.updateMatrixWorld()
      if (lamp !== null) lamp.position.set(focus.x, Math.max(focus.y + 45, 78), focus.z + 20)
      // Motes live in a box that wraps around the camera, drifting slowly.
      const cp = camera.position
      const arr = dustGeo.getAttribute('position') as THREE.BufferAttribute
      for (let i = 0; i < DUST; i++) {
        const wrap = (v: number, c: number): number => c + ((((v - c) % (DUST_BOX * 2)) + DUST_BOX * 3) % (DUST_BOX * 2)) - DUST_BOX
        const bx = base[i * 3] + Math.sin(t * 0.3 + i) * 3 + t * 0.6
        const by = base[i * 3 + 1] + Math.sin(t * 0.2 + i * 1.7) * 2
        const bz = base[i * 3 + 2] + Math.cos(t * 0.25 + i) * 3
        let x = wrap(bx, cp.x)
        let y = Math.max(0.5, wrap(by, cp.y))
        let z = wrap(bz, cp.z)
        // A mote right at the lens would bloom into a white blob: keep them a little away.
        const dx = x - cp.x
        const dy = y - cp.y
        const dz = z - cp.z
        const d = Math.hypot(dx, dy, dz)
        if (d < MOTE_NEAR) {
          const k = MOTE_NEAR / Math.max(d, 1e-3)
          x = cp.x + dx * k
          y = cp.y + dy * k
          z = cp.z + dz * k
        }
        arr.setXYZ(i, x, y, z)
      }
      arr.needsUpdate = true
    },
    dispose() {
      env.dispose()
      dustGeo.dispose()
      dustMat.dispose()
      dustTex.dispose()
      group.traverse((o) => {
        if (o instanceof THREE.Mesh) {
          o.geometry.dispose()
          ;(o.material as THREE.Material).dispose()
        }
      })
      scene.environment = null
      scene.fog = null
    },
  }
}
