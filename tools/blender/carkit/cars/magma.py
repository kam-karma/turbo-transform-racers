"""Magma (car-magma.glb): orange hot-rod coupe with an exposed chrome engine (blower, scoop,
headers, side stacks), a chrome radiator shell between bucket headlights, small front and big
rear wheels with orange dishes, and a black lower body with flames and lava cracks.
Numbers traced from assets/ref/car-magma-{left,front,back}.png (1024 px; pixel coordinates)."""
import math

from mathutils import Vector

from kit_ref import Ref

ID = 'magma'
OUT = 'public/models/car-magma.glb'

REF = Ref(side={'nose': 59, 'tail': 985, 'ground': 914},
          front={'centre': 517, 'ground': 822, 'k': 0.92},
          back={'centre': 508.5, 'ground': 819, 'k': 0.89})

COLORS = {
    'paint': '#ee5527',
    'detail-black': '#29262d',
    'detail-flame': '#f5821c',
    'detail-flamecore': '#ffc02e',
    'detail-crack': '#f7a431',
    'glass': '#34303c',
    'trim': '#28252b',
    'tyre': '#252329',
    'rim': '#f4761a',
    'chrome': '#d4dbe4',
    'lamp_front': '#f6f3ea',
    'lamp_rear': '#e8242c',
}

# side view: body (cab + rear body, no engine/bumpers/wheels): x_px -> y_px
TOP = [(358, 700), (359, 610), (362, 578), (370, 564), (385, 566), (398, 561), (407, 546), (411, 505), (415, 465),
       (425, 452), (442, 441), (466, 431), (490, 424), (514, 418), (538, 412), (562, 408), (586, 403), (610, 400),
       (634, 398), (658, 396), (682, 398), (694, 405), (706, 419), (718, 438), (730, 462), (740, 490), (750, 506),
       (766, 511), (790, 513), (814, 518), (838, 528), (862, 541), (886, 559), (906, 584), (924, 614), (940, 644),
       (952, 664), (958, 676), (960, 688)]
BOT = [(358, 700), (359, 780), (362, 812), (372, 820), (600, 798), (660, 795), (880, 790), (920, 770), (940, 735),
       (952, 708), (958, 696), (960, 688)]

_KB = 0.89 / 0.92


def _fy(yb):
    """Back-view y -> front-view y at the same height."""
    return 822 - (819 - yb) * _KB


# back view half-widths (the back image shows the body cleanest), converted to front units
ENV = [(_fy(y), h * _KB) for y, h in [(242, 135), (252, 170), (264, 186), (276, 189), (300, 196), (348, 201), (372, 204),
                                      (396, 212), (410, 218), (520, 219), (560, 216), (640, 210), (720, 200)]]

PLAN = {'nose_len': 339, 'nose_q': 3.0, 'tail_len': 95, 'tail_q': 2.5, 'waist': 0.0, 'waist_x': 520, 'waist_w': 100}

BODY = {
    'cabin': (404, 740),
    'belt': [(400, 548), (500, 547), (690, 545), (720, 530), (745, 512)],
    'tub_env_top': 428, 'cab_env_bottom': 418,
    'tub_crown': (0.12, 2.2), 'roof_crown': (0.13, 2.5), 'floor_crown': (0.05, 2.0),
    'cabin_ramp': 0.08,
}

# rear wheel well (side px) and the inner wall (m)
WELL = {'x': 770, 'y': 755, 'r': 168, 'inner': 0.5}

WHEELS = {
    'front': {'x': 198, 'y': 812, 'r': 103, 'outer_half': 322, 'width': 125, 'view': 'front', 'rim_frac': 0.6},
    'rear': {'x': 770, 'y': 755, 'r': 155, 'outer_half': 374.5, 'width': 197, 'view': 'back', 'rim_frac': 0.56},
}

SIDE_WINDOW = [(457, 540), (456, 470), (460, 452), (472, 446), (575, 444), (586, 450), (590, 462), (590, 528), (585, 539),
               (570, 541)]
QUARTER_WINDOW = [(616, 512), (615, 448), (620, 436), (634, 432), (660, 433), (678, 442), (688, 458), (691, 480),
                  (690, 505), (684, 512)]
