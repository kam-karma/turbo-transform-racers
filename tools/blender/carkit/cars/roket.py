"""Roket / Rocket (car-roket.glb): purple jet-car: a pointed fuselage with a glass bubble
canopy and cockpit rim, stub wings, a tail fin, a chrome jet nozzle with an orange glow, nose
lamp pods, white livery bands (nose ring, nose flashes, two bands over the tail) and smooth
toy tyres with silver dishes. Numbers traced from assets/ref/car-roket-{left,front,back}.png
(1024 px; pixel coordinates)."""
import math

from mathutils import Vector

from kit_ref import Ref

ID = 'roket'
OUT = 'public/models/car-roket.glb'

REF = Ref(side={'nose': 44, 'tail': 953, 'ground': 546},
          front={'centre': 511, 'ground': 793, 'k': 0.82},
          back={'centre': 511, 'ground': 793, 'k': 0.82})

COLORS = {
    'paint': '#8a4fd0',
    'detail-stripe': '#e4d6f6',
    'glass': '#4a5a6a',
    'trim': '#29242f',
    'tyre': '#1d1c21',
    'rim': '#aeb0b8',
    'chrome': '#cdd1d8',
    'lamp_front': '#f4f2f8',
    'lamp_rear': '#ff8a22',
}

# side view: fuselage (no canopy, fin, wings, nozzle, wheels)
TOP = [(45, 330), (50, 314), (62, 302), (80, 291), (100, 282), (130, 269), (160, 259), (200, 249), (250, 236), (300, 223),
       (340, 214), (370, 209), (450, 208), (560, 209), (615, 206), (640, 193), (656, 160), (668, 115), (680, 86), (696, 72),
       (720, 69), (760, 82), (800, 103), (830, 119), (848, 131), (857, 148), (862, 185), (864, 250)]
BOT = [(45, 330), (60, 352), (90, 374), (130, 392), (170, 407), (220, 420), (300, 433), (430, 446), (630, 442), (720, 428),
       (790, 405), (835, 377), (855, 345), (862, 300), (864, 250)]

# front view: half-width by height (front px)
ENV = [(300, 150), (340, 170), (370, 178), (390, 184), (420, 191), (460, 198), (505, 201), (560, 198), (600, 193),
       (640, 188), (670, 186), (690, 180)]

PLAN = {'nose_len': 290, 'nose_q': 2.0, 'tail_len': 150, 'tail_q': 2.5, 'waist': 0.0, 'waist_x': 500, 'waist_w': 100}

# single volume: the 'cabin' lies outside the car, so every section is the plain front envelope
BODY = {
    'cabin': (0, 1),
    'belt': [(0, 0), (1, 0)],
    'tub_env_top': 300, 'cab_env_bottom': 300,
    'tub_crown': (0.32, 1.9), 'roof_crown': (0.32, 1.9), 'floor_crown': (0.12, 2.4),
    'cabin_ramp': 0.01,
}

WHEELS = {
    'front': {'x': 318, 'y': 432, 'r': 112, 'rim_frac': 0.5},
    'rear': {'x': 758, 'y': 420, 'r': 127, 'rim_frac': 0.45},
    'outer_half': 361, 'width': 150,
}

# canopy bubble: base (side px) front / centre / rear x, sill y, top y; half-width (front px)
CANOPY = {'x0': 365, 'xc': 560, 'x1': 700, 'sill': 212, 'top': 55, 'half': 178, 'rim_r': 9}
FIN = [(700, 88), (760, 52), (820, 28), (858, 14), (878, 11), (887, 18), (882, 48), (870, 92), (858, 140), (780, 120)]
FIN_HALF = 15
WING = {'x0': 505, 'x1': 822, 'y0': 240, 'y1': 290, 'tip': 375, 'r': 0.07}
NOZZLE = {'y': 258, 'x0': 845, 'x1': 953, 'r0': 80, 'r1': 96, 'inner': 72}
PODS = {'u': 150, 'x': 236, 'y': 297, 'len': 34, 'w': 24, 'h': 26}
# livery: nose ring (side x band), nose flashes (front px line, half-width), tail bands (side px)
NOSE_RING = (150, 168)
FLASH = {'a': (181, 330), 'b': (111, 392), 'hw': 14, 'x0': 168, 'x1': 372}
TAIL_BANDS = [((712, 236), (760, 90), 18), ((770, 236), (812, 108), 11)]


def _materials():
    import kit_build as kb
    return kb.mats(__import__(__name__))


