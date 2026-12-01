"""Shared helpers for the firtina / magma / roket specs (car-specific shapes the kit lacks):
reference images at 1024 px, a body loft over part of the bounding length, swept tubes (roll
bars, links, headers), coil springs, rounded boxes, balloon tyres with chevron lugs, steel and
dish rims, and a role-based final assembly (any 'trim-*' / 'chrome-*' / 'lamp_front-*' material
lands in its role's node). Kept out of the shared kit_*.py modules on purpose."""
import math

import bmesh
from mathutils import Matrix, Vector

from kit_core import obj_from_bm


def use_ref_px(px, beauty_z=0.55, beauty_dist=9.0):
    """kit_check.ortho frames renders for 1376 px sheets by default; these sheets are 1024 px.
    The beauty shot aims at beauty_z (tall cars need a higher target and a longer throw)."""
    import kit_check
    kit_check.ortho.__defaults__ = (px, px)
    d = list(kit_check.beauty.__defaults__)
    d[3], d[4] = beauty_dist, (0, 0, beauty_z)
    kit_check.beauty.__defaults__ = tuple(d)


class Pt:
    """3D points from the reference views: u = half-offset in front px, x/y = side px."""

    def __init__(self, R):
        self.R = R

    def __call__(self, u, x, y):
        R = self.R
        return Vector((R.W(u), R.Y(x), R.Zs(y)))

    def zf(self, yf, view='front'):
        """Front/back image y -> side image y (same height)."""
        R = self.R
        return R.side['ground'] - R.Zf(yf, view) / R.s


# ---------------------------------------------------------------------------------------------
# body


def body_loft(spec, x0, x1, n=40, K=24, extra_px=(), displace=None, relax=3):
    import kit_build as kb
    from kit_body import loft, stations
    from kit_core import material
    R = spec.REF
    top_c, bot_c, width = kb.tub_and_cabin(spec)
    ys = stations(R.Y(x0), R.Y(x1), n, extra=[R.Y(x) for x in extra_px])
    paint = material('paint', spec.COLORS['paint'], {'kupaBody': spec.COLORS['paint']})
    return loft('body', ys, top_c, bot_c, width, paint, K=K, displace=displace, relax=relax)


def smoothstep(a, b, x):
    t = min(1.0, max(0.0, (x - a) / (b - a)))
    return t * t * (3 - 2 * t)


def decal_shell(name, tree, outline, to3d, direction, offset, mats, spacing=0.05, mi=0):
    """Livery as geometry that survives curved flanks: the outline (2D, view plane) is
    triangulated with an interior grid, ray-cast onto the body and lifted `offset` along the
    surface normal (a thin painted-on shell; no boolean, so no chord gaps in concave spots)."""
    from mathutils.geometry import delaunay_2d_cdt
    from kit_core import cast
    from kit_cut import _dist_to_poly, _inside
    d = Vector(direction).normalized()
    n = len(outline)
    xs = [p[0] for p in outline]
    ys = [p[1] for p in outline]
    pts = [Vector(p) for p in outline]
    gx = max(1, int((max(xs) - min(xs)) / spacing))
    gy = max(1, int((max(ys) - min(ys)) / spacing))
    for i in range(1, gx):
        for j in range(1, gy):
            a = min(xs) + (max(xs) - min(xs)) * i / gx
            b = min(ys) + (max(ys) - min(ys)) * j / gy
            if _inside((a, b), outline) and _dist_to_poly((a, b), outline) > spacing * 0.4:
                pts.append(Vector((a, b)))
    out = delaunay_2d_cdt(pts, [(i, (i + 1) % n) for i in range(n)], [list(range(n))], 1, 1e-6)
    bm = bmesh.new()
    vs = []
    for p in out[0]:
        o = to3d(p.x, p.y)
        hit, nrm = cast(tree, o - d * 3.0, d)
        if hit is None:
            hit, nrm = o, -d
        vs.append(bm.verts.new(hit + nrm * offset))
    for f in out[2]:
        try:
            ff = bm.faces.new([vs[i] for i in f])
            ff.material_index = mi
            ff.smooth = True
        except ValueError:
            pass
    # face the viewer (outwards)
    for f in bm.faces:
        f.normal_update()
        if f.normal.dot(d) > 0:
            f.normal_flip()
    return obj_from_bm(name, bm, mats)


