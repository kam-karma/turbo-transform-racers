"""Kum Böceği / Dune Bug (car-kumbocegi.glb): light-blue fibreglass dune buggy with a white
roll cage, beige side stripe, pod headlights on the front fenders, a tube bumper loop front and
back, open engine bay with twin chrome exhausts, orange dish rims on fat tyres.
Every number is traced from assets/ref/car-kumbocegi-{left,front,back}.png (1024 px images)."""
import math

from kit_ref import Ref

ID = 'kumbocegi'
OUT = 'public/models/car-kumbocegi.glb'

REF = Ref(side={'nose': 36, 'tail': 986, 'ground': 829},
          front={'centre': 512.5, 'ground': 876, 'k': 0.826},
          back={'centre': 510.5, 'ground': 877, 'k': 0.826})

COLORS = {
    'paint': '#7cb4e2',      # light blue body (factory colour)
    'beige': '#e9cf98',      # side stripe (livery)
    'cage': '#dfe4ec',       # roll cage tubes
    'seat': '#5a93cf',       # seats, dash
    'engine': '#4f83bb',     # engine block
    'trim': '#2f4560',       # wells, belly, grille floor (dark navy)
    'tyre': '#3a2f2b',
    'rim': '#f2801c',
    'lamp_front': '#f4f8ff',
    'lamp_rear': '#ff3a2a',
    'chrome': '#d9dde4',
}
LIVERY = ('beige', 'cage', 'seat', 'engine')

BODY_ENDS = (88, 891)
TOP = [(88, 600), (90, 560), (95, 532), (106, 513), (130, 498), (170, 485), (220, 474), (270, 463), (320, 452),
       (345, 446), (360, 448), (371, 462), (379, 488), (390, 508), (410, 516), (480, 518), (560, 512), (588, 500),
       (603, 482), (620, 463), (645, 449), (700, 438), (760, 430), (820, 422), (858, 415), (877, 415), (886, 425),
       (890, 450), (891, 480)]
BOT = [(88, 600), (90, 635), (96, 655), (110, 664), (200, 670), (345, 680), (380, 688), (640, 688), (700, 684),
       (760, 660), (820, 580), (858, 520), (880, 505), (889, 495), (891, 480)]
# front view half-widths (front px) by height (front y px)
ENV = [(760, 205), (700, 230), (640, 290), (600, 318), (560, 327), (500, 330), (440, 327), (400, 318), (380, 300)]
PLAN = {'nose_len': 120, 'nose_q': 2.4, 'tail_len': 40, 'tail_q': 3.0, 'waist': 0.05, 'waist_x': 500, 'waist_w': 110}
SCALE = [(80, 1.0), (900, 1.0)]
CROWN = [(80, 0.14), (360, 0.12), (380, 0.05), (600, 0.05), (640, 0.1), (900, 0.1)]
CROWN_P = 2.2
FLOOR_CROWN = 0.05
# valley between the raised front fenders (bonnet)
BODY = {'dips': [(95, 360, 0.09, 0.72)]}

WHEELS = {
    'front': {'x': 212, 'y': 692, 'r': 137, 'arch': 152},
    'rear': {'x': 772, 'y': 692, 'r': 137, 'arch': 158},
    'outer_half': 375, 'width': 136,
}
STRIPE = {'z0': 614, 'z1': 576, 'x0': 340, 'x1': 660}   # side px
GRILLE = [(512.5, 652, 108, 30, 3.5)]
HEAD_POD = {'x': 143, 'y': 490, 'u': 344.5, 'r': 46}    # side px centre, front u, front px radius


def width_mod(Y, z, w):
    """Narrower valances below the fenders in front of the front wheels and behind the rear ones."""
    R = REF
    low = 1 - _smooth(R.Zf(600), R.Zf(560), z)
    ends = 1 - _smooth(R.Y(300), R.Y(380), Y) * (1 - _smooth(R.Y(640), R.Y(700), Y))
    return w * (1 - 0.32 * low * ends)


def _smooth(a, b, x):
    t = min(1.0, max(0.0, (x - a) / (b - a)))
    return t * t * (3 - 2 * t)


def build(stage='all'):
    import offroad as ofr
    spec = __import__(__name__)
    body = ofr.body(spec, n=42, K=20, extra_px=(372, 380, 600, 345))
    if stage == 'body':
        return [body]
    return [body] + parts(spec, body, ofr)


