/**
 * The elevated deck in one mesh and one shader: wet asphalt (aggregate grain, polished tyre
 * tracks, puddles that mirror the sky, rain ripples on high quality), glowing light-ribbon
 * edges, worn lane dashes with a glow, expansion joints, boost chevrons and the start grid;
 * the raised sidewalks (wet concrete tiles), the deck's skirts and belly. Street lamps light
 * pools on the road and leave long reflected streaks in the wet surface (the nearest lamps
 * are passed in every frame). Built from the second lap's frames, which close seamlessly.
 */
import * as THREE from 'three'
import type { Track } from '../../sim/track'
import type { KaosCircuit } from '../tracks/index'
import { BARRIER_IN, BARRIER_W, DEPTH, WALK_OUT, WALK_Y } from './deck'

const STEP = 2
export const MAX_LAMPS = 8

const VERT = /* glsl */ `
#include <common>
#include <fog_pars_vertex>
attribute vec4 aRoad;
varying vec4 vRoad;
varying vec3 vW;
varying vec3 vN;
void main() {
  vRoad = aRoad;
  vec4 w = modelMatrix * vec4(position, 1.0);
  vW = w.xyz;
  vN = normalize(mat3(modelMatrix) * normal);
  vec4 mvPosition = viewMatrix * w;
  gl_Position = projectionMatrix * mvPosition;
  #include <fog_vertex>
}
`

