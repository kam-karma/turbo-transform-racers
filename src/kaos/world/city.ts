/**
 * The city: buildings assembled from stacked blocks (shop-front podium, shaft, setback tier,
 * mechanical crown) in one instanced draw. The facade shader draws three architectural
 * styles from world position, so any block size reads at the right scale:
 *   0 glass curtain wall: mullion grid, dark spandrels, sky reflections;
 *   1 residential panels: punched windows with sills and blinds, stained concrete;
 *   2 cyber cladding: ribbon windows, ribbed metal, neon fins and LED bands.
 * Windows are interior-mapped (each lit room has depth, walls, ceiling and furniture), and
 * shop fronts glow at street level. Placement keeps every footprint clear of the roads, the
 * landmark and the other buildings. Facade and roof props live in cityProps.ts.
 */
import * as THREE from 'three'
import type { KaosCircuit } from '../tracks/index'
import { rand, type RoadField } from './layout'

export interface Tower {
  readonly x: number
  readonly z: number
  /** Footprint (the podium's when there is one). */
  readonly w: number
  readonly d: number
  readonly h: number
  readonly color: THREE.Color
  /** Distance to the nearest road. */
  readonly clear: number
  /** Facade style 0..2 and a random seed for the shader and the props. */
  readonly style: number
  readonly seed: number
  /** Massing: podium height, shaft inset from the footprint, shaft top / setback start, crown. */
  readonly podium: number
  readonly inset: number
  readonly split: number
  /** Setback scale of the top tier (1 = none) and the crown height (0 = none). */
  readonly setback: number
  readonly crown: number
}

/** One box of a building: centre x/z, base y (world), size, kind (0 shaft, 1 podium, 2 crown). */
export interface Block {
  readonly x: number
  readonly z: number
  readonly y: number
  readonly w: number
  readonly d: number
  readonly h: number
  readonly kind: number
  readonly t: Tower
}

const VERT = /* glsl */ `
#include <common>
#include <fog_pars_vertex>
attribute vec4 aInfo;
varying vec3 vObj;
varying vec3 vScale;
varying vec3 vN;
varying vec3 vW;
flat varying vec3 vCol;
flat varying vec4 vInfo;
void main() {
  vObj = position;
  vScale = vec3(length(instanceMatrix[0].xyz), length(instanceMatrix[1].xyz), length(instanceMatrix[2].xyz));
  vN = normal;
  vCol = instanceColor;
  vInfo = aInfo;
  vec4 w = modelMatrix * instanceMatrix * vec4(position, 1.0);
  vW = w.xyz;
  vec4 mvPosition = viewMatrix * w;
  gl_Position = projectionMatrix * mvPosition;
  #include <fog_vertex>
}
`