def canopy(spec, M):
    """Bubble canopy: an egg (longer in front of its crown than behind) on the cockpit sill,
    plus the purple rim tube round its base."""
    import bmesh
    from ckit_c import tube
    from kit_core import obj_from_bm
    R = spec.REF
    C = spec.CANOPY
    yc, zs = R.Y(C['xc']), R.Zs(C['sill'])
    ry0, ry1 = R.Y(C['xc']) - R.Y(C['x0']), R.Y(C['x1']) - R.Y(C['xc'])
    rx, rz = R.W(C['half']), R.Zs(C['top']) - zs
    bm = bmesh.new()
    bmesh.ops.create_uvsphere(bm, u_segments=22, v_segments=12, radius=1.0)
    for v in bm.verts:
        x, y, z = v.co
        z = z if z > 0 else z * 0.25
        v.co = Vector((x * rx, yc + y * (ry1 if y > 0 else ry0), zs + z * rz))
    for f in bm.faces:
        f.smooth = True
    out = [obj_from_bm('canopy', bm, [M['glass']])]
    ring = []
    for i in range(28):
        a = 2 * math.pi * i / 28
        y = math.cos(a)
        ring.append(Vector((math.sin(a) * rx * 1.01, yc + y * (ry1 if y > 0 else ry0) * 1.01, zs + 0.01)))
    out.append(tube('rim', ring, C['rim_r'] * R.s, [M['paint']], sides=8, closed=True))
    return out


def wing(spec, M, sg):
    """Stub wing: a rounded plank (stadium plan, fully rounded edges) from inside the body
    out to the tip, slightly thinner at the tip."""
    import bmesh
    from kit_core import obj_from_bm
    R = spec.REF
    W = spec.WING
    y0, y1 = R.Y(W['x0']), R.Y(W['x1'])
    z0, z1 = R.Zs(W['y1']), R.Zs(W['y0'])
    tip = R.W(W['tip'])
    rc = (y1 - y0) / 2
    yc = (y0 + y1) / 2
    root = 0.3
    pts = [(root, y0), (tip - rc * 0.8, y0)]
    for i in range(1, 8):
        a = -math.pi / 2 + math.pi * i / 8
        pts.append((tip - rc * 0.8 + rc * 0.8 * math.cos(a), yc + rc * math.sin(a)))
    pts += [(tip - rc * 0.8, y1), (root, y1)]
    bm = bmesh.new()
    vs = [bm.verts.new((x, y, z0)) for x, y in pts]
    f = bm.faces.new(vs)
    res = bmesh.ops.extrude_face_region(bm, geom=[f])
    for v in [g for g in res['geom'] if isinstance(g, bmesh.types.BMVert)]:
        v.co.z = z1
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    cap = [e for e in bm.edges if abs(e.verts[0].co.z - e.verts[1].co.z) < 1e-6]
    bmesh.ops.bevel(bm, geom=cap, offset=(z1 - z0) * 0.46, segments=3, profile=0.5, affect='EDGES', clamp_overlap=True)
    zc = (z0 + z1) / 2
    for v in bm.verts:
        t = max(0.0, (v.co.x - root) / (tip - root))
        v.co.z = zc + (v.co.z - zc) * (1 - 0.3 * t)
        if sg < 0:
            v.co.x = -v.co.x
    if sg < 0:
        bmesh.ops.reverse_faces(bm, faces=bm.faces)
    bmesh.ops.triangulate(bm, faces=[f for f in bm.faces if len(f.verts) > 4])
    for f in bm.faces:
        f.smooth = True
    return obj_from_bm('wing', bm, [M['paint']])


def fin_and_wings(spec, M):
    from kit_parts import prism
    R = spec.REF
    t = R.W(spec.FIN_HALF, 'back')
    out = [prism('fin', [R.side_pt(x, y) for x, y in spec.FIN], -t, t, [M['paint']], bevel=t * 0.9, segs=3)]
    W = spec.WING
    for sg in (1, -1):
        out.append(wing(spec, M, sg))
    return out


def nozzle(spec, M):
    from kit_cut import cylinder
    from kit_parts import revolve
    R = spec.REF
    N = spec.NOZZLE
    c = Vector((0, 0, R.Zs(N['y'])))
    y0, y1 = R.Y(N['x0']), R.Y(N['x1'])
    r0, r1, ri = N['r0'] * R.s, N['r1'] * R.s, N['inner'] * R.s
    L = y1 - y0
    prof = [(0.0, r0 * 0.98), (L * 0.35, r0 * 1.05), (L * 0.75, r1 * 0.98), (L - 0.012, r1), (L, r1 * 0.95), (L - 0.01, r1 * 0.86),
            (L - 0.06, ri * 1.02), (L - 0.12, ri * 0.98)]
    out = [revolve('nozzle', prof, Vector((0, y0, c.z)), (0, 1, 0), [M['chrome']], segs=24)]
    out.append(cylinder('nozzle_dark', (0, y1 - 0.1, c.z), 'Y', ri * 1.0, 0.06, [M['trim']], segs=20))
    glow = [(0.0, 0.0), (0.0, ri * 0.95)] + [(0.02 + 0.03 * math.sin(math.pi / 2 * i / 3), ri * 0.95 * math.cos(math.pi / 2 * i / 3)) for i in range(1, 4)]
    glow[-1] = (glow[-1][0], 0.0)
    out.append(revolve('glow_lens', glow, Vector((0, y1 - 0.07, c.z)), (0, 1, 0), [M['lamp_rear']], segs=20))
    return out