WINDSCREEN = [(352, 393), (352, 338), (356, 326), (368, 320), (440, 319), (512, 319)]
WINDSCREEN_BOTTOM = [(512, 396), (400, 396)]
REAR_WINDOW = {'cx': 508, 'cy': 310, 'rx': 112, 'ry': 25, 'sq': 4.5}
TAILLIGHT = {'u': 347.5, 'v': 516, 'lens': 23, 'bezel': 30}
TRUNK = {'cy': 417, 'rx': 160, 'ry': 55, 'sq': 5}

DOOR_SEAM = [(437, 437), (433, 520), (433, 700), (437, 748), (452, 763), (520, 765), (598, 758), (614, 745), (620, 700),
             (621, 520), (617, 443), (606, 431)]
HANDLE = {'x': 578, 'y': 571, 'len': 40, 'h': 12}

# two-tone split (side px): black below this line, also run across the cab's front face
SPLIT = [(300, 624), (380, 621), (630, 592), (660, 580), (700, 570), (770, 565), (820, 570), (852, 584), (876, 601),
         (900, 630), (920, 662), (940, 700), (965, 750)]


def _crop(pts, x0=360, y0=560, f=3):
    return [(x0 + X / f, y0 + Y / f) for X, Y in pts]


FLAME = _crop([(95, 755), (88, 560), (88, 380), (120, 335), (175, 310), (215, 285), (248, 228), (240, 300), (205, 345),
               (165, 375), (152, 410), (165, 445), (200, 462), (240, 455), (268, 405), (305, 372), (355, 360), (405, 352),
               (445, 325), (468, 310), (458, 352), (425, 380), (375, 405), (335, 425), (315, 465), (322, 515),
               (350, 540), (348, 640), (340, 720), (330, 755)])
FLAME2 = _crop([(370, 292), (380, 255), (410, 232), (440, 207), (430, 240), (400, 270)])
FLAME_CORE = _crop([(98, 755), (95, 600), (110, 560), (150, 580), (200, 640), (250, 700), (300, 740), (320, 755)])
CRACKS = [_crop(c) for c in (
    [(560, 190), (530, 250), (545, 300), (540, 370), (535, 430), (510, 470), (480, 485), (420, 505), (370, 530)],
    [(545, 300), (600, 290), (650, 290), (700, 240), (730, 210)],
    [(650, 290), (690, 330), (725, 360)],
    [(480, 485), (510, 520), (540, 545), (600, 545), (635, 585)],
    [(600, 545), (605, 500), (630, 465)],
    [(540, 545), (520, 580), (505, 605)],
    [(485, 620), (510, 660), (540, 705)],
)]

# engine bay and front end (side px boxes; half-widths in front px)
ENGINE = {
    'block': {'x': (165, 372), 'y': (600, 722), 'half': 78, 'r': 0.05},
    'covers': {'x': (195, 372), 'y': (600, 690), 'half': 40, 'off': 58, 'tilt': 0.42, 'r': 0.07},
    'blower': {'x': (205, 358), 'y': (528, 600), 'half': 80, 'r': 0.045, 'fins': (240, 270, 300, 330)},
    'scoop': {'x': (190, 356), 'y': (468, 536), 'half': 84, 'r': 0.1, 'holes': (-52, 0, 52), 'hole_r': 21},
    'timing': {'x': (158, 200), 'y': (565, 705), 'half': 60, 'r': 0.04},
}
HEADERS = {'xs': (270, 305, 340), 'top': 690, 'r': 9, 'u0': 96, 'u1': 118, 'drop': 735,
           'collector': [(118, 318, 765), (150, 360, 772), (214, 400, 774), (220, 432, 772)], 'cr': 14}
STACKS = {'x': 376, 'base': (250, 700), 'top': (284, 520), 'r': 17}
GRILLE = {'half': 118, 'x0': 80, 'x1': 152, 'y_top': 595, 'y_bot': 772, 'ring': 11}
HEADLAMP = {'u': 170, 'x': 132, 'y': 690, 'r': 40}
FRAME = {'u': 105, 'x0': 75, 'x1': 380, 'y': 795, 'r': 14}
BUMPER_F = {'u': 168, 'x': 82, 'y': 832, 'rise': 798, 'r': 21}
BUMPER_R = {'half': 232, 'x0': 922, 'x1': 985, 'y0': 682, 'y1': 742, 'r': 0.07}
AXLE_F = {'r': 11, 'rods': ((0.78, 198, 812), (0.3, 340, 798))}