const FRAG = /* glsl */ `
#include <common>
#include <fog_pars_fragment>
uniform float uTime;
uniform float uGround;
uniform vec3 uA;
uniform vec3 uB;
varying vec3 vObj;
varying vec3 vScale;
varying vec3 vN;
varying vec3 vW;
flat varying vec3 vCol;
flat varying vec4 vInfo;

float h1(float n) { return fract(sin(n * 127.1) * 43758.5453); }
float h2(vec2 p) { vec3 p3 = fract(vec3(p.xyx) * 0.1031); p3 += dot(p3, p3.yzx + 33.33); return fract((p3.x + p3.y) * p3.z); }
float vnoise(vec2 p) {
  vec2 i = floor(p); vec2 f = fract(p); f = f * f * (3.0 - 2.0 * f);
  return mix(mix(h2(i), h2(i + vec2(1, 0)), f.x), mix(h2(i + vec2(0, 1)), h2(i + vec2(1, 1)), f.x), f.y);
}
float box2(vec2 f, vec2 a, vec2 b) { return step(a.x, f.x) * step(f.x, b.x) * step(a.y, f.y) * step(f.y, b.y); }

/** Night sky and city glow seen in glass (r: reflected direction). */
vec3 skyRefl(vec3 r, float seed) {
  float y = r.y;
  vec3 c = mix(vec3(0.05, 0.02, 0.09), vec3(0.008, 0.01, 0.03), smoothstep(0.0, 0.6, y));
  float az = atan(r.x, r.z);
  c += mix(uA, uB, 0.5 + 0.5 * sin(az * 3.0 + seed)) * 0.09 * smoothstep(0.35, -0.1, y);
  float tw = pow(vnoise(vec2(az * 30.0 + seed, 0.5)), 8.0) * smoothstep(0.3, -0.05, y);
  return c + mix(uA, uB, h1(floor(az * 30.0))) * tw * 0.9;
}

/**
 * A room behind a window: f is the point on the opening (0..1), rd the view ray in room space
 * (x across, y up, z into the building, already divided by the opening size).
 */
vec3 room(vec2 id, vec2 litId, vec2 f, vec3 rd, float seed, float litP, out float lit) {
  float r0 = h2(litId + seed * 7.3);
  float r1 = h2(id * 1.37 + seed);
  float r2 = h2(id * 2.11 - seed);
  lit = step(r0, litP);
  #ifdef LOW
  // low quality: a flat lit pane instead of the ray-marched room
  vec3 lcl = r1 < 0.45 ? vec3(1.0, 0.72, 0.42) : r1 < 0.75 ? vec3(0.78, 0.88, 1.0) : mix(uA, uB, r2);
  return lcl * lit * (0.5 + 0.9 * r2) * (0.75 + 0.25 * f.y) + vec3(0.012, 0.012, 0.025);
  #endif
  float depth = 0.8 + r1 * 0.9;
  vec3 p = vec3(f, 0.0);
  vec3 bound = vec3(step(0.0, rd.x), step(0.0, rd.y), depth);
  vec3 tt = (bound - p) / rd;
  tt.z = depth / max(rd.z, 1e-3);
  float t = min(min(tt.x, tt.y), tt.z);
  vec3 q = p + rd * t;
  vec3 c;
  // wall colour (each room its own paint), floor darker, ceiling lit by the room light
  vec3 paint = mix(vec3(0.62, 0.55, 0.48), vec3(0.45, 0.5, 0.6), r2);
  if (t == tt.z) {
    c = paint;
    // furniture / people silhouettes on the back wall
    float furn = box2(q.xy, vec2(0.15 + r1 * 0.3, 0.0), vec2(0.45 + r1 * 0.35, 0.3 + r2 * 0.15));
    float shelf = box2(q.xy, vec2(0.6, 0.0), vec2(0.88, 0.75)) * step(0.55, r2);
    c *= 1.0 - 0.75 * max(furn, shelf);
    // a picture or a screen glow
    float pic = box2(q.xy, vec2(0.25, 0.5), vec2(0.55, 0.72)) * step(0.5, r1);
    c = mix(c, mix(uA, uB, r0) * 1.6, pic * 0.8);
  } else if (t == tt.y) {
    c = rd.y > 0.0 ? vec3(0.9, 0.88, 0.85) * (1.2 - 0.6 * length(q.xz - vec2(0.5, depth * 0.5))) : paint * vec3(0.35, 0.3, 0.28);
  } else {
    c = paint * 0.78;
  }
  c *= mix(1.0, 0.45, q.z / depth);
  // the light: warm, cool, neon or TV blue
  vec3 lc = r1 < 0.45 ? vec3(1.0, 0.72, 0.42) : r1 < 0.75 ? vec3(0.78, 0.88, 1.0) : r1 < 0.9 ? mix(uA, uB, r2) : vec3(0.35, 0.55, 1.0) * (0.75 + 0.25 * sin(uTime * 9.0 + r0 * 50.0));
  float k = lit * (0.9 + 1.4 * r2);
  // unlit rooms keep a faint bounce from the street
  return c * (lc * k + vec3(0.012, 0.012, 0.025));
}

void main() {
  float kind = vInfo.x;
  float style = vInfo.y;
  float seed = vInfo.z;
  vec3 V = normalize(vW - cameraPosition);
  float yW = vW.y - uGround;
  vec3 col;
  if (vN.y > 0.5) {
    // roof: gravel and membrane patches, a lit parapet edge, the odd skylight
    vec2 q = abs(vObj.xz) * 2.0;
    float edge = max(smoothstep(0.93, 0.985, q.x), smoothstep(0.93, 0.985, q.y));
    float g = vnoise(vW.xz * 1.7) * 0.5 + vnoise(vW.xz * 0.23) * 0.5;
    col = vec3(0.028, 0.028, 0.038) * (0.6 + 0.8 * g);
    vec2 tile = floor(vW.xz / 5.0);
    vec2 tf = fract(vW.xz / 5.0);
    float sky = box2(tf, vec2(0.25), vec2(0.75)) * step(0.93, h2(tile + seed)) * (1.0 - edge);
    col += vec3(1.0, 0.8, 0.55) * sky * 0.9;
    col += vCol * edge * (kind > 1.5 ? 2.2 : 0.7);
  } else if (vN.y < -0.5) {
    col = vec3(0.01, 0.01, 0.02);
  } else {
    bool fx = abs(vN.x) > 0.5;
    vec3 N = normalize(vN);
    vec3 T = vec3(N.z, 0.0, -N.x);
    float u = fx ? vObj.z : vObj.x;
    float wFace = fx ? vScale.z : vScale.x;
    float hx = u * wFace;
    float edgeDist = (0.5 - abs(u)) * wFace;
    // floors line up across the blocks of one building (world height)
    // real proportions next to a 3-4 m kart: 3.2 m storeys, narrow bays
    float fh = style < 1.5 ? 3.2 : 3.6;
    float cw = kind > 0.5 && kind < 1.5 ? 4.2 : style < 0.5 ? 1.6 : style < 1.5 ? 2.6 : 2.0;
    float nCells = max(1.0, floor((wFace - 1.6) / cw));
    float cwF = (wFace - 1.6) / nCells;
    float xc = (hx + wFace * 0.5 - 0.8) / cwF;
    vec2 cell = vec2(floor(xc), floor(yW / fh));
    vec2 f = vec2(fract(xc), fract(yW / fh));
    float inside = step(0.0, xc) * step(xc, nCells);
    vec3 rd = vec3(dot(V, T), V.y, -dot(V, N));
    // far away the grid would shimmer: fade to its average well before a cell is a pixel
    float aa = clamp(max(fwidth(xc), fwidth(yW / fh)) * 2.2 - 0.3, 0.0, 1.0);
    float litP = (style < 0.5 ? 0.17 : style < 1.5 ? 0.24 : 0.13) + 0.12 * h1(seed * 3.1);
    float fres = pow(1.0 - clamp(-dot(V, N), 0.0, 1.0), 4.0) * 0.55 + 0.05;
    vec3 refl = skyRefl(reflect(V, N), seed) * 0.6;
    // body colour (between the windows)
    vec3 body;
    if (style < 0.5) body = vec3(0.016, 0.022, 0.04) + refl * 0.5;
    else if (style < 1.5) body = vec3(0.058, 0.054, 0.066) * (0.75 + 0.5 * vnoise(vec2(hx * 0.4, yW * 0.08) + seed)) * (1.0 - 0.25 * smoothstep(0.6, 1.0, vnoise(vec2(hx * 1.3, yW * 0.25))));
    else body = vec3(0.022, 0.022, 0.032) * (0.85 + 0.3 * step(0.5, fract(yW * 2.2)));
    vec3 avgWin = vec3(0.32, 0.26, 0.2) * litP * 1.4;
    if (kind > 0.5 && kind < 1.5) {
      // street-level shop fronts: glass, mullions, glowing signage, roll-down shutters
      float sh = vScale.y;
      float y = vObj.y * sh;
      float sign = smoothstep(sh - 1.5, sh - 1.45, y) * step(y, sh - 0.35);
      float r = h2(cell * vec2(1.0, 0.0) + seed);
      float shut = step(0.78, r);
      float glass = step(0.35, y) * step(y, sh - 1.7) * step(0.06, f.x) * step(f.x, 0.94) * inside;
      float lit;
      vec3 shop = room(cell + 31.0, cell + 31.0, vec2(f.x, (y - 0.35) / (sh - 2.05)), rd / vec3(cwF * 0.88, sh - 2.05, cwF * 0.88), seed, 0.85, lit) * 1.6;
      vec3 shutter = vec3(0.05, 0.05, 0.06) * (0.6 + 0.4 * step(0.5, fract(y * 6.0))) + vCol * 0.04;
      col = mix(body * 0.8, mix(shop * (1.0 - fres) + refl * fres, shutter, shut), glass);
      float letters = step(0.45, vnoise(vec2(hx * 2.2, y * 3.0) + r * 20.0)) * step(abs(f.x - 0.5), 0.38);
      vec3 sc = mix(vCol, mix(uA, uB, r), step(0.5, h2(cell + 4.0)));
      col = mix(col, vec3(0.02, 0.015, 0.03) + sc * (0.5 + 2.6 * letters), sign * inside);
      col += sc * 0.25 * exp(-max(0.0, y - 0.1) * 0.9) * (1.0 - shut);
    } else if (kind > 1.5) {
      // mechanical crown: louvres and an LED band at the top
      float y = vObj.y * vScale.y;
      float louv = smoothstep(0.35, 0.5, fract(y * 3.0)) * 0.6 + 0.4;
      col = vec3(0.03, 0.03, 0.045) * louv + refl * 0.15;
      col += vCol * (smoothstep(vScale.y - 0.6, vScale.y - 0.45, y) * 2.6 + smoothstep(0.35, 0.2, y) * 0.8);
    } else {
      vec2 a, b;
      if (style < 0.5) { a = vec2(0.05, 0.1); b = vec2(0.95, 0.86); }
      else if (style < 1.5) { a = vec2(0.27, 0.24); b = vec2(0.73, 0.82); }
      else { a = vec2(0.03, 0.34); b = vec2(0.97, 0.72); }
      // a mechanical floor every so often: louvres instead of windows
      float every = vInfo.w;
      float mech = step(every - 1.0, mod(cell.y + floor(seed), every));
      float win = box2(f, a, b) * inside * (1.0 - mech);
      vec2 wf = (f - a) / (b - a);
      // lights go by flat / office unit (2-3 bays) and by floor, not window by window
      float unitW = style < 0.5 ? 3.0 : 2.0;
      vec2 litId = vec2(floor(cell.x / unitW), cell.y);
      float floorOn = 0.35 + 1.3 * h2(vec2(cell.y * 1.7, seed));
      float lit;
      vec3 rm = room(cell, litId, wf, rd / vec3(cwF * (b.x - a.x), fh * (b.y - a.y), cwF * (b.x - a.x)), seed, litP * floorOn, lit);
      // blinds on some windows
      float bl = step(0.8, h2(cell * 1.9 + seed)) * h2(cell + 9.0);
      float blind = step(1.0 - bl, wf.y) * (0.55 + 0.45 * step(0.4, fract(wf.y * 14.0)));
      rm = mix(rm, (lit > 0.5 ? vec3(1.0, 0.8, 0.55) * 0.4 : vec3(0.015)) * (0.7 + 0.3 * vnoise(wf * 3.0)), blind);
      // unlit glass mirrors the sky; lit glass shows the room
      vec3 glassC = rm * (1.0 - fres) + refl * (fres + (1.0 - lit) * 0.35);
      // mullions and transoms: dark frames that catch a little light
      float fw = style < 0.5 ? 0.035 : 0.05;
      float frame = max(1.0 - smoothstep(0.0, fw, min(wf.x, 1.0 - wf.x)), 1.0 - smoothstep(0.0, fw * 1.4, min(wf.y, 1.0 - wf.y)));
      if (style > 0.5 && style < 1.5) frame = max(frame, max(1.0 - smoothstep(0.0, 0.035, abs(wf.x - 0.5)), 1.0 - smoothstep(0.0, 0.03, abs(wf.y - 0.72))));
      if (style > 1.5) frame = max(frame, 1.0 - smoothstep(0.0, 0.02, abs(fract(wf.x * 2.0) - 0.5) - 0.48));
      glassC = mix(glassC, vec3(0.03, 0.032, 0.04) + refl * 0.25, frame * 0.85);
      col = mix(body, glassC, win);
      // mechanical floors: dark louvres and, on some towers, an accent strip
      vec3 louvre = vec3(0.028, 0.028, 0.036) * (0.6 + 0.4 * smoothstep(0.3, 0.5, fract(yW * 3.0))) + refl * 0.1;
      col = mix(col, louvre + vCol * step(0.5, h1(seed * 9.1)) * box2(f, vec2(-1.0, 0.45), vec2(2.0, 0.52)) * 1.6, mech * inside);
      if (style < 0.5) {
        // spandrel line at every slab
        col = mix(col, vec3(0.04, 0.045, 0.06) + refl * 0.3, box2(f, vec2(-1.0, 0.0), vec2(2.0, 0.1)) * inside * (1.0 - mech));
      } else if (style < 1.5) {
        // sill below and a shadowed reveal above every window
        float sill = box2(f, vec2(a.x - 0.04, a.y - 0.05), vec2(b.x + 0.04, a.y)) * inside * (1.0 - mech);
        col = mix(col, vec3(0.11, 0.105, 0.12), sill);
        float reveal = box2(f, vec2(a.x, b.y - 0.06), b) * inside;
        col *= 1.0 - 0.5 * reveal;
      } else {
        // neon fins every few bays and an LED band every six floors
        float fin = step(0.5, h1(seed * 5.0)) * (1.0 - smoothstep(0.0, 0.035, abs(fract(xc / 4.0 + 0.5) - 0.5) * 4.0 * cwF / 3.0));
        float band = step(mod(cell.y, 6.0), 0.0) * box2(f, vec2(-1.0, 0.86), vec2(2.0, 0.93));
        col += vCol * (fin * 2.0 + band * 2.2) * inside;
      }
      col = mix(col, mix(body, avgWin + refl * 0.12, 0.4 + 0.3 * float(style < 0.5)), aa);
    }
    // corner pilasters: darker, with a thin highlight on the arris
    float corner = 1.0 - smoothstep(0.55, 0.8, edgeDist);
    col = mix(col, body * 0.7, corner * step(kind, 0.5));
    col += vCol * (1.0 - smoothstep(0.0, 0.12, edgeDist)) * step(h1(seed * 7.7), 0.55) * 1.6;
    // neon and street light spilling up the lower floors, haze glow near the ground
    col += mix(uA, uB, 0.5 + 0.5 * sin(vW.x * 0.02 + vW.z * 0.017)) * 0.05 * exp(-yW / 14.0);
  }
  vec3 haze = mix(vec3(0.12, 0.04, 0.2), vec3(0.04, 0.03, 0.12), smoothstep(0.0, 60.0, yW));
  col = mix(col, haze, 0.55 * exp(-max(yW, 0.0) / 18.0));
  gl_FragColor = vec4(col, 1.0);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
  #include <fog_fragment>
}
`

