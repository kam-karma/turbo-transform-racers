/**
 * Everything far away and overhead: the night sky dome (deep blue to a magenta horizon glow
 * with stars), two rings of skyline silhouettes, the wet city floor with glowing street grid
 * and traffic, laser beams sweeping the sky from tower tops, and rain around the camera.
 */
import * as THREE from 'three'
import type { KaosCircuit } from '../tracks/index'
import type { Tower } from './city'
import { FOG_FADE } from './materials'
import { skylineTexture } from './textures'

const SKY_VERT = /* glsl */ `
varying vec3 vDir;
void main() {
  vDir = normalize(position);
  vec4 p = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  gl_Position = p.xyww;
}
`

const SKY_FRAG = /* glsl */ `
uniform float uTime;
uniform vec3 uA;
uniform vec3 uB;
varying vec3 vDir;
float h2(vec2 p) { vec3 p3 = fract(vec3(p.xyx) * 0.1031); p3 += dot(p3, p3.yzx + 33.33); return fract((p3.x + p3.y) * p3.z); }
float vn(vec2 p) {
  vec2 i = floor(p); vec2 f = fract(p); f = f * f * (3.0 - 2.0 * f);
  return mix(mix(h2(i), h2(i + vec2(1, 0)), f.x), mix(h2(i + vec2(0, 1)), h2(i + vec2(1, 1)), f.x), f.y);
}
float fbm(vec2 p) {
  float a = 0.5, s = 0.0;
  for (int i = 0; i < 5; i++) { s += a * vn(p); p = p * 2.03 + 17.1; a *= 0.5; }
  return s;
}
void main() {
  vec3 d = normalize(vDir);
  float y = d.y;
  vec3 zen = vec3(0.003, 0.004, 0.022);
  vec3 mid = vec3(0.02, 0.014, 0.07);
  vec3 hor = vec3(0.2, 0.045, 0.22);
  vec3 col = mix(mid, zen, smoothstep(0.1, 0.8, y));
  col = mix(hor, col, smoothstep(-0.02, 0.26, y));
  // coloured light pollution wraps round the horizon
  float az = atan(d.x, d.z);
  col += uA * 0.07 * smoothstep(0.3, 0.0, y) * (0.5 + 0.5 * sin(az * 2.0 + 0.7));
  col += uB * 0.09 * smoothstep(0.24, 0.0, y) * (0.5 + 0.5 * sin(az * 3.0 - 1.3));
  // a low cloud deck lit from below by the city, drifting
  vec2 cp = d.xz / max(y + 0.12, 0.05) * 1.3 + vec2(uTime * 0.01, uTime * 0.004);
  float cl = smoothstep(0.42, 0.85, fbm(cp));
  float lowk = smoothstep(0.75, 0.05, y) * smoothstep(-0.05, 0.06, y);
  vec3 lit = mix(vec3(0.32, 0.08, 0.3), vec3(0.08, 0.1, 0.3), smoothstep(0.0, 0.5, y)) + mix(uA, uB, 0.5 + 0.5 * sin(az * 2.0)) * 0.08;
  col = mix(col, lit * (0.35 + 0.65 * fbm(cp * 2.7 + 5.0)), cl * lowk * 0.8);
  // stars where the sky is clear
  vec2 g = vec2(az * 90.0, y * 140.0);
  float st = step(0.996, h2(floor(g))) * smoothstep(0.08, 0.35, y) * (1.0 - cl * lowk);
  col += vec3(0.9, 0.95, 1.0) * st * (0.6 + 0.4 * sin(uTime * 3.0 + h2(floor(g) * 1.3) * 30.0));
  gl_FragColor = vec4(col, 1.0);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}
`

const GROUND_VERT = /* glsl */ `
#include <common>
#include <fog_pars_vertex>
varying vec3 vW;
void main() {
  vec4 w = modelMatrix * vec4(position, 1.0);
  vW = w.xyz;
  vec4 mvPosition = viewMatrix * w;
  gl_Position = projectionMatrix * mvPosition;
  #include <fog_vertex>
}
`

