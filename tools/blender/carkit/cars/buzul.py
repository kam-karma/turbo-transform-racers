"""Buzul / Glacier (car-buzul.glb): chubby ice-blue coupe with a snow-capped roof, icicle flashes
on the doors, snowflake paddle wing, oval mirror pods and twin front skis ahead of the front
wheels. Every number is traced from assets/ref/car-buzul-{left,front,back}.png (1024 px)."""
import math

import kit_check
from kit_ref import Ref

kit_check.ortho.__defaults__ = (1024, 512)  # this car's reference images are 1024 px

ID = 'buzul'
OUT = 'public/models/car-buzul.glb'

REF = Ref(side={'nose': 81, 'tail': 944, 'ground': 753},
          front={'centre': 511, 'ground': 832, 'k': 0.923},
          back={'centre': 514.5, 'ground': 826, 'k': 0.939})

COLORS = {
    'paint': '#7cc4e6',
    'detail-snow': '#eef6fb',
    'detail-ice': '#e2f1fa',
    'detail-ski': '#5f9ccb',
    'glass': '#4a7fa6',
    'trim': '#1c3657',
    'tyre': '#46719a',
    'rim': '#e6eaf0',
    'lamp_front': '#86e2f2',
    'lamp_rear': '#e0353a',
    'chrome': '#8fbcdc',
}

# side view: body silhouette (no wing, wheels, skis or mirrors): x_px -> y_px
TOP = [(81, 595), (83, 576), (90, 567), (103, 562), (106, 540), (108, 512), (113, 491), (122, 477), (140, 465),
       (160, 452), (180, 442), (200, 435), (220, 430), (240, 424), (260, 420), (280, 416), (300, 411), (315, 405),
       (328, 397), (340, 380), (352, 356), (365, 330), (380, 300), (393, 272), (408, 253), (430, 244), (460, 237),
       (500, 230), (540, 227), (580, 228), (610, 232), (640, 237), (660, 242), (680, 251), (694, 262), (705, 280),
       (720, 310), (740, 346), (758, 378), (772, 395), (790, 406), (815, 411), (845, 414), (870, 420), (888, 430),
       (903, 448), (914, 472), (920, 500), (921, 535), (924, 560), (934, 566), (941, 573), (944, 595)]
BOT = [(81, 595), (83, 615), (90, 628), (101, 639), (120, 646), (170, 648), (400, 656), (600, 656), (850, 650),
       (905, 650), (925, 646), (935, 638), (941, 622), (944, 595)]

# front view: half-width (front px) by height (front y px)
ENV = [(262, 0), (264, 50), (268, 95), (275, 125), (283, 145), (292, 158), (302, 166), (320, 173), (340, 179),
       (360, 185), (380, 190), (400, 195), (420, 201), (440, 208), (455, 216), (468, 228), (480, 240), (492, 247),
       (502, 253), (512, 266), (522, 276), (532, 281), (545, 284), (560, 285), (680, 285), (690, 282), (698, 274),
       (706, 252), (716, 210), (730, 178), (745, 160)]

PLAN = {'nose_len': 110, 'nose_q': 2.2, 'tail_len': 90, 'tail_q': 2.4, 'waist': 0.02, 'waist_x': 500, 'waist_w': 150}

BODY = {
    'cabin': (330, 795),
    'belt': [(320, 398), (340, 405), (390, 412), (500, 416), (600, 414), (690, 410), (760, 405), (800, 409)],
    'tub_env_top': 478, 'cab_env_bottom': 458,
    'tub_crown': (0.15, 2.2), 'roof_crown': (0.12, 2.2), 'floor_crown': (0.07, 2.0), 'fillet': 0.22,
    'dips': [(110, 330, 0.03, 0.55)],
}

WHEELS = {
    'front': {'x': 266, 'y': 635.5, 'r': 117, 'arch': 136},
    'rear': {'x': 701, 'y': 635, 'r': 118, 'arch': 139},
    'outer_half': 327, 'width': 100,
}
RIM_STYLE = 'dish'

SIDE_WINDOW = [(392, 410), (394, 395), (410, 355), (425, 322), (438, 302), (450, 293), (480, 290), (560, 289),
               (630, 290), (648, 296), (660, 315), (672, 350), (678, 378), (674, 398), (660, 406), (600, 408),
               (500, 410), (420, 412)]
WINDSCREEN = [(343, 456), (345, 430), (349, 395), (354, 360), (360, 343), (370, 334), (390, 328), (430, 324), (480, 321)]
WINDSCREEN_BOTTOM = [(480, 446), (420, 450)]
REAR_WINDOW = {'cx': 514.5, 'cy': 356, 'rx': 142, 'ry': 36, 'sq': 4.0}

