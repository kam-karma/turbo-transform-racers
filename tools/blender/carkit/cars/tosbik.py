"""Tosbik / Tortoise (car-tosbik.glb): small lifted orange pickup. Cream roof cap and side flash,
bulging fenders, open bed, dark-grey bull bar, round headlights, tall tail lamps, coil springs
and axles visible under the lifted body, chunky tyres on dark-grey dish rims.
Every number is traced from assets/ref/car-tosbik-{left,front,back}.png (1024 px images)."""
import math

from kit_ref import Ref

ID = 'tosbik'
OUT = 'public/models/car-tosbik.glb'

REF = Ref(side={'nose': 57, 'tail': 967, 'ground': 851},
          front={'centre': 512, 'ground': 880, 'k': 0.941},
          back={'centre': 510.5, 'ground': 880, 'k': 0.941})

COLORS = {
    'paint': '#e8711f',      # orange (factory colour)
    'cream': '#efe5c6',      # roof cap and side flash (livery)
    'glass': '#8ea8bf',
    'trim': '#2c2c31',
    'trim_bar': '#4d5059',   # bull bar, handles
    'tyre': '#2b2a2a',
    'rim': '#5e6270',
    'lamp_front': '#fffbe8',
    'lamp_rear': '#ff3326',
    'chrome': '#d9dde4',
}
LIVERY = ('cream',)

BODY_ENDS = (58, 928)
# side view silhouette: bonnet, cab (greenhouse), bed rail, tail bumper
TOP = [(58, 600), (60, 578), (68, 563), (90, 557), (96, 530), (99, 490), (104, 458), (114, 442), (150, 426), (200, 416),
       (250, 410), (300, 405), (318, 399), (330, 362), (342, 310), (356, 258), (368, 222), (378, 204), (392, 197),
       (450, 195), (550, 195), (605, 197), (620, 204), (627, 222), (630, 260), (632, 340), (633, 400), (636, 416),
       (650, 420), (760, 420), (880, 420), (898, 423), (905, 435), (907, 470), (908, 540), (912, 556), (922, 565),
       (927, 580), (928, 595)]
BOT = [(58, 600), (61, 622), (72, 636), (110, 644), (160, 642), (300, 648), (400, 652), (580, 652), (610, 645),
       (700, 636), (850, 630), (900, 626), (920, 616), (928, 595)]
# front view half-widths (front px) by height (front y px); fenders are added by width_mod
ENV = [(705, 245), (690, 252), (600, 255), (480, 255), (460, 250), (420, 247), (400, 245), (380, 237), (300, 226),
       (220, 215), (190, 210)]
PLAN = {'nose_len': 60, 'nose_q': 2.6, 'tail_len': 30, 'tail_q': 3.0, 'waist': 0.0, 'waist_x': 500, 'waist_w': 100}
BODY = {
    'cabin': (318, 634),
    'belt': [(300, 404), (318, 400), (400, 400), (500, 400), (600, 401), (634, 402), (650, 410)],
    'tub_env_top': 400, 'cab_env_bottom': 392,
    'tub_crown': (0.1, 2.2), 'roof_crown': (0.07, 2.2), 'floor_crown': (0.05, 2.0), 'fillet': 0.2,
    'belt_blend': (0.05, 0.08), 'cabin_ramp': 0.06,
}
# fender bulge: Y ranges (side px) and the front-view band (front y px) where the body widens
FENDERS = [(60, 140, 370, 400), (590, 620, 900, 928)]   # (x0 ramp start, x0 full, x1 full, x1 ramp end)
FENDER_BAND = (470, 490, 680, 700)
FENDER_W = 300 / 255

WHEELS = {
    'front': {'x': 252, 'y': 735, 'r': 116, 'arch': 178},
    'rear': {'x': 722, 'y': 735, 'r': 116, 'arch': 182},
    'outer_half': 331, 'width': 130,
}

SIDE_WINDOW = [(392, 395), (390, 300), (392, 240), (399, 222), (414, 214), (516, 214), (530, 221), (535, 240), (535, 388),
               (528, 399), (402, 401)]
