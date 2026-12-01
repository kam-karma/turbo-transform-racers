/**
 * A car-commercial studio for reflections: a dark room with a big overhead softbox, two tall
 * strip lights on the flanks, a warm kicker and a cool rim panel behind. Rendered once into a
 * PMREM environment map, it gives clear-coated paint long, clean highlight bands instead of the
 * blotchy smears a generic room produces.
 */
import * as THREE from 'three'

function panel(w: number, h: number, color: number, intensity: number): THREE.Mesh {
  const m = new THREE.MeshBasicMaterial({ color: new THREE.Color(color).multiplyScalar(intensity), side: THREE.DoubleSide })
  return new THREE.Mesh(new THREE.PlaneGeometry(w, h), m)
}

/** The studio scene (dispose it after PMREM). */
export function studioScene(): THREE.Scene {
  const s = new THREE.Scene()
  const room = new THREE.Mesh(
    new THREE.BoxGeometry(30, 14, 30),
    new THREE.MeshBasicMaterial({ color: 0x232533, side: THREE.BackSide }),
  )
  room.position.y = 5
  s.add(room)
  // A soft, lighter ceiling: windows and roofs reflect a gentle sky gradient, not a black void.
  const ceiling = panel(30, 30, 0x6a7088, 1)
  ceiling.rotation.x = Math.PI / 2
  ceiling.position.y = 11.9
  s.add(ceiling)
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(30, 30), new THREE.MeshBasicMaterial({ color: 0x3a3646 }))
  floor.rotation.x = -Math.PI / 2
  floor.position.y = -1.9
  s.add(floor)
  // Overhead softbox: the long highlight along the roof and hood.
  const top = panel(16, 11, 0xffffff, 3.2)
  top.rotation.x = Math.PI / 2
  top.position.set(0, 11.5, 0)
  s.add(top)
  // Tall strips left and right: crisp vertical bands down the flanks.
  for (const sx of [-1, 1]) {
    const strip = panel(1.4, 8, 0xf4f6ff, 3.2)
    strip.rotation.y = sx * Math.PI / 2
    strip.position.set(sx * 14.5, 4, -2)
    s.add(strip)
    const strip2 = panel(1, 6, 0xffffff, 2.2)
    strip2.rotation.y = sx * Math.PI / 2
    strip2.position.set(sx * 14.5, 3.5, 6)
    s.add(strip2)
  }
  // Horizon strips all round and two ceiling strips: the long crisp reflection lines that glass
  // and clear coat pick up in a car studio.
  for (let i = 0; i < 4; i++) {
    const band = panel(22, 0.7, 0xffffff, 2.6)
    const a = (i * Math.PI) / 2
    band.position.set(Math.sin(a) * 14.8, 2.6, Math.cos(a) * 14.8)
    band.lookAt(0, 2.6, 0)
    s.add(band)
  }
  for (const z of [-3.5, 3.5]) {
    const strip = panel(24, 0.6, 0xffffff, 4)
    strip.rotation.x = Math.PI / 2
    strip.position.set(0, 11.85, z)
    s.add(strip)
  }
  // Warm kicker front-right and cool rim behind.
  const warm = panel(6, 4, 0xffd9a8, 2.4)
  warm.position.set(8, 4, 14.5)
  warm.lookAt(0, 0, 0)
  s.add(warm)
  const cool = panel(10, 3.5, 0xa8c8ff, 2.6)
  cool.position.set(-2, 5, -14.5)
  cool.lookAt(0, 1, 0)
  s.add(cool)
  return s
}

/** PMREM studio environment for `renderer`. */
export function studioEnvironment(renderer: THREE.WebGLRenderer): THREE.Texture {
  const pm = new THREE.PMREMGenerator(renderer)
  const scene = studioScene()
  const env = pm.fromScene(scene, 0.05).texture
  pm.dispose()
  scene.traverse((o) => {
    const m = o as THREE.Mesh
    if (!m.isMesh) return
    m.geometry.dispose()
    ;(m.material as THREE.Material).dispose()
  })
  return env
}