const GAP = 3

/** Every n-th storey is a louvred mechanical floor (the shader and the facade props agree). */
export const mechEvery = (t: Tower): number => 9 + (Math.floor(t.seed * 7.31) % 6)

/** True when storey k of a tower is a mechanical floor. */
export const isMechFloor = (t: Tower, k: number): boolean => (k + Math.floor(t.seed)) % mechEvery(t) === mechEvery(t) - 1

/** Places buildings on a jittered grid round the circuit, clear of the roads and of each other. */
export function placeTowers(field: RoadField, c: KaosCircuit, decor: number, groundY: number, keepOut?: { x: number; z: number; r: number }): Tower[] {
  const r = rand(c.seed * 977 + 5)
  const hw = c.spec.width / 2
  const out: Tower[] = []
  const pad = 420
  const step = 42 / Math.sqrt(Math.max(0.3, decor))
  const colors = [c.palette.a, c.palette.b, c.palette.c, 0x7a5cff, 0xff9a1f].map((h) => new THREE.Color(h))
  // occupancy: a coarse hash of the footprints already placed
  const CELL = 40
  const grid = new Map<string, number[]>()
  const key = (i: number, j: number): string => `${i},${j}`
  const free = (x: number, z: number, w: number, d: number): boolean => {
    const i0 = Math.floor((x - w / 2 - 40) / CELL)
    const i1 = Math.floor((x + w / 2 + 40) / CELL)
    const j0 = Math.floor((z - d / 2 - 40) / CELL)
    const j1 = Math.floor((z + d / 2 + 40) / CELL)
    for (let i = i0; i <= i1; i++) {
      for (let j = j0; j <= j1; j++) {
        for (const k of grid.get(key(i, j)) ?? []) {
          const o = out[k]
          if (Math.abs(o.x - x) < (o.w + w) / 2 + GAP && Math.abs(o.z - z) < (o.d + d) / 2 + GAP) return false
        }
      }
    }
    return true
  }
  for (let x = field.min.x - pad; x <= field.max.x + pad; x += step) {
    for (let z = field.min.z - pad; z <= field.max.z + pad; z += step) {
      const px = x + (r() - 0.5) * step * 0.6
      const pz = z + (r() - 0.5) * step * 0.6
      const w = 14 + r() * 22
      const d = 14 + r() * 22
      const roll = r()
      const near = field.nearest(px, pz)
      const clear = near.dist - Math.hypot(w, d) / 2
      if (clear < hw + 30) continue
      if (clear > 160 && roll < 0.45) continue
      if (keepOut !== undefined && Math.hypot(px - keepOut.x, pz - keepOut.z) < keepOut.r + Math.hypot(w, d) / 2) continue
      if (!free(px, pz, w, d)) continue
      // mid-rise blocks along the ribbons keep the sky, lasers and landmarks in view;
      // the skyscrapers stand further back
      const roadTop = near.y - groundY
      const h = clear < 70 ? roadTop + 6 + r() * 38 : clear < 180 ? roadTop + 20 + r() * 90 : 70 + r() * 180
      const style = h > 110 ? (r() < 0.55 ? 0 : 2) : Math.floor(r() * 3)
      const podium = h > 22 && r() < 0.85 ? 5.5 + r() * 1.5 : 0
      const inset = podium > 0 ? 1.6 + r() * 1.2 : 0
      const crown = h > 30 ? 2.6 + r() * 1.6 : 0
      const setback = h > 60 && r() < 0.6 ? 0.55 + r() * 0.25 : 1
      const split = setback < 1 ? podium + (h - crown - podium) * (0.55 + r() * 0.2) : h - crown
      const t: Tower = { x: px, z: pz, w, d, h, color: colors[Math.floor(r() * colors.length)], clear, style, seed: r() * 100, podium, inset, split, setback, crown }
      const k = out.length
      out.push(t)
      const i = Math.floor(px / CELL)
      const j = Math.floor(pz / CELL)
      grid.set(key(i, j), [...(grid.get(key(i, j)) ?? []), k])
    }
  }
  return out
}

