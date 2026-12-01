"""Altın Kartal / Golden Eagle (car-kartal.glb): the top prize car. A gloss-black mid-engine
coupe with gold livery: two swoosh lines along the flanks, an eagle emblem on the bonnet, a gold
front splitter, a gold rear wing and gold six-spoke rims. Every number is traced from
assets/ref/car-kartal-{left,front,back}.png (1024 px images, pixel coordinates)."""
import kit_check
from kit_ref import Ref

ID = 'kartal'
OUT = 'public/models/car-kartal.glb'

# the kartal references are 1024 px (the hero's are 1376): frame the check renders to match
_ortho = kit_check.ortho
kit_check.ortho = lambda ref, d, prefix, img_px=1024, res=768: _ortho(ref, d, prefix, img_px, res)

REF = Ref(side={'nose': 52, 'tail': 980, 'ground': 501},
          front={'centre': 520, 'ground': 828, 'k': 0.778},
          back={'centre': 503, 'ground': 828, 'k': 0.778})

COLORS = {
    'paint': '#16171c',
    'detail-gold': '#d2ab52',
    'glass': '#1c2030',
    'trim': '#0d0d10',
    'tyre': '#161618',
    'rim': '#d0a748',
    'lamp_front': '#ffe2a0',
    'lamp_rear': '#ff2a3a',
    'chrome': '#d6b25e',
}

# side view: body silhouette (no wing, splitter or wheels)
TOP = [(54, 394), (57, 382), (62, 375), (70, 369), (80, 358), (90, 352), (100, 345), (120, 333), (140, 322),
       (160, 313), (180, 304), (200, 296), (220, 289), (240, 282), (260, 277), (280, 273), (300, 270), (310, 264),
       (320, 255), (330, 246), (340, 237), (360, 222), (380, 207), (400, 194), (420, 182), (440, 172), (460, 164),
       (480, 156), (500, 150), (520, 146), (540, 144), (560, 144), (580, 145), (600, 148), (620, 151), (640, 155),
       (660, 159), (680, 165), (700, 172), (720, 179), (740, 187), (760, 195), (780, 204), (800, 212), (820, 221),
       (840, 231), (860, 239), (880, 244), (900, 248), (920, 252), (940, 258), (955, 266), (966, 282), (973, 305),
       (977, 335), (979, 360), (980, 375)]
BOT = [(54, 394), (58, 404), (66, 416), (76, 432), (88, 446), (100, 452), (140, 455), (200, 457), (300, 462),
       (400, 466), (520, 467), (670, 467), (760, 463), (860, 452), (910, 446), (940, 440), (960, 428), (970, 412),
       (976, 395), (980, 375)]

# front view: half-width (front px) by height (front y px)
ENV = [(369, 0), (372, 40), (380, 105), (390, 131), (400, 150), (420, 172), (440, 190), (460, 203), (470, 212),
       (480, 248), (490, 292), (500, 314), (510, 324), (520, 331), (540, 341), (560, 349), (580, 358), (600, 362),
       (700, 363), (760, 362), (772, 354), (782, 336), (800, 300)]

PLAN = {'nose_len': 150, 'nose_q': 2.4, 'tail_len': 120, 'tail_q': 2.6, 'waist': 0.03, 'waist_x': 530, 'waist_w': 140}

BODY = {
    'cabin': (305, 880),
    'belt': [(290, 276), (310, 272), (400, 268), (500, 266), (600, 262), (700, 255), (800, 246), (860, 240),
             (890, 242)],
    'tub_env_top': 500, 'cab_env_bottom': 476,
    'belt_blend': (0.10, 0.22),
    'tub_crown': (0.15, 2.2), 'roof_crown': (0.14, 2.2), 'floor_crown': (0.07, 2.0), 'fillet': 0.22,
    'dips': [(60, 315, 0.06, 0.6), (880, 975, 0.03, 0.6)],
}

WHEELS = {
    'front': {'x': 297.5, 'y': 409, 'r': 92, 'arch': 104},
    'rear': {'x': 782, 'y': 403, 'r': 98, 'arch': 110},
    'outer_half': 352, 'width': 108,
}

SIDE_WINDOW = [(418, 266), (432, 238), (452, 212), (476, 192), (505, 179), (545, 174), (600, 175), (632, 181),
               (652, 193), (656, 208), (648, 226), (628, 245), (604, 258), (560, 264), (480, 267)]