def pods(spec, body, M):
    from ckit_c import sphere
    from kit_core import bvh_of, cast
    from kit_parts import revolve
    R = spec.REF
    P = spec.PODS
    tree = bvh_of([body])
    out = []
    for sg in (1, -1):
        hit, n = cast(tree, (sg * 3.0, R.Y(P['x']), R.Zs(P['y'])), (-sg, 0, 0))
        c = Vector((hit.x - sg * 0.012, hit.y, hit.z))
        out.append(sphere('pod', c, 1.0, [M['paint']], u=14, v=8, scale=(R.W(P['w']), P['len'] * R.s, P['h'] * R.s)))
        r = min(R.W(P['w']), P['h'] * R.s) * 0.72
        lens = [(0.0, 0.0), (0.0, r)] + [(r * 0.45 * math.sin(math.pi / 2 * i / 3), r * math.cos(math.pi / 2 * i / 3)) for i in range(1, 4)]
        lens[-1] = (lens[-1][0], 0.0)
        out.append(revolve('head_lens', lens, c + Vector((sg * 0.006, -P['len'] * R.s * 0.62, 0)), (0, -1, 0), [M['lamp_front']], segs=14))
    return out


def livery(spec, body, M):
    from ckit_c import plane_band
    R = spec.REF
    paint, stripe = M['paint'], M['detail-stripe']
    a, b = R.Y(spec.NOSE_RING[0]), R.Y(spec.NOSE_RING[1])
    plane_band(body, paint, stripe, (0, 0, 0), (0, 1, 0), a, b)
    F = spec.FLASH
    y0, y1 = R.Y(F['x0']), R.Y(F['x1'])
    pa = Vector((R.W(F['a'][0]), R.Zf(F['a'][1])))
    pb = Vector((R.W(F['b'][0]), R.Zf(F['b'][1])))
    d = (pb - pa).normalized()
    hw = R.W(F['hw'])
    for sg in (1, -1):
        n = Vector((sg * -d.y, 0, d.x))
        co = Vector((sg * pa.x, 0, pa.y))
        plane_band(body, paint, stripe, co, n, -hw, hw,
                   lambda c, nn, sg=sg: y0 < c.y < y1 and c.x * sg > 0 and nn.z > -0.1)
    zmin = R.Zs(245)
    for (x0, yy0), (x1, yy1), w in spec.TAIL_BANDS:
        p0, p1 = Vector(R.side_pt(x0, yy0)), Vector(R.side_pt(x1, yy1))
        dd = (p1 - p0).normalized()
        plane_band(body, paint, stripe, (0, p0.x, p0.y), (0, dd.y, -dd.x), -w * R.s, w * R.s,
                   lambda c, _n: c.z > zmin)


def wheels(spec, M):
    from ckit_c import balloon_tyre, dish_rim, wheel_obj
    R = spec.REF
    W = spec.WHEELS
    w = R.W(W['width'])
    outer = R.W(W['outer_half'])
    out = []
    for axle, tag in (('front', 'F'), ('rear', 'R')):
        a = W[axle]
        Rr = a['r'] * R.s
        rim_r = Rr * a['rim_frac']

        def build(bm, Rr=Rr, rim_r=rim_r):
            balloon_tyre(bm, Rr, w, rim_r, segs=26, mi=0, lugs=None, crown=0.16)
            dish_rim(bm, rim_r * 1.02, w / 2 - 0.05, segs=20, mi=1, mi_dark=2, cap=0.5)
        for side, lr in ((1, 'L'), (-1, 'R')):
            c = (side * (outer - w / 2), R.Y(a['x']), R.Zs(a['y']))
            out.append(wheel_obj(f'wheel_{tag}{lr}', c, side, (M['tyre'], M['rim'], M['trim']), build))
    return out


def axles(spec, M):
    from ckit_c import tube
    R = spec.REF
    W = spec.WHEELS
    inner = R.W(W['outer_half']) - R.W(W['width'])
    out = []
    for axle in ('front', 'rear'):
        a = W[axle]
        y, z = R.Y(a['x']), R.Zs(a['y'])
        out.append(tube('axle', [Vector((-inner - 0.05, y, z)), Vector((inner + 0.05, y, z))], 0.045, [M['trim']], sides=10))
    return out


def build(stage='all'):
    from ckit_c import body_loft, use_ref_px
    from kit_core import tris
    use_ref_px(1024, beauty_z=0.6, beauty_dist=9.0)
    spec = __import__(__name__)
    M = _materials()
    body = body_loft(spec, 45, 864, n=40, K=22, extra_px=(150, 168, 372, 640, 700))
    print('  body loft', tris(body))
    if stage == 'body':
        return [body]
    out = pods(spec, body, M)
    livery(spec, body, M)
    print('  + livery', tris(body))
    return [body] + out + canopy(spec, M) + fin_and_wings(spec, M) + nozzle(spec, M) + axles(spec, M) + wheels(spec, M)


def finish(objs):
    from ckit_c import finish as fin
    return fin(objs)
