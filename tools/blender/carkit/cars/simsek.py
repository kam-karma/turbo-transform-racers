"""Şimşek / Bolt (car-simsek.glb): a white open-wheel formula racer with a blue-helmeted driver,
blue lightning livery, front and rear wings and exposed wheels on suspension arms.
Every number is traced from assets/ref/car-simsek-{left,front,back}.png (1024 px images).

The body is not a two-volume car, so this spec builds its own shell: a narrow monocoque (nose,
cockpit surround, engine cover) blended with a smooth max into two side pods. The kit supplies
the loft, the cutters, the wheels and the lamps."""
import math

import kit_check
from kit_ref import Curve, Ref

ID = 'simsek'
OUT = 'public/models/car-simsek.glb'

# the simsek references are 1024 px (the hero's are 1376): frame the check renders to match
_ortho = kit_check.ortho
kit_check.ortho = lambda ref, d, prefix, img_px=1024, res=768: _ortho(ref, d, prefix, img_px, res)

REF = Ref(side={'nose': 57, 'tail': 967, 'ground': 614},
          front={'centre': 515.5, 'ground': 813, 'k': 0.69},
          back={'centre': 510.5, 'ground': 815, 'k': 0.69})

COLORS = {
    'paint': '#eef1f6',
    'detail-blue': '#1f6fe8',
    'detail-helmet': '#2a78f0',
    'detail-suit': '#173c8c',
    'glass': '#12151d',
    'trim': '#24272e',
    'tyre': '#1a1b20',
    'rim': '#2273ee',
    'lamp_rear': '#ff3236',
    'chrome': '#cfd4dc',
}

# side view: centre-line silhouette of the shell (no wings, airbox, helmet or wheels)
BODY_END = 906
TOP = [(57, 485), (60, 474), (70, 465), (90, 456), (120, 446), (160, 433), (200, 420), (250, 405), (300, 393),
       (350, 384), (400, 378), (440, 375), (470, 378), (530, 382), (590, 379), (603, 360), (615, 336), (630, 324),
       (650, 320), (700, 322), (730, 334), (760, 349), (800, 374), (840, 398), (870, 410), (893, 420), (900, 432),
       (904, 455), (906, 490)]
BOT = [(57, 485), (62, 494), (75, 500), (100, 505), (150, 508), (200, 510), (260, 513), (330, 520), (375, 535),
       (400, 552), (450, 557), (690, 557), (760, 559), (860, 559), (895, 557), (902, 545), (906, 490)]

# plan half-widths (front px) along the car (side x px): monocoque, side pods, pod top (side y px)
CHASSIS = [(57, 0), (60, 22), (68, 38), (85, 50), (120, 62), (200, 72), (300, 80), (380, 92), (430, 108),
           (460, 115), (600, 117), (650, 124), (720, 132), (800, 140), (870, 136), (906, 100)]
PODS = [(395, 0), (402, 140), (412, 210), (430, 243), (460, 255), (650, 255), (700, 228), (760, 196), (860, 184),
        (885, 170), (906, 120)]
POD_TOP = [(395, 452), (410, 448), (430, 444), (500, 433), (600, 420), (700, 410), (760, 410), (880, 420),
           (905, 426)]
CROWN = {'top': (0.11, 2.0), 'floor': (0.05, 2.0), 'pod_top': (0.11, 2.2), 'pod_floor': (0.05, 2.0), 'blend': 0.07}

# wheels: side px centre / radius; front px outer half-width and tyre width (per axle)
WHEELS = {
    'front': {'x': 290, 'y': 524, 'r': 90, 'outer': 360, 'width': 145, 'view': 'front'},
    'rear': {'x': 784, 'y': 506, 'r': 108, 'outer': 375, 'width': 180, 'view': 'back'},
    'rim_frac': 0.62,
}

COCKPIT = {'x': 530, 'half_len': 76, 'half_w': 84, 'sq': 2.6, 'depth': 0.3}
HELMET = {'x': 568, 'y': 336, 'r': 49, 'half_w': 60}
AIRBOX = {'side': [(636, 332), (638, 292), (644, 270), (660, 259), (690, 257), (708, 265), (720, 290), (728, 332)],
          'half': 50, 'hole_y': 296, 'hole_r': 27}
INTAKE = {'u': 355, 'v': 640, 'rx': 52, 'ry': 46, 'sq': 3.2, 'depth': 0.12}

# rear wing (stock_spoiler): end plates and blade (side px), span and posts (back px)
WING = {'plate': (876, 322, 90, 82, 2.2), 'plate_in': 210, 'plate_out': 265,
        'blade': (870, 336, 72, 26, 2.4), 'blade_half': 215,
        'post_u': 49, 'post_w': 13.5, 'post': [(826, 350), (856, 350), (892, 418), (860, 418)]}
