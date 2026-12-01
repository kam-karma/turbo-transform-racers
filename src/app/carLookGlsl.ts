/**
 * GLSL for the car materials (carPaint.ts), injected into three's standard/physical shader:
 * paint (body-colour flattening, paint colour, planar-projected decals), glass, lamps and wheels.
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

/** Colour helpers and the body-colour mask shared by the paint and glass shaders. */
const COLOR_HEAD = /* glsl */ `
uniform vec3 uBodyHsv;
uniform float uWhite;
uniform vec3 uPaint;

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

/** 1 where a texel (HSV of the sRGB value) is the car's body colour. */
float kBodyMask(vec3 hsv) {
  float white = (1.0 - smoothstep(0.12, 0.26, hsv.y)) * smoothstep(0.42, 0.6, hsv.z);
  float dh = abs(fract(hsv.x - uBodyHsv.x + 0.5) - 0.5);
  float hue = (1.0 - smoothstep(0.055, 0.1, dh))
    * smoothstep(0.3 * uBodyHsv.y, 0.55 * uBodyHsv.y, hsv.y)
    * smoothstep(0.12 * uBodyHsv.z, 0.32 * uBodyHsv.z, hsv.z);
  return mix(hue, white, step(0.5, uWhite));
}

/** A hint of the texture's shading (creases, panel gaps) without the blotches. */
float kShadeOf(vec3 hsv) {
  return mix(1.0, clamp(hsv.z / max(uBodyHsv.z, 0.05), 0.5, 1.1), 0.4);
}

vec3 kHsvOf(vec3 lin) {
  return kRgb2Hsv(pow(max(lin, vec3(0.0)), vec3(1.0 / 2.2)));
}
`

export const PAINT_HEAD_FRAG = /* glsl */ `
varying vec3 vKPos;
varying vec3 vKNrm;
uniform float uRainbow;
uniform vec3 uBoxMin;
uniform vec3 uBoxSize;
uniform sampler2D uSideMap;
uniform vec4 uSideRect;
uniform sampler2D uTopMap;
uniform vec4 uTopRect;
uniform vec4 uDecal;
uniform float uBelt;
${COLOR_HEAD}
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
float kGlassy = 0.0;
{
  vec3 kLin = diffuseColor.rgb;
  vec3 kHsv = kHsvOf(kLin);
#ifdef USE_MAP
  float kMask = kBodyMask(kHsv);
  float kShade = kShadeOf(kHsv);
#else
  // Kit cars: untextured paint is all paint (livery is its own 'detail-*' material).
  float kMask = 1.0;
  float kShade = 1.0;
#endif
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
  // Window texels on paint faces (the triangle edge of a window): shiny like the glass next to it.
  kGlassy = (1.0 - smoothstep(0.16, 0.3, kHsv.z)) * (1.0 - kMask) * step(uBelt, kQ.y) * (1.0 - kA);
}
`

/** After metalnessmap_fragment. */
export const PAINT_FRAG_ROUGH = /* glsl */ `
roughnessFactor = mix(roughnessFactor, 0.05, kGlassy);
`

/** After emissivemap_fragment: glowing decals (neon circuit). */
export const PAINT_FRAG_EMISSIVE = /* glsl */ `
totalEmissiveRadiance += kDecal.rgb * kDecal.a * uDecal.z;
`

export const GLASS_HEAD_FRAG = COLOR_HEAD

/**
 * Glass, after map_fragment: tinted from the texture (its painted interior shows faintly), and
 * texels that are really body paint (a window triangle's edge) render as paint, so the window
 * outline follows the texture, not the triangles.
 */