def _materials():
    import kit_build as kb
    return kb.mats(__import__(__name__))


def wells(spec, body, M):
    from kit_core import boolean, join
    from kit_cut import cylinder
    R = spec.REF
    W = spec.WELL
    cut = []
    for sg in (1, -1):
        L = 2.0
        cut.append(cylinder('well', (sg * (W['inner'] + L / 2), R.Y(W['x']), R.Zs(W['y'])), 'X', W['r'] * R.s, L, [M['trim']], segs=28))
    boolean(body, join(cut, 'wells'))


def windows(spec, body, M):
    import kit_build as kb
    from kit_core import boolean, bvh_of
    from kit_cut import mirror_x, recess, smooth_outline
    R = spec.REF
    kb.windows(spec, body, M)
    tree = bvh_of([body])
    ol = smooth_outline([R.side_pt(x, y) for x, y in spec.QUARTER_WINDOW], n=32)
    o = recess('win_q', tree, ol, lambda a, b: Vector((2.5, a, b)), (-1, 0, 0), 0.016, [M['glass'], M['trim']], spacing=0.07)
    boolean(body, mirror_x(o))


def seams(spec, body, M):
    import kit_build as kb
    from kit_core import boolean, bvh_of, join
    from kit_cut import groove, mirror_x, round_outline, smooth_outline
    R = spec.REF
    kb.grooves(spec, body, M)
    tree = bvh_of([body])
    T = spec.TRUNK
    ol = round_outline(0.0, R.Zf(T['cy'], 'back'), R.W(T['rx'], 'back'), R.W(T['ry'], 'back'), n=22, squircle=T['sq'])
    cut = [groove('trunk', tree, ol, lambda a, b: Vector((a, 3.0, b)), (0, -1, 0), 0.009, 0.01, [M['trim']], closed=True)]
    # two-tone split: a fine dark seam along the boundary on both flanks and across the cab front
    line = smooth_outline([R.side_pt(x, y) for x, y in spec.SPLIT], n=20, closed=False)
    g = groove('split', tree, line, lambda a, b: Vector((2.5, a, b)), (-1, 0, 0), 0.006, 0.008, [M['trim']])
    cut.append(mirror_x(g))
    z = R.Zs(spec.SPLIT[1][1])
    front = [(x / 10.0, z) for x in range(-6, 7)]
    cut.append(groove('split_f', tree, front, lambda a, b: Vector((a, -3.0, b)), (0, 1, 0), 0.006, 0.008, [M['trim']]))
    for c in cut:
        boolean(body, c)


def two_tone(spec, body, M):
    from ckit_c import side_classify
    from kit_ref import Curve
    R = spec.REF
    c = Curve(spec.SPLIT)
    side_classify(body, M['paint'], M['detail-black'], c, R.side_px)


def livery(spec, body, M):
    """Flames (orange with a yellow core) and lava cracks: thin painted-on shells, both flanks."""
    from ckit_c import decal_shell, ribbon
    from kit_core import bvh_of, join
    from kit_cut import mirror_x
    R = spec.REF
    tree = bvh_of([body])
    to3d = lambda a, b: Vector((2.5, a, b))  # noqa: E731
    out = []
    for pts, mat, off in ((spec.FLAME, 'detail-flame', 0.004), (spec.FLAME2, 'detail-flame', 0.004), (spec.FLAME_CORE, 'detail-flamecore', 0.006)):
        out.append(decal_shell('flame', tree, [R.side_pt(x, y) for x, y in pts], to3d, (-1, 0, 0), off, [M[mat]], spacing=0.05))
    for line in spec.CRACKS:
        ol = ribbon([R.side_pt(x, y) for x, y in line], 2.6 * R.s)
        out.append(decal_shell('crack', tree, ol, to3d, (-1, 0, 0), 0.007, [M['detail-crack']], spacing=1.0))
    return mirror_x(join(out, 'livery'))


def _box(spec, M, name, d, mat, sides=2):
    from ckit_c import rbox
    R = spec.REF
    x0, x1 = d['x']
    y0, y1 = d['y']
    h = R.W(d['half'])
    return rbox(name, (-h, R.Y(x0), R.Zs(y1)), (h, R.Y(x1), R.Zs(y0)), d['r'], [M[mat]], segs=sides)


