"""Pıtırcık / Pipsqueak (car-pitircik.glb): magenta bug limo with a double-bubble cabin, pale pink
polka dots, two curly antennae, round bulging porthole windows, a smiling grille, a tail fin and
soft white tyres with pink hubs. Every number is traced from
assets/ref/car-pitircik-{left,front,back}.png (1024 px)."""
import math

import kit_check
from kit_ref import Ref

kit_check.ortho.__defaults__ = (1024, 512)  # this car's reference images are 1024 px

ID = 'pitircik'
OUT = 'public/models/car-pitircik.glb'

# side nose/tail = the body shell's ends (bumpers, fin and antennae stick out past them)
REF = Ref(side={'nose': 78, 'tail': 948, 'ground': 763},
          front={'centre': 511, 'ground': 765, 'k': 0.889},
          back={'centre': 513.5, 'ground': 766, 'k': 0.894})

COLORS = {
    'paint': '#c43590',
    'detail-dot': '#f292cd',
    'detail-rim': '#f2a7d3',
    'detail-bumper': '#eeaad2',
    'detail-teeth': '#f7eef4',
    'glass': '#3d4d55',
    'trim': '#5a1640',
    'chrome': '#e9b3d2',
    'tyre': '#f6e6f0',
    'rim': '#e77fbf',
    'lamp_front': '#eef3d6',
    'lamp_rear': '#e2506e',
}

TOP = [(78, 640), (79, 612), (81, 590), (84, 572), (92, 553), (100, 540), (114, 530), (126, 520), (141, 510),
       (160, 500), (186, 490), (210, 484), (235, 479), (255, 474), (266, 462), (272, 440), (280, 408), (290, 380),
       (300, 359), (310, 343), (320, 330), (330, 316), (340, 307), (355, 299), (370, 292), (390, 287), (410, 283),
       (435, 280), (460, 281), (480, 285), (500, 291), (520, 299), (540, 310), (555, 322), (568, 333), (578, 335),
       (590, 326), (605, 318), (620, 311), (640, 305), (660, 301), (680, 300), (700, 302), (720, 305), (740, 311),
       (760, 320), (780, 331), (800, 347), (812, 358), (822, 376), (832, 395), (840, 420), (846, 455), (850, 485),
       (856, 497), (872, 505), (888, 514), (910, 528), (930, 548), (942, 572), (947, 598), (948, 630)]
BOT = [(78, 640), (79.5, 662), (84, 690), (100, 702), (150, 706), (400, 708), (700, 708), (900, 706), (935, 698),
       (946, 680), (948, 630)]

ENV = [(222, 0), (226, 55), (230, 76), (240, 104), (250, 126), (260, 142), (270, 154), (280, 164), (290, 174),
       (300, 180), (310, 186), (320, 193), (330, 199), (340, 203), (350, 207), (360, 210), (370, 213), (380, 215),
       (395, 216), (410, 215), (420, 214), (430, 212), (440, 209), (450, 205), (460, 201), (470, 202), (480, 206),
       (490, 214), (500, 220), (510, 225), (520, 228), (530, 230), (550, 232), (560, 240), (570, 248), (580, 252),
       (600, 252), (620, 250), (640, 247), (660, 246), (680, 246), (700, 243), (708, 232)]

PLAN = {'nose_len': 140, 'nose_q': 2.0, 'tail_len': 120, 'tail_q': 2.2, 'waist': 0.0, 'waist_x': 500, 'waist_w': 150}

# one volume: the front silhouette already holds the bubble cabin and its waist
BODY = {
    'cabin': (266, 850),
    'belt': [(266, 495), (560, 500), (850, 495)],
    'tub_env_top': 222, 'cab_env_bottom': 800,
    'tub_crown': (0.17, 2.2), 'roof_crown': (0.2, 2.0), 'floor_crown': (0.07, 2.0),
}

WHEELS = {
    'front': {'x': 266, 'y': 686, 'r': 77, 'arch': 92},
    'rear': {'x': 787, 'y': 686, 'r': 77, 'arch': 92},
    'outer_half': 243, 'width': 70,
}
RIM_STYLE = 'dish'

