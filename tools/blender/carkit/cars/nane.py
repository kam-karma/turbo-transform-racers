"""Nane / Mint (car-nane.glb): round-cornered mint minibus with a cream roof cap and a cream
waist band. It hovers: no wheels, four domed fender pods, each over a dark ring and a glowing
cyan hover pad. Every number is traced from assets/ref/car-nane-{left,front,back}.png (1024 px).
Kept on the HOVER list in tools/blender/analyze_cars.py (no wheel nodes)."""
import math

import kit_check
from kit_ref import Ref

kit_check.ortho.__defaults__ = (1024, 512)  # this car's reference images are 1024 px

ID = 'nane'
OUT = 'public/models/car-nane.glb'

# side nose/tail = the body shell's ends; the bumpers stick out past them
REF = Ref(side={'nose': 118, 'tail': 909, 'ground': 794},
          front={'centre': 511, 'ground': 847, 'k': 0.9545},
          back={'centre': 513, 'ground': 847, 'k': 0.9545})

COLORS = {
    'paint': '#82c9ab',
    'detail-cream': '#e6e2d0',
    'detail-roof': '#f3f2ec',
    'glass': '#4b666c',
    'trim': '#2a4a46',
    'chrome': '#c9d3d3',
    'lamp_front': '#f2f4ef',
    'lamp_rear': '#e0302a',
    'lamp_front-hover': '#6ff2fa',
}

TOP = [(118, 640), (119, 600), (121, 565), (127, 543), (140, 524), (160, 509), (180, 488), (190, 465), (200, 412),
       (210, 375), (220, 344), (230, 319), (240, 298), (246, 272), (250, 252), (258, 238), (270, 227), (285, 217),
       (300, 210), (340, 197), (400, 190), (500, 186), (600, 186), (700, 189), (760, 197), (800, 210), (820, 222),
       (835, 235), (846, 250), (852, 266), (858, 295), (866, 318), (875, 345), (884, 385), (893, 430), (900, 475),
       (905, 510), (908, 560), (909, 640)]
BOT = [(118, 640), (119, 690), (124, 720), (135, 733), (160, 735), (400, 735), (800, 735), (880, 734), (900, 725),
       (907, 700), (909, 640)]

ENV = [(210, 0), (212, 80), (216, 115), (222, 140), (230, 164), (240, 184), (250, 197), (260, 206), (270, 213),
       (285, 216), (300, 219), (320, 226), (340, 233), (360, 238), (380, 243), (400, 247), (420, 251), (440, 254),
       (460, 257), (480, 260), (500, 263), (520, 265), (540, 267), (560, 268), (600, 271), (700, 272), (760, 271),
       (780, 266), (792, 252)]

PLAN = {'nose_len': 70, 'nose_q': 2.4, 'tail_len': 55, 'tail_q': 2.6, 'waist': 0.0, 'waist_x': 500, 'waist_w': 150}

# one volume: the greenhouse and the lower body share the front silhouette
BODY = {
    'cabin': (200, 880),
    'belt': [(200, 485), (500, 485), (880, 485)],
    'tub_env_top': 212, 'cab_env_bottom': 790,
    'tub_crown': (0.14, 2.3), 'roof_crown': (0.14, 2.3), 'floor_crown': (0.08, 2.0),
}

SIDE_WINDOWS = [
    [(205, 480), (210, 440), (220, 392), (232, 348), (248, 312), (265, 293), (282, 288), (287, 300), (287, 466),
     (278, 480)],
    [(298, 480), (300, 440), (307, 380), (317, 322), (330, 293), (350, 284), (470, 283), (485, 289), (492, 306),
     (492, 465), (485, 481), (470, 485), (312, 486)],
    [(540, 302), (548, 288), (565, 283), (780, 283), (795, 291), (800, 310), (802, 460), (795, 477), (780, 481),
     (560, 482), (545, 477), (539, 462)],
    [(850, 298), (858, 308), (865, 335), (871, 372), (875, 420), (877, 466), (871, 478), (855, 478), (848, 466)],
]
WINDSCREEN = [(306, 522), (300, 512), (298, 480), (297, 400), (299, 345), (305, 322), (318, 309), (340, 305),
              (420, 304), (500, 304)]
