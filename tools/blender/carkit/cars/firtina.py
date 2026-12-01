"""Fırtına / Storm (car-firtina.glb): red monster pickup on huge lugged tyres, yellow coilovers,
solid axles with trailing links, a grey roll bar with two yellow roof pods, grey bumpers with a
bull-bar hoop and a yellow lightning bolt down each flank. Numbers traced from
assets/ref/car-firtina-{left,front,back}.png (1024 px; pixel coordinates)."""
import math

from mathutils import Vector

from kit_ref import Ref

ID = 'firtina'
OUT = 'public/models/car-firtina.glb'

REF = Ref(side={'nose': 123, 'tail': 963, 'ground': 849},
          front={'centre': 551.5, 'ground': 954, 'k': 1.025},
          back={'centre': 498, 'ground': 954, 'k': 1.025})

COLORS = {
    'paint': '#d8302a',
    'detail-bolt': '#f4c81e',
    'detail-spring': '#e8a91c',
    'glass': '#2c3848',
    'trim': '#1f1d1e',
    'trim-bar': '#626268',
    'tyre': '#2d2a29',
    'rim': '#1e1e21',
    'chrome': '#cfd3da',
    'lamp_front': '#fbf1d6',
    'lamp_front-pod': '#ffc81c',
    'lamp_rear': '#e81c22',
}

# side view: body silhouette (no bumpers, no roll bar, no wheels): x_px -> y_px
TOP = [(186, 410), (187, 388), (190, 364), (195, 349), (203, 340), (218, 333), (234, 327), (266, 318), (298, 313),
       (330, 309), (362, 306), (378, 300), (386, 293), (394, 276), (402, 258), (418, 225), (426, 208), (434, 182),
       (442, 171), (458, 161), (474, 155), (498, 151), (538, 149), (570, 150), (594, 152), (610, 155), (618, 159),
       (626, 166), (634, 182), (640, 205), (644, 240), (647, 285), (651, 306), (660, 310), (930, 311), (938, 314),
       (942, 322), (945, 338), (946, 360)]
BOT = [(186, 410), (187, 435), (190, 455), (196, 472), (205, 484), (220, 491), (240, 494), (900, 494), (925, 488),
       (937, 475), (943, 450), (945, 410), (946, 360)]

# front view: half-width (front px) by height (front y px)
ENV = [(270, 124), (291, 132), (303, 139), (315, 144), (339, 150), (363, 157), (387, 163), (411, 169), (425, 173),
       (440, 182), (460, 187), (490, 188), (600, 188), (625, 183)]

PLAN = {'nose_len': 107, 'nose_q': 3.0, 'tail_len': 58, 'tail_q': 3.0, 'waist': 0.0, 'waist_x': 540, 'waist_w': 100}

BODY = {
    'cabin': (396, 652),
    'belt': [(380, 302), (400, 304), (450, 308), (550, 309), (640, 310), (670, 310)],
    'tub_env_top': 430, 'cab_env_bottom': 420,
    'tub_crown': (0.09, 2.4), 'roof_crown': (0.12, 2.2), 'floor_crown': (0.06, 2.0),
    'cabin_ramp': 0.06,
}

# wheel wells (side px): centre, radius; fender flare bulge (m) around them
ARCHES = [(342, 497, 96), (765, 497, 96)]
FLARE = {'out': 0.15, 'full': 122, 'fade': 165}

# wheels (side px): centre, tyre radius; outer half-width and tread width (front px)
WHEELS = {
    'front': {'x': 321, 'y': 680, 'r': 168},
    'rear': {'x': 781, 'y': 680, 'r': 168},
    'outer_half': 372.5, 'width': 200, 'rim_frac': 0.46,
}

SIDE_WINDOW = [(442, 309), (443, 262), (447, 222), (456, 197), (470, 185), (500, 179), (560, 177), (590, 179), (603, 187),
               (608, 202), (608, 288), (604, 305), (590, 309), (470, 310)]
WINDSCREEN = [(421, 414), (418, 382), (419, 342), (425, 318), (441, 309), (480, 307), (540, 306)]
WINDSCREEN_BOTTOM = [(540, 418), (440, 417)]
REAR_WINDOW = {'cx': 499, 'cy': 370, 'rx': 117, 'ry': 50, 'sq': 4.0}

HEADLIGHT = {'u': 419, 'v': 516, 'lens': 21, 'bezel': 27, 'tilt': 0.3}
TAILLIGHT = {'u': 349, 'v': 507, 'lens': 22, 'tilt': 0.2}