# front wing (body): main plane, end plates, blue flaps (side px), spans (front px)
FRONT_WING = {'plane': [(68, 549), (76, 541), (184, 541), (190, 550), (184, 563), (76, 564)], 'plane_half': 268,
              'plate': [(68, 515), (76, 505), (178, 505), (187, 515), (187, 557), (178, 566), (76, 566), (68, 557)],
              'plate_in': 266, 'plate_out': 300,
              'flap': [(88, 532), (178, 522), (186, 534), (182, 541), (92, 541)], 'flap_in': 75, 'flap_out': 262,
              'pylon': [(112, 500), (160, 502), (164, 546), (108, 546)], 'pylon_u': 28, 'pylon_w': 8}

# rear: round tail lamps with chrome bezels (back px), rain-light block (side px + back px), diffuser
TAILLIGHT = {'u': 105, 'v': 605, 'lens': 21, 'bezel': 28}
RAIN_LIGHT = {'side': [(896, 428), (924, 428), (927, 448), (924, 468), (896, 468)], 'half': 29, 'r': 13}
DIFFUSER = {'half': 170, 'top_y': 520, 'depth_px': 42, 'fins': []}

# livery (side px): lightning bolt along the nose, two blue panels on the side pod
BOLT = [(108, 472), (170, 452), (230, 436), (290, 421), (350, 406), (413, 389), (396, 408), (460, 407), (540, 407),
        (603, 410), (540, 415), (460, 418), (385, 421), (330, 424), (270, 430), (220, 444), (160, 462)]
POD_A = [(437, 483), (520, 467), (600, 449), (690, 428), (760, 418), (860, 421), (860, 450), (720, 454), (640, 463),
         (545, 478), (520, 484), (495, 545), (437, 545)]
POD_B = [(520, 545), (545, 495), (580, 488), (650, 478), (720, 468), (860, 466), (860, 545)]


# ---------------------------------------------------------------------------------------------
# shell

def _curve_px(pts, fx):
    return Curve([(fx(x), v) for x, v in pts])


def shell_fns(spec):
    """top(Y), bot(Y), width(Y, z) of the formula shell, in metres."""
    from kit_body import crown
    from kit_build import soft_max
    R = spec.REF
    top = Curve([(R.Y(x), R.Zs(y)) for x, y in spec.TOP])
    bot = Curve([(R.Y(x), R.Zs(y)) for x, y in spec.BOT])
    chassis = Curve([(R.Y(x), R.W(h)) for x, h in spec.CHASSIS])
    pods = Curve([(R.Y(x), R.W(h)) for x, h in spec.PODS])
    pod_top = Curve([(R.Y(x), R.Zs(y)) for x, y in spec.POD_TOP])
    C = spec.CROWN

    def width(Y, z):
        zt, zb = top(Y), bot(Y)
        ch = chassis(Y) * crown(zt - z, *C['top']) * crown(z - zb, *C['floor'])
        pw = pods(Y)
        pt = min(pod_top(Y), zt)
        pod = 0.0
        if pw > 1e-4 and z < pt:
            pod = pw * crown(pt - z, *C['pod_top']) * crown(z - zb, *C['pod_floor'])
        return soft_max(ch, pod, C['blend'])
    return top, bot, width


def shell(spec, n=50, K=24):
    from kit_body import loft, stations
    from kit_core import material
    R = spec.REF
    top, bot, width = shell_fns(spec)
    extra = [R.Y(x) for x in (398, 404, 412, 425, 603, 618)]
    ys = stations(R.Y(spec.REF.side['nose']), R.Y(spec.BODY_END), n, extra=extra)
    paint = material('paint', spec.COLORS['paint'], {'kupaBody': spec.COLORS['paint']})
    return loft('body', ys, top, bot, width, paint, K=K, relax=3)


# ---------------------------------------------------------------------------------------------
# cuts into the shell

def cockpit(spec, body, M):
    from mathutils import Vector
    from kit_core import boolean, bvh_of
    from kit_cut import recess, round_outline
    R = spec.REF
    C = spec.COCKPIT
    ol = round_outline(0.0, R.Y(C['x']), R.W(C['half_w']), C['half_len'] * R.s, n=36, squircle=C['sq'])
    cut = recess('cockpit', bvh_of([body]), ol, lambda a, b: Vector((a, b, 3.0)), (0, 0, -1), C['depth'], [M['trim'], M['trim']], spacing=0.06)
    boolean(body, cut)


