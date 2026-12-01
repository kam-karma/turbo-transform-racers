/**
 * GLSL for the car paint material (carPaint.ts): body-colour flattening, paint colour and the
 * planar-projected decal (side flanks + top), injected into three's standard/physical shader.
 */

export const PAINT_HEAD_VERT = /* glsl */ `
varying vec3 vKPos;
varying vec3 vKNrm;
`

export const PAINT_VERT_NORMAL = /* glsl */ `
vKNrm = objectNormal;
`

export const PAINT_VERT_POS = /* glsl */ `
vKPos = transformed;
`

export const PAINT_HEAD_FRAG = /* glsl */ `
varying vec3 vKPos;
varying vec3 vKNrm;
uniform vec3 uBodyHsv;
uniform float uWhite;
uniform vec3 uPaint;
uniform float uRainbow;
uniform vec3 uBoxMin;
uniform vec3 uBoxSize;
uniform sampler2D uSideMap;
uniform vec4 uSideRect;
uniform sampler2D uTopMap;
uniform vec4 uTopRect;
uniform vec4 uDecal;

vec3 kRgb2Hsv(vec3 c) {
  vec4 K = vec4(0.0, -1.0 / 3.0, 2.0 / 3.0, -1.0);
  vec4 p = mix(vec4(c.bg, K.wz), vec4(c.gb, K.xy), step(c.b, c.g));
  vec4 q = mix(vec4(p.xyw, c.r), vec4(c.r, p.yzx), step(p.x, c.r));
  float d = q.x - min(q.w, q.y);
  return vec3(abs(q.z + (q.w - q.y) / (6.0 * d + 1e-10)), d / (q.x + 1e-10), q.x);
}

vec3 kHsv2Rgb(vec3 c) {
  vec3 p = clamp(abs(fract(c.x + vec3(0.0, 2.0 / 3.0, 1.0 / 3.0)) * 6.0 - 3.0) - 1.0, 0.0, 1.0);
  return c.z * mix(vec3(1.0), p, c.y);
}

float kInside(vec2 uv) {
  return step(0.0, uv.x) * step(uv.x, 1.0) * step(0.0, uv.y) * step(uv.y, 1.0);
}
`

/**
 * After map_fragment: diffuseColor holds the (linear) texture colour. Branch-free on purpose:
 * texture reads inside uniform branches miscompiled on ANGLE/D3D (the paint colour was lost).
 */
export const PAINT_FRAG = /* glsl */ `
vec4 kDecal = vec4(0.0);
{
  vec3 kLin = diffuseColor.rgb;
  vec3 kHsv = kRgb2Hsv(pow(max(kLin, vec3(0.0)), vec3(1.0 / 2.2)));
  float kWhiteMask = (1.0 - smoothstep(0.12, 0.26, kHsv.y)) * smoothstep(0.42, 0.6, kHsv.z);
  float kDh = abs(fract(kHsv.x - uBodyHsv.x + 0.5) - 0.5);
  float kHueMask = (1.0 - smoothstep(0.055, 0.1, kDh))
    * smoothstep(0.3 * uBodyHsv.y, 0.55 * uBodyHsv.y, kHsv.y)
    * smoothstep(0.12 * uBodyHsv.z, 0.32 * uBodyHsv.z, kHsv.z);
  float kMask = mix(kHueMask, kWhiteMask, step(0.5, uWhite));
  // Keep a hint of the texture's shading (creases, panel gaps), drop the blotches.
  float kShade = mix(1.0, clamp(kHsv.z / max(uBodyHsv.z, 0.05), 0.5, 1.1), 0.4);
  vec3 kQ = (vKPos - uBoxMin) / uBoxSize;
  vec3 kRb = pow(kHsv2Rgb(vec3(fract(kQ.z * 0.85 + kQ.y * 0.35 + kQ.x * 0.2), 0.72, 1.0)), vec3(2.2));
  vec3 kPaint = mix(uPaint, kRb, step(0.5, uRainbow));
  vec3 kCol = mix(kLin, kPaint * kShade, kMask);

  vec3 kN = normalize(vKNrm);
  float kRight = step(0.5, kQ.x);
  vec2 kSideUv = vec2((kQ.z - uSideRect.x) / (uSideRect.y - uSideRect.x), (kQ.y - uSideRect.z) / (uSideRect.w - uSideRect.z));
  kSideUv.x = mix(kSideUv.x, 1.0 - kSideUv.x, step(0.5, uDecal.w) * kRight);
  vec4 kSide = texture2D(uSideMap, clamp(kSideUv, 0.002, 0.998));
  kSide.a *= step(0.5, uDecal.x) * smoothstep(0.28, 0.5, kN.x * (kRight * 2.0 - 1.0)) * kInside(kSideUv);
  vec2 kTopUv = vec2((kQ.z - uTopRect.z) / (uTopRect.w - uTopRect.z), (kQ.x - uTopRect.x) / (uTopRect.y - uTopRect.x));
  vec4 kTop = texture2D(uTopMap, clamp(kTopUv, 0.002, 0.998));
  kTop.a *= step(0.5, uDecal.y) * smoothstep(0.3, 0.6, kN.y) * kInside(kTopUv);
  float kA = kTop.a + kSide.a * (1.0 - kTop.a);
  vec3 kD = mix(kSide.rgb, kTop.rgb, kTop.a);
  kDecal = vec4(kD, kA);
  diffuseColor.rgb = mix(kCol, kD, kA);
}
`

/** After emissivemap_fragment: glowing decals (neon circuit). */
export const PAINT_FRAG_EMISSIVE = /* glsl */ `
totalEmissiveRadiance += kDecal.rgb * kDecal.a * uDecal.z;
`