const FRAG = /* glsl */ `
#include <common>
#include <fog_pars_fragment>
uniform float uTime;
uniform float uHalfW;
uniform float uLap;
uniform float uRain;
uniform vec3 uA;
uniform vec3 uB;
uniform vec3 uC;
uniform vec4 uBoost[2];
uniform vec4 uLamps[${MAX_LAMPS}];
varying vec4 vRoad;
varying vec3 vW;
varying vec3 vN;

float hash12(vec2 p) { vec3 p3 = fract(vec3(p.xyx) * 0.1031); p3 += dot(p3, p3.yzx + 33.33); return fract((p3.x + p3.y) * p3.z); }
float vnoise(vec2 p) {
  vec2 i = floor(p); vec2 f = fract(p); f = f * f * (3.0 - 2.0 * f);
  return mix(mix(hash12(i), hash12(i + vec2(1, 0)), f.x), mix(hash12(i + vec2(0, 1)), hash12(i + vec2(1, 1)), f.x), f.y);
}
float stripe(float x, float w) { return smoothstep(w, w * 0.35, abs(x)); }
float halo(float x, float w) { return exp(-abs(x) / w); }
bool inBoost(float s) {
  for (int i = 0; i < 2; i++) {
    if ((s >= uBoost[i].x && s < uBoost[i].y) || (s >= uBoost[i].z && s < uBoost[i].w)) return true;
  }
  return false;
}

/** The neon city and night sky seen in the wet surface (r: reflected direction). */
vec3 cityReflection(vec3 r, float rough) {
  float az = atan(r.x, r.z);
  float sharp = mix(1.0, 0.25, rough);
  float streak = pow(vnoise(vec2(az * 26.0, 0.5)), 6.0) * 2.2 * sharp + pow(vnoise(vec2(az * 61.0, 3.0)), 10.0) * 3.0 * sharp;
  vec3 tint = mix(uA, uB, 0.5 + 0.5 * sin(az * 3.0 + 1.0));
  tint = mix(tint, uC, 0.25 * (0.5 + 0.5 * sin(az * 7.0))) * 0.8;
  float low = smoothstep(0.55, 0.0, r.y);
  vec3 sky = mix(vec3(0.035, 0.012, 0.055), vec3(0.006, 0.007, 0.02), smoothstep(0.05, 0.6, r.y));
  return sky + tint * (0.05 + streak) * low;
}

/** Lamp light: a warm pool on the surface plus its stretched reflection in the wet film. */
vec3 lamps(vec3 N, vec3 V, float rough, float diffuse) {
  vec3 R = reflect(-V, N);
  float azR = atan(R.x, R.z);
  vec3 acc = vec3(0.0);
  for (int i = 0; i < NLAMPS; i++) {
    vec4 L = uLamps[i];
    if (L.w <= 0.0) continue;
    vec3 toL = L.xyz - vW;
    float dist = length(toL);
    vec3 ld = toL / dist;
    float pool = exp(-dot(toL.xz, toL.xz) / 46.0) * max(dot(N, ld), 0.0);
    float dh = atan(ld.x, ld.z) - azR;
    dh = mod(dh + PI, 2.0 * PI) - PI;
    float dv = ld.y - R.y;
    // wet film: narrow sideways, long towards the viewer (the classic streak)
    float sh = 0.0004 + rough * 0.004;
    float sv = 0.006 + rough * 0.06;
    float spec = exp(-dh * dh / sh) * exp(-dv * dv / sv) * (1.0 - rough) * (1.0 - rough) * 2.4 / (1.0 + dist * dist * 0.0012);
    acc += vec3(1.0, 0.86, 0.66) * L.w * (pool * diffuse + spec);
  }
  return acc;
}

/** Expanding rain rings in standing water. */
float ripples(vec2 p) {
  vec2 cell = floor(p);
  float acc = 0.0;
  for (int j = 0; j < 4; j++) {
    vec2 c = cell + vec2(float(j % 2), float(j / 2));
    float ph = hash12(c * 1.7);
    float t = fract(uTime * 0.9 + ph);
    vec2 o = c + vec2(hash12(c + 3.1), hash12(c + 7.7));
    float r = length(p - o);
    acc += sin(clamp((r - t * 0.9) * 30.0, -3.14159, 3.14159)) * (1.0 - t) * smoothstep(0.9, 0.0, r);
  }
  return acc;
}

void main() {
  float d = vRoad.x;
  float s = vRoad.y;
  float part = vRoad.z;
  float k = vRoad.w;
  vec3 V = normalize(cameraPosition - vW);
  vec3 N = normalize(vN);
  vec3 col;
  if (part < 0.5) {
    float ad = abs(d);
    float e = uHalfW - ad;
    bool left = d > 0.0;
    vec3 c1 = left ? uA : uB;
    vec3 c2 = left ? uB : uA;
    float n1 = vnoise(vW.xz * 0.09);
    float n2 = vnoise(vW.xz * 0.43 + 7.0);
    float n3 = vnoise(vW.xz * 2.7);
    float n4 = vnoise(vW.xz * 11.0);
    // puddles with crisp edges, polished tyre tracks in every lane
    float puddle = smoothstep(0.56, 0.63, n1 * 0.62 + n2 * 0.38);
    float lane = uHalfW / 3.0;
    float lc = min(abs(ad - lane * 2.0), ad);
    float tracks = smoothstep(0.5, 0.15, abs(lc - 0.85));
    float wet = clamp(puddle + tracks * 0.35 + 0.2, 0.0, 1.0);
    float rough = mix(0.55, 0.03, puddle) * (1.0 - tracks * 0.35);
    // asphalt: aggregate grain, darker when wet, the odd repair patch
    vec2 pc = floor(vec2(d / 3.0, s / 7.0));
    float repair = step(0.9, hash12(pc + 0.5)) * step(abs(fract(d / 3.0) - 0.5), 0.42) * step(abs(fract(s / 7.0) - 0.5), 0.4);
    col = vec3(0.026, 0.027, 0.034) * (0.55 + 0.55 * n4 + 0.35 * n3) * (1.0 - 0.45 * wet) * (1.0 - 0.3 * repair);
    // bump: grain tilts the normal where the surface is not under water
    vec2 g = vec2(vnoise(vW.xz * 6.0 + 1.3), vnoise(vW.xz * 6.0 - 4.1)) - 0.5;
    if (uRain > 0.5) g += puddle * ripples(vW.xz * 1.6) * 0.025;
    vec3 Nb = normalize(N + vec3(g.x, 0.0, g.y) * (rough * 0.18 + puddle * 0.02));
    // light ribbons along both edges, their glow spilling onto the wet deck
    float r1 = stripe(e - 0.35, 0.2);
    float r2 = stripe(e - 0.95, 0.09);
    float r3 = stripe(e - 1.45, 0.06);
    col += c1 * (r1 * 3.0 + halo(e - 0.35, 0.9) * (0.14 + 0.22 * wet));
    col += c2 * (r2 * 2.4 + r3 * 1.8 + halo(e - 0.95, 0.6) * 0.08);
    col = mix(col, vec3(0.012, 0.012, 0.02), smoothstep(-0.02, -0.06, e));
    // worn lane dashes with a soft glow
    float dash = step(fract(s / 14.0), 0.45);
    float worn = smoothstep(0.25, 0.55, n3 * 0.7 + n4 * 0.3);
    float lanes = stripe(ad - lane, 0.1) * dash;
    col = mix(col, vec3(0.62, 0.8, 0.95) * 1.4, lanes * worn);
    col += vec3(0.4, 0.7, 1.0) * halo(ad - lane, 0.3) * dash * 0.06;
    // expansion joints: steel strips across the deck every 48 m
    float js = abs(fract(s / 48.0 + 0.5) - 0.5) * 48.0;
    float joint = step(js, 0.18) * step(e, uHalfW + 1.0) * step(0.0, e + 0.4);
    col = mix(col, vec3(0.08, 0.085, 0.1) * (0.7 + 0.6 * step(0.5, fract(d * 2.0))), joint);
    rough = mix(rough, 0.2, joint);
    // boost chevrons, flowing forward
    if (inBoost(s) && ad < uHalfW * 0.4) {
      float chev = fract((s + ad * 0.9) / 4.0 - uTime * 1.2);
      float on = smoothstep(0.0, 0.03, chev) * smoothstep(0.13, 0.1, chev);
      float edgeFade = smoothstep(uHalfW * 0.4, uHalfW * 0.3, ad);
      col += uC * (on * 2.2 + 0.03) * edgeFade;
    }
    // start / finish grid: checker band and a bright line
    float sl = min(s, uLap - s);
    if (sl < 3.0) {
      float ch = mod(floor(d / 1.1) + floor(s / 1.1), 2.0);
      col = mix(col, vec3(0.75) * ch + vec3(0.02), smoothstep(3.0, 2.6, sl) * 0.85);
    }
    col += vec3(1.0, 0.35, 0.95) * stripe(sl - 3.4, 0.18) * 4.0;
    // wet reflections: sky and city, then the street lamps
    float fres = 0.04 + 0.96 * pow(1.0 - clamp(dot(V, Nb), 0.0, 1.0), 5.0);
    float spec = mix(0.2, 1.0, wet) * (0.25 + 1.2 * fres);
    col += cityReflection(reflect(-V, Nb), rough) * spec;
    col += lamps(Nb, V, rough, 0.16 * (1.0 - 0.5 * wet)) * mix(0.5, 1.0, wet);
  } else if (part < 1.5) {
    // skirts: dark concrete panels, a neon band under the deck edge and running lights
    vec3 c = d > 0.0 ? uA : uB;
    float panel = step(0.985, fract(s / 6.0));
    col = vec3(0.022, 0.022, 0.034) * (1.0 - 0.5 * panel) + c * stripe(k - 0.3, 0.09) * 3.0;
    float run = step(0.82, fract(s / 6.0 - uTime * 2.0)) * stripe(k - 0.65, 0.12);
    col += vec3(1.0, 0.75, 0.3) * run * 2.5;
  } else if (part < 2.5) {
    // belly: dark girders with a glowing spine
    float girder = step(0.9, fract(s / 4.0)) * 0.6 + step(0.95, fract(d / 3.0)) * 0.4;
    col = vec3(0.012, 0.011, 0.03) * (1.0 + girder) + uB * stripe(d, 0.5) * 2.5 + uA * halo(d, 3.0) * 0.12;
  } else {
    // sidewalk: wet concrete tiles, the curb edge, lamp pools and parapet glow
    vec2 t = vec2(abs(d) - uHalfW, s) / 1.2;
    vec2 tf = abs(fract(t) - 0.5);
    float grout = smoothstep(0.47, 0.49, max(tf.x, tf.y));
    float n = vnoise(vW.xz * 3.0) * 0.6 + vnoise(vW.xz * 0.5) * 0.4;
    float tileTone = 0.8 + 0.4 * hash12(floor(t));
    col = vec3(0.05, 0.05, 0.062) * tileTone * (0.7 + 0.5 * n) * (1.0 - 0.6 * grout);
    float curb = 1.0 - smoothstep(0.0, 0.12, abs(d) - uHalfW - ${(BARRIER_IN + BARRIER_W).toFixed(2)});
    col += vec3(0.05) * curb;
    vec3 c = d > 0.0 ? uA : uB;
    float outer = abs(d) - uHalfW - ${(WALK_OUT - 0.32).toFixed(2)};
    col += c * halo(outer, 0.5) * 0.12;
    float wetW = 0.4 + 0.4 * smoothstep(0.5, 0.7, n);
    float fres = 0.04 + 0.96 * pow(1.0 - clamp(dot(V, N), 0.0, 1.0), 5.0);
    col += cityReflection(reflect(-V, N), 0.6) * wetW * (0.2 + fres);
    col += lamps(N, V, 0.5, 0.35) * (0.6 + 0.4 * wetW);
  }
  gl_FragColor = vec4(col, 1.0);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
  #include <fog_fragment>
}
`