def valve_covers(spec, M, d):
    """Two chrome valve covers leaning out from the V of the block."""
    from mathutils import Matrix
    from ckit_c import rbox
    R = spec.REF
    out = []
    for sg in (1, -1):
        h = R.W(d['half'])
        o = rbox('cover', (-h, R.Y(d['x'][0]), R.Zs(d['y'][1])), (h, R.Y(d['x'][1]), R.Zs(d['y'][0])), d['r'], [M['chrome']], segs=2)
        zc = (R.Zs(d['y'][0]) + R.Zs(d['y'][1])) / 2
        m = Matrix.Translation((sg * R.W(d['off']), 0, zc)) @ Matrix.Rotation(-sg * d['tilt'], 4, 'Y') @ Matrix.Translation((0, 0, -zc))
        o.data.transform(m)
        out.append(o)
    return out


def engine(spec, M):
    from ckit_c import Pt, fillet, rbox, tube
    from kit_cut import cylinder
    R = spec.REF
    P = Pt(R)
    E = spec.ENGINE
    out = [_box(spec, M, 'block', E['block'], 'trim'), *valve_covers(spec, M, E['covers']),
           _box(spec, M, 'blower', E['blower'], 'chrome', 2), _box(spec, M, 'scoop', E['scoop'], 'chrome', 3),
           _box(spec, M, 'timing', E['timing'], 'trim')]
    B = E['blower']
    h = R.W(B['half']) + 0.025
    for x in B['fins']:
        out.append(rbox('fin', (-h, R.Y(x - 3), R.Zs(B['y'][1] - 4)), (h, R.Y(x + 3), R.Zs(B['y'][0] + 4)), 0.012, [M['chrome']], segs=1))
    S = E['scoop']
    zc = R.Zs(sum(S['y']) / 2)
    for u in S['holes']:
        c = (R.W(u), R.Y(S['x'][0]) + 0.01, zc)
        out.append(cylinder('hole', c, 'Y', R.W(S['hole_r']), 0.05, [M['trim']], segs=14))
    # headers: three primaries per side into a collector that sweeps back past the door
    H = spec.HEADERS
    for sg in (1, -1):
        for i, x in enumerate(H['xs']):
            path = [P(sg * H['u0'], x, H['top'] - 4), P(sg * (H['u0'] + 14), x - 4, H['drop'] - 12),
                    P(sg * H['u1'], x + 4, H['drop'] + 14), P(sg * H['u1'], H['collector'][0][1] + 6 * i, H['collector'][0][2] - 3)]
            out.append(tube('header', fillet(path, 0.07, 2), H['r'] * R.s, [M['chrome']], sides=7))
        col = [P(sg * u, x, y) for u, x, y in H['collector']]
        cr = H['cr'] * R.s
        out.append(tube('collector', fillet(col, 0.12, 3), cr, [M['chrome']], sides=10, caps=False))
        d = (col[-1] - col[-2]).normalized()
        out.append(tube('tip', [col[-1] - d * 0.05, col[-1] + d * 0.01], [cr * 1.05, cr * 1.3], [M['chrome']], sides=10, caps=False))
        out.append(cylinder('tip_in', col[-1] - d * 0.01, d, cr * 1.0, 0.012, [M['trim']], segs=10))
    # side stacks (front/back views): tall chrome pipes leaning out beside the cowl
    St = spec.STACKS
    for sg in (1, -1):
        a = P(sg * St['base'][0], St['x'], St['base'][1])
        b = P(sg * St['top'][0], St['x'], St['top'][1])
        out.append(tube('stack', [a, b], St['r'] * R.s, [M['chrome']], sides=12, caps=False))
        out.append(cylinder('stack_in', b, (b - a).normalized(), St['r'] * R.s * 0.8, 0.02, [M['trim']], segs=12))
    return out