def pod_intakes(spec, body, M):
    from mathutils import Vector
    from kit_core import boolean, bvh_of
    from kit_cut import mirror_x, recess, round_outline
    R = spec.REF
    I = spec.INTAKE
    ol = round_outline(R.X(I['u']), R.Zf(I['v']), R.W(I['rx']), R.W(I['ry']), n=28, squircle=I['sq'])
    cut = recess('intake', bvh_of([body]), ol, lambda a, b: Vector((a, -3.0, b)), (0, 1, 0), I['depth'], [M['trim'], M['trim']], spacing=0.04)
    boolean(body, mirror_x(cut))


def diffuser(spec, body, M):
    from kit_core import boolean
    from kit_cut import box
    R = spec.REF
    D = spec.DIFFUSER
    tail = R.Y(spec.BODY_END)
    w = R.W(D['half'], 'back')
    boolean(body, box('diffuser', (-w, tail - D['depth_px'] * R.s, -0.2), (w, tail + 0.5, R.Zs(D['top_y'])), [M['trim']]))


def livery(spec, body, M):
    """Blue lightning bolt and pod panels: near-flush recesses (detail-blue), both flanks."""
    from mathutils import Vector
    from kit_core import boolean, bvh_of
    from kit_cut import mirror_x, recess, smooth_outline
    R = spec.REF
    blue = [M['detail-blue'], M['detail-blue']]
    for name, pts, smooth in (('bolt', spec.BOLT, False), ('pod_a', spec.POD_A, False), ('pod_b', spec.POD_B, False)):
        ol = [R.side_pt(x, y) for x, y in pts]
        if smooth:
            ol = smooth_outline(ol, n=48)
        o = recess(name, bvh_of([body]), ol, lambda a, b: Vector((2.5, a, b)), (-1, 0, 0), 0.003, blue, spacing=0.05)
        boolean(body, mirror_x(o))


# ---------------------------------------------------------------------------------------------
# parts

def _ellipse(cx, cy, rx, ry, sq, n=28):
    out = []
    for i in range(n):
        t = 2 * math.pi * i / n
        c, s = math.cos(t), math.sin(t)
        out.append((cx + rx * math.copysign(abs(c) ** (2 / sq), c), cy + ry * math.copysign(abs(s) ** (2 / sq), s)))
    return out


def _side(R, pts):
    return [R.side_pt(x, y) for x, y in pts]


def helmet(spec, M):
    """Driver: a blue helmet (detail-helmet) with a dark visor band (glass), on a suit torso."""
    import bmesh
    from mathutils import Vector
    from kit_core import obj_from_bm
    R = spec.REF
    H = spec.HELMET
    c = Vector((0.0, R.Y(H['x']), R.Zs(H['y'])))
    r = H['r'] * R.s
    rx = R.W(H['half_w']) * 0.95
    bm = bmesh.new()
    bmesh.ops.create_uvsphere(bm, u_segments=20, v_segments=12, radius=1.0)
    for v in bm.verts:
        v.co = Vector((v.co.x * rx, v.co.y * r * 1.02, v.co.z * r * 0.96))
    for f in bm.faces:
        d = f.calc_center_median()
        n = Vector((d.x / rx, d.y / r, d.z / r)).normalized()
        f.material_index = 1 if (n.y < -0.25 and -0.44 < n.z < 0.24) else 0
        f.smooth = True
    bm.transform(__import__('mathutils').Matrix.Translation(c))
    head = obj_from_bm('helmet', bm, [M['detail-helmet'], M['glass']])
    # torso: a short capsule under the helmet, mostly hidden in the cockpit
    from kit_parts import revolve
    prof = [(-0.34, 0), (-0.34, 0.13), (-0.1, 0.15), (0.0, 0.12), (0.06, 0.06), (0.07, 0)]
    torso = revolve('torso', prof, c + Vector((0, 0.06, -r * 0.9)), (0, 0, 1), [M['detail-suit']], segs=12)
    return [head, torso]


def airbox(spec, M):
    from kit_core import boolean
    from kit_cut import cylinder
    from kit_parts import prism
    R = spec.REF
    A = spec.AIRBOX
    w = R.W(A['half'])
    o = prism('airbox', _side(R, A['side']), -w, w, [M['detail-blue']], bevel=0.035, segs=3)
    y0 = R.Y(A['side'][0][0])
    hole = cylinder('airbox_hole', (0, y0, R.Zs(A['hole_y'])), 'Y', R.W(A['hole_r']), 0.18, [M['trim']], segs=20)
    boolean(o, hole)
    return o