# glass: the bubble cabin's front and rear corners (side px), windscreen, rear window
SIDE_WINDOWS = [
    [(288, 466), (291, 435), (296, 405), (304, 380), (314, 362), (324, 352), (330, 362), (329, 400), (327, 440),
     (324, 466), (316, 474), (296, 474)],
    [(809, 382), (815, 380), (823, 395), (830, 415), (835, 440), (837, 466), (830, 474), (814, 474), (809, 462),
     (808, 420)],
]
WINDSCREEN = [(362, 438), (359, 400), (361, 362), (367, 333), (380, 312), (400, 298), (432, 289), (470, 286), (500, 285)]
WINDSCREEN_BOTTOM = [(500, 432), (430, 435)]
REAR_WINDOW = {'cx': 512, 'cy': 357, 'rx': 132, 'ry': 55, 'sq': 4.0}
# bulging porthole windows (side px centre, glass radius, ring radius)
PORTHOLES = [(449, 420, 76, 86), (685, 432, 66, 76)]

HEADLIGHT = {'u': 340, 'v': 565, 'lens': 25, 'bezel': 36, 'tilt': 0.45}
TAILLIGHT = {'u': 340, 'v': 590, 'r': 19, 'tall': 1.75}
SMILE = {'top': [(425, 583), (468, 587), (511, 588)], 'low': [(511, 641), (468, 634), (440, 618), (428, 600)]}
DOOR_SEAM = [(580, 368), (582, 420), (585, 505), (586, 600), (584, 690)]
TRUNK_SEAM = [(512, 445), (420, 446), (384, 452), (376, 470), (375, 530), (382, 552), (410, 560), (512, 561)]
HANDLE = {'x': 520, 'y': 542, 'len': 50, 'h': 14}
PLATE = {'u0': 448, 'u1': 578, 'v0': 583, 'v1': 638}

BUMPERS = [
    {'plan': [(-236, 150), (-236, 82), (-226, 68), (-205, 64), (205, 64), (226, 68), (236, 82), (236, 150), (214, 150),
              (214, 92), (200, 86), (-200, 86), (-214, 92), (-214, 150)], 'y': (656, 707)},
    {'plan': [(-230, 890), (-208, 890), (-208, 938), (-196, 943), (196, 943), (208, 938), (208, 890), (230, 890),
              (230, 942), (222, 954), (205, 958), (-205, 958), (-222, 954), (-230, 942)], 'y': (656, 708)},
]

FIN = [(870, 520), (884, 514), (900, 496), (916, 484), (932, 470), (948, 460), (965, 455), (980, 456), (990, 464),
       (994, 482), (992, 505), (984, 535), (972, 560), (958, 582), (946, 600), (940, 612), (925, 602), (905, 572),
       (885, 545)]
FIN_HALF = 24          # back px at the root; thins towards the tip

# antennae: root on the front bubble (front px half-width, side px), stalk top (side px), curl
ANTENNA = {'u': 81, 'x': 357, 'y': 300, 'top_x': 352, 'top_y': 228, 'out': 0.7, 'fwd': 0.7, 'curl': 24, 'r': 10}

# polka dots: side (side px, mirrored), top (front px half-width, side px), front and back (that view's px)
DOTS_SIDE = [(280, 528, 20), (390, 547, 24), (485, 616, 25), (648, 563, 26), (860, 542, 20), (745, 342, 22)]
DOTS_TOP = [(0, 452, 26), (80, 200, 22), (-80, 200, 22)]
DOTS_FRONT = [(511, 520, 29)]
DOTS_BACK = [(330, 497, 20), (697, 497, 20), (422, 282, 21), (605, 282, 21)]


# ---------------------------------------------------------------------------------------------