WINDSCREEN = [(320, 366), (315, 300), (317, 240), (323, 214), (342, 204), (420, 201), (505, 200)]
WINDSCREEN_BOTTOM = [(505, 373), (400, 373)]
REAR_WINDOW = {'cx': 510.5, 'cy': 275, 'rx': 152, 'ry': 63, 'sq': 4.2}
DOOR_SEAM = [(394, 418), (393, 500), (394, 600), (402, 622), (420, 629), (530, 629), (548, 621), (554, 600), (555, 500),
             (556, 418)]
BONNET_SEAM = [(298, 400), (303, 425), (316, 444), (338, 456), (420, 460), (512, 461)]
HEADLIGHT = {'u': 322, 'v': 515, 'lens': 31, 'bezel': 41}
TAIL = {'u': 287.5, 'v0': 455, 'v1': 545, 'half': 22}           # back px
ROOF_CREAM = 222                                                 # side px: cream above
FLASH = {'top': ((132, 504), (586, 455)), 'bot': ((132, 534), (586, 489)), 'x0': 120, 'x1': 586}


def _smooth(a, b, x):
    if b == a:
        return 1.0 if x >= b else 0.0
    t = min(1.0, max(0.0, (x - a) / (b - a)))
    return t * t * (3 - 2 * t)


def bulge(Y, z):
    R = REF
    along = 0.0
    for a, b, c, d in FENDERS:
        along = max(along, _smooth(R.Y(a), R.Y(b), Y) * (1 - _smooth(R.Y(c), R.Y(d), Y)))
    y0, y1, y2, y3 = FENDER_BAND
    up = _smooth(R.Zf(y3), R.Zf(y2), z) * (1 - _smooth(R.Zf(y1), R.Zf(y0), z))
    return 1 + (FENDER_W - 1) * along * up


def build(stage='all'):
    import kit_build as kb
    import offroad  # noqa: F401  (1024 px check framing)
    from kit_body import loft, stations
    from kit_core import material
    spec = __import__(__name__)
    R = REF
    top_c, bot_c, width = kb.tub_and_cabin(spec)
    ys = stations(R.Y(BODY_ENDS[0]), R.Y(BODY_ENDS[1]), 38)
    # feature stations inserted (not snapped: the cab back wall needs both 627 and 640)
    for x in (100, 318, 378, 622, 632, 637, 645, 905):
        ys = [y for y in ys if abs(y - R.Y(x)) > 0.012 or y in (ys[0], ys[-1])] + [R.Y(x)]
    ys = sorted(ys)
    paint = material('paint', COLORS['paint'], {'kupaBody': COLORS['paint']})
    body = loft('body', ys, top_c, bot_c, lambda Y, z: width(Y, z) * bulge(Y, z), paint, K=20, relax=1)
    if stage == 'body':
        return [body]
    import offroad as ofr
    return [body] + parts(spec, body, ofr)


def slanted_band(o, top, bot, y0, y1, mat, base, xmin=0.45):
    """Side flash between two straight side-view lines (Y, Z points), exact bisects."""
    import bmesh
    from mathutils import Vector
    from kit_core import bm_of, mat_index, set_bm
    bm = bm_of(o)
    for (ya, za), (yb, zb) in (top, bot):
        d = Vector((0, yb - ya, zb - za)).normalized()
        n = Vector((0, -d.z, d.y))
        geom = bm.verts[:] + bm.edges[:] + bm.faces[:]
        bmesh.ops.bisect_plane(bm, geom=geom, dist=1e-6, plane_co=(0, ya, za), plane_no=n)
    for y in (y0, y1):
        geom = bm.verts[:] + bm.edges[:] + bm.faces[:]
        bmesh.ops.bisect_plane(bm, geom=geom, dist=1e-6, plane_co=(0, y, 0), plane_no=(0, 1, 0))

    def below(line, c):
        (ya, za), (yb, zb) = line
        return c.z < za + (zb - za) * (c.y - ya) / (yb - ya)
    bi, mi = mat_index(o, base), mat_index(o, mat)
    for f in bm.faces:
        c = f.calc_center_median()
        if f.material_index == bi and y0 <= c.y < y1 and abs(c.x) >= xmin and below(top, c) and not below(bot, c) and abs(f.normal.z) < 0.9:
            f.material_index = mi
    set_bm(o, bm)