export const GLASS_FRAG = /* glsl */ `
float kBodyG = 0.0;
{
  vec3 kLin = diffuseColor.rgb;
  vec3 kHsv = kHsvOf(kLin);
  // Only texels as bright as the paint count as body: windows in a darker body tone stay glass.
  kBodyG = kBodyMask(kHsv) * smoothstep(0.7, 0.9, kHsv.z / max(uBodyHsv.z, 0.05));
  vec3 kTint = kLin * 0.9 + vec3(0.004, 0.006, 0.012);
  diffuseColor.rgb = mix(kTint, uPaint * kShadeOf(kHsv), kBodyG);
}
`

/**
 * After emissivemap_fragment: a fresnel sheen and two soft diagonal studio streaks in the
 * reflection direction (view space), so dark glass always reads as glass and the streaks slide
 * across it as the car turns, like a car-commercial shot.
 */
export const GLASS_FRAG_EMISSIVE = /* glsl */ `
{
  vec3 kV = normalize(vViewPosition);
  vec3 kR = reflect(-kV, normal);
  float kF = pow(1.0 - clamp(dot(normal, kV), 0.0, 1.0), 3.0);
  float kU = kR.x * 0.7 + kR.y;
  float kStreak = (1.0 - smoothstep(0.03, 0.09, abs(kU - 0.42))) + 0.6 * (1.0 - smoothstep(0.015, 0.05, abs(kU - 0.18)));
  totalEmissiveRadiance += (1.0 - kBodyG) * (vec3(0.85, 0.9, 1.0) * kStreak * 0.28 + vec3(0.5, 0.56, 0.68) * kF * 0.45);
}
`

export const GLASS_FRAG_ROUGH = /* glsl */ `
roughnessFactor = mix(roughnessFactor, 0.4, kBodyG);
metalnessFactor = mix(metalnessFactor, 0.02, kBodyG);
`

export const LAMP_HEAD_FRAG = COLOR_HEAD

/**
 * Lamps, after map_fragment: the lens core (white/cream texels at the front, red at the back)
 * glows, the dark ring painted around it becomes a chrome bezel, and body-coloured texels at the
 * lamp's triangle edge render as paint (the outline follows the texture, no cartoon ring).
 */
export const LAMP_FRAG = /* glsl */ `
float kCore = 0.0;
float kBodyL = 0.0;
{
  vec3 kLin = diffuseColor.rgb;
  vec3 kHsv = kHsvOf(kLin);
  kBodyL = kBodyMask(kHsv);
  float kRed = (1.0 - smoothstep(0.04, 0.09, abs(fract(kHsv.x + 0.5) - 0.5))) * smoothstep(0.45, 0.65, kHsv.y);
  float kWhite = 1.0 - smoothstep(0.3, 0.5, kHsv.y);
  kCore = smoothstep(0.42, 0.68, kHsv.z) * max(kWhite, kRed) * (1.0 - kBodyL);
  vec3 kBezel = vec3(0.62, 0.64, 0.68);
  diffuseColor.rgb = mix(mix(kBezel, kLin, kCore), uPaint * kShadeOf(kHsv), kBodyL);
}
`

export const LAMP_FRAG_ROUGH = /* glsl */ `
metalnessFactor = mix(mix(1.0, 0.0, kCore), 0.02, kBodyL);
roughnessFactor = mix(mix(0.16, 0.06, kCore), 0.4, kBodyL);
`

/** A domed lens: brightest where it faces the viewer, dimmer towards its rim. */
export const LAMP_FRAG_EMISSIVE = /* glsl */ `
totalEmissiveRadiance *= kCore * mix(0.45, 1.2, pow(max(dot(normal, normalize(vViewPosition)), 0.0), 1.5));
`

export const WHEEL_HEAD_VERT = /* glsl */ `
varying vec3 vKNrm;
#ifdef K_WHEEL_UV
attribute vec2 kWheel;
varying vec2 vKWheel;
#endif
`

export const WHEEL_VERT = /* glsl */ `
// Sidewalls and rim faces are flat discs on the car's x axis: an axial normal removes the
// wedge-shaped shading of the triangle fans.
objectNormal = normalize(mix(objectNormal, vec3(sign(objectNormal.x), 0.0, 0.0), smoothstep(0.6, 0.85, abs(objectNormal.x))));
vKNrm = objectNormal;
#ifdef K_WHEEL_UV
vKWheel = kWheel;
#endif
`