def ribbon(line, hw, taper=True):
    """Closed 2D outline of a thin band of half-width hw along a polyline (pointed ends)."""
    pts = [Vector((a, b)) for a, b in line]
    left, right = [], []
    n = len(pts)
    for i, p in enumerate(pts):
        t = (pts[min(i + 1, n - 1)] - pts[max(i - 1, 0)]).normalized()
        nn = Vector((-t.y, t.x))
        w = hw * (0.25 if taper and i in (0, n - 1) else 1.0)
        left.append(p + nn * w)
        right.append(p - nn * w)
    return [tuple(v) for v in left + list(reversed(right))]


def extrude_y(name, outline_xz, y0, y1, mats, bevel=0.0, segs=2, mi=0):
    """Extrudes an (X, Z) outline along Y from y0 to y1 (grille shells, panels), rounded caps."""
    bm = bmesh.new()
    vs = [bm.verts.new((x, y0, z)) for x, z in outline_xz]
    f = bm.faces.new(vs)
    res = bmesh.ops.extrude_face_region(bm, geom=[f])
    for v in [g for g in res['geom'] if isinstance(g, bmesh.types.BMVert)]:
        v.co.y = y1
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    if bevel > 0:
        cap = [e for e in bm.edges if abs(e.verts[0].co.y - e.verts[1].co.y) < 1e-6]
        bmesh.ops.bevel(bm, geom=cap, offset=bevel, segments=segs, profile=0.5, affect='EDGES', clamp_overlap=True)
    bmesh.ops.triangulate(bm, faces=[f for f in bm.faces if len(f.verts) > 4], quad_method='BEAUTY', ngon_method='BEAUTY')
    for f in bm.faces:
        f.material_index = mi
        f.smooth = True
    return obj_from_bm(name, bm, mats)


def plane_band(o, base_mat, mat, co, normal, d0, d1, filt=None):
    """Livery band between two parallel planes (co + normal * d0 .. d1): the mesh is bisected on
    both planes (crisp edges) and faces of base_mat between them that pass filt(centre, normal)
    get mat."""
    from kit_core import bm_of, mat_index, set_bm
    co, n = Vector(co), Vector(normal).normalized()
    bm = bm_of(o)
    for d in (d0, d1):
        geom = bm.verts[:] + bm.edges[:] + bm.faces[:]
        bmesh.ops.bisect_plane(bm, geom=geom, dist=1e-6, plane_co=co + n * d, plane_no=n)
    bi, mi = mat_index(o, base_mat), mat_index(o, mat)
    for f in bm.faces:
        if f.material_index != bi:
            continue
        c = f.calc_center_median()
        s = (c - co).dot(n)
        if d0 <= s <= d1 and (filt is None or filt(c, f.normal)):
            f.material_index = mi
    set_bm(o, bm)


def side_classify(o, base_mat, new_mat, below, side_px, min_abs_nz=0.0):
    """Livery split along a side-view boundary: faces of base_mat whose centre lies below the
    curve below(x_px) -> y_px (image y grows downwards) get new_mat. side_px(Y, Z) -> (x, y)."""
    from kit_core import bm_of, mat_index, set_bm
    bi, ni = mat_index(o, base_mat), mat_index(o, new_mat)
    bm = bm_of(o)
    for f in bm.faces:
        if f.material_index != bi:
            continue
        c = f.calc_center_median()
        x, y = side_px(c.y, c.z)
        if y > below(x):
            f.material_index = ni
    set_bm(o, bm)


# ---------------------------------------------------------------------------------------------
# swept shapes


def fillet(pts, radius, segs=4):
    """Rounds the interior corners of a 3D polyline (quadratic Bezier per corner)."""
    pts = [Vector(p) for p in pts]
    out = [pts[0]]
    for i in range(1, len(pts) - 1):
        a, b, c = pts[i - 1], pts[i], pts[i + 1]
        d0 = min(radius, (b - a).length * 0.45)
        d1 = min(radius, (c - b).length * 0.45)
        p0 = b + (a - b).normalized() * d0
        p2 = b + (c - b).normalized() * d1
        for k in range(segs + 1):
            t = k / segs
            out.append(p0 * (1 - t) ** 2 + b * 2 * t * (1 - t) + p2 * t * t)
    out.append(pts[-1])
    return out