WINDSCREEN_BOTTOM = [(500, 523), (400, 523)]
REAR_WINDOW = {'cx': 513, 'cy': 418, 'rx': 188, 'ry': 102, 'sq': 5.0}

HEADLIGHT = {'u': 332, 'v': 663, 'lens': 27, 'bezel': 36, 'tilt': 0.3}
TAILLIGHTS = [{'u': 307, 'v': 630, 'lens': 13}, {'u': 320, 'v': 673, 'lens': 19}]

DOOR_SEAM = [(268, 487), (268, 560), (275, 592), (298, 601), (339, 605), (371, 624), (398, 655), (416, 687),
             (440, 697), (505, 697), (511, 688), (511, 480), (511, 330), (511, 262)]
BONNET_SEAM = [(298, 524), (300, 575), (306, 600), (322, 615), (350, 623), (420, 627), (511, 628)]
HATCH_SEAM = [(300, 310), (300, 420), (300, 560), (305, 600), (322, 625), (352, 650), (365, 672), (385, 690),
              (430, 693), (513, 693)]
HANDLE = {'x': 463, 'y': 536, 'len': 62, 'h': 17}

ROOF_Y = 259           # side px: the cream roof cap sits above this line (a raised lip)
BAND = (510, 563)      # side px: cream waist band
BAND_FREE = {'front': 205, 'back': 213}   # front/back px half-width kept mint (bonnet, hatch)

# bumpers: plan-view U bars (front px half-width, side px along the car) wrapping the corners,
# between two side heights
BUMPERS = [
    {'plan': [(-279, 206), (-279, 122), (-273, 106), (-258, 100), (258, 100), (273, 106), (279, 122), (279, 206),
              (256, 206), (256, 132), (240, 127), (-240, 127), (-256, 132), (-256, 206)], 'y': (670, 738)},
    {'plan': [(-279, 829), (-256, 829), (-256, 898), (-240, 903), (240, 903), (256, 898), (256, 829), (279, 829),
              (279, 900), (273, 919), (258, 926), (-258, 926), (-273, 919), (-279, 900)], 'y': (670, 738)},
]
BUMPER_HALF = 279      # front px
# hover pods: side x of each axle, fender dome, dark ring and glowing pad
PODS = {'xs': [312, 715], 'base': 735, 'dome_r': 100, 'dome_top': 619, 'dome_u': 258, 'dome_w': 42,
        'ring_u': 196.5, 'ring_r': 88, 'ring_y': (737, 753), 'pad_r': 76, 'pad_bottom': 794}


# ---------------------------------------------------------------------------------------------

def windows(body, M, depth=0.016):
    from mathutils import Vector
    from kit_build import _dedupe
    from kit_core import boolean, bvh_of, join
    from kit_cut import mirror_x, recess, round_outline, smooth_outline
    R = REF
    tree = bvh_of([body])
    cm = [M['glass'], M['trim']]
    cut = []
    for i, w in enumerate(SIDE_WINDOWS):
        ol = smooth_outline([R.side_pt(x, y) for x, y in w], n=32)
        o = recess(f'win_side{i}', tree, ol, lambda a, b: Vector((2.5, a, b)), (-1, 0, 0), depth, cm, spacing=0.1)
        cut.append(mirror_x(o))
    half = [(R.X(u), R.Zf(v)) for u, v in WINDSCREEN]
    bottom = [(R.X(u), R.Zf(v)) for u, v in WINDSCREEN_BOTTOM]
    full = half + [(-a, b) for a, b in reversed(half)] + [(-a, b) for a, b in reversed(bottom)] + bottom
    ol = smooth_outline(_dedupe(full), n=44)
    cut.append(recess('win_front', tree, ol, lambda a, b: Vector((a, -3.0, b)), (0, 1, 0), depth * 1.6, cm, spacing=0.1))
    W = REAR_WINDOW
    ol = round_outline(0.0, R.Zf(W['cy'], 'back'), R.W(W['rx'], 'back'), R.W(W['ry'], 'back'), n=40, squircle=W['sq'])
    cut.append(recess('win_rear', tree, ol, lambda a, b: Vector((a, 3.0, b)), (0, -1, 0), depth * 1.6, cm, spacing=0.1))
    boolean(body, join(cut, 'win_cut'))