def windows(body, M, depth=0.016):
    from mathutils import Vector
    from kit_build import _dedupe
    from kit_core import boolean, bvh_of
    from kit_cut import mirror_x, recess, round_outline, smooth_outline
    R = REF
    tree = bvh_of([body])
    cm = [M['glass'], M['detail-rim']]
    cut = []
    for i, w in enumerate(SIDE_WINDOWS):
        ol = smooth_outline([R.side_pt(x, y) for x, y in w], n=28)
        o = recess(f'win_side{i}', tree, ol, lambda a, b: Vector((2.5, a, b)), (-1, 0, 0), depth, cm, spacing=0.1)
        cut.append(mirror_x(o))
    half = [(R.X(u), R.Zf(v)) for u, v in WINDSCREEN]
    bottom = [(R.X(u), R.Zf(v)) for u, v in WINDSCREEN_BOTTOM]
    full = half + [(-a, b) for a, b in reversed(half)] + [(-a, b) for a, b in reversed(bottom)] + bottom
    ol = smooth_outline(_dedupe(full), n=44)
    cut.append(recess('win_front', tree, ol, lambda a, b: Vector((a, -3.0, b)), (0, 1, 0), depth * 1.6, cm, spacing=0.09))
    W = REAR_WINDOW
    ol = round_outline(0.0, R.Zf(W['cy'], 'back'), R.W(W['rx'], 'back'), R.W(W['ry'], 'back'), n=40, squircle=W['sq'])
    cut.append(recess('win_rear', tree, ol, lambda a, b: Vector((a, 3.0, b)), (0, -1, 0), depth * 1.6, cm, spacing=0.09))
    # one boolean per cutter: the corner glass and the windscreen cutters overlap in space
    for c in cut:
        boolean(body, c)


def smile(body, M):
    """The grille: a recessed crescent with white teeth and a pale pink lip."""
    from mathutils import Vector
    from kit_core import boolean, bvh_of
    from kit_cut import recess, smooth_outline
    R = REF
    top = SMILE['top'] + [(2 * 511 - u, v) for u, v in reversed(SMILE['top'][:-1])]
    low = [(2 * 511 - u, v) for u, v in reversed(SMILE['low'][1:])] + SMILE['low']
    outline = top + low
    ol = smooth_outline([(R.X(u), R.Zf(v)) for u, v in outline], n=32)
    tree = bvh_of([body])
    o = recess('smile', tree, ol, lambda a, b: Vector((a, -3.0, b)), (0, 1, 0), 0.04,
               [M['detail-teeth'], M['detail-rim']], spacing=0.05)
    boolean(body, o)


def oval_taillights(body, M):
    """Tall oval tail lamps: a stretched hole with a dark bowl and a domed lens."""
    from mathutils import Matrix, Vector
    from kit_core import boolean, bvh_of, cast
    from kit_cut import cylinder
    from kit_parts import revolve
    R, T = REF, TAILLIGHT
    out = []
    r = R.W(T['r'], 'back')
    for sgn, tag in ((1, 'L'), (-1, 'R')):
        tree = bvh_of([body])
        x = sgn * R.W(abs(T['u'] - R.back['centre']), 'back')
        d = Vector((0, -1, 0))
        P, n = cast(tree, Vector((x, 6.0, R.Zf(T['v'], 'back'))), d)
        a = (n * 0.4 + (-d) * 0.6).normalized()
        st = Matrix.Translation(P) @ Matrix.Diagonal((1, 1, T['tall'], 1)) @ Matrix.Translation(-P)
        cut = cylinder('tail_hole', P, a, r * 1.08, 0.07, [M['trim']], segs=18)
        cut.data.transform(st)
        boolean(body, cut)
        prof = [(-0.03, 0), (-0.03, r)] + [(-0.006 + r * 0.4 * math.sin(t * math.pi / 8), r * math.cos(t * math.pi / 8)) for t in range(1, 4)] + [(-0.006 + r * 0.4, 0)]
        lens = revolve(f'tail{tag}_lens', prof, P, a, [M['lamp_rear']], segs=18)
        lens.data.transform(st)
        out.append(lens)
    return out