export interface RoadView {
  readonly mesh: THREE.Mesh
  readonly material: THREE.ShaderMaterial
  /** Feeds the nearest lamp heads (world positions, intensity in w) to the shader. */
  setLamps(lamps: readonly THREE.Vector4[]): void
}

const col = (hex: number): THREE.Color => new THREE.Color(hex)

export function buildRoad(track: Track, c: KaosCircuit, rain: boolean): RoadView {
  const L = c.lapLen
  const n = Math.ceil(L / STEP)
  const hw = c.spec.width / 2
  const e = hw + BARRIER_IN + BARRIER_W
  const o = hw + WALK_OUT
  // profile pieces (d0, y0) → (d1, y1) and their part: 0 road, 1 skirt, 2 belly, 3 sidewalk
  const prof: readonly (readonly [number, number, number, number, number])[] = [
    [o, -DEPTH, o, WALK_Y, 1],
    [o, WALK_Y, e, WALK_Y, 3],
    [e, WALK_Y, e, 0, 3],
    [e, 0, -e, 0, 0],
    [-e, 0, -e, WALK_Y, 3],
    [-e, WALK_Y, -o, WALK_Y, 3],
    [-o, WALK_Y, -o, -DEPTH, 1],
    [-o, -DEPTH, o, -DEPTH, 2],
  ]
  const pos: number[] = []
  const nor: number[] = []
  const road: number[] = []
  const idx: number[] = []
  let base = 0
  for (const [d0, y0, d1, y1, part] of prof) {
    // the face normal in the frame: up for flat pieces, sideways for vertical ones
    const vertical = Math.abs(d1 - d0) < 1e-6
    const sideN = vertical ? Math.sign(part === 1 ? d0 : -d0) : 0
    const upN = vertical ? 0 : part === 2 ? -1 : 1
    for (let i = 0; i <= n; i++) {
      const s = L + Math.min(L, i * STEP)
      const f = track.frameAt(s)
      const v = Math.min(L, i * STEP)
      for (const [dd, yy, kk] of [[d0, y0, 0], [d1, y1, 1]] as const) {
        pos.push(f.pos.x + f.left.x * dd + f.up.x * yy, f.pos.y + f.left.y * dd + f.up.y * yy, f.pos.z + f.left.z * dd + f.up.z * yy)
        nor.push(f.left.x * sideN + f.up.x * upN, f.left.y * sideN + f.up.y * upN, f.left.z * sideN + f.up.z * upN)
        road.push(part === 1 ? d0 : dd, v, part, part === 1 ? (yy + DEPTH) / (WALK_Y + DEPTH) : kk)
      }
      if (i > 0) {
        const a = base + (i - 1) * 2
        idx.push(a, a + 2, a + 1, a + 1, a + 2, a + 3)
      }
    }
    base += (n + 1) * 2
  }
  const geo = new THREE.BufferGeometry()
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3))
  geo.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3))
  geo.setAttribute('aRoad', new THREE.Float32BufferAttribute(road, 4))
  geo.setIndex(idx)
  geo.computeBoundingSphere()
  const boosts = (c.spec.boosts ?? []).map((u) => [u * L, u * L + 30])
  const b = [...boosts, [-1, -1], [-1, -1], [-1, -1], [-1, -1]].slice(0, 4)
  const lampU = Array.from({ length: MAX_LAMPS }, () => new THREE.Vector4(0, 0, 0, 0))
  const material = new THREE.ShaderMaterial({
    uniforms: {
      uTime: { value: 0 },
      uHalfW: { value: hw },
      uLap: { value: L },
      uRain: { value: rain ? 1 : 0 },
      uA: { value: col(c.palette.a) },
      uB: { value: col(c.palette.b) },
      uC: { value: col(c.palette.c) },
      uBoost: { value: [new THREE.Vector4(b[0][0], b[0][1], b[1][0], b[1][1]), new THREE.Vector4(b[2][0], b[2][1], b[3][0], b[3][1])] },
      uLamps: { value: lampU },
      ...THREE.UniformsLib.fog,
    },
    vertexShader: VERT,
    fragmentShader: FRAG,
    fog: true,
    side: THREE.DoubleSide,
    // low quality (no rain) lights the road with the four nearest lamps only
    defines: { NLAMPS: rain ? MAX_LAMPS : 4 },
  })
  const mesh = new THREE.Mesh(geo, material)
  mesh.frustumCulled = false
  return {
    mesh, material,
    setLamps(lamps) {
      for (let i = 0; i < MAX_LAMPS; i++) {
        if (i < lamps.length) lampU[i].copy(lamps[i])
        else lampU[i].set(0, 0, 0, 0)
      }
    },
  }
}