WINDSCREEN = [(312, 524), (316, 494), (330, 458), (354, 428), (390, 404), (440, 391), (520, 387)]
WINDSCREEN_BOTTOM = [(520, 530), (420, 529)]
REAR_WINDOW = {'cx': 503, 'cy': 432, 'rx': 138, 'ry': 44, 'sq': 3.2}
B_PILLAR = {'x0': 622, 'y0': 172, 'x1': 618, 'y1': 252, 'w': 9}

INTAKE = {'u': 520, 'v': 730, 'rx': 158, 'ry': 26, 'sq': 4.5, 'depth': 0.05}
DIFFUSER = {'half': 205, 'top': 688, 'depth_px': 34}

# lamps: tear-drop headlights (front px, left half of the image), slim tail bars (back px)
HEADLIGHT_OUTLINE = [(228, 612), (262, 603), (305, 609), (338, 626), (356, 645), (346, 656), (300, 655), (258, 645),
                     (232, 630)]
TAIL_OUTLINE = [(222, 553), (232, 546), (300, 548), (360, 550), (367, 560), (360, 572), (300, 575), (232, 574),
                (222, 566)]
TAIL_CENTRE = {'cx': 504, 'cy': 541, 'rx': 86, 'ry': 6.5}

# gold livery: swoosh lines (side px: x, y, width) and the bonnet eagle (front px, left half)
SWOOSHES = [
    [(370, 347, 2), (395, 338, 7), (450, 320, 11), (520, 300, 12), (600, 282, 11), (680, 265, 10), (760, 250, 8),
     (812, 246, 6), (850, 244, 2)],
    [(690, 262, 2), (676, 286, 7), (658, 318, 8), (632, 354, 8), (600, 384, 8), (560, 404, 8), (500, 419, 7),
     (440, 428, 6), (400, 433, 5), (360, 437, 2)],
]
EAGLE = [(521, 652), (505, 639), (507, 631), (500, 626), (470, 614), (440, 603), (410, 589), (454, 594), (420, 583),
         (381, 570), (437, 580), (395, 563), (356, 551), (421, 563), (370, 548), (324, 532), (348, 539), (385, 542),
         (420, 550), (445, 561), (460, 575), (480, 590), (500, 600), (520, 604)]

# front splitter (side px outline, front px half-span)
SPLITTER = {'side': [(52, 456), (56, 452), (196, 452), (199, 460), (196, 469), (56, 469)], 'half': 325}

# rear wing: end plate and blade (side px), span and posts (back px)
WING_PLATE = [(862, 200), (866, 181), (880, 171), (920, 166), (960, 166), (975, 170), (980, 180), (975, 193),
              (955, 200), (910, 207), (876, 212), (864, 208)]
WING_BLADE = [(866, 198), (880, 181), (920, 174), (960, 173), (973, 178), (969, 190), (940, 198), (900, 204),
              (872, 207)]
WING = {'half_span': 288, 'plate_half': 16, 'post_u': 132, 'post_w': 13,
        'post': [(880, 262), (898, 206), (940, 200), (922, 262)]}

RIM_SPOKES = 6


def _band(pts, R):
    """Closed outline (Y, Z metres) of a tapered band along a side-view centreline [(x, y, w)]."""
    import math
    left, right = [], []
    for i, (x, y, w) in enumerate(pts):
        a = pts[max(0, i - 1)]
        b = pts[min(len(pts) - 1, i + 1)]
        dx, dy = b[0] - a[0], b[1] - a[1]
        L = math.hypot(dx, dy) or 1.0
        nx, ny = -dy / L, dx / L
        left.append(R.side_pt(x + nx * w / 2, y + ny * w / 2))
        right.append(R.side_pt(x - nx * w / 2, y - ny * w / 2))
    return left + list(reversed(right))


def _mirror_front(half, centre):
    """Left-half outline (front px) + its mirror image -> one closed symmetric outline."""
    return half + [(2 * centre - u, v) for u, v in reversed(half[1:-1])]