def taillights(body, M):
    from kit_core import bvh_of
    from kit_parts import lamp
    R = REF
    out = []
    for i, T in enumerate(TAILLIGHTS):
        for sgn, tag in ((1, 'L'), (-1, 'R')):
            tree = bvh_of([body])
            x = sgn * R.W(abs(T['u'] - R.back['centre']), 'back')
            out += lamp(body, tree, (x, 3, R.Zf(T['v'], 'back')), (0, -1, 0), R.W(T['lens'], 'back'), [M['lamp_rear']],
                        depth=0.03, dome=0.4, tilt=0.4, bowl_mat=M['trim'], name=f'tail{i}{tag}')
    return out


def hatch_seam(body, M):
    from mathutils import Vector
    from kit_core import boolean, bvh_of
    from kit_cut import groove, smooth_outline
    R = REF
    tree = bvh_of([body])
    half = [(R.X(u, 'back'), R.Zf(v, 'back')) for u, v in HATCH_SEAM]
    full = half + [(-a, b) for a, b in reversed(half[:-1])]
    line = smooth_outline(full, n=30, closed=False)
    boolean(body, groove('hatch', tree, line, lambda a, b: Vector((a, 3.0, b)), (0, -1, 0), 0.009, 0.012, [M['trim']]))


def roof_cap(body, M, lip=0.022):
    """Cream roof cap: the shell above ROOF_Y is cut off along a level line and pushed out into
    a raised lip."""
    import bmesh
    from kit_core import bm_of, mat_index, set_bm
    z = REF.Zs(ROOF_Y)
    bm = bm_of(body)
    geom = bm.verts[:] + bm.edges[:] + bm.faces[:]
    bmesh.ops.bisect_plane(bm, geom=geom, dist=1e-6, plane_co=(0, 0, z), plane_no=(0, 0, 1))
    roof = mat_index(body, M['detail-roof'])
    cap = [f for f in bm.faces if f.calc_center_median().z > z]
    for f in cap:
        f.material_index = roof
    bm.normal_update()
    res = bmesh.ops.extrude_face_region(bm, geom=cap)
    verts = [g for g in res['geom'] if isinstance(g, bmesh.types.BMVert)]
    bmesh.ops.delete(bm, geom=cap, context='FACES')
    bm.normal_update()
    for v in verts:
        n = v.normal.copy()
        n.z = max(n.z, 0.0)
        if n.length > 1e-6:
            v.co += n.normalized() * lip
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    set_bm(body, bm)


def cream_band(body, M):
    import bmesh
    from kit_core import bm_of, mat_index, set_bm
    R = REF
    z1, z0 = R.Zs(BAND[0]), R.Zs(BAND[1])
    bm = bm_of(body)
    for zc in (z0, z1):
        geom = bm.verts[:] + bm.edges[:] + bm.faces[:]
        bmesh.ops.bisect_plane(bm, geom=geom, dist=1e-6, plane_co=(0, 0, zc), plane_no=(0, 0, 1))
    paint, cream = mat_index(body, M['paint']), mat_index(body, M['detail-cream'])
    xf, xb = R.W(BAND_FREE['front']), R.W(BAND_FREE['back'], 'back')
    for f in bm.faces:
        if f.material_index != paint:
            continue
        c = f.calc_center_median()
        if not (z0 < c.z < z1):
            continue
        if f.normal.y < -0.55 and abs(c.x) < xf:
            continue
        if f.normal.y > 0.55 and abs(c.x) < xb:
            continue
        f.material_index = cream
    set_bm(body, bm)