def front_end(spec, M):
    from ckit_c import Pt, extrude_y, fillet, rbox, tube
    from kit_parts import revolve
    R = spec.REF
    P = Pt(R)
    G = spec.GRILLE
    h = R.W(G['half'])
    zt, zb = R.Zs(G['y_top']), R.Zs(G['y_bot'])

    def shell(hw, top, bot, n=10):
        # straight sides, an arched top
        pts = [(hw, bot)]
        for i in range(n + 1):
            a = math.pi * i / n
            pts.append((hw * math.cos(a), top - (hw * 0.55) * (1 - math.sin(a)) * 0.6))
        pts.append((-hw, bot))
        return pts
    out = [extrude_y('grille_shell', shell(h, zt, zb), R.Y(G['x0']) + 0.03, R.Y(G['x1']), [M['chrome']], bevel=0.03, segs=2)]
    inner = shell(h - R.W(G['ring']) * 2.2, zt - R.W(G['ring']) * 2.2, zb + R.W(G['ring']) * 1.6)
    out.append(extrude_y('grille', inner, R.Y(G['x0']), R.Y(G['x0']) + 0.06, [M['trim']], bevel=0.01, segs=1))
    hw_in = h - R.W(G['ring']) * 2.2
    for i in range(1, 6):
        x = -hw_in + 2 * hw_in * i / 6
        out.append(rbox('slat', (x - 0.012, R.Y(G['x0']) - 0.012, zb + 0.08), (x + 0.012, R.Y(G['x0']) + 0.02, zt - 0.1), 0.008, [M['trim']], segs=1))
    # bucket headlights on stalks
    L = spec.HEADLAMP
    r = L['r'] * R.s
    for sg in (1, -1):
        c = P(sg * L['u'], L['x'], L['y'])
        bowl = [(-r * 0.9, 0.0)] + [(-r * 0.9 * math.cos(math.pi / 2 * i / 4), r * math.sin(math.pi / 2 * i / 4)) for i in range(1, 5)] + [(0.02, r * 0.98), (0.03, r * 0.86)]
        out.append(revolve('lampbowl', bowl, c, (0, -1, 0), [M['chrome']], segs=18))
        lens = [(0.012, 0.0), (0.012, r * 0.86)] + [(0.012 + r * 0.22 * math.sin(math.pi / 2 * i / 3), r * 0.86 * math.cos(math.pi / 2 * i / 3)) for i in range(1, 4)]
        lens[-1] = (lens[-1][0], 0.0)
        out.append(revolve('head_lens', lens, c, (0, -1, 0), [M['lamp_front']], segs=18))
        out.append(tube('lampstalk', [c + Vector((0, r * 0.6, -r * 0.3)), P(sg * (G['half'] - 4), G['x0'] + 30, L['y'] + 30)], 0.025, [M['chrome']], sides=6))
    # frame rails, front bumper, front axle with hairpin rods
    F = spec.FRAME
    for sg in (1, -1):
        out.append(tube('rail', [P(sg * F['u'], F['x0'], F['y']), P(sg * F['u'], F['x1'], F['y'] - 8)], F['r'] * R.s, [M['trim']], sides=8))
    B = spec.BUMPER_F
    path = [P(-B['u'], B['x'] + 6, B['rise']), P(-B['u'], B['x'], B['y']), P(B['u'], B['x'], B['y']), P(B['u'], B['x'] + 6, B['rise'])]
    out.append(tube('bumper_f', fillet(path, 0.18, 3), B['r'] * R.s, [M['trim']], sides=8))
    Wf = spec.WHEELS['front']
    xw = R.W(Wf['outer_half']) - R.W(Wf['width']) / 2
    A = spec.AXLE_F
    out.append(tube('axle_f', [Vector((-xw, R.Y(Wf['x']), R.Zs(Wf['y']))), Vector((xw, R.Y(Wf['x']), R.Zs(Wf['y'])))], A['r'] * R.s, [M['chrome']], sides=8))
    for sg in (1, -1):
        (u0, x0, y0), (u1, x1, y1) = A['rods']
        out.append(tube('rod', [Vector((sg * u0, R.Y(x0), R.Zs(y0))), Vector((sg * u1, R.Y(x1), R.Zs(y1)))], 0.022, [M['chrome']], sides=6))
    Br = spec.BUMPER_R
    hb = R.W(Br['half'], 'back')
    out.append(rbox('bumper_r', (-hb, R.Y(Br['x0']), R.Zs(Br['y1'])), (hb, R.Y(Br['x1']), R.Zs(Br['y0'])), Br['r'], [M['trim']], segs=2))
    return out