DOOR_SEAM = [(413, 312), (411, 380), (412, 445), (419, 469), (436, 478), (590, 478), (614, 471), (626, 454), (630, 380),
             (631, 300), (629, 230), (623, 186), (612, 172)]
HANDLE = {'x': 573, 'y': 342, 'len': 50, 'h': 12}
# lightning bolt (side px, left flank; mirrored)
BOLT = [(893, 343), (760, 342), (640, 347), (531, 357), (525, 376), (409, 378), (441, 420), (530, 405), (611, 392),
        (617, 370), (760, 354), (893, 346)]
# bed well (side px) and inner half-width (m)
BED = {'x0': 662, 'x1': 927, 'floor': 362, 'half': 0.6}

# bumpers (side px for length/height, front px half-widths)
BUMPER_F = {'x0': 126, 'x1': 214, 'y0': 428, 'y1': 524, 'half': 206}
GUARDS = {'u0': 76, 'u1': 128, 'x0': 120, 'x1': 160, 'y0': 425, 'y1': 532}
HOOP = {'u': 103, 'top_u': 74, 'x': 159, 'foot': 440, 'top': 372, 'r': 15}
BUMPER_R = {'x0': 898, 'x1': 962, 'y0': 432, 'y1': 500, 'half': 206}
CHASSIS = {'x0': 405, 'x1': 695, 'y0': 480, 'y1': 552, 'half': 118}
# roll bar: hoop posts (front px offset), crossbar height, braces to the bed's rear corners, pods
ROLL = {'x': 665, 'post': 146, 'base': 312, 'top': 137, 'r': 15, 'brace_top': (132, 676, 152), 'brace_foot': (106, 805, 306)}
PODS = {'u': 67, 'x': 665, 'y': 98, 'r': 30, 'stalk': 7}
# suspension: springs (front px offset, side x, top/bottom side y), axles, links
SPRINGS = {'u': 130, 'xs': (342, 765), 'top': 404, 'bot': 610, 'coil': 29, 'wire': 7.5}
AXLE = {'half': 186, 'r': 20, 'diff': (78, 40, 34)}
LINKS = {'u': 66, 'r': 10, 'front': ((321, 680), (522, 548)), 'rear': ((781, 680), (600, 548))}


def _materials():
    import kit_build as kb
    return kb.mats(__import__(__name__))


def flare(spec):
    """Displacement: the lower flanks swell outwards round each wheel well (fender flares)."""
    from ckit_c import smoothstep
    R = spec.REF
    F = spec.FLARE
    cs = [(R.Y(x), R.Zs(y)) for x, y, _r in spec.ARCHES]

    def f(p):
        ax = abs(p.x)
        if ax < 0.25:
            return Vector((0, 0, 0))
        w = 0.0
        for yc, zc in cs:
            d = math.hypot(p.y - yc, p.z - zc) / R.s
            w = max(w, 1 - smoothstep(F['full'], F['fade'], d))
        w *= smoothstep(0.35, 0.68, ax)
        return Vector((math.copysign(F['out'] * w, p.x), 0, 0))
    return f


def bed_cutter(spec, M):
    import bmesh
    from kit_core import obj_from_bm
    R = spec.REF
    B = spec.BED
    bm = bmesh.new()
    bmesh.ops.create_cube(bm, size=1.0)
    mn = Vector((-B['half'], R.Y(B['x0']), R.Zs(B['floor'])))
    mx = Vector((B['half'], R.Y(B['x1']), R.Zs(200)))
    c, s = (mn + mx) / 2, mx - mn
    for v in bm.verts:
        v.co = Vector((v.co.x * s.x, v.co.y * s.y, v.co.z * s.z)) + c
    bmesh.ops.bevel(bm, geom=[e for e in bm.edges if abs(e.verts[0].co.z - e.verts[1].co.z) > 1e-6], offset=0.05,
                    segments=2, profile=0.5, affect='EDGES', clamp_overlap=True)
    o = obj_from_bm('bed_cut', bm, [M['paint-inner'], M['trim']])
    for p in o.data.polygons:
        p.material_index = 1 if abs(p.normal.z) > 0.9 and p.center.z < c.z else 0
    return o


def wells(spec, body, M):
    from kit_core import boolean, join
    from kit_cut import cylinder
    R = spec.REF
    cut = []
    for x, y, r in spec.ARCHES:
        L = 2.0
        cut.append(cylinder('well', (0.42 + L / 2, R.Y(x), R.Zs(y)), 'X', r * R.s, L, [M['trim']], segs=20))
        cut.append(cylinder('well', (-0.42 - L / 2, R.Y(x), R.Zs(y)), 'X', r * R.s, L, [M['trim']], segs=20))
    boolean(body, join(cut, 'wells'))