def shell(spec, n=50, K=26, relax=6):
    """kit_build.body_shell with more stations and a stronger relax (smoother greenhouse)."""
    import kit_build as kb
    from kit_body import loft, stations
    from kit_core import material
    R = spec.REF
    top_c, bot_c, width = kb.tub_and_cabin(spec)
    ys = stations(R.Y(R.side['nose']), R.Y(R.side['tail']), n, extra=[R.Y(x) for x in spec.BODY['cabin']])
    paint = material('paint', spec.COLORS['paint'], {'kupaBody': spec.COLORS['paint']})
    return loft('body', ys, top_c, bot_c, width, paint, K=K, displace=kb.dips(spec), relax=relax)


def windows(spec, body, M):
    """kit_build.windows, but one boolean per window: the side and windscreen cutters of this
    car overlap at the A-pillar, and the joined cutter breaks the exact boolean."""
    import kit_build as kb
    keys = [k for k in ('SIDE_WINDOW', 'WINDSCREEN', 'REAR_WINDOW') if hasattr(spec, k)]

    class One:
        pass
    for k in keys:
        one = One()
        one.REF = spec.REF
        setattr(one, k, getattr(spec, k))
        if k == 'WINDSCREEN' and hasattr(spec, 'WINDSCREEN_BOTTOM'):
            one.WINDSCREEN_BOTTOM = spec.WINDSCREEN_BOTTOM
        kb.windows(one, body, M)


def livery(spec, body, M):
    """Gold swooshes (projected from the side, both flanks) and the bonnet eagle (from the front):
    near-flush recesses whose faces become detail-gold."""
    from mathutils import Vector
    from kit_core import boolean, bvh_of, join
    from kit_cut import mirror_x, recess, smooth_outline
    R = spec.REF
    tree = bvh_of([body])
    gold = [M['detail-gold'], M['detail-gold']]
    # one boolean per shape: the two swooshes touch, and overlapping cutters break the boolean
    for i, s in enumerate(spec.SWOOSHES):
        ol = _band(s, R)
        o = recess(f'swoosh{i}', bvh_of([body]), ol, lambda a, b: Vector((2.5, a, b)), (-1, 0, 0), 0.003, gold, spacing=0.03)
        boolean(body, mirror_x(o))
    eagle = [(R.X(u), R.Zf(v)) for u, v in _mirror_front(spec.EAGLE, R.front['centre'])]
    boolean(body, recess('eagle', tree, eagle, lambda a, b: Vector((a, -3.0, b)), (0, 1, 0), 0.003, gold, spacing=0.03))
    del smooth_outline, join


def lamps(spec, body, M):
    """Tear-drop headlights and slim tail bars: recesses with a lens floor (lamp_*) and chrome or
    dark walls. The lens faces are split into the lamp nodes in finish()."""
    from mathutils import Vector
    from kit_core import boolean, bvh_of, join
    from kit_cut import mirror_x, recess, round_outline, smooth_outline
    R = spec.REF
    tree = bvh_of([body])
    cut = []
    head = smooth_outline([(R.X(u), R.Zf(v)) for u, v in spec.HEADLIGHT_OUTLINE], n=28)
    o = recess('head', tree, head, lambda a, b: Vector((a, -3.0, b)), (0, 1, 0), 0.018, [M['lamp_front'], M['chrome']], spacing=0.03)
    cut.append(mirror_x(o))
    tail = smooth_outline([(R.X(u, 'back'), R.Zf(v, 'back')) for u, v in spec.TAIL_OUTLINE], n=24)
    o = recess('tail', tree, tail, lambda a, b: Vector((a, 3.0, b)), (0, -1, 0), 0.012, [M['lamp_rear'], M['trim']], spacing=0.03)
    cut.append(mirror_x(o))
    T = spec.TAIL_CENTRE
    ol = round_outline(0.0, R.Zf(T['cy'], 'back'), R.W(T['rx'], 'back'), R.W(T['ry'], 'back'), n=28, squircle=6)
    cut.append(recess('tail_c', tree, ol, lambda a, b: Vector((a, 3.0, b)), (0, -1, 0), 0.01, [M['lamp_rear'], M['trim']], spacing=0.03))
    boolean(body, join(cut, 'lamp_cut'))