const GROUND_FRAG = /* glsl */ `
#include <common>
#include <fog_pars_fragment>
uniform float uTime;
uniform vec3 uA;
uniform vec3 uB;
varying vec3 vW;
float h1(float n) { return fract(sin(n * 127.1) * 43758.5453); }
float h2(vec2 p) { vec3 p3 = fract(vec3(p.xyx) * 0.1031); p3 += dot(p3, p3.yzx + 33.33); return fract((p3.x + p3.y) * p3.z); }
/** Traffic in one street: white headlights one way, red tail lights the other. */
vec3 traffic(float along, float across, float seed) {
  float lane = across > 0.0 ? 1.0 : -1.0;
  float sp = 9.0 + h1(seed) * 8.0;
  float p = along / 7.0 + lane * uTime * sp / 7.0 + seed * 13.0;
  float id = floor(p);
  // a pair of small lamps per car: 0.4 m long, 0.3 m wide, 1.3 m apart
  float car = step(0.55, h1(id + seed * 3.0)) * smoothstep(0.05, 0.02, abs(fract(p) - 0.5));
  float pair = abs(abs(across) - 2.0);
  float inLane = smoothstep(0.2, 0.1, abs(pair - 0.65));
  vec3 c = lane > 0.0 ? vec3(1.0, 0.85, 0.65) : vec3(1.0, 0.08, 0.06);
  return c * car * inLane * 2.4;
}
void main() {
  vec2 p = vW.xz;
  const float BLOCK = 64.0;
  const float ST = 7.0;
  vec2 cell = floor(p / BLOCK);
  vec2 f = p - (cell + 0.5) * BLOCK;
  vec2 af = abs(f);
  // street half width ST from each block edge
  float sx = step(BLOCK * 0.5 - ST, af.x);
  float sz = step(BLOCK * 0.5 - ST, af.y);
  float street = max(sx, sz);
  vec3 col = vec3(0.012, 0.012, 0.02);
  // pavements round the blocks, wet asphalt streets with lane lines and traffic
  float walk = step(BLOCK * 0.5 - ST - 3.0, max(af.x, af.y)) * (1.0 - street);
  col += vec3(0.02, 0.02, 0.028) * walk;
  if (street > 0.5) {
    bool alongZ = sx > 0.5 && (sz < 0.5 || af.x > af.y);
    float across = alongZ ? (af.x - BLOCK * 0.5) * sign(f.x) : (af.y - BLOCK * 0.5) * sign(f.y);
    float along = alongZ ? p.y : p.x;
    float seed = alongZ ? cell.x * 1.3 : cell.y * 2.7 + 5.0;
    col = vec3(0.008, 0.008, 0.014);
    col += vec3(0.25, 0.2, 0.1) * step(abs(across), 0.08) * step(0.5, fract(along / 6.0));
    col += traffic(along, across, seed);
  }
  // street lamps pooling orange light along the kerbs, neon spill from the shop fronts
  float kerb = abs(max(af.x, af.y) - (BLOCK * 0.5 - ST));
  float lampPool = exp(-kerb * kerb / 6.0) * (0.5 + 0.5 * step(0.5, fract((p.x + p.y) / 22.0)));
  col += vec3(1.0, 0.55, 0.25) * lampPool * 0.05;
  col += mix(uA, uB, h2(cell)) * exp(-abs(max(af.x, af.y) - (BLOCK * 0.5 - ST - 3.0)) / 2.0) * 0.06 * (1.0 - street);
  // haze glow over the whole floor
  col += mix(uA, uB, 0.5 + 0.5 * sin(p.x * 0.01 + p.y * 0.013)) * 0.01;
  gl_FragColor = vec4(col, 1.0);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
  #include <fog_fragment>
}
`

const BEAM_VERT = /* glsl */ `
#include <common>
#include <fog_pars_vertex>
varying float vT;
flat varying vec3 vCol;
void main() {
  vT = position.z;
  vCol = instanceColor;
  vec4 w = modelMatrix * instanceMatrix * vec4(position, 1.0);
  vec4 mvPosition = viewMatrix * w;
  gl_Position = projectionMatrix * mvPosition;
  #include <fog_vertex>
}
`

const BEAM_FRAG = /* glsl */ `
#include <common>
#include <fog_pars_fragment>
varying float vT;
flat varying vec3 vCol;
void main() {
  float a = (1.0 - vT) * smoothstep(0.0, 0.02, vT);
  gl_FragColor = vec4(vCol * 3.0 * a, 0.0);
  ${FOG_FADE.replace('vFogDepth * vFogDepth', 'vFogDepth * vFogDepth * 0.15')}
}
`

export interface Backdrop {
  readonly group: THREE.Group
  update(t: number, camera: THREE.Camera, dt: number): void
}

interface Beam { readonly x: number; readonly y: number; readonly z: number; readonly phase: number; readonly speed: number }