HEADLIGHT = {'u': 344, 'v': 584, 'lens': 31, 'bezel': 45, 'tilt': 0.35}
TAILLIGHT = {'u': 335, 'v': 565, 'lens': 25, 'tilt': 0.4}

# snow cap: paint above this side-view height turns snow white
SNOW_Y = 283
# icicle flash on the doors (side px): top edge, lower edge, icicles (tip x, tip y, half base)
ICE_TOP = [(376, 461), (420, 458), (480, 456), (550, 453), (620, 450), (676, 447)]
ICE_LOW = [(676, 449), (650, 456), (600, 466), (560, 474), (520, 481), (480, 486), (440, 486), (400, 482), (380, 470)]
ICICLES = [(562, 522, 10), (521, 541, 12), (486, 500, 12), (452, 566, 19), (417, 516, 11)]

# rear wing (stock_spoiler): snowflake paddles (side px) on a blade with two posts (back px)
WING_PLATE = [(811, 365), (816, 340), (830, 320), (850, 307), (875, 300), (910, 297), (938, 301), (948, 318),
              (948, 345), (940, 375), (925, 395), (900, 407), (870, 410), (845, 408), (822, 395)]
WING_BLADE = [(832, 372), (845, 358), (890, 349), (928, 346), (934, 352), (926, 362), (890, 371), (845, 381), (834, 380)]
WING = {'half_span': 226, 'plate_half': 19, 'post_u': 130, 'post_w': 14,
        'post': [(842, 452), (848, 372), (893, 372), (892, 452)]}
FLAKE = {'x': 880, 'y': 352, 'r': 36}

# oval mirror pods on the A-pillar base (front px box, side px centre)
MIRROR = {'u0': 267, 'u1': 305, 'v0': 342, 'v1': 442, 'x': 352, 'len': 30, 'root_u': 330, 'root_v': 448}
# skis (side px profile; front px half-widths, moved inboard of the tyres)
SKI = [(405, 738), (250, 737), (100, 736), (72, 729), (52, 714), (40, 694), (36, 674), (42, 661), (52, 660),
       (57, 672), (63, 690), (78, 704), (100, 712), (325, 712), (332, 701), (405, 700)]
SKI_X = (118, 204)
SKI_STRUTS = [(372, 700, 650), (128, 712, 646)]


# ---------------------------------------------------------------------------------------------

def snow_cap(body, M):
    """Paint faces above the roof edge turn snow white (a clean horizontal cut)."""
    import bmesh
    from kit_core import bm_of, mat_index, set_bm
    z = REF.Zs(SNOW_Y)
    bm = bm_of(body)
    geom = bm.verts[:] + bm.edges[:] + bm.faces[:]
    bmesh.ops.bisect_plane(bm, geom=geom, dist=1e-6, plane_co=(0, 0, z), plane_no=(0, 0, 1))
    paint, snow = mat_index(body, M['paint']), mat_index(body, M['detail-snow'])
    for f in bm.faces:
        if f.material_index == paint and f.calc_center_median().z > z:
            f.material_index = snow
    set_bm(body, bm)


def icicle_outline():
    """Closed outline (side metres): the top edge left -> right, then the lower edge right -> left
    with each icicle dropped in as a narrow rounded spike."""
    from kit_ref import Curve
    lowc = Curve(ICE_LOW)
    spans = [(tx - hw, tx + hw) for tx, _ty, hw in ICICLES]
    seq = [(x, y) for x, y in ICE_LOW if not any(a <= x <= b for a, b in spans)]
    for tx, ty, hw in ICICLES:
        yb = lowc(tx)
        seq += [(tx + hw, lowc(tx + hw)), (tx + hw * 0.45, yb + (ty - yb) * 0.55), (tx + hw * 0.14, ty - 5), (tx, ty),
                (tx - hw * 0.14, ty - 5), (tx - hw * 0.45, yb + (ty - yb) * 0.55), (tx - hw, lowc(tx - hw))]
    seq.sort(key=lambda p: -p[0])
    top = [REF.side_pt(x, y) for x, y in ICE_TOP]
    return top + [REF.side_pt(x, y) for x, y in seq[1:]]


def icicles(body, M):
    from mathutils import Vector
    from kit_core import boolean, bvh_of
    from kit_cut import mirror_x, recess
    tree = bvh_of([body])
    ol = icicle_outline()
    o = recess('icicles', tree, ol, lambda a, b: Vector((2.5, a, b)), (-1, 0, 0), 0.004,
               [M['detail-ice'], M['detail-ice']], spacing=0.06)
    boolean(body, mirror_x(o))


def ellipsoid(name, c, r, mats, u=10, v=7):
    import bmesh
    from mathutils import Vector
    from kit_core import obj_from_bm
    bm = bmesh.new()
    bmesh.ops.create_uvsphere(bm, u_segments=u, v_segments=v, radius=1.0)
    for vv in bm.verts:
        vv.co = Vector((vv.co.x * r[0], vv.co.y * r[1], vv.co.z * r[2])) + Vector(c)
    for f in bm.faces:
        f.smooth = True
    return obj_from_bm(name, bm, mats)