/** Splits every building into its blocks: podium, shaft, an optional setback and a crown. */
export function towerBlocks(towers: readonly Tower[], groundY: number): Block[] {
  const out: Block[] = []
  for (const t of towers) {
    if (t.podium > 0) out.push({ x: t.x, z: t.z, y: groundY, w: t.w, d: t.d, h: t.podium, kind: 1, t })
    const sw = t.w - t.inset * 2
    const sd = t.d - t.inset * 2
    const top = t.h - t.crown
    out.push({ x: t.x, z: t.z, y: groundY + t.podium, w: sw, d: sd, h: t.split - t.podium, kind: 0, t })
    if (t.setback < 1) out.push({ x: t.x, z: t.z, y: groundY + t.split, w: sw * t.setback, d: sd * t.setback, h: top - t.split, kind: 0, t })
    // the crown sits off-centre: the free half of the roof carries plant and tanks
    if (t.crown > 0) out.push({ x: t.x + sw * t.setback * 0.2, z: t.z, y: groundY + top, w: sw * t.setback * 0.5, d: sd * t.setback * 0.62, h: t.crown, kind: 2, t })
  }
  return out
}

export function buildTowers(blocks: readonly Block[], groundY: number, c: KaosCircuit, low = false): { mesh: THREE.InstancedMesh; material: THREE.ShaderMaterial } {
  const geo = new THREE.BoxGeometry(1, 1, 1)
  geo.translate(0, 0.5, 0)
  const n = Math.max(1, blocks.length)
  const info = new Float32Array(n * 4)
  blocks.forEach((b, i) => info.set([b.kind, b.t.style, b.t.seed, mechEvery(b.t)], i * 4))
  geo.setAttribute('aInfo', new THREE.InstancedBufferAttribute(info, 4))
  const material = new THREE.ShaderMaterial({
    uniforms: {
      uTime: { value: 0 }, uGround: { value: groundY },
      uA: { value: new THREE.Color(c.palette.a) }, uB: { value: new THREE.Color(c.palette.b) },
      ...THREE.UniformsLib.fog,
    },
    vertexShader: VERT,
    fragmentShader: FRAG,
    fog: true,
  })
  if (low) material.defines = { LOW: '' }
  const mesh = new THREE.InstancedMesh(geo, material, n)
  const m = new THREE.Matrix4()
  blocks.forEach((b, i) => {
    m.makeScale(b.w, b.h, b.d).setPosition(b.x, b.y, b.z)
    mesh.setMatrixAt(i, m)
    mesh.setColorAt(i, b.t.color)
  })
  mesh.count = blocks.length
  mesh.frustumCulled = false
  return { mesh, material }
}
