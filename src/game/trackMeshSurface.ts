/**
 * Surface material for the road decks (asphalt, ice, climbing rock). A standard PBR material
 * whose colour, roughness and normal come from a packed procedural detail map (see
 * trackMeshSurfaceTex) sampled at two scales and blended by a large-scale variation, so the
 * grain never visibly repeats; the paint (lines, chevrons) comes from `map` laid along the
 * road's uv and is worn by the same grain.
 */
import * as THREE from 'three'
import { detailTexture, type DetailKind } from './trackMeshSurfaceTex'

export interface SurfaceOptions {
  readonly kind: DetailKind
  /** Transparent markings texture (u across the road, v along it). */
  readonly markings: THREE.Texture
  /** sRGB colours the detail map's albedo variation runs between. */
  readonly dark: string
  readonly light: string
  /** Detail repeats per road uv unit: across the whole width, and per TEX_LEN metres along. */
  readonly tile: readonly [number, number]
  /** Normal-map strength. */
  readonly bump: number
  /** Roughness of the paint. */
  readonly paintRoughness: number
  readonly envMapIntensity?: number
  /** Extra fresnel sheen (polished ice). */
  readonly sheen?: number
}

export function surfaceMaterial(o: SurfaceOptions): THREE.MeshStandardMaterial {
  const m = new THREE.MeshStandardMaterial({
    map: o.markings,
    vertexColors: true,
    roughness: 1,
    metalness: 0,
    envMapIntensity: o.envMapIntensity ?? 1,
  })
  const uniforms = {
    uDetail: { value: detailTexture(o.kind) },
    uDark: { value: new THREE.Color(o.dark) },
    uLight: { value: new THREE.Color(o.light) },
    uTile: { value: new THREE.Vector2(o.tile[0], o.tile[1]) },
    uBump: { value: o.bump },
    uPaintRough: { value: o.paintRoughness },
    uSheen: { value: o.sheen ?? 0 },
  }
  m.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, uniforms)
    shader.fragmentShader = shader.fragmentShader
      .replace(
        '#include <common>',
        `#include <common>
        uniform sampler2D uDetail;
        uniform vec3 uDark;
        uniform vec3 uLight;
        uniform vec2 uTile;
        uniform float uBump;
        uniform float uPaintRough;
        uniform float uSheen;`,
      )
      .replace(
        '#include <map_fragment>',
        `vec2 dUv = vMapUv * uTile;
        vec4 det1 = texture2D(uDetail, dUv);
        vec4 det2 = texture2D(uDetail, dUv * 0.43 + vec2(0.37, 0.71));
        float macro = texture2D(uDetail, dUv * 0.061 + vec2(0.13, 0.5)).a;
        float macro2 = texture2D(uDetail, dUv * 0.023 + vec2(0.71, 0.29)).a;
        // Two scales of grain, cross-faded by a slow variation: no visible tiling.
        vec4 det = mix(det1, det2, smoothstep(0.35, 0.65, macro2) * 0.6);
        float alb = clamp(det.a * (0.8 + 0.45 * macro) + (macro2 - 0.5) * 0.18, 0.0, 1.0);
        vec3 surf = mix(uDark, uLight, alb);
        vec4 mk = texture2D(map, vMapUv);
        // Paint wears through where the grain is high and in slow patches.
        float wear = smoothstep(0.2, 0.75, texture2D(uDetail, dUv * 2.7 + 0.21).a * 0.8 + (1.0 - macro) * 0.45);
        float paint = mk.a * (1.0 - wear * 0.45);
        diffuseColor.rgb *= mix(surf, mk.rgb, paint);`,
      )
      .replace(
        '#include <roughnessmap_fragment>',
        'float roughnessFactor = roughness * mix(det.b, uPaintRough, paint);',
      )
      .replace(
        '#include <normal_fragment_maps>',
        `{
          vec3 mapN = vec3((det.rg * 2.0 - 1.0) * uBump * (1.0 - paint * 0.75), 1.0);
          vec3 q0 = dFdx(-vViewPosition);
          vec3 q1 = dFdy(-vViewPosition);
          vec2 st0 = dFdx(dUv);
          vec2 st1 = dFdy(dUv);
          vec3 q1perp = cross(q1, normal);
          vec3 q0perp = cross(normal, q0);
          vec3 T = q1perp * st0.x + q0perp * st1.x;
          vec3 B = q1perp * st0.y + q0perp * st1.y;
          float dt = max(dot(T, T), dot(B, B));
          float sc = dt == 0.0 ? 0.0 : inversesqrt(dt);
          normal = normalize(T * (mapN.x * sc) + B * (mapN.y * sc) + normal * mapN.z);
        }`,
      )
      .replace(
        '#include <emissivemap_fragment>',
        `#include <emissivemap_fragment>
        {
          // Polished surfaces pick up a cool sheen at grazing angles.
          float fr = 1.0 - clamp(dot(normal, normalize(vViewPosition)), 0.0, 1.0);
          totalEmissiveRadiance += vec3(0.75, 0.88, 1.0) * pow(fr, 5.0) * uSheen;
        }`,
      )
  }
  m.customProgramCacheKey = () => 'track-surface-v1'
  return m
}