export function buildBackdrop(c: KaosCircuit, center: { x: number; z: number }, groundY: number, towers: readonly Tower[], particles: number): Backdrop {
  const group = new THREE.Group()
  const uA = new THREE.Color(c.palette.a)
  const uB = new THREE.Color(c.palette.b)

  const skyMat = new THREE.ShaderMaterial({
    uniforms: { uTime: { value: 0 }, uA: { value: uA }, uB: { value: uB } },
    vertexShader: SKY_VERT, fragmentShader: SKY_FRAG, side: THREE.BackSide, depthWrite: false,
  })
  const sky = new THREE.Mesh(new THREE.SphereGeometry(3000, 32, 16), skyMat)
  sky.renderOrder = -10
  sky.frustumCulled = false
  group.add(sky)

  for (const [r, h, k, off] of [[2300, 520, 5, 0], [1700, 380, 4, 0.37]] as const) {
    const tex = skylineTexture().clone()
    tex.repeat.set(k, 1)
    tex.offset.set(off, 0)
    tex.needsUpdate = true
    const ring = new THREE.Mesh(new THREE.CylinderGeometry(r, r, h, 64, 1, true), new THREE.MeshBasicMaterial({
      map: tex, transparent: true, side: THREE.BackSide, depthWrite: false, fog: false, color: new THREE.Color(r > 2000 ? 0.55 : 0.85, r > 2000 ? 0.55 : 0.85, r > 2000 ? 0.7 : 0.95),
    }))
    ring.position.set(center.x, groundY + h / 2 - 20, center.z)
    ring.renderOrder = -9
    group.add(ring)
  }

  const groundMat = new THREE.ShaderMaterial({
    uniforms: { uTime: { value: 0 }, uA: { value: uA }, uB: { value: uB }, ...THREE.UniformsLib.fog },
    vertexShader: GROUND_VERT, fragmentShader: GROUND_FRAG, fog: true,
  })
  const ground = new THREE.Mesh(new THREE.PlaneGeometry(6000, 6000), groundMat)
  ground.rotation.x = -Math.PI / 2
  ground.position.set(center.x, groundY, center.z)
  group.add(ground)

  // laser beams from the tallest towers
  const tall = [...towers].sort((a, b) => b.h - a.h).slice(0, 12)
  const beams: Beam[] = tall.map((t, i) => ({ x: t.x, y: groundY + t.h, z: t.z, phase: i * 1.7, speed: 0.12 + (i % 4) * 0.05 }))
  const beamGeo = new THREE.BoxGeometry(1.2, 1.2, 1)
  beamGeo.translate(0, 0, 0.5)
  const beamMat = new THREE.ShaderMaterial({
    uniforms: { ...THREE.UniformsLib.fog }, vertexShader: BEAM_VERT, fragmentShader: BEAM_FRAG, fog: true,
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
  })
  const beamMesh = new THREE.InstancedMesh(beamGeo, beamMat, Math.max(1, beams.length))
  const pal = [c.palette.a, c.palette.b, c.palette.c, 0xffffff]
  beams.forEach((_, i) => beamMesh.setColorAt(i, new THREE.Color(pal[i % pal.length])))
  beamMesh.count = beams.length
  beamMesh.frustumCulled = false
  group.add(beamMesh)

  // rain: short streaks in a box that follows the camera
  const drops = Math.round(2600 * particles)
  const rainPos = new Float32Array(drops * 6)
  const seeds = new Float32Array(drops * 3)
  for (let i = 0; i < drops; i++) {
    seeds[i * 3] = Math.random()
    seeds[i * 3 + 1] = Math.random()
    seeds[i * 3 + 2] = Math.random()
  }
  const rainGeo = new THREE.BufferGeometry()
  const rainAttr = new THREE.BufferAttribute(rainPos, 3).setUsage(THREE.DynamicDrawUsage)
  rainGeo.setAttribute('position', rainAttr)
  const rain = new THREE.LineSegments(rainGeo, new THREE.LineBasicMaterial({ color: new THREE.Color(0.5, 0.62, 1.0), transparent: true, opacity: 0.16, depthWrite: false, blending: THREE.AdditiveBlending, fog: false }))
  rain.frustumCulled = false
  group.add(rain)

  const m = new THREE.Matrix4()
  const q = new THREE.Quaternion()
  const e = new THREE.Euler()
  const one = new THREE.Vector3()
  const p = new THREE.Vector3()
  const R = 46
  const wrap = (v: number, c: number, r: number): number => c + ((((v - c) % (2 * r)) + 3 * r) % (2 * r)) - r
  return {
    group,
    update(t, camera, dt) {
      skyMat.uniforms.uTime.value = t
      groundMat.uniforms.uTime.value = t
      sky.position.copy(camera.position)
      beams.forEach((b, i) => {
        e.set(-(0.45 + 0.35 * Math.sin(t * 0.3 + b.phase)), t * b.speed + b.phase, 0, 'YXZ')
        q.setFromEuler(e)
        m.compose(p.set(b.x, b.y, b.z), q, one.set(1, 1, 1600))
        beamMesh.setMatrixAt(i, m)
      })
      beamMesh.instanceMatrix.needsUpdate = true
      const cp = camera.position
      const fall = 46 * Math.min(dt, 0.1)
      for (let i = 0; i < drops; i++) {
        seeds[i * 3 + 1] = (seeds[i * 3 + 1] - fall / (2 * R) + 1) % 1
        // world-anchored drops, wrapped into a box round the camera
        const x = wrap(seeds[i * 3] * 2 * R, cp.x, R)
        const y = wrap(seeds[i * 3 + 1] * 1.2 * R, cp.y, 0.6 * R)
        const z = wrap(seeds[i * 3 + 2] * 2 * R, cp.z, R)
        rainPos.set([x, y, z, x + 0.06, y + 1.9, z + 0.04], i * 6)
      }
      rainAttr.needsUpdate = true
    },
  }
}