def bumpers(M):
    """Rounded U bars: a plan outline extruded vertically, top and bottom edges bevelled."""
    from kit_parts import prism
    R = REF
    out = []
    for i, B in enumerate(BUMPERS):
        plan = [(R.W(u), R.Y(x)) for u, x in B['plan']]
        z0, z1 = R.Zs(B['y'][1]), R.Zs(B['y'][0])
        o = prism(f'bumper{i}', plan, z0, z1, [M['paint']], bevel=0.035, segs=3)
        for v in o.data.vertices:
            x, y, z = v.co
            v.co = (y, z, x)
        out.append(o)
    return out


def ellipsoid(name, c, r, mats, u=14, v=8, squash=1.0):
    import bmesh
    from mathutils import Vector
    from kit_core import obj_from_bm
    bm = bmesh.new()
    bmesh.ops.create_uvsphere(bm, u_segments=u, v_segments=v, radius=1.0)
    for vv in bm.verts:
        z = vv.co.z if vv.co.z >= 0 else vv.co.z * squash
        vv.co = Vector((vv.co.x * r[0], vv.co.y * r[1], z * r[2])) + Vector(c)
    for f in bm.faces:
        f.smooth = True
    return obj_from_bm(name, bm, mats)


def pods(M):
    """Fender domes (paint), dark rings (trim) and glowing pads (lamp_front-hover) per corner."""
    from kit_parts import revolve
    R, P = REF, PODS
    body_parts, lamps = [], []
    z_base = R.Zs(P['base'])
    zr0, zr1 = R.Zs(P['ring_y'][1]), R.Zs(P['ring_y'][0])
    rr = P['ring_r'] * R.s
    rp = P['pad_r'] * R.s
    zp = R.Zs(P['pad_bottom'])
    for i, xs in enumerate(P['xs']):
        y = R.Y(xs)
        for sgn, tag in ((1, 'L'), (-1, 'R')):
            dome = ellipsoid(f'dome{i}{tag}', (sgn * R.W(P['dome_u']), y, z_base),
                             (R.W(P['dome_w']), P['dome_r'] * R.s, (P['base'] - P['dome_top']) * R.s), [M['paint']],
                             squash=0.05)
            ring_prof = [(0, 0), (0, rr * 0.92), (0.004, rr), (zr1 - zr0 - 0.006, rr), (zr1 - zr0, rr * 0.96), (zr1 - zr0, 0)]
            ring = revolve(f'ring{i}{tag}', ring_prof, (sgn * R.W(P['ring_u']), y, zr0), (0, 0, 1), [M['trim']], segs=20)
            h = zr0 - zp
            arc = [(-h * math.sin(math.pi / 2 * k / 6), rp * math.cos(math.pi / 2 * k / 6)) for k in range(7)]
            pad_prof = [(0.002, 0.0), (0.002, rp)] + arc[1:-1] + [(-h, 0.0)]
            pad = revolve(f'headpad{i}{tag}_lens', pad_prof, (sgn * R.W(P['ring_u']), y, zr0), (0, 0, 1),
                          [M['lamp_front-hover']], segs=16)
            body_parts += [dome, ring]
            lamps.append(pad)
    return body_parts, lamps


def build(stage='all'):
    import kit_build as kb
    from kit_core import join
    spec = __import__(__name__)
    body = kb.body_shell(spec, n=40, extra_px=(250, 300, 511, 850))
    if stage == 'body':
        return [body]
    M = kb.mats(spec)
    from kit_core import tris
    windows(body, M)
    print('  + windows', tris(body))
    out = kb.lamps(spec, body, M)
    out += taillights(body, M)
    print('  + lamps', tris(body))
    kb.grooves(spec, body, M)
    print('  + grooves', tris(body))
    hatch_seam(body, M)
    print('  + hatch', tris(body))
    out += kb.trim_bits(spec, body, M)
    roof_cap(body, M)
    cream_band(body, M)
    body_parts, pads = pods(M)
    body = join([body] + bumpers(M) + body_parts, 'body')
    return [body] + out + pads


def finish(objs):
    import kit_build as kb
    return kb.assemble(objs)