def tube(name, pts, r, mats, sides=8, mi=0, caps=True, closed=False):
    """Circle swept along a 3D polyline (parallel-transport frames). r: float or per-point list."""
    pts = [Vector(p) for p in pts]
    n = len(pts)
    bm = bmesh.new()
    T = []
    for i in range(n):
        a = pts[(i - 1) % n] if closed else pts[max(i - 1, 0)]
        b = pts[(i + 1) % n] if closed else pts[min(i + 1, n - 1)]
        T.append((b - a).normalized())
    up = Vector((0, 0, 1)) if abs(T[0].z) < 0.9 else Vector((1, 0, 0))
    N = (up - T[0] * up.dot(T[0])).normalized()
    rings = []
    for i in range(n):
        N = (N - T[i] * N.dot(T[i])).normalized()
        B = T[i].cross(N)
        rr = r[i] if isinstance(r, (list, tuple)) else r
        rings.append([bm.verts.new(pts[i] + (N * math.cos(2 * math.pi * k / sides) + B * math.sin(2 * math.pi * k / sides)) * rr)
                      for k in range(sides)])
    pairs = list(zip(rings, rings[1:])) + ([(rings[-1], rings[0])] if closed else [])
    for a, b in pairs:
        for k in range(sides):
            f = bm.faces.new((a[k], a[(k + 1) % sides], b[(k + 1) % sides], b[k]))
            f.material_index = mi
    if caps and not closed:
        for ring in (rings[0], rings[-1]):
            f = bm.faces.new(ring)
            f.material_index = mi
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    for f in bm.faces:
        f.smooth = True
    return obj_from_bm(name, bm, mats)


def helix(name, base, top, r, wire, mats, turns=7, per_turn=8, sides=5, mi=0):
    """Coil spring from `base` to `top` (vertical axis assumed), coil radius r, wire radius."""
    base, top = Vector(base), Vector(top)
    n = turns * per_turn
    pts = []
    for i in range(n + 1):
        t = i / n
        a = 2 * math.pi * turns * t
        p = base.lerp(top, t)
        pts.append(p + Vector((math.cos(a) * r, math.sin(a) * r, 0)))
    return tube(name, pts, wire, mats, sides=sides, mi=mi)


def rbox(name, mn, mx, r, mats, segs=2, mi=0):
    """Box with rounded edges between corners mn and mx."""
    bm = bmesh.new()
    bmesh.ops.create_cube(bm, size=1.0)
    c = (Vector(mn) + Vector(mx)) / 2
    s = Vector(mx) - Vector(mn)
    for v in bm.verts:
        v.co = Vector((v.co.x * s.x, v.co.y * s.y, v.co.z * s.z)) + c
    bmesh.ops.bevel(bm, geom=bm.edges[:], offset=r, segments=segs, profile=0.5, affect='EDGES', clamp_overlap=True)
    for f in bm.faces:
        f.material_index = mi
        f.smooth = True
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    return obj_from_bm(name, bm, mats)


def sphere(name, centre, r, mats, u=12, v=8, scale=(1, 1, 1), mi=0):
    bm = bmesh.new()
    bmesh.ops.create_uvsphere(bm, u_segments=u, v_segments=v, radius=r)
    for vv in bm.verts:
        vv.co = Vector((vv.co.x * scale[0], vv.co.y * scale[1], vv.co.z * scale[2])) + Vector(centre)
    for f in bm.faces:
        f.material_index = mi
        f.smooth = True
    return obj_from_bm(name, bm, mats)


def revolve_obj(name, profile, centre, axis, mats, segs=16, mi=0):
    from kit_parts import revolve
    return revolve(name, profile, centre, axis, mats, segs=segs, mi=mi)


def mirror_copy(o, name=None):
    from kit_parts import mirror_obj
    return mirror_obj(o, name or o.name + '_m')


# ---------------------------------------------------------------------------------------------
# wheels


def _ring(bm, x, r, segs, phase=0.0):
    if r <= 1e-9:
        return [bm.verts.new((x, 0, 0))]
    return [bm.verts.new((x, r * math.cos(2 * math.pi * (a + phase) / segs), r * math.sin(2 * math.pi * (a + phase) / segs))) for a in range(segs)]