def rear_wing(spec, M):
    from kit_core import join
    from kit_parts import prism
    R = spec.REF
    W = spec.WING
    parts = []
    cx, cy, rx, ry, sq = W['plate']
    plate = _side(R, _ellipse(cx, cy, rx, ry, sq, n=22))
    a, b = R.W(W['plate_in'], 'back'), R.W(W['plate_out'], 'back')
    for s in (1, -1):
        parts.append(prism('plate', plate, *sorted((s * a, s * b)), [M['paint']], bevel=0.04, segs=2))
    cx, cy, rx, ry, sq = W['blade']
    bw = R.W(W['blade_half'], 'back')
    parts.append(prism('blade', _side(R, _ellipse(cx, cy, rx, ry, sq, n=16)), -bw, bw, [M['paint']], bevel=0.02, segs=2))
    pu, pw = R.W(W['post_u'], 'back'), R.W(W['post_w'], 'back')
    for s in (1, -1):
        parts.append(prism('post', _side(R, W['post']), s * pu - pw, s * pu + pw, [M['paint']], bevel=0.008))
    return join(parts, 'stock_spoiler')


def front_wing(spec, M):
    from kit_parts import prism
    R = spec.REF
    F = spec.FRONT_WING
    out = []
    w = R.W(F['plane_half'])
    out.append(prism('fw_plane', _side(R, F['plane']), -w, w, [M['paint']], bevel=0.012, segs=2))
    a, b = R.W(F['plate_in']), R.W(F['plate_out'])
    fa, fb = R.W(F['flap_in']), R.W(F['flap_out'])
    pu, pw = R.W(F['pylon_u']), R.W(F['pylon_w'])
    for s in (1, -1):
        out.append(prism('fw_plate', _side(R, F['plate']), *sorted((s * a, s * b)), [M['paint']], bevel=0.035, segs=3))
        out.append(prism('fw_flap', _side(R, F['flap']), *sorted((s * fa, s * fb)), [M['detail-blue']], bevel=0.008))
        out.append(prism('fw_pylon', _side(R, F['pylon']), s * pu - pw, s * pu + pw, [M['paint']], bevel=0.006))
    return out


def wheel_layout(spec):
    """[(name, centre, radius, width, side)] per axle (front and rear tyres differ)."""
    R = spec.REF
    out = []
    for axle, tag in (('front', 'F'), ('rear', 'R')):
        a = spec.WHEELS[axle]
        w = R.W(a['width'], a['view'])
        outer = R.W(a['outer'], a['view'])
        for side, lr in ((1, 'L'), (-1, 'R')):
            out.append((f'wheel_{tag}{lr}', (side * (outer - w / 2), R.Y(a['x']), R.Zs(a['y'])), a['r'] * R.s, w, side))
    return out


def slick(bm, R, w, rim_r, segs=24, mi=0):
    """kit_wheels.tyre without the tread blocks: a formula slick with round shoulders."""
    from kit_wheels import _bridge, _revolve
    h = w / 2
    sw = R - rim_r
    prof = [(-h + 0.03, rim_r), (-h, rim_r + 0.5 * sw), (-h + 0.012, R - 0.05), (-h + 0.045, R - 0.008), (-h + 0.09, R),
            (h - 0.09, R), (h - 0.045, R - 0.008), (h - 0.012, R - 0.05), (h, rim_r + 0.5 * sw), (h - 0.004, rim_r + 0.18 * sw),
            (h - 0.03, rim_r)]
    rings, _ = _revolve(bm, prof, segs)
    faces = []
    for k in range(len(rings)):
        _bridge(bm, rings[k], rings[(k + 1) % len(rings)], segs, mi, faces)


def wheels(spec, M):
    """Fat slicks; the rim is a blue lip ring round a dark hub with a dark centre cap."""
    import bmesh
    from mathutils import Matrix, Vector
    from kit_core import obj_from_bm
    from kit_wheels import rim
    out = []
    for name, c, Rr, w, side in wheel_layout(spec):
        bm = bmesh.new()
        rim_r = Rr * spec.WHEELS['rim_frac']
        slick(bm, Rr, w, rim_r, segs=28, mi=0)
        rim(bm, rim_r * 1.02, w / 2 - 0.035, style='spokes', segs=20, mi=1, mi_dark=2, spokes=0)
        bmesh.ops.remove_doubles(bm, verts=bm.verts, dist=1e-6)
        x_o = w / 2 - 0.035
        for f in bm.faces:
            p = f.calc_center_median()
            if f.material_index == 1 and math.hypot(p.y, p.z) < 0.36 * rim_r and p.x > x_o - 0.065:
                f.material_index = 2    # dark centre cap, as on the sheet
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