def seams(body, M):
    from mathutils import Vector
    from kit_core import boolean, bvh_of
    from kit_cut import groove, smooth_outline
    R = REF
    tree = bvh_of([body])
    half = [(R.X(u, 'back'), R.Zf(v, 'back')) for u, v in TRUNK_SEAM]
    full = half + [(-a, b) for a, b in reversed(half[1:-1])]
    line = smooth_outline(full, n=26, closed=True)
    boolean(body, groove('trunk', tree, line, lambda a, b: Vector((a, 3.0, b)), (0, -1, 0), 0.009, 0.012, [M['trim']], closed=True))


def sticker(name, tree, c, ra, rb, to3d, d, mats, n=12, lift=0.006):
    """A flush disc lying on the body (no boolean). The centre is found along the view ray; the
    rim is laid out in the tangent plane there and dropped onto the surface along the normal, so
    dots stay round on curved panels."""
    import bmesh
    from mathutils import Vector
    from kit_core import cast, obj_from_bm
    d = Vector(d).normalized()
    P, N = cast(tree, to3d(*c) - d * 3.0, d)
    if P is None:
        return None
    up = Vector((0, 0, 1)) if abs(N.z) < 0.8 else Vector((0, 1, 0))
    u = up.cross(N).normalized()
    v = N.cross(u).normalized()
    if abs(d.z) > 0.5:      # top view: a = X, b = Y
        u, v = Vector((1, 0, 0)), Vector((0, 1, 0))
        u = (u - N * u.dot(N)).normalized()
        v = N.cross(u).normalized()
    bm = bmesh.new()
    centre = bm.verts.new(P + N * lift)
    rings = []
    for f in (0.55, 1.0):
        ring = []
        for k in range(n):
            q = P + (u * ra * math.cos(2 * math.pi * k / n) + v * rb * math.sin(2 * math.pi * k / n)) * f
            hit, nrm = cast(tree, q + N * 0.4, -N)
            if hit is None:
                bm.free()
                return None
            ring.append(bm.verts.new(hit + nrm * lift))
        rings.append(ring)
    for k in range(n):
        k1 = (k + 1) % n
        bm.faces.new((centre, rings[0][k], rings[0][k1]))
        bm.faces.new((rings[0][k], rings[1][k], rings[1][k1], rings[0][k1]))
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    o = obj_from_bm(name, bm, mats)
    if sum(p.normal.dot(N) for p in o.data.polygons) < 0:
        o.data.flip_normals()
    for p in o.data.polygons:
        p.use_smooth = True
    return o


def dots(body, M):
    """Polka dots: flush stickers projected from the side (mirrored), top, front and back."""
    from mathutils import Vector
    from kit_core import bvh_of
    from kit_parts import mirror_obj
    R = REF
    tree = bvh_of([body])
    dm = [M['detail-dot']]
    views = [
        ([(R.side_pt(x, y), r * R.s, r * R.s) for x, y, r in DOTS_SIDE], lambda a, b: Vector((2.5, a, b)), (-1, 0, 0), True),
        ([((R.W(u), R.Y(x)), R.W(r), r * R.s) for u, x, r in DOTS_TOP], lambda a, b: Vector((a, b, 4.0)), (0, 0, -1), False),
        ([((R.X(u), R.Zf(v)), R.W(r), R.W(r) * 0.8) for u, v, r in DOTS_FRONT], lambda a, b: Vector((a, -3.0, b)), (0, 1, 0), False),
        ([((R.X(u, 'back'), R.Zf(v, 'back')), R.W(r, 'back'), R.W(r, 'back')) for u, v, r in DOTS_BACK],
         lambda a, b: Vector((a, 3.0, b)), (0, -1, 0), False),
    ]
    out = []
    for k, (spots, to3d, d, mirror) in enumerate(views):
        for i, (c, ra, rb) in enumerate(spots):
            o = sticker(f'dot{k}_{i}', tree, c, ra, rb, to3d, d, dm)
            if o is None:
                print('  dot missed', k, i)
                continue
            out += [o, mirror_obj(o, f'dot{k}_{i}m')] if mirror else [o]
    return out