def taillights(spec, body, M):
    from ckit_c import tube
    from kit_core import bvh_of, cast
    from kit_parts import lamp
    R = spec.REF
    T = spec.TAILLIGHT
    out = []
    for sg, tag in ((1, 'L'), (-1, 'R')):
        x = sg * R.W(abs(T['u'] - R.back['centre']), 'back')
        tree = bvh_of([body])
        o = Vector((x, 3, R.Zf(T['v'], 'back')))
        P, n = cast(tree, o, (0, -1, 0))
        out += lamp(body, tree, o, (0, -1, 0), R.W(T['lens'], 'back'), [M['lamp_rear']],
                    r_bezel=R.W(T['lens'] + 2, 'back'), depth=0.04, dome=0.3, tilt=0.3, bowl_mat=M['chrome'], name='tail' + tag)
        a = (n * 0.3 + Vector((0, 1, 0)) * 0.7).normalized()
        u = a.cross(Vector((0, 0, 1))).normalized()
        v = a.cross(u)
        rb = R.W((T['lens'] + T['bezel']) / 2 + 1, 'back')
        ring = [P + (u * math.cos(t) + v * math.sin(t)) * rb + a * 0.004 for t in [2 * math.pi * i / 16 for i in range(16)]]
        out.append(tube('tail_bezel', ring, R.W((T['bezel'] - T['lens']) / 2, 'back') * 0.9, [M['chrome']], sides=6, closed=True))
    return out


def wheels(spec, M):
    from ckit_c import balloon_tyre, dish_rim, wheel_obj
    R = spec.REF
    out = []
    for axle, tag in (('front', 'F'), ('rear', 'R')):
        a = spec.WHEELS[axle]
        w = R.W(a['width'], a['view'])
        outer = R.W(a['outer_half'], a['view'])
        Rr = a['r'] * R.s
        rim_r = Rr * a['rim_frac']
        lugs = {'n': 16 if axle == 'rear' else 12, 'h': 0.035 if axle == 'rear' else 0.028, 'span': 0.42, 'slant': 0.35}

        def build(bm, Rr=Rr, rim_r=rim_r, w=w, lugs=lugs):
            balloon_tyre(bm, Rr, w, rim_r, segs=22 if Rr > 0.45 else 20, mi=0, lugs=lugs, crown=0.06)
            dish_rim(bm, rim_r * 1.02, w / 2 - 0.05, segs=18, mi=1, mi_dark=2, cap=0.42)
        for side, lr in ((1, 'L'), (-1, 'R')):
            c = (side * (outer - w / 2), R.Y(a['x']), R.Zs(a['y']))
            out.append(wheel_obj(f'wheel_{tag}{lr}', c, side, (M['tyre'], M['rim'], M['trim']), build))
    return out


def build(stage='all'):
    from ckit_c import body_loft, use_ref_px
    from kit_core import bvh_of, tris
    from kit_parts import capsule_on_surface, mirror_obj
    use_ref_px(1024, beauty_z=0.75, beauty_dist=10.0)
    spec = __import__(__name__)
    M = _materials()
    body = body_loft(spec, 358, 960, n=36, K=20, extra_px=(404, 412, 690, 742))
    print('  body loft', tris(body))
    if stage == 'body':
        return [body]
    wells(spec, body, M)
    print('  + wells', tris(body))
    windows(spec, body, M)
    print('  + windows', tris(body))
    out = taillights(spec, body, M)
    print('  + lamps', tris(body))
    seams(spec, body, M)
    print('  + seams', tris(body))
    two_tone(spec, body, M)
    print('  + wells, windows, lamps, seams', tris(body))
    out.append(livery(spec, body, M))
    R = spec.REF
    H = spec.HANDLE
    h = capsule_on_surface('handle_L', bvh_of([body]), (2.5, R.Y(H['x']), R.Zs(H['y'])), (-1, 0, 0), H['len'] * R.s, H['h'] * R.s, 0.03, [M['chrome']])
    out += [h, mirror_obj(h, 'handle_R')]
    return [body] + out + engine(spec, M) + front_end(spec, M) + wheels(spec, M)


def finish(objs):
    from ckit_c import finish as fin
    return fin(objs)