def head_pod(name, centre, r, M):
    """Round headlight pod pointing forward (-Y): painted shell, chrome lip, glowing lens."""
    import offroad as ofr
    c = centre
    shell = ofr.revolve(name + '_pod', [(-0.17, 0), (-0.165, r * 0.35), (-0.14, r * 0.7), (-0.09, r * 0.95), (-0.03, r),
                                        (0.0, r * 0.98), (0.008, r * 0.9), (0.0, r * 0.84)], c, (0, -1, 0), [M['paint']], segs=18)
    lip = ofr.torus(name + '_lip', (c[0], c[1] - 0.004, c[2]), (0, -1, 0), r * 0.87, r * 0.07, [M['chrome']], segs=18, rsegs=6)
    lens = ofr.revolve(name + '_lens', [(-0.01, r * 0.84), (0.012, r * 0.72), (0.026, r * 0.45), (0.032, 0)], c, (0, -1, 0),
                       [M['lamp_front']], segs=18)
    return shell, lip, lens


def parts(spec, body, ofr):
    import kit_build as kb
    from kit_core import boolean, join
    from kit_cut import box
    R = spec.REF
    M = ofr.mats(spec.COLORS, LIVERY)
    Y, Zs, Zf, W, X = R.Y, R.Zs, R.Zf, R.W, R.X

    kb.arches(spec, body, M, inner=0.5)
    half = W(327)
    boolean(body, box('cockpit', (-half + 0.085, Y(380), Zs(560)), (half - 0.085, Y(612), 3), [M['paint-inner']]))
    ofr.recess_slots(spec, body, GRILLE, M['trim'], M['trim'], depth=0.05)
    S = STRIPE
    ofr.band_material(body, Zs(S['z0']), Zs(S['z1']), M['beige'], M['paint'], y0=Y(S['x0']), y1=Y(S['x1']), xmin=0.55)
    from kit_parts import remap_material
    remap_material(body, M['paint-inner'], M['paint'])

    out, names_body, names_trim, names_chrome = [], [], [], []

    def add(o, where):
        {'body': names_body, 'trim': names_trim, 'chrome': names_chrome}[where].append(o.name)
        out.append(o)

    # pod headlights on the fender tops
    P = HEAD_POD
    pods = []
    for sgn, tag in ((1, 'L'), (-1, 'R')):
        c = (sgn * W(abs(P['u'] - R.front['centre'])), Y(P['x']), Zs(P['y']))
        shell, lip, lens = head_pod('head' + tag, c, W(P['r']), M)
        lens.name = 'head' + tag + '_lens'
        out.append(lens)
        pods += [shell, ofr.tube('stalk', [(c[0], c[1] + 0.09, c[2] - 0.05), (c[0], c[1] + 0.13, c[2] - 0.16)], 0.035, [M['paint']], segs=8)]
        add(lip, 'chrome')
    add(join(pods, 'pods'), 'body')

    # small tail lamps under the rear deck lip (the sheet shows none; the game needs lamp_rear)
    from kit_parts import revolve
    for sgn, tag in ((1, 'L'), (-1, 'R')):
        c = (sgn * W(255, 'back'), Y(889), Zs(470))
        o = revolve('tail' + tag + '_lens', [(-0.01, 0.045), (0.006, 0.042), (0.014, 0.028), (0.017, 0)], c, (0, 1, 0), [M['lamp_rear']], segs=14)
        out.append(o)

    # tube bumpers (body colour): front loop with struts, rear hoop
    loop = []
    for i in range(20):
        a = 2 * math.pi * i / 20
        cx, cz = math.cos(a), math.sin(a)
        e = 2.6
        x = math.copysign(abs(cx) ** (2 / e), cx) * W(150)
        z = (Zs(675) + Zs(570)) / 2 + math.copysign(abs(cz) ** (2 / e), cz) * (Zs(570) - Zs(675)) / 2
        loop.append((x, Y(52) + 0.02 * (1 - abs(cz)), z))
    bump = [ofr.tube('loop', loop, 0.042, [M['paint']], segs=9, bend=0.0, closed=True)]
    for s in (1, -1):
        bump.append(ofr.tube('strut', [(s * W(110), Y(56), Zs(662)), (s * W(110), Y(104), Zs(655))], 0.036, [M['paint']], segs=8, caps=False))
    rear = [(W(85, 'back'), Y(870), Zs(690)), (W(75, 'back'), Y(905), Zs(686)), (W(70, 'back'), Y(905), Zs(620)),
            (-W(70, 'back'), Y(905), Zs(620)), (-W(75, 'back'), Y(905), Zs(686)), (-W(85, 'back'), Y(870), Zs(690))]
    bump.append(ofr.tube('rear_loop', rear, 0.042, [M['paint']], segs=9, bend=0.06))
    add(join(bump, 'bumpers'), 'body')

    # roll cage
    xa, xt, xb = W(214), W(203), W(190)
    cage = []
    for s in (1, -1):
        cage.append(ofr.tube('rail', [(s * xa, Y(336), Zs(452)), (s * xt, Y(410), Zs(272)), (s * xb, Y(678), Zs(262)),
                                      (s * xb, Y(672), Zs(445))], 0.043, [M['cage']], segs=9, bend=0.09))
        cage.append(ofr.tube('brace', [(s * xb, Y(690), Zs(272)), (s * xb, Y(800), Zs(432))], 0.04, [M['cage']], segs=9))
    cage.append(ofr.tube('cross_f', [(xt, Y(408), Zs(276)), (-xt, Y(408), Zs(276))], 0.04, [M['cage']], segs=9, caps=False))
    cage.append(ofr.tube('cross_r', [(xb, Y(678), Zs(264)), (-xb, Y(678), Zs(264))], 0.04, [M['cage']], segs=9, caps=False))
    add(join(cage, 'cage'), 'body')

    # interior: seats, dash, steering wheel
    inner = []
    for s in (1, -1):
        inner.append(ofr.seat('seat', s * W(100, 'back'), Y(462), Y(610), Zs(561), Zs(498), Zs(398), W(78, 'back'), [M['seat']],
                              back_t=Y(610) - Y(582), tilt=24))
    sx = W(97)
    inner.append(ofr.rbox('dash', (-W(327) + 0.1, Y(368), Zs(500)), (W(327) - 0.1, Y(385), Zs(452)), 0.012, [M['seat']]))
    inner.append(ofr.steering_wheel('steer', (sx, Y(414), Zs(440)), (0, 0.87, 0.49), 0.17, [M['seat']], column_to=(sx, Y(368), Zs(468)),
                                    r=0.022))
    add(join(inner, 'interior'), 'body')

    # belly pan, engine block, exhausts
    under = [ofr.rbox('belly', (-W(207), Y(110), Zs(717)), (W(207), Y(870), Zs(650)), 0.04, [M['trim']])]
    add(join(under, 'under'), 'trim')
    eng = [ofr.rbox('engine', (-W(185, 'back'), Y(820), Zs(668)), (W(185, 'back'), Y(898), Zs(512)), 0.04, [M['engine']])]
    eng.append(ofr.rbox('filter', (-W(62, 'back'), Y(852), Zs(612)), (W(62, 'back'), Y(915), Zs(518)), 0.035, [M['engine']]))
    add(join(eng, 'engine'), 'body')
    pipes = []
    for s in (1, -1):
        pts = [(s * W(70, 'back'), Y(880), Zs(660)), (s * W(118, 'back'), Y(925), Zs(650)), (s * W(158, 'back'), Y(978), Zs(585))]
        pipes.append(ofr.tube('pipe', pts, 0.048, [M['chrome']], segs=10, bend=0.06, caps=False))
        a, b = pts[-1], pts[-2]
        from mathutils import Vector
        d = (Vector(a) - Vector(b)).normalized()
        pipes.append(ofr.revolve('pipe_end', [(-0.04, 0.036), (0.0, 0.036), (0.0, 0)], Vector(a) - d * 0.01, d, [M['trim']], segs=10))
    add(join(pipes, 'exhaust_pipes'), 'chrome')

    spec._EXTRA = (names_body, names_trim, names_chrome)
    return out + ofr.wheels(spec, M, style='dish', rim_frac=0.52, groove=0.045, segs=22, holes=6)


def finish(objs):
    import offroad as ofr
    spec = __import__(__name__)
    eb, et, ec = getattr(spec, '_EXTRA', ([], [], []))
    return ofr.finish(objs, extra_body=eb, extra_trim=et, extra_chrome=ec)