def portholes(body, M):
    """Bulging round side windows: a glass dome with a pale pink ring, set on the cabin flank."""
    from mathutils import Vector
    from kit_core import bvh_of, cast, join
    from kit_parts import mirror_obj, revolve
    R = REF
    tree = bvh_of([body])
    out = []
    for i, (x, y, rg, rr) in enumerate(PORTHOLES):
        Y, Z = R.side_pt(x, y)
        P, n = cast(tree, Vector((5.0, Y, Z)), (-1, 0, 0))
        a = (n * 0.5 + Vector((1, 0, 0)) * 0.5).normalized()
        g = rg * R.s
        h = g * 0.32
        prof = [(-0.05, 0.0), (-0.05, g)] + [(h * math.sin(t * math.pi / 10), g * math.cos(t * math.pi / 10)) for t in range(1, 5)] + [(h, 0.0)]
        dome = revolve(f'port{i}', prof, P + a * 0.004, a, [M['glass']], segs=16)
        tr = (rr - rg) * R.s * 0.75
        rc = (rr + rg) * R.s / 2
        ring = [(0.004 + tr * 0.7 * math.sin(2 * math.pi * k / 6), rc + tr * math.cos(2 * math.pi * k / 6)) for k in range(6)]
        rim = revolve(f'portring{i}', ring, P, a, [M['detail-rim']], segs=16, closed=True)
        o = join([dome, rim], f'port{i}_L')
        out += [o, mirror_obj(o, f'port{i}_R')]
    return out


def plate(body, M):
    from mathutils import Vector
    from kit_core import bvh_of, cast
    from kit_cut import box
    R, P = REF, PLATE
    tree = bvh_of([body])
    zc = R.Zf((P['v0'] + P['v1']) / 2, 'back')
    hit, _n = cast(tree, Vector((0, 6.0, zc)), (0, -1, 0))
    w = R.W((P['u1'] - P['u0']) / 2, 'back')
    h = R.W((P['v1'] - P['v0']) / 2, 'back')
    return box('plate', (-w, hit.y - 0.04, zc - h), (w, hit.y + 0.018, zc + h), [M['detail-rim']])


def bumpers(M):
    from kit_parts import prism
    R = REF
    out = []
    for i, B in enumerate(BUMPERS):
        plan = [(R.W(u), R.Y(x)) for u, x in B['plan']]
        z0, z1 = R.Zs(B['y'][1]), R.Zs(B['y'][0])
        o = prism(f'bumper{i}', plan, z0, z1, [M['detail-bumper']], bevel=0.075, segs=2)
        for v in o.data.vertices:
            x, y, z = v.co
            v.co = (y, z, x)
        out.append(o)
    return out


def fin(M):
    from kit_parts import prism
    R = REF
    w = R.W(FIN_HALF, 'back')
    o = prism('fin', [R.side_pt(x, y) for x, y in FIN], -w, w, [M['paint']], bevel=0.035, segs=3)
    z0, z1 = R.Zs(600), R.Zs(456)
    for v in o.data.vertices:
        t = min(1.0, max(0.0, (v.co.z - z0) / (z1 - z0)))
        v.co.x *= 1.0 - 0.45 * t
    return o


def tube(name, pts, radii, mats, sides=8):
    """A round tube along a 3D polyline with per-point radii, capped at both ends."""
    import bmesh
    from mathutils import Vector
    from kit_core import obj_from_bm
    bm = bmesh.new()
    rings = []
    n = len(pts)
    prev = None
    for i, p in enumerate(pts):
        t = (pts[min(n - 1, i + 1)] - pts[max(0, i - 1)]).normalized()
        # parallel transport: carry the previous side vector along (no twist)
        ref = prev if prev is not None else (Vector((1, 0, 0)) if abs(t.x) < 0.9 else Vector((0, 1, 0)))
        b1 = (ref - t * ref.dot(t)).normalized()
        b2 = t.cross(b1).normalized()
        prev = b1
        rings.append([bm.verts.new(p + (b1 * math.cos(2 * math.pi * k / sides) + b2 * math.sin(2 * math.pi * k / sides)) * radii[i])
                      for k in range(sides)])
    for a, b in zip(rings, rings[1:]):
        for k in range(sides):
            bm.faces.new((a[k], a[(k + 1) % sides], b[(k + 1) % sides], b[k]))
    for r, end in ((rings[0], pts[0] - (pts[1] - pts[0]).normalized() * radii[0] * 0.6),
                   (rings[-1], pts[-1] + (pts[-1] - pts[-2]).normalized() * radii[-1] * 0.8)):
        c = bm.verts.new(end)
        for k in range(sides):
            bm.faces.new((r[k], r[(k + 1) % sides], c))
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    for f in bm.faces:
        f.smooth = True
    return obj_from_bm(name, bm, mats)