def _bridge(bm, a, b, mi):
    segs = max(len(a), len(b))
    if len(a) == 1 and len(b) == 1:
        return
    for j in range(segs):
        if len(a) == 1:
            f = bm.faces.new((a[0], b[j], b[(j + 1) % segs]))
        elif len(b) == 1:
            f = bm.faces.new((a[j], b[0], a[(j + 1) % segs]))
        else:
            f = bm.faces.new((a[j], b[j], b[(j + 1) % segs], a[(j + 1) % segs]))
        f.material_index = mi


def revolve_x(bm, prof, segs, mi):
    rings = [_ring(bm, x, r, segs) for x, r in prof]
    for a, b in zip(rings, rings[1:]):
        _bridge(bm, a, b, mi)
    return rings


def balloon_tyre(bm, R, w, rim_r, segs=28, mi=0, lugs=None, crown=0.04):
    """Closed balloon tyre about the X axis. lugs = {'n': per row, 'h': height (m),
    'span': angular fill 0..1, 'slant': chevron offset in pitches}: two staggered chevron rows."""
    sw = R - rim_r
    h = w / 2
    half = [(0.0, R), (0.62 * h, R - crown * sw), (0.86 * h, R - 0.12 * sw),
            (0.98 * h, R - 0.33 * sw), (1.0 * h, rim_r + 0.45 * sw), (0.95 * h, rim_r + 0.16 * sw), (0.82 * h, rim_r)]
    prof = [(-x, r) for x, r in reversed(half)] + half[1:]
    prof = [(x, r) for x, r in prof]
    # ring order: from the left bead over the tread to the right bead, then close via the bead
    rings = [_ring(bm, x, r, segs) for x, r in prof]
    for a, b in zip(rings, rings[1:]):
        _bridge(bm, a, b, mi)
    _bridge(bm, rings[-1], rings[0], mi)
    if not lugs:
        return

    def r_at(x):
        ax = abs(x)
        for (x0, r0), (x1, r1) in zip(half, half[1:]):
            if x0 <= ax <= x1:
                return r0 + (r1 - r0) * (ax - x0) / (x1 - x0)
        return half[-1][1]

    n = lugs['n']
    lh = lugs['h']
    span = lugs.get('span', 0.42)
    slant = lugs.get('slant', 0.5)
    pitch = 2 * math.pi / n
    xs_frac = lugs.get('xs', (0.06, 0.55, 0.97))
    for side in (1, -1):
        for k in range(n):
            a0 = pitch * (k + (0.5 if side < 0 else 0.0))
            secs = []
            for j, fx in enumerate(xs_frac):
                x = side * fx * h
                a = a0 + slant * pitch * fx
                rb = r_at(x) - 0.012
                rt = r_at(x) + lh * (1.0 if fx < 0.9 else 0.75)
                ha = span * pitch / 2
                q = []
                for rr, aa in ((rb, a - ha), (rt, a - ha * 0.85), (rt, a + ha * 0.85), (rb, a + ha)):
                    q.append(bm.verts.new((x, rr * math.cos(aa), rr * math.sin(aa))))
                secs.append(q)
            for s0, s1 in zip(secs, secs[1:]):
                for i in range(3):
                    f = bm.faces.new((s0[i], s0[i + 1], s1[i + 1], s1[i]))
                    f.material_index = mi
            for q in (secs[0], secs[-1]):
                f = bm.faces.new((q[0], q[1], q[2], q[3]))
                f.material_index = mi


def steel_rim(bm, rim_r, x_o, segs=20, mi=0, mi_dark=None, bolts=8):
    """Deep steel wheel: lip, dished face, raised hub with cap, a bolt circle of round nubs."""
    r = rim_r
    dark = mi if mi_dark is None else mi_dark
    prof = [(x_o - 0.12, r), (x_o, r), (x_o + 0.006, 0.95 * r), (x_o - 0.01, 0.88 * r), (x_o - 0.045, 0.8 * r),
            (x_o - 0.05, 0.6 * r)]
    revolve_x(bm, prof, segs, mi)
    face = [(x_o - 0.05, 0.6 * r), (x_o - 0.04, 0.42 * r), (x_o - 0.01, 0.38 * r), (x_o + 0.004, 0.3 * r), (x_o + 0.012, 0.16 * r),
            (x_o + 0.014, 0.0)]
    revolve_x(bm, face, segs, mi)
    revolve_x(bm, [(x_o - 0.12, r), (x_o - 0.12, 0.0)], segs, dark)
    for k in range(bolts):
        a = 2 * math.pi * (k + 0.5) / bolts
        c = Vector((x_o - 0.03, 0.5 * r * math.cos(a), 0.5 * r * math.sin(a)))
        rb = 0.045 * r + 0.004
        nub = [(c.x - 0.004, rb), (c.x + 0.012, rb * 0.9), (c.x + 0.016, 0.0)]
        rings = []
        for x, rr in nub:
            if rr <= 0:
                rings.append([bm.verts.new((x, c.y, c.z))])
            else:
                rings.append([bm.verts.new((x, c.y + rr * math.cos(2 * math.pi * i / 5), c.z + rr * math.sin(2 * math.pi * i / 5))) for i in range(5)])
        for a_, b_ in zip(rings, rings[1:]):
            _bridge(bm, a_, b_, dark)


