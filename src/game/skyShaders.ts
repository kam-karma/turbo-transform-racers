/** GLSL for the sky dome (gradient, sun / moon, stars) and the cloud sea. */

export const DOME_VERT = /* glsl */ `
varying vec3 vDir;
void main() {
  vDir = normalize((modelMatrix * vec4(position, 1.0)).xyz - cameraPosition);
  vec4 p = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  gl_Position = p.xyww;
}`

export const DOME_FRAG = /* glsl */ `
uniform vec3 uZenith;
uniform vec3 uMid;
uniform vec3 uHorizon;
uniform vec3 uBelow;
uniform vec3 uSunDir;
uniform vec3 uSunColor;
uniform float uNight;
uniform float uTime;
varying vec3 vDir;
float hash3(vec3 p) { return fract(sin(dot(p, vec3(127.1, 311.7, 74.7))) * 43758.5453); }
void main() {
  vec3 d = normalize(vDir);
  float y = d.y;
  vec3 c = y > 0.0
    ? mix(mix(uHorizon, uMid, smoothstep(0.0, 0.16, y)), uZenith, smoothstep(0.12, 0.7, y))
    : mix(uHorizon, uBelow, smoothstep(0.0, -0.2, y));
  float sd = max(dot(d, uSunDir), 0.0);
  if (uNight < 0.5) {
    // Golden-hour glow: the horizon warms towards the sun, a wide halo and a hot disc
    // (bloom catches it on High).
    float low = pow(1.0 - clamp(abs(y), 0.0, 1.0), 6.0);
    c = mix(c, vec3(1.0, 0.78, 0.52), pow(sd, 3.0) * low * 0.55);
    c += vec3(1.0, 0.8, 0.5) * (pow(sd, 6.0) * 0.28 + pow(sd, 48.0) * 0.7);
    c = mix(c, vec3(7.0, 6.2, 4.6), smoothstep(0.9991, 0.9995, sd));
  } else {
    // Stars: a few cells of a direction grid light up and twinkle; the moon is a pale disc.
    vec3 g = floor(d * 160.0);
    float h = hash3(g);
    float star = step(0.9965, h) * smoothstep(0.02, 0.25, y);
    float tw = 0.6 + 0.4 * sin(uTime * (2.0 + h * 5.0) + h * 60.0);
    vec3 f = fract(d * 160.0) - 0.5;
    star *= smoothstep(0.32, 0.0, length(f));
    c += vec3(1.0, 0.95, 0.85) * star * tw * 2.2;
    c += uSunColor * (pow(sd, 18.0) * 0.25 + pow(sd, 200.0) * 0.4);
    c = mix(c, vec3(3.2, 3.3, 3.6), smoothstep(0.9986, 0.9990, sd));
  }
  gl_FragColor = vec4(c, 1.0);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}`

export const SEA_VERT = /* glsl */ `
varying vec3 vWorld;
void main() {
  vec4 w = modelMatrix * vec4(position, 1.0);
  vWorld = w.xyz;
  gl_Position = projectionMatrix * viewMatrix * w;
}`

export const SEA_FRAG = /* glsl */ `
uniform vec3 uTop;
uniform vec3 uShade;
uniform vec3 uHaze;
uniform vec3 uSunDir;
uniform float uTime;
varying vec3 vWorld;
float h21(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
vec2 h22(vec2 p) { return fract(sin(vec2(dot(p, vec2(127.1, 311.7)), dot(p, vec2(269.5, 183.3)))) * 43758.5453); }
float vn(vec2 p) {
  vec2 i = floor(p); vec2 f = fract(p); vec2 w = f * f * (3.0 - 2.0 * f);
  return mix(mix(h21(i), h21(i + vec2(1, 0)), w.x), mix(h21(i + vec2(0, 1)), h21(i + vec2(1, 1)), w.x), w.y);
}
// Cumulus tops: a field of sphere caps on a jittered grid; returns the highest cap and its
// (analytic) normal, so each puff is lit like a real dome.
float caps(vec2 p, float seed, out vec3 n) {
  vec2 c = floor(p);
  float best = 0.0;
  n = vec3(0.0, 1.0, 0.0);
  for (int y = -1; y <= 1; y++) {
    for (int x = -1; x <= 1; x++) {
      vec2 cell = c + vec2(float(x), float(y));
      vec2 o = h22(cell + seed) * 0.7 + 0.15;
      float r = 0.66 + 0.28 * h21(cell * 1.7 + seed);
      vec2 d = p - cell - o;
      float q = r * r - dot(d, d);
      if (q > 0.0) {
        float h = sqrt(q);
        if (h > best) { best = h; n = vec3(d.x, h, d.y) / r; }
      }
    }
  }
  return best;
}
void main() {
  vec2 w = vWorld.xz + vec2(uTime * 2.0, uTime * 0.8);
  // A little domain warp so the puffs are not perfect circles.
  vec2 warp = vec2(vn(w * 0.012), vn(w * 0.012 + 7.3)) - 0.5;
  vec3 n1;
  vec3 n2;
  float a = caps(w / 170.0 + warp * 0.6, 0.0, n1);
  float b = caps(w / 62.0 + warp * 1.2, 3.1, n2) * 0.62;
  vec3 N = b > a ? n2 : n1;
  float h = max(a, b);
  // Soft billows on the domes from a noise slope (no cell edges).
  vec2 q = w / 34.0;
  float b0 = vn(q);
  vec2 g = vec2(vn(q + vec2(0.35, 0.0)) - b0, vn(q + vec2(0.0, 0.35)) - b0);
  N = normalize(N + vec3(-g.x, 0.0, -g.y) * 0.7 * smoothstep(0.05, 0.3, h));
  vec3 L = normalize(uSunDir);
  float sun = clamp(dot(N, L) * 1.25 - 0.08, 0.0, 1.0);
  // Valleys between puffs sit in shade; tops catch the warm low sun.
  float ao = smoothstep(0.0, 0.45, h);
  // Fade the dome lighting in from its foot so puffs melt into the valleys (no hard rims).
  sun = mix(0.45, sun, smoothstep(0.0, 0.3, h));
  vec3 c = mix(uShade, uTop, sun * mix(0.45, 1.0, ao));
  // Soft vapour texture so large lit areas are not flat paint.
  c *= 0.94 + 0.1 * vn(w * 0.09) + 0.04 * vn(w * 0.3);
  // Back-lit rims glow where the sun grazes the edge of a puff.
  c += vec3(0.16, 0.12, 0.06) * pow(1.0 - clamp(N.y, 0.0, 1.0), 2.0) * clamp(dot(N.xz, L.xz), 0.0, 1.0) * ao;
  float dist = length(vWorld.xz - cameraPosition.xz);
  c = mix(c, uHaze, smoothstep(1100.0, 3400.0, dist) * 0.85);
  gl_FragColor = vec4(c, 1.0);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}`