def seams(spec, body, M, width=0.011, depth=0.012):
    """kit_build.grooves with one boolean per seam and the exact solver's self-intersection mode
    (the plain exact boolean emptied this body)."""
    from mathutils import Vector
    from kit_core import bvh_of
    from kit_cut import groove, mirror_x, smooth_outline
    R = spec.REF
    line = smooth_outline([R.side_pt(x, y) for x, y in DOOR_SEAM], n=18, closed=False)
    g = groove('door_seam', bvh_of([body]), line, lambda a, b: Vector((2.5, a, b)), (-1, 0, 0), width, depth, [M['trim']])
    __import__('offroad').boolean_self(body, mirror_x(g))
    half = [(R.X(u), R.Zf(v)) for u, v in BONNET_SEAM]
    full = half + [(-a, b) for a, b in reversed(half[:-1])]
    line = smooth_outline(full, n=16, closed=False)
    g = groove('bonnet_seam', bvh_of([body]), line, lambda a, b: Vector((a, -3.0, b)), (0, 1, 0), width * 0.8, depth, [M['trim']])
    __import__('offroad').boolean_self(body, g)


def parts(spec, body, ofr):
    import kit_build as kb
    from mathutils import Vector
    from kit_core import boolean, bvh_of, join
    from kit_cut import box
    from kit_parts import capsule_on_surface, mirror_obj, remap_material
    R = spec.REF
    M = ofr.mats(spec.COLORS, LIVERY)
    Y, Zs, Zf, W, X = R.Y, R.Zs, R.Zf, R.W, R.X

    seams(spec, body, M)
    kb.arches(spec, body, M, inner=0.6)
    bed = W(252, 'back') - 0.06
    boolean(body, box('bed', (-bed, Y(645), Zs(532)), (bed, Y(899), 3), [M['paint-inner']]))
    kb.windows(spec, body, M)
    ofr.recess_slots(spec, body, [(512, 537, 100, 24, 4)], M['trim'], M['trim'], depth=0.06)
    ofr.recess_slots(spec, body, [(510.5, 607, 70, 21, 5)], M['trim'], M['trim'], depth=0.02, view='back')
    H = HEADLIGHT
    out = ofr.lamp(spec, body, 'front', H['u'], H['v'], H['lens'], H['bezel'], [M['lamp_front'], M['trim_bar']], M['chrome'],
                   tilt=0.2, depth=0.05, name='head')

    # livery: cream roof cap and the side flash
    ofr.band_material(body, Zs(ROOF_CREAM), 9, M['cream'], M['paint'])
    from kit_core import bm_of, mat_index, set_bm
    bm = bm_of(body)
    pi, ci = mat_index(body, M['paint']), mat_index(body, M['cream'])
    for f in bm.faces:
        if f.material_index == pi and f.calc_center_median().z > Zs(ROOF_CREAM) and Y(360) < f.calc_center_median().y < Y(640):
            f.material_index = ci
    set_bm(body, bm)
    F = FLASH
    slanted_band(body, (R.side_pt(*F['top'][0]), R.side_pt(*F['top'][1])), (R.side_pt(*F['bot'][0]), R.side_pt(*F['bot'][1])),
                 Y(F['x0']), Y(F['x1']), M['cream'], M['paint'])
    remap_material(body, M['paint-inner'], M['paint'])

    names_body, names_trim = [], []

    def add(o, where):
        (names_body if where == 'body' else names_trim).append(o.name)
        out.append(o)

    # door handles (dark grey)
    tree = bvh_of([body])
    h = capsule_on_surface('handle_L', tree, (2.5, Y(510), Zs(478)), (-1, 0, 0), 50 * R.s, 13 * R.s, 0.03, [M['trim_bar']])
    add(join([h, mirror_obj(h, 'handle_R')], 'handles'), 'trim')

    # tail lamps: tall rounded lenses in a dark frame on the bed corners
    T = TAIL
    tl = []
    for sgn, tag in ((1, 'L'), (-1, 'R')):
        x = sgn * W(abs(T['u'] - R.back['centre']), 'back')
        hw = W(T['half'], 'back')
        tl.append(ofr.rbox('tframe', (x - hw - 0.012, Y(899), Zf(T['v1'] + 4, 'back')), (x + hw + 0.012, Y(909), Zf(T['v0'] - 4, 'back')),
                           0.015, [M['trim']], segs=1))
        lens = ofr.rbox('tail' + tag + '_lens', (x - hw, Y(901), Zf(T['v1'], 'back')), (x + hw, Y(911), Zf(T['v0'], 'back')), 0.02,
                        [M['lamp_rear']], segs=2)
        lens.name = 'tail' + tag + '_lens'
        out.append(lens)
    add(join(tl, 'tail_frames'), 'trim')

    # bull bar (dark grey tube) with feet into the chassis
    bar = [(X(362), Y(76), Zf(700)), (X(368), Y(68), Zf(505)), (X(656), Y(68), Zf(505)), (X(662), Y(76), Zf(700))]
    bb = [ofr.tube('bullbar', bar, 0.05, [M['trim_bar']], segs=10, bend=0.1)]
    for s in (1, -1):
        bb.append(ofr.tube('bar_foot', [(s * X(662), Y(76), Zs(675)), (s * X(662), Y(140), Zs(675))], 0.04, [M['trim_bar']], segs=8, caps=False))
    add(join(bb, 'bullbar'), 'trim')

    # lifted chassis: frame rails, axles, diffs, coil springs, links
    ch = [ofr.rbox('rails', (-W(150), Y(110), Zs(692)), (W(150), Y(900), Zs(650)), 0.03, [M['trim']])]
    for wx in (252, 722):
        ch.append(ofr.tube('axle', [(-W(280), Y(wx), Zs(735)), (W(280), Y(wx), Zs(735))], 0.05, [M['trim']], segs=10, caps=False))
        ch.append(ofr.rbox('diff', (-0.17, Y(wx) - 0.15, Zs(790)), (0.17, Y(wx) + 0.15, Zs(715)), 0.06, [M['trim']]))
        for s in (1, -1):
            helix = []
            z0, z1 = Zs(722), Zs(585)
            turns, k = 3.0, 7
            for i in range(int(turns * k) + 1):
                a = 2 * math.pi * i / k
                helix.append((s * 0.52 + 0.075 * math.cos(a), Y(wx) + 0.075 * math.sin(a), z0 + (z1 - z0) * i / (turns * k)))
            ch.append(ofr.tube('spring', helix, 0.018, [M['trim']], segs=4, bend=0.0, caps=False))
    for s in (1, -1):
        ch.append(ofr.tube('link', [(s * W(150), Y(330), Zs(735)), (s * W(150), Y(420), Zs(688))], 0.03, [M['trim']], segs=6))
        ch.append(ofr.tube('link', [(s * W(150), Y(640), Zs(688)), (s * W(150), Y(722) - 0.1, Zs(735))], 0.03, [M['trim']], segs=6))
    ch.append(ofr.rbox('hitch', (-0.12, Y(895), Zs(660)), (0.12, Y(940), Zs(630)), 0.015, [M['trim']], segs=1))
    add(join(ch, 'chassis'), 'trim')

    spec._EXTRA = (names_body, names_trim)
    return out + ofr.wheels(spec, M, style='dish', rim_frac=0.48, groove=0.045, segs=20, holes=5)


def finish(objs):
    import offroad as ofr
    spec = __import__(__name__)
    eb, et = getattr(spec, '_EXTRA', ([], []))
    return ofr.finish(objs, extra_body=eb, extra_trim=et)