export const WHEEL_HEAD_FRAG = /* glsl */ `
uniform float uBump;
varying vec3 vKNrm;
#ifdef K_WHEEL_UV
varying vec2 vKWheel;
#endif
vec3 kRgb2HsvW(vec3 c) {
  vec4 K = vec4(0.0, -1.0 / 3.0, 2.0 / 3.0, -1.0);
  vec4 p = mix(vec4(c.bg, K.wz), vec4(c.gb, K.xy), step(c.b, c.g));
  vec4 q = mix(vec4(p.xyw, c.r), vec4(c.r, p.yzx), step(p.x, c.r));
  float d = q.x - min(q.w, q.y);
  return vec3(abs(q.z + (q.w - q.y) / (6.0 * d + 1e-10)), d / (q.x + 1e-10), q.x);
}
vec3 kPerturb(vec3 surfPos, vec3 surfNorm, vec2 dHdxy, float faceDir) {
  vec3 sx = normalize(dFdx(surfPos));
  vec3 sy = normalize(dFdy(surfPos));
  vec3 r1 = cross(sy, surfNorm);
  vec3 r2 = cross(surfNorm, sx);
  float det = dot(sx, r1) * faceDir;
  vec3 grad = sign(det) * (dHdxy.x * r1 + dHdxy.y * r2);
  return normalize(abs(det) * surfNorm - grad);
}
`

/**
 * Tyres and rims share one shader, after map_fragment: light grey texels are metal rim, light
 * coloured ones glossy painted rim, dark ones rubber, so the rim edge follows the texture. With
 * the 'wheel' UV channel (radius, depth) the rubber gets two raised sidewall rings and two tread
 * grooves as a bump.
 */
export const WHEEL_FRAG = /* glsl */ `
float kLight = 0.0;
float kMetalW = 0.0;
float kH = 0.0;
{
  vec3 kS = pow(max(diffuseColor.rgb, vec3(0.0)), vec3(1.0 / 2.2));
  kLight = smoothstep(0.24, 0.42, dot(kS, vec3(0.3, 0.59, 0.11)));
  kMetalW = kLight * (1.0 - smoothstep(0.25, 0.5, kRgb2HsvW(kS).y));
  // Rubber: one even dark grey (AI textures paint wedge-shaped shading into tyres).
  diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.032, 0.032, 0.036), (1.0 - kLight) * 0.8);
#ifdef K_WHEEL_UV
  float kOn = step(0.0, vKWheel.x) * (1.0 - kLight);
  float kSide = smoothstep(0.55, 0.85, abs(normalize(vKNrm).x));
  float kRing = (1.0 - smoothstep(0.0, 0.02, abs(vKWheel.x - 0.84))) + 0.7 * (1.0 - smoothstep(0.0, 0.014, abs(vKWheel.x - 0.93)));
  float kTread = (1.0 - smoothstep(0.0, 0.06, abs(vKWheel.y - 0.33))) + (1.0 - smoothstep(0.0, 0.06, abs(vKWheel.y - 0.67)));
  kH = kOn * mix(-kTread * step(0.86, vKWheel.x), kRing, kSide);
  diffuseColor.rgb *= 1.0 + 0.45 * kH;
#endif
}
`

export const WHEEL_FRAG_ROUGH = /* glsl */ `
metalnessFactor = 0.75 * kMetalW;
roughnessFactor = mix(0.86, 0.28, kLight);
`

export const WHEEL_FRAG_NORMAL = /* glsl */ `
#ifdef K_WHEEL_UV
normal = kPerturb(-vViewPosition, normal, vec2(dFdx(kH), dFdy(kH)) * uBump, faceDirection);
#endif
`