def _rod(name, a, b, r, M):
    from mathutils import Vector
    from kit_cut import cylinder
    a, b = Vector(a), Vector(b)
    return cylinder(name, (a + b) / 2, b - a, r, (b - a).length, [M['trim']], segs=8)


def suspension(spec, M, body_w):
    """Double wishbones (two legs each, upper and lower) and a push rod per wheel, in trim."""
    R = spec.REF
    out = []
    for name, c, Rr, w, side in wheel_layout(spec):
        front = name[6] == 'F'
        hub_x = side * (abs(c[0]) - w / 2 + 0.03)
        y = c[1]
        z = c[2]
        spread = 0.2 if front else 0.16
        for dz, rr in ((0.07, 0.022), (-0.06, 0.024)):
            inner_x = side * max(0.05, body_w(y, z + dz) - 0.03)
            for dy in (-spread, spread):
                out.append(_rod('susp', (inner_x, y + dy, z + dz), (hub_x, y, z + dz * 0.8), rr, M))
        top = side * max(0.05, body_w(y, z + 0.16) - 0.04)
        out.append(_rod('susp', (top, y + 0.04, z + 0.16), (hub_x, y, z - 0.04), 0.018, M))
    del R
    return out


def tail_bits(spec, body, M):
    from kit_core import bvh_of
    from kit_parts import exhaust_tip, lamp, prism
    R = spec.REF
    T = spec.TAILLIGHT
    out = []
    for sgn, tag in ((1, 'L'), (-1, 'R')):
        x = sgn * R.W(T['u'], 'back')
        out += lamp(body, bvh_of([body]), (x, 3, R.Zf(T['v'], 'back')), (0, -1, 0), R.W(T['lens'], 'back'),
                    [M['lamp_rear'], M['chrome']], r_bezel=R.W(T['bezel'], 'back'), depth=0.035, dome=0.3, tilt=0.2,
                    bowl_mat=M['trim'], name='tail' + tag)
    L = spec.RAIN_LIGHT
    w = R.W(L['half'], 'back')
    out.append(prism('rain', _side(R, L['side']), -w, w, [M['trim']], bevel=0.012, segs=2))
    ys = [p[1] for p in L['side']]
    zc = R.Zs((min(ys) + max(ys)) / 2)
    tip = R.Y(max(p[0] for p in L['side'])) + 0.004
    out.append(exhaust_tip('exhaust', (0, tip, zc), R.W(L['r'], 'back'), 0.08, (M['chrome'], M['trim'])))
    D = spec.DIFFUSER
    tail = R.Y(spec.BODY_END)
    for u in D['fins']:
        for sgn in ((1, -1) if u else (1,)):
            x = sgn * R.W(u, 'back')
            fin = [(tail - D['depth_px'] * R.s, R.Zs(spec.BOT[-3][1]) + 0.01), (tail + 0.01, R.Zs(spec.BOT[-3][1]) + 0.01),
                   (tail + 0.01, R.Zs(D['top_y']) - 0.01), (tail - D['depth_px'] * R.s, R.Zs(D['top_y']) - 0.01)]
            out.append(prism('fin', fin, x - 0.012, x + 0.012, [M['trim']]))
    return out


# ---------------------------------------------------------------------------------------------

def build(stage='all'):
    import kit_build as kb
    from kit_core import join, tris
    spec = __import__(__name__)
    body = shell(spec)
    if stage == 'body':
        return [body]
    M = kb.mats(spec)
    print('  body loft', tris(body))
    cockpit(spec, body, M)
    print('  + cockpit', tris(body))
    pod_intakes(spec, body, M)
    print('  + intakes', tris(body))
    diffuser(spec, body, M)
    print('  + diffuser', tris(body))
    livery(spec, body, M)
    print('  + livery', tris(body))
    tail = tail_bits(spec, body, M)
    _t, _b, width = shell_fns(spec)
    susp = join(suspension(spec, M, width), 'susp')
    lens = [o for o in tail if o.name.endswith('_lens') or o.name.endswith('_bezel') or o.name.startswith('exhaust')]
    other = [o for o in tail if o not in lens]
    body = join([body, airbox(spec, M)] + helmet(spec, M) + front_wing(spec, M) + other + [susp], 'body')
    return [body, rear_wing(spec, M)] + lens + wheels(spec, M)


def finish(objs):
    # helmet, suit and the airbox are detail-*; the glass visor goes to the glass node in assemble
    import kit_build as kb
    return kb.assemble(objs)