def bolt_livery(spec, body, M):
    """Yellow lightning bolt on both flanks: a thin painted-on shell in detail-bolt."""
    from ckit_c import decal_shell
    from kit_core import bvh_of
    from kit_cut import mirror_x
    R = spec.REF
    ol = [R.side_pt(x, y) for x, y in spec.BOLT]
    o = decal_shell('bolt', bvh_of([body]), ol, lambda a, b: Vector((2.5, a, b)), (-1, 0, 0), 0.004, [M['detail-bolt']], spacing=0.06)
    return mirror_x(o)


def body_parts(spec, M):
    """Bumpers, bull-bar hoop, chassis tub, roll bar and pods, handles."""
    from ckit_c import Pt, fillet, rbox, sphere, tube
    from kit_parts import revolve
    R = spec.REF
    P = Pt(R)
    W = R.W
    out = []
    F = spec.BUMPER_F
    out.append(rbox('bumper_f', (-W(F['half']), R.Y(F['x0']), R.Zs(F['y1'])), (W(F['half']), R.Y(F['x1']), R.Zs(F['y0'])), 0.08, [M['trim-bar']], segs=2))
    G = spec.GUARDS
    for sg in (1, -1):
        a, b = sorted((sg * W(G['u0']), sg * W(G['u1'])))
        out.append(rbox('guard', (a, R.Y(G['x0']), R.Zs(G['y1'])), (b, R.Y(G['x1']), R.Zs(G['y0'])), 0.05, [M['trim-bar']], segs=1))
    H = spec.HOOP
    path = [P(-H['u'], H['x'], H['foot']), P(-H['u'], H['x'], H['top'] + 22), P(-H['top_u'], H['x'] + 4, H['top']),
            P(H['top_u'], H['x'] + 4, H['top']), P(H['u'], H['x'], H['top'] + 22), P(H['u'], H['x'], H['foot'])]
    out.append(tube('hoop', fillet(path, 0.12, 3), H['r'] * R.s, [M['trim-bar']], sides=8))
    B = spec.BUMPER_R
    out.append(rbox('bumper_r', (-W(B['half'], 'back'), R.Y(B['x0']), R.Zs(B['y1'])), (W(B['half'], 'back'), R.Y(B['x1']), R.Zs(B['y0'])), 0.08, [M['trim-bar']], segs=2))
    C = spec.CHASSIS
    out.append(rbox('chassis', (-W(C['half']), R.Y(C['x0']), R.Zs(C['y1'])), (W(C['half']), R.Y(C['x1']), R.Zs(C['y0'])), 0.07, [M['trim']], segs=2))
    # roll bar
    Rl = spec.ROLL
    r = Rl['r'] * R.s
    path = [P(Rl['post'], Rl['x'], Rl['base']), P(Rl['post'], Rl['x'], Rl['top'] + 20), P(Rl['post'] - 26, Rl['x'], Rl['top']),
            P(-Rl['post'] + 26, Rl['x'], Rl['top']), P(-Rl['post'], Rl['x'], Rl['top'] + 20), P(-Rl['post'], Rl['x'], Rl['base'])]
    out.append(tube('roll', fillet(path, 0.14, 3), r, [M['trim-bar']], sides=8))
    for sg in (1, -1):
        t, f = Rl['brace_top'], Rl['brace_foot']
        out.append(tube('brace', [P(sg * t[0], t[1], t[2]), P(sg * f[0], f[1], f[2])], r * 0.9, [M['trim-bar']], sides=8))
    # roof pods: stalk, dark housing, yellow lens facing forward
    D = spec.PODS
    pr = D['r'] * R.s
    for sg in (1, -1):
        c = P(sg * D['u'], D['x'], D['y'])
        out.append(tube('stalk', [P(sg * D['u'], D['x'], Rl['top']), c], D['stalk'] * R.s, [M['trim-bar']], sides=8))
        out.append(sphere('pod', c + Vector((0, 0.02, 0)), pr, [M['trim-bar']], u=12, v=7, scale=(1, 0.9, 1)))
        prof = [(0.0, 0.0), (0.0, pr * 0.86)] + [(pr * 0.32 * math.sin(math.pi / 2 * i / 3), pr * 0.86 * math.cos(math.pi / 2 * i / 3)) for i in range(1, 4)]
        prof[-1] = (prof[-1][0], 0.0)
        out.append(revolve('pod_lens', prof, c + Vector((0, -pr * 0.62, 0)), (0, -1, 0), [M['lamp_front-pod']], segs=14))
    # door handles (grey)
    from kit_core import bvh_of
    from kit_parts import capsule_on_surface, mirror_obj
    return out, (capsule_on_surface, mirror_obj, bvh_of)