def mirrors(M):
    from kit_core import join
    from kit_cut import cylinder
    from kit_parts import mirror_obj
    R, Mi = REF, MIRROR
    xo = R.W(R.front['centre'] - (Mi['u0'] + Mi['u1']) / 2)
    pod = ellipsoid('mirror_L', (xo, R.Y(Mi['x']), R.Zf((Mi['v0'] + Mi['v1']) / 2)),
                    (R.W((Mi['u1'] - Mi['u0']) / 2), Mi['len'] * R.s / 2, R.W((Mi['v1'] - Mi['v0']) / 2)), [M['paint']])
    xr = R.W(R.front['centre'] - Mi['root_u'])
    zr = R.Zf(Mi['root_v'])
    z0 = R.Zf(Mi['v1']) + 0.06
    stalk = cylinder('mirror_stalk', ((xo + xr) / 2, R.Y(Mi['x']) + 0.01, (z0 + zr) / 2),
                     (xr - xo, 0, zr - z0), 0.028, ((xr - xo) ** 2 + (zr - z0) ** 2) ** 0.5 + 0.06, [M['paint']], segs=8)
    m = join([pod, stalk], 'mirror_L')
    return [m, mirror_obj(m, 'mirror_R')]


def skis(M):
    from kit_core import join
    from kit_cut import cylinder
    from kit_parts import mirror_obj, prism
    R = REF
    out = []
    x0, x1 = R.W(SKI_X[0]), R.W(SKI_X[1])
    ski = prism('ski_L', [R.side_pt(x, y) for x, y in SKI], x0, x1, [M['detail-ski']], bevel=0.02, segs=2)
    parts = [ski]
    for sx, ya, yb in SKI_STRUTS:
        za, zb = R.Zs(ya) - 0.01, R.Zs(yb) + 0.06
        parts.append(cylinder('strut', ((x0 + x1) / 2, R.Y(sx), (za + zb) / 2), 'Z', 0.045, zb - za, [M['detail-ski']], segs=10))
    s = join(parts, 'ski_L')
    out += [s, mirror_obj(s, 'ski_R')]
    return out


def snowflake(name, c, r, x_face, sgn, M):
    """Raised six-arm snowflake (bone-tipped arms) on a wing end plate's outer face."""
    from kit_core import join
    from kit_cut import box, cylinder
    t = 0.022
    xm = x_face + sgn * t / 2
    parts = [cylinder(name + '_c', (xm, c[0], c[1]), 'X', r * 0.24, t, [M['detail-snow']], segs=10)]
    import bmesh
    from mathutils import Matrix, Vector
    for k in range(6):
        a = math.pi / 2 + k * math.pi / 3
        d = Vector((0, math.cos(a), math.sin(a)))
        arm = box(name + '_a', (-t / 2, -r * 0.1, 0), (t / 2, r * 0.1, r * 0.78), [M['detail-snow']])
        rot = Matrix.Rotation(a - math.pi / 2, 4, 'X')
        arm.data.transform(rot)
        arm.data.transform(Matrix.Translation(Vector((xm, c[0], c[1]))))
        parts.append(arm)
        for s in (1, -1):
            b = a + s * 0.42
            p = Vector((0, math.cos(b), math.sin(b))) * r * 0.82
            parts.append(cylinder(name + '_k', (xm, c[0] + p.y, c[1] + p.z), 'X', r * 0.17, t, [M['detail-snow']], segs=6))
        del d
    return join(parts, name)


def wing_flakes(M):
    R = REF
    span = R.W(WING['half_span'], 'back')
    pt = R.W(WING['plate_half'], 'back')
    c = R.side_pt(FLAKE['x'], FLAKE['y'])
    r = FLAKE['r'] * R.s
    return [snowflake('flake_L', c, r, span + pt - 0.004, 1, M), snowflake('flake_R', c, r, -span - pt + 0.004, -1, M)]


def build(stage='all'):
    import kit_build as kb
    from kit_core import join
    spec = __import__(__name__)
    body = kb.body_shell(spec, n=40, extra_px=(330, 795), displace=kb.dips(spec))
    if stage == 'body':
        return [body]
    M = kb.mats(spec)
    parts = kb.standard_parts(spec, body)
    snow_cap(body, M)
    icicles(body, M)
    body = join([body] + mirrors(M) + skis(M), 'body')
    sp = next(o for o in parts if o.name == 'stock_spoiler')
    parts = [o for o in parts if o is not sp] + [join([sp] + wing_flakes(M), 'stock_spoiler')]
    return [body] + parts


def finish(objs):
    import kit_build as kb
    return kb.assemble(objs)