def dish_rim(bm, rim_r, x_o, segs=20, mi=0, mi_dark=None, cap=0.45):
    """Smooth toy dish with a domed centre cap (hot rod / jet car)."""
    r = rim_r
    prof = [(x_o - 0.1, r), (x_o, r), (x_o + 0.008, 0.94 * r), (x_o - 0.004, 0.86 * r), (x_o - 0.03, 0.76 * r),
            (x_o - 0.034, cap * r + 0.02), (x_o - 0.02, cap * r), (x_o + 0.012, cap * r * 0.9), (x_o + 0.03, cap * r * 0.6),
            (x_o + 0.037, cap * r * 0.25), (x_o + 0.039, 0.0)]
    revolve_x(bm, prof, segs, mi)
    revolve_x(bm, [(x_o - 0.1, r), (x_o - 0.1, 0.0)], segs, mi if mi_dark is None else mi_dark)


def wheel_obj(name, centre, side, mats, build):
    """Wheel node: build(bm) makes the wheel at the origin with its outer face at +X; mirrored
    (not negatively scaled) for right wheels. Origin = axle centre."""
    bm = bmesh.new()
    build(bm)
    bmesh.ops.remove_doubles(bm, verts=bm.verts, dist=1e-6)
    if side < 0:
        bm.transform(Matrix.Scale(-1, 4, (1, 0, 0)))
        bmesh.ops.reverse_faces(bm, faces=bm.faces)
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    for f in bm.faces:
        f.smooth = True
    o = obj_from_bm(name, bm, list(mats))
    o.location = Vector(centre)
    return o


# ---------------------------------------------------------------------------------------------
# assembly


def role(name):
    return name.split('-')[0]


def finish(objs, length=1.0):
    """Joins every non-wheel object and splits it into the contract nodes by material role:
    body (paint + detail-*), glass, trim, chrome, lamp_front, lamp_rear, stock_spoiler (when an
    object of that name exists); wheels pass through. Smooths, cleans and normalises."""
    import bpy
    from kit_build import drop_unused_materials
    from kit_core import clean, join, normalise, separate_by_material, smooth_by_angle
    wheels = [o for o in objs if o.name.startswith('wheel_')]
    spoiler = [o for o in objs if o.name == 'stock_spoiler']
    rest = [o for o in objs if o not in wheels and o not in spoiler]
    allm = join(rest, 'body')
    pi = [i for i, m in enumerate(allm.data.materials) if m.name == 'paint-inner']
    if pi:
        from kit_core import mat_index
        dst = mat_index(allm, bpy.data.materials['paint'])
        for p in allm.data.polygons:
            if p.material_index in pi:
                p.material_index = dst
    names = [m.name for m in allm.data.materials]
    groups = {}
    for node in ('glass', 'trim', 'chrome', 'lamp_front', 'lamp_rear'):
        g = [n for n in names if role(n) == node]
        if g:
            groups[node] = g
    sep = separate_by_material(allm, groups)
    final = [allm] + [sep[k] for k in ('glass', 'trim', 'chrome', 'lamp_front', 'lamp_rear') if k in sep] + spoiler + wheels
    for o in final:
        o.data.name = o.name
        drop_unused_materials(o)
        clean(o, 1e-6)
        smooth_by_angle(o, 50 if o.name.startswith('wheel_') else 42)
    normalise(final, length)
    for m in list(bpy.data.materials):
        if m.users == 0:
            bpy.data.materials.remove(m)
    return final