def suspension(spec, M):
    from ckit_c import Pt, helix, sphere, tube
    R = spec.REF
    P = Pt(R)
    out = []
    S = spec.SPRINGS
    A = spec.AXLE
    Wh = spec.WHEELS
    for xs, axle in zip(S['xs'], ('front', 'rear')):
        ax = Wh[axle]
        for sg in (1, -1):
            top = P(sg * S['u'], xs, S['top'])
            bot = P(sg * S['u'], xs, S['bot'])
            out.append(helix('spring', bot, top, S['coil'] * R.s, S['wire'] * R.s, [M['detail-spring']], turns=5, per_turn=6, sides=5))
            out.append(tube('shock', [P(sg * S['u'], xs, S['top'] - 6), P(sg * S['u'], xs, S['bot'])], S['coil'] * R.s * 0.38, [M['chrome']], sides=8))
            lower = P(sg * S['u'], ax['x'], ax['y'] - A['r'])
            out.append(tube('damper', [P(sg * S['u'], xs, S['bot'] - 30), lower], S['coil'] * R.s * 0.62, [M['trim-bar']], sides=10))
        y = ax['y']
        out.append(tube('axle', [P(-A['half'], ax['x'], y), P(A['half'], ax['x'], y)], A['r'] * R.W(1), [M['trim-bar']], sides=10))
        dx, dz, dy = A['diff']
        out.append(sphere('diff', P(0, ax['x'], y), 1.0, [M['trim-bar']], u=10, v=6, scale=(R.W(dx), dy * R.s, R.W(dz))))
    L = spec.LINKS
    for key in ('front', 'rear'):
        (x0, y0), (x1, y1) = L[key]
        for sg in (1, -1):
            out.append(tube('link', [P(sg * L['u'], x0, y0), P(sg * L['u'], x1, y1)], L['r'] * R.s, [M['trim-bar']], sides=8))
    return out


def wheels(spec, M):
    from ckit_c import balloon_tyre, steel_rim, wheel_obj
    R = spec.REF
    W = spec.WHEELS
    w = R.W(W['width'])
    outer = R.W(W['outer_half'])
    out = []
    for axle, tag in (('front', 'F'), ('rear', 'R')):
        a = W[axle]
        Rr = a['r'] * R.s
        rim_r = Rr * W['rim_frac']

        def build(bm, Rr=Rr, rim_r=rim_r):
            balloon_tyre(bm, Rr, w, rim_r, segs=22, mi=0, lugs={'n': 13, 'h': 0.055, 'span': 0.46, 'slant': 0.6}, crown=0.05)
            steel_rim(bm, rim_r * 1.02, w / 2 - 0.07, segs=16, mi=1, mi_dark=2, bolts=8)
        for side, lr in ((1, 'L'), (-1, 'R')):
            c = (side * (outer - w / 2), R.Y(a['x']), R.Zs(a['y']))
            out.append(wheel_obj(f'wheel_{tag}{lr}', c, side, (M['tyre'], M['rim'], M['trim']), build))
    return out


def build(stage='all'):
    import kit_build as kb
    from ckit_c import body_loft, use_ref_px
    from kit_core import boolean, tris
    use_ref_px(1024, beauty_z=1.4, beauty_dist=12.0)
    spec = __import__(__name__)
    M = _materials()
    body = body_loft(spec, 186, 946, n=40, K=20, extra_px=(396, 444, 634, 646, 652, 662, 930), displace=flare(spec))
    print('  body loft', tris(body))
    if stage == 'body':
        return [body]
    wells(spec, body, M)
    boolean(body, bed_cutter(spec, M))
    print('  + wells, bed', tris(body))
    kb.windows(spec, body, M)
    print('  + windows', tris(body))
    out = kb.lamps(spec, body, M)
    kb.grooves(spec, body, M)
    out.append(bolt_livery(spec, body, M))
    print('  + lamps, bolt, seams', tris(body))
    parts, (capsule_on_surface, mirror_obj, bvh_of) = body_parts(spec, M)
    H = spec.HANDLE
    R = spec.REF
    h = capsule_on_surface('handle_L', bvh_of([body]), (2.5, R.Y(H['x']), R.Zs(H['y'])), (-1, 0, 0), H['len'] * R.s, H['h'] * R.s, 0.03, [M['trim-bar']])
    parts += [h, mirror_obj(h, 'handle_R')]
    return [body] + out + parts + suspension(spec, M) + wheels(spec, M)


def finish(objs):
    from ckit_c import finish as fin
    return fin(objs)
