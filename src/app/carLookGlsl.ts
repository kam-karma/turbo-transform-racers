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

/** After map_fragment: diffuseColor holds the (linear) texture colour. */
export const PAINT_FRAG = /* glsl */ `
vec4 kDecal = vec4(0.0);
{
  vec3 lin = diffuseColor.rgb;
  vec3 hsv = kRgb2Hsv(pow(max(lin, vec3(0.0)), vec3(1.0 / 2.2)));
  float mask;
  if (uWhite > 0.5) {
    mask = (1.0 - smoothstep(0.12, 0.26, hsv.y)) * smoothstep(0.42, 0.6, hsv.z);
  } else {
    float dh = abs(fract(hsv.x - uBodyHsv.x + 0.5) - 0.5);
    mask = (1.0 - smoothstep(0.055, 0.1, dh))
      * smoothstep(0.3 * uBodyHsv.y, 0.55 * uBodyHsv.y, hsv.y)
      * smoothstep(0.12 * uBodyHsv.z, 0.32 * uBodyHsv.z, hsv.z);
  }
  // Keep a hint of the texture's shading (creases, panel gaps), drop the blotches.
  float shade = mix(1.0, clamp(hsv.z / max(uBodyHsv.z, 0.05), 0.5, 1.1), 0.4);
  vec3 q = (vKPos - uBoxMin) / uBoxSize;
  vec3 paint = uPaint;
  if (uRainbow > 0.5) {
    vec3 rb = kHsv2Rgb(vec3(fract(q.z * 0.85 + q.y * 0.35 + q.x * 0.2), 0.72, 1.0));
    paint = pow(rb, vec3(2.2));
  }
  diffuseColor.rgb = mix(lin, paint * shade, mask);

  vec3 n = normalize(vKNrm);
  if (uDecal.x > 0.5) {
    float right = step(0.5, q.x);
    vec2 uv = vec2((q.z - uSideRect.x) / (uSideRect.y - uSideRect.x), (q.y - uSideRect.z) / (uSideRect.w - uSideRect.z));
    if (uDecal.w > 0.5 && right > 0.5) uv.x = 1.0 - uv.x;
    float facing = n.x * (right * 2.0 - 1.0);
    float w = smoothstep(0.28, 0.5, facing) * kInside(uv);
    vec4 d = texture2D(uSideMap, clamp(uv, 0.002, 0.998));
    kDecal = vec4(d.rgb, d.a * w);
  }
  if (uDecal.y > 0.5) {
    vec2 uv = vec2((q.z - uTopRect.z) / (uTopRect.w - uTopRect.z), (q.x - uTopRect.x) / (uTopRect.y - uTopRect.x));
    float w = smoothstep(0.3, 0.6, n.y) * kInside(uv);
    vec4 d = texture2D(uTopMap, clamp(uv, 0.002, 0.998));
    float a = d.a * w;
    kDecal = vec4(mix(kDecal.rgb, d.rgb, a), a + kDecal.a * (1.0 - a));
  }
  diffuseColor.rgb = mix(diffuseColor.rgb, kDecal.rgb, kDecal.a);
}
`

/** After emissivemap_fragment: glowing decals (neon circuit). */
export const PAINT_FRAG_EMISSIVE = /* glsl */ `
totalEmissiveRadiance += kDecal.rgb * kDecal.a * uDecal.z;
`