def antennae(M):
    """Two curly antennae on the front bubble: a stalk, then an inward spiral tilted out and forward."""
    from mathutils import Vector
    from kit_parts import mirror_obj
    R, A = REF, ANTENNA
    x = R.W(A['u'])
    B = Vector((x, R.Y(A['x']), R.Zs(A['y']) - 0.06))
    T = Vector((x + 0.02, R.Y(A['top_x']), R.Zs(A['top_y'])))
    d = Vector((A['out'], -A['fwd'], 0)).normalized()
    up = Vector((0, 0, 1))
    rc0 = A['curl'] * R.s
    C = T + d * rc0
    pts, rad = [], []
    for k in range(4):
        t = k / 4
        pts.append(B.lerp(T, t) + Vector((0, 0, 0)))
        rad.append(A['r'] * R.s * (1.15 - 0.15 * t))
    steps = 15
    for k in range(steps + 1):
        th = 1.85 * math.pi * k / steps
        rc = rc0 * (1 - 0.55 * k / steps)
        pts.append(C + (-d * math.cos(th) + up * math.sin(th)) * rc)
        rad.append(A['r'] * R.s * (1.0 - 0.15 * k / steps) * (1.25 if k == steps else 1.0))
    o = tube('antenna_L', pts, rad, [M['paint']], sides=7)
    return [o, mirror_obj(o, 'antenna_R')]


def handle(body, M):
    from kit_core import bvh_of
    from kit_parts import capsule_on_surface, mirror_obj
    R, H = REF, HANDLE
    tree = bvh_of([body])
    h = capsule_on_surface('handle_L', tree, (2.5, R.Y(H['x']), R.Zs(H['y'])), (-1, 0, 0), H['len'] * R.s, H['h'] * R.s, 0.03, [M['detail-rim']])
    return [h, mirror_obj(h, 'handle_R')]


def build(stage='all'):
    import kit_build as kb
    from kit_core import join, tris
    spec = __import__(__name__)
    body = kb.body_shell(spec, n=36, K=22, extra_px=(266, 578, 850))
    if stage == 'body':
        return [body]
    M = kb.mats(spec)
    kb.arches(spec, body, M)
    windows(body, M)
    print('  + windows', tris(body))
    out = kb.lamps(type('Heads', (), {'REF': REF, 'HEADLIGHT': HEADLIGHT}), body, M)
    out += oval_taillights(body, M)
    smile(body, M)
    print('  + lamps/smile', tris(body))
    kb.grooves(spec, body, M)
    print('  + door seam', tris(body))
    seams(body, M)
    print('  + trunk seam', tris(body))
    print('  + seams', tris(body))
    out += handle(body, M)
    extra = dots(body, M) + portholes(body, M) + [plate(body, M)] + bumpers(M) + [fin(M)] + antennae(M)
    body = join([body] + extra, 'body')
    from kit_wheels import wheel
    wheels = [wheel(name, c, r, w, side, (M['tyre'], M['rim'], M['trim']), style=RIM_STYLE, segs=16)
              for name, c, r, w, side, _a in kb.wheel_layout(spec)]
    return [body] + out + wheels


def finish(objs):
    import kit_build as kb
    return kb.assemble(objs)