def splitter(spec, M):
    """Gold lip plate under the nose: its plan follows the bumper (offset outwards), capped at
    the front-view span; the side view gives its length and thickness."""
    import math
    import bmesh
    from kit_core import obj_from_bm
    import kit_build as kb
    R = spec.REF
    S = spec.SPLITTER
    _t, _b, width = kb.tub_and_cabin(spec)
    xs = [p[0] for p in S['side']]
    ys = [p[1] for p in S['side']]
    z0, z1 = R.Zs(max(ys)), R.Zs(min(ys))
    y0, y1 = R.Y(min(xs)), R.Y(max(xs))
    cap = R.W(S['half'])
    n = 16
    half = []
    for i in range(n + 1):
        Y = y0 + (y1 - y0) * (1 - math.cos(math.pi * i / n / 2))
        w = min(cap, width(Y + 0.2, (z0 + z1) / 2 + 0.06) + 0.03)
        half.append((max(w, 0.05), Y))
    # rounded front corners
    half[0] = (half[0][0] * 0.9, y0)
    half[1] = (half[1][0] * 0.97, half[1][1])
    t = z1 - z0
    zm = (z0 + z1) / 2
    bm = bmesh.new()
    rings = []
    for w, Y in half:
        e = min(0.6 * t, w * 0.5)
        sec = [(w, zm), (w - e, z1), (-(w - e), z1), (-w, zm), (-(w - e), z0), (w - e, z0)]
        rings.append([bm.verts.new((x, Y, z)) for x, z in sec])
    for a, b in zip(rings, rings[1:]):
        for k in range(6):
            bm.faces.new((a[k], a[(k + 1) % 6], b[(k + 1) % 6], b[k]))
    bm.faces.new(rings[0])
    bm.faces.new(rings[-1])
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    for f in bm.faces:
        f.smooth = True
    return obj_from_bm('splitter', bm, [M['detail-gold']])


def wheels(spec, M):
    """kit_wheels.wheel with six spokes (the kit's wheel() always builds five)."""
    import bmesh
    from mathutils import Matrix, Vector
    from kit_core import obj_from_bm
    from kit_wheels import rim, tyre
    import kit_build as kb
    out = []
    for name, c, R_, w, side, _a in kb.wheel_layout(spec):
        bm = bmesh.new()
        rim_r = R_ * 0.6
        tyre(bm, R_, w, rim_r, segs=24, mi=0)
        rim(bm, rim_r * 1.02, w / 2 - 0.035, style='spokes', segs=18, mi=1, mi_dark=2, spokes=spec.RIM_SPOKES)
        bmesh.ops.remove_doubles(bm, verts=bm.verts, dist=1e-6)
        if side < 0:
            bm.transform(Matrix.Scale(-1, 4, (1, 0, 0)))
            bmesh.ops.reverse_faces(bm, faces=bm.faces)
        bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
        for f in bm.faces:
            f.smooth = True
        o = obj_from_bm(name, bm, [M['tyre'], M['rim'], M['trim']])
        o.location = Vector(c)
        out.append(o)
    return out


def build(stage='all'):
    import kit_build as kb
    from kit_core import join, tris
    from kit_parts import remap_material
    spec = __import__(__name__)
    body = shell(spec)
    if stage == 'body':
        return [body]
    M = kb.mats(spec)
    print('  body loft', tris(body))
    kb.arches(spec, body, M, inner=0.5)
    print('  + arches', tris(body))
    windows(spec, body, M)
    print('  + windows', tris(body))
    kb.intake_and_diffuser(spec, body, M)
    print('  + intake/diffuser', tris(body))
    lamps(spec, body, M)
    print('  + lamps', tris(body))
    livery(spec, body, M)
    print('  + livery', tris(body))
    out = kb.trim_bits(spec, body, M)
    remap_material(body, M['paint-inner'], M['paint'])
    sp = kb.wing(spec, M)
    remap_material(sp, M['paint'], M['detail-gold'])
    body = join([body, splitter(spec, M)], 'body')
    return [body, sp] + out + wheels(spec, M)


def finish(objs):
    """Splits the lamp lens faces out of the body (named like the kit's lens objects) and
    assembles the contract nodes."""
    import kit_build as kb
    from kit_core import separate_by_material
    body = next(o for o in objs if o.name == 'body')
    sep = separate_by_material(body, {'head_lens': ['lamp_front'], 'tail_lens': ['lamp_rear']})
    return kb.assemble(objs + list(sep.values()))
