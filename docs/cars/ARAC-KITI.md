# Car kit and model contract

Every player car is built from scratch in Blender by the car kit in `tools/blender/carkit/`.
The kit replaces the Tripo meshes. A car is one Python spec file that holds only numbers traced
from its reference sheet. The kit turns those numbers into a clean model and the game loads it
with no per-car code. The reference car is the hero (`cars/hero.py` → `public/models/hero.glb`).

## 1. Build commands

Run these from the project root. Use **Blender 4.2**: 4.3 lacks the Draco DLL.

```
B="C:/Program Files/Blender Foundation/Blender 4.2/blender.exe"
"$B" -b -P tools/blender/carkit/build_car.py -- <id> --check <dir> --out public/models/<file>.glb
python tools/blender/carkit/overlay.py assets/ref <id> <dir> <id> docs/polish/cars/kit/overlay-<id>.jpg
"$B" -b -P tools/blender/analyze_cars.py -- <tmp>/fit.json public/models/<file>.glb
```

- `--check` writes orthographic renders framed exactly like the reference images, plus two 3/4
  beauty renders. `overlay.py` lays the renders over `assets/ref/car-<id>-{left,front,back}.png`.
  It draws the model outline in cyan and the reference outline in magenta. Both outlines must
  coincide.
- `--stage body` builds only the shell, for fast shape iteration.
- Merge the car's entry from `fit.json` into `public/models/car-fit.json`. Keep the other cars.
  The hero's key is `kivilcim`, every other car's key is its id.
- The build prints the triangles per node and the total.

## 2. Coordinates, scale and origin (the game relies on these)

| | Blender (build) | GLB / game |
|---|---|---|
| up | +Z | +Y |
| nose | −Y | +Z |
| car's left side | +X | +X (`wheel_*L` are at +X) |
| units | metres, car modelled ≈3.3 m long | **bounding length = 1.0** (wing and exhaust included) |
| origin | X = 0 centre line, Z = 0 ground (tyre bottoms), Y = 0 middle of the bounding length | same |

- `kit_core.normalise` scales the car to length 1.0 at export. `raceSized()`
  (`src/modes/assets.ts`) scales it to 3.3 m in races. `Showroom.setCar` scales it to 4 units.
- `carFit.ts`, `carLookParts.ts` and the decals all work in fractions of the bounding box, so
  any car that obeys this contract fits.
- The glTF exporter's Y-up conversion produces the GLB axes. Never rotate the root.

## 3. Nodes (object names in the GLB)

| node | contents | required |
|---|---|---|
| `body` | the shell: `paint` and the `detail-*` livery faces, door handles | yes |
| `glass` | recessed window panes | yes, if the car has windows |
| `trim` | dark rubber and plastic: wheel wells, window gaskets, seams, intake, diffuser, pillars | yes |
| `chrome` | lamp bowls, bezels, exhaust tips (dark inner faces use `trim`) | when used |
| `lamp_front`, `lamp_rear` | lens domes (they glow) | yes |
| `stock_spoiler` | the car's own wing, in `paint` (+ livery) | only if the design has one |
| `wheel_FL`, `wheel_FR`, `wheel_RL`, `wheel_RR` | one wheel each: `tyre` and `rim` (+ `trim`) | yes, unless the car hovers |

Wheel nodes must follow these rules:
- The node origin is the **axle centre**, with no rotation and scale 1. The axle runs along X.
  The rim faces outwards: +X on L wheels, −X on R wheels. This is built mirrored, never with a
  negative scale.
- In races, `CarView` (`src/game/carBody.ts`) hangs each wheel on a holder and a spinner. The
  wheels roll with speed (the radius is measured from the node), the front pair steers, and the
  wheels fold away in the boat and climber forms. The garage (`showroom.ts`) steers the front
  pair slowly.
- Rim mods (`carParts.fitWheels`) attach to these nodes, so they spin and steer with the wheel.
  The stock `rim` meshes are hidden while a rim mod is on.

## 4. Materials (names are the roles)

The role is the material name up to its first `-` (`roleOf()` in `carLookMaterials.ts`).
Everything is untextured: the GLB colour is the design colour.

| name | look in game | notes |
|---|---|---|
| `paint` | clear-coat paint shader | **must carry the custom property `kupaBody = "#rrggbb"`** (the factory colour; exported as a glTF extra). Paint mods recolour it. Decals draw only on this material. |
| `detail-<label>` | glossy, keeps its own colour | livery: stripes, two-tone panels, logos cut in as geometry |
| `glass` | dark tinted gloss | |
| `trim` | rough dark plastic | |
| `chrome` | mirror metal | |
| `tyre` | rubber (rough 0.86) | |
| `rim` | glossy painted rim | hidden while a rim mod is fitted |
| `lamp_front`, `lamp_rear` | emissive lens with a domed falloff | the colour is the light colour |

`paint-inner` is a build-time helper for paint faces that must never receive livery, such as
the inside of the intake. `assemble()` merges it back into `paint`.

## 5. Livery and decals

- **Livery is geometry, not texture.** `kit_parts.livery_stripes` bisects the paint with planes
  (exact, crisp edges) and gives the band faces a `detail-*` material. Bands run along the car
  (`|x|` ranges). The underside is skipped. The stock wing gets the same bands.
  - For other liveries (two-tone roof, side flashes), cut with more planes or a projected
    `kit_cut.recess` of depth ~0, then re-material the faces. Keep the faces in `body`.
- **Decals keep the current shader projection** (`carLookDecals.ts`). The paint shader projects
  side and top decal textures in the body's local box, so the body needs no UVs. Decals land
  only on `paint` faces: never on glass, tyres, lamps, trim or livery.

## 6. `stock_spoiler`

- If the design has a wing, build it as its own `stock_spoiler` node in `paint`.
- When a spoiler mod is equipped, `fitSpoiler` hides this node and mounts the mod on its
  bounding box: the bottom centre of the box, and the span × 1.08.
- If the design has no wing, omit the node. The mod then mounts on `car-fit.json` `rearTop`.

## 7. Budgets

- Triangles: aim for **10–14k** per car including wheels. The hero has **15.0k**: body 5.6k,
  wheels 4 × 1.09k, trim 2.0k, chrome 1.3k, glass 0.7k, wing 0.7k, lamps 0.7k.
- If a car runs over, use these levers:
  - `body_shell(n, K)`: stations and ring size.
  - Wheel `segs`.
  - `recess(spacing)`.
  - Groove sample counts in `kit_build.grooves`.
  - Arch cylinder `segs`.
- Size: the hero GLB is ~87 kB (Draco level 6; position quantisation 14, normal 10). There are no
  textures.

## 8. How the body is built (`kit_body.py`, `kit_build.tub_and_cabin`)

The body is a loft of cross-sections, one per station along the car. Each section is defined by:
- `TOP` / `BOT`: the side-view silhouette (body only, no wing, no wheels), in side-image px.
- `ENV`: the front-view half-width at each height. It covers the greenhouse, shoulder, fenders
  and bumper (front-image px).
- `PLAN`: the plan-view taper: a superelliptic nose and tail, and a waist.
- `BODY`:
  - the belt line under the greenhouse, and the cabin range;
  - the crowns (roll-off over bonnet, roof and floor);
  - the S-blend from the lower body to the cabin;
  - `dips`: valleys between raised fenders.

Sections are resampled to the same vertex count, so the shell is all quads with two poles. A
light Laplacian relax irons out zig-zags. All details are then exact booleans whose faces keep
the cutter's material:
- wheel wells: cylinders → `trim`;
- windows: projected recess → `glass` floor and `trim` gasket;
- lamps: cylinder hole → `chrome` or `trim` bowl, plus a lens dome and a bezel ring;
- intake and diffuser;
- door and bonnet seams: projected grooves → `trim`.

Parts are added after the booleans: the wheels, the wing (bevelled prisms), the exhaust tips,
the handles and a B-pillar strip.

## 9. Per-car checklist (copy `cars/hero.py` to `cars/<id>.py`)

1. **Calibrate** `REF` from `assets/ref/car-<id>-{left,front,back}.png`:
   - side image: `nose` / `tail` = the x of the body's bounding ends (wing included), and
     `ground` = the y of the tyre bottoms;
   - front and back images: `centre` = the x of the symmetry line, and `ground`;
   - `k` = side height ÷ front height (ground to roof top in each image).
   - Use `python` + PIL column/row scans as in the hero.
2. **Trace** `TOP`, `BOT` and `ENV` (every 20 px, denser at the corners). Then trace
   `PLAN`, `BODY['belt']`, `BODY['cabin']` and `WHEELS`: centres, tyre and arch radii in side px;
   the outer half-width in front px; the width.
3. `--stage body`, check the overlay, iterate on the crowns, the plan and the dips until the
   outlines coincide and the 3/4 beauty render has no dents or ridges.
4. **Trace the details** that the design has; drop the rest (each step runs only when its data
   exists):
   - `SIDE_WINDOW`, `WINDSCREEN` (+ `WINDSCREEN_BOTTOM`), `REAR_WINDOW`;
   - `HEADLIGHT`, `TAILLIGHT`;
   - `INTAKE`, `DIFFUSER`, `EXHAUST`;
   - `DOOR_SEAM`, `BONNET_SEAM`, `HANDLE`, `B_PILLAR`;
   - `STRIPE`;
   - `WING*`;
   - `RIM_STYLE` (`dish` | `spokes` | `star`).
   - Shapes the kit lacks (roof rack, bull bar, hover pads, mirrors, a pickup bed, a monster-truck
     lift) go into the spec's `build()` as extra parts, made with `kit_parts.prism`, `revolve`,
     `capsule_on_surface` or `kit_cut.box`/`cylinder` and then a boolean. Prefer adding a
     reusable helper to the kit.
5. Set `COLORS`: sample the sheet. `paint` is the factory colour, livery keys map to `detail-*`.
6. Build with `--out`, run the overlay, and save `docs/polish/cars/kit/overlay-<id>.jpg`.
7. Regenerate the `car-fit.json` entry.
   - For a hovering car (no wheel nodes), keep it in `HOVER` in `analyze_cars.py`.
8. Check the car in the game:
   - Garage: factory colour plus two paints, three decals, one rim mod and one spoiler mod.
   - Races: the car in a race, its wheels rolling.
9. Run `npx tsc --noEmit -p .` and `npx vitest run --maxWorkers=4`. Commit the spec, the GLB, the
   fit entry and the check images.

The hero took about one working session, mostly spent building the kit. With the kit done,
expect **1.5–3 h per car**: about 30 min of tracing, 30–60 min of shape iteration, 30 min of
details and 30 min of in-game checks. Cars with unusual silhouettes (van, buggy, monster) take
longer.
