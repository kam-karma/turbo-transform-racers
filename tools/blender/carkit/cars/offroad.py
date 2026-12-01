"""Shared parts for the open off-road cars (cakal, kumbocegi, tosbik): bent tubes (roll cages,
bull bars, nerf bars), rounded boxes (bumpers, seats, dash), a steering wheel, chunky off-road
wheels, a spare wheel, side-profile prisms (fender flares) and a custom body loft.

Car-specific module (not part of the shared kit): the kit modules stay untouched. Notes:
- These reference sheets are 1024 px (the hero's are 1376 px): ortho() check renders are
  re-framed for 1024 px images here.
"""
import math

import bmesh
from mathutils import Matrix, Vector

import kit_check
from kit_body import crown, loft, stations
from kit_core import bm_of, boolean, join, material, obj_from_bm, set_bm
from kit_ref import Curve

# reference images of these cars are 1024 px square (check renders at half size)
kit_check.ortho.__defaults__ = (1024, 512)


# ---------------------------------------------------------------------------------------------
# robust boolean (kit_core.boolean with the exact solver's self-intersection handling on)

def boolean_self(target, cutter, op='DIFFERENCE', hole_tolerant=False):
    import bpy
    from kit_core import apply_modifiers, mat_index
    for m in cutter.data.materials:
        mat_index(target, m)
    mod = target.modifiers.new('bool', 'BOOLEAN')
    mod.operation = op
    mod.solver = 'EXACT'
    mod.object = cutter
    mod.material_mode = 'TRANSFER'
    mod.use_self = True
    mod.use_hole_tolerant = hole_tolerant
    apply_modifiers(target)
    bpy.data.objects.remove(cutter, do_unlink=True)


# ---------------------------------------------------------------------------------------------
# materials

def mats(colors, livery=()):
    """Role materials; keys in `livery` become 'detail-<key>', keys starting with 'trim_' become
    'trim-<rest>' (rough, keep their own colour)."""
    M = {}
    for k, v in colors.items():
        if k in livery:
            name = 'detail-' + k
        elif k.startswith('trim_'):
            name = 'trim-' + k[5:]
        else:
            name = k
        M[k] = material(name, v, {'kupaBody': v} if k == 'paint' else None)
    M['paint-inner'] = material('paint-inner', colors['paint'])
    return M


# ---------------------------------------------------------------------------------------------
# body loft with per-station crowns and width scale

def body(spec, n=48, K=24, extra_px=()):
    """Loft from TOP/BOT (side px), ENV (front px), PLAN, SCALE [(x px, width factor)],
    CROWN [(x px, top crown m)], FLOOR_CROWN (m)."""
    import kit_build as kb
    R = spec.REF
    top_c, bot_c, env_c = kb.profiles(spec)
    plan = kb.plan_fn(spec)
    sc = Curve([(R.Y(x), s) for x, s in spec.SCALE])
    cr = Curve([(R.Y(x), c) for x, c in spec.CROWN])
    fc = getattr(spec, 'FLOOR_CROWN', 0.05)
    tp = getattr(spec, 'CROWN_P', 2.2)

    mod = getattr(spec, 'width_mod', None)

    def width(Y, z):
        zt, zb = top_c(Y), bot_c(Y)
        w = env_c(z) if mod is None else mod(Y, z, env_c(z))
        return plan(Y) * sc(Y) * w * crown(zt - z, cr(Y), tp) * crown(z - zb, fc, 2.0)
    nose, tail = spec.BODY_ENDS
    ys = stations(R.Y(nose), R.Y(tail), n, extra=[R.Y(x) for x in extra_px])
    paint = material('paint', spec.COLORS['paint'], {'kupaBody': spec.COLORS['paint']})
    disp = kb.dips(spec) if hasattr(spec, 'BODY') else None
    return loft('body', ys, top_c, bot_c, width, paint, K=K, displace=disp)


def split_paint(o, y_cut, mat_front, paint, keep_below=None):
    """Two-tone body: paint faces in front of Y = y_cut (nose side, -Y) get `mat_front`.
    The cut is exact (bisect)."""
    bm = bm_of(o)
    geom = bm.verts[:] + bm.edges[:] + bm.faces[:]
    bmesh.ops.bisect_plane(bm, geom=geom, dist=1e-6, plane_co=(0, y_cut, 0), plane_no=(0, 1, 0))
    from kit_core import mat_index
    pi = mat_index(o, paint)
    fi = mat_index(o, mat_front)
    for f in bm.faces:
        if f.material_index == pi and f.calc_center_median().y < y_cut:
            if keep_below is None or f.calc_center_median().z > keep_below:
                f.material_index = fi
    set_bm(o, bm)


def band_material(o, z0, z1, mat, base, y0=-9, y1=9, xmin=0.0):
    """Faces of `base` with centre z in [z0, z1) (and y in [y0, y1), |x| >= xmin) get `mat`
    after exact bisects at z0 and z1 (side stripes)."""
    bm = bm_of(o)
    for z in (z0, z1):
        geom = bm.verts[:] + bm.edges[:] + bm.faces[:]
        bmesh.ops.bisect_plane(bm, geom=geom, dist=1e-6, plane_co=(0, 0, z), plane_no=(0, 0, 1))
    for y in (y0, y1):
        if abs(y) < 8:
            geom = bm.verts[:] + bm.edges[:] + bm.faces[:]
            bmesh.ops.bisect_plane(bm, geom=geom, dist=1e-6, plane_co=(0, y, 0), plane_no=(0, 1, 0))
    from kit_core import mat_index
    bi = mat_index(o, base)
    mi = mat_index(o, mat)
    for f in bm.faces:
        c = f.calc_center_median()
        if f.material_index == bi and z0 <= c.z < z1 and y0 <= c.y < y1 and abs(c.x) >= xmin and abs(f.normal.z) < 0.85:
            f.material_index = mi
    set_bm(o, bm)


# ---------------------------------------------------------------------------------------------
# tubes

def _round_corners(pts, bend, steps=4):
    pts = [Vector(p) for p in pts]
    if len(pts) < 3 or bend <= 0:
        return pts
    out = [pts[0]]
    for i in range(1, len(pts) - 1):
        A, P, B = pts[i - 1], pts[i], pts[i + 1]
        d1, d2 = P - A, B - P
        b = min(bend, d1.length * 0.5, d2.length * 0.5)
        p0 = P - d1.normalized() * b
        p1 = P + d2.normalized() * b
        for k in range(steps + 1):
            t = k / steps
            out.append(p0 * (1 - t) ** 2 + P * 2 * (1 - t) * t + p1 * t * t)
    out.append(pts[-1])
    clean = [out[0]]
    for p in out[1:]:
        if (p - clean[-1]).length > 1e-5:
            clean.append(p)
    return clean


def tube(name, pts, r, mats, segs=10, bend=0.1, caps=True, mi=0, closed=False):
    """A round tube along a 3D polyline with rounded corners (bend = corner radius, m) and
    domed end caps."""
    P = _round_corners(pts, bend)
    if closed:
        P = P[:-1] if (P[0] - P[-1]).length < 1e-6 else P
    n = len(P)
    T = []
    for i in range(n):
        if closed:
            t = P[(i + 1) % n] - P[i - 1]
        else:
            t = P[min(n - 1, i + 1)] - P[max(0, i - 1)]
        T.append(t.normalized())
    up = Vector((0, 0, 1)) if abs(T[0].z) < 0.9 else Vector((1, 0, 0))
    N = [(up - T[0] * up.dot(T[0])).normalized()]
    for i in range(1, n):
        v = N[-1] - T[i] * N[-1].dot(T[i])
        N.append(v.normalized())
    bm = bmesh.new()
    rings = []
    for i in range(n):
        b = T[i].cross(N[i])
        rings.append([bm.verts.new(P[i] + (N[i] * math.cos(2 * math.pi * j / segs) + b * math.sin(2 * math.pi * j / segs)) * r) for j in range(segs)])
    pairs = list(zip(rings, rings[1:])) + ([(rings[-1], rings[0])] if closed else [])
    for a, c in pairs:
        for j in range(segs):
            bm.faces.new((a[j], a[(j + 1) % segs], c[(j + 1) % segs], c[j]))
    if caps and not closed:
        for end, sgn in ((0, -1), (n - 1, 1)):
            t, nn = T[end] * sgn, N[end]
            b = T[end].cross(nn)
            prev = rings[end]
            for ang in (35, 65):
                a = math.radians(ang)
                ring = [bm.verts.new(P[end] + t * r * math.sin(a) + (nn * math.cos(2 * math.pi * j / segs) + b * math.sin(2 * math.pi * j / segs)) * r * math.cos(a)) for j in range(segs)]
                for j in range(segs):
                    bm.faces.new((prev[j], prev[(j + 1) % segs], ring[(j + 1) % segs], ring[j]))
                prev = ring
            pole = bm.verts.new(P[end] + t * r)
            for j in range(segs):
                bm.faces.new((prev[j], prev[(j + 1) % segs], pole))
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    for f in bm.faces:
        f.smooth = True
        f.material_index = mi
    return obj_from_bm(name, bm, mats)


def mirror_pts(pts):
    return [(-p[0], p[1], p[2]) for p in pts]


# ---------------------------------------------------------------------------------------------
# rounded boxes

def rbox(name, mn, mx, r, mats, segs=2, mi=0, rot=None, pivot=None):
    """Box from mn to mx with all edges rounded by r. rot: optional (axis 'X'|'Y'|'Z', degrees)
    about `pivot` (default: the box centre)."""
    bm = bmesh.new()
    bmesh.ops.create_cube(bm, size=1.0)
    mn, mx = Vector(mn), Vector(mx)
    c = (mn + mx) / 2
    s = mx - mn
    for v in bm.verts:
        v.co = Vector((v.co.x * s.x, v.co.y * s.y, v.co.z * s.z)) + c
    r = min(r, min(s) * 0.49)
    if r > 0:
        bmesh.ops.bevel(bm, geom=bm.edges[:], offset=r, segments=segs, profile=0.5, affect='EDGES', clamp_overlap=True)
    if rot is not None:
        p = Vector(pivot) if pivot is not None else c
        M = Matrix.Translation(p) @ Matrix.Rotation(math.radians(rot[1]), 4, rot[0]) @ Matrix.Translation(-p)
        bm.transform(M)
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    for f in bm.faces:
        f.material_index = mi
        f.smooth = True
    return obj_from_bm(name, bm, mats)


def seat(name, x, y_front, y_back, z_floor, z_cush, z_top, half_w, mats, back_t=0.09, tilt=12):
    """Seat: rounded cushion + tilted rounded back."""
    parts = [rbox(name + '_c', (x - half_w, y_front, z_floor), (x + half_w, y_back, z_cush), 0.045, mats, segs=2)]
    pivot = (x, y_back - back_t / 2, z_cush - 0.02)
    parts.append(rbox(name + '_b', (x - half_w, y_back - back_t, z_cush - 0.06), (x + half_w, y_back, z_top), 0.045, mats, segs=2,
                      rot=('X', -tilt), pivot=pivot))
    return join(parts, name)


# ---------------------------------------------------------------------------------------------
# revolved parts

def revolve(name, profile, centre, axis, mats, segs=24, closed=False):
    from kit_parts import revolve as rv
    return rv(name, profile, centre, axis, mats, segs=segs, closed=closed)


def torus(name, centre, axis, R, r, mats, segs=24, rsegs=8):
    prof = [(r * math.sin(2 * math.pi * i / rsegs), R + r * math.cos(2 * math.pi * i / rsegs)) for i in range(rsegs)]
    return revolve(name, prof, centre, axis, mats, segs=segs, closed=True)


def steering_wheel(name, centre, normal, R, mats, column_to=None, r=0.017, spokes=3):
    """Torus rim + spokes + hub; `normal` points at the driver. mats = [rim mat]."""
    c = Vector(centre)
    n = Vector(normal).normalized()
    parts = [torus(name + '_rim', c, n, R, r, mats, segs=22, rsegs=6)]
    up = Vector((0, 0, 1))
    u = (up - n * up.dot(n)).normalized()
    v = n.cross(u)
    for k in range(spokes):
        a = math.pi / 2 + 2 * math.pi * k / spokes + math.pi / 2
        d = u * math.cos(a) + v * math.sin(a)
        parts.append(tube(name + '_sp', [c, c + d * R * 0.95], r * 0.75, mats, segs=6, caps=False))
    parts.append(revolve(name + '_hub', [(-0.03, 0), (-0.03, R * 0.28), (0.012, R * 0.24), (0.02, 0)], c, n, mats, segs=12))
    if column_to is not None:
        parts.append(tube(name + '_col', [c - n * 0.02, Vector(column_to)], r * 1.5, mats, segs=8, caps=False))
    return join(parts, name)


# ---------------------------------------------------------------------------------------------
# wheels (kit_wheels with a deeper off-road tread)

def wheel(name, centre, R, w, side, mats, style='dish', rim_frac=0.54, segs=24, groove=0.04, spokes=5, holes=0):
    from kit_wheels import rim, tyre
    bm = bmesh.new()
    rim_r = R * rim_frac
    tyre(bm, R, w, rim_r, segs=segs, groove=groove, mi=0)
    rr = rim_r * 1.02
    x_o = w / 2 - 0.035
    rim(bm, rr, x_o, style=style, segs=16, mi=1, mi_dark=2 if len(mats) > 2 else 1, spokes=spokes)
    bmesh.ops.remove_doubles(bm, verts=bm.verts, dist=1e-6)
    for k in range(holes):
        # dark oval vents on the dish face (between the dish's 0.5 r and 0.72 r rings)
        a = 2 * math.pi * (k + 0.5) / holes
        d = Vector((0, math.cos(a), math.sin(a)))
        t = Vector((0, -math.sin(a), math.cos(a)))
        c = d * rr * 0.61 + Vector((x_o - 0.0335, 0, 0))
        ring = [bm.verts.new(c + t * math.cos(2 * math.pi * i / 10) * rr * 0.15 + d * math.sin(2 * math.pi * i / 10) * rr * 0.095
                             + Vector((0.0015, 0, 0))) for i in range(10)]
        f = bm.faces.new(ring)
        f.material_index = 2 if len(mats) > 2 else 1
    if side < 0:
        bm.transform(Matrix.Scale(-1, 4, (1, 0, 0)))
        bmesh.ops.reverse_faces(bm, faces=bm.faces)
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    for f in bm.faces:
        f.smooth = True
    o = obj_from_bm(name, bm, list(mats))
    o.location = Vector(centre)
    return o


def wheels(spec, M, style='dish', rim_frac=0.54, groove=0.04, segs=24, spokes=5, holes=0):
    import kit_build as kb
    return [wheel(name, c, r, w, side, (M['tyre'], M['rim'], M['trim']), style=style, rim_frac=rim_frac, groove=groove, segs=segs,
                  spokes=spokes, holes=holes)
            for name, c, r, w, side, _a in kb.wheel_layout(spec)]


def spare_wheel(name, centre, R, w, mats, style='dish', rim_frac=0.54, groove=0.04, segs=22, spokes=5, holes=0):
    """A wheel with its axle along Y, rim facing +Y (the back of the car); not a wheel node."""
    o = wheel(name, (0, 0, 0), R, w, 1, mats, style=style, rim_frac=rim_frac, groove=groove, segs=segs, spokes=spokes, holes=holes)
    o.data.transform(Matrix.Rotation(math.radians(90), 4, 'Z'))
    o.data.update()
    o.location = Vector(centre)
    return o


# ---------------------------------------------------------------------------------------------
# side-profile prisms

def side_prism(spec, name, outline_px, x0, x1, mats, bevel=0.015, segs=2, mirror=True):
    """Extrudes a side-view outline (side px) across X from x0 to x1 (m); mirrored copy too."""
    from kit_parts import mirror_obj, prism
    R = spec.REF
    pts = [R.side_pt(x, y) for x, y in outline_px]
    # prism() wants a consistent winding; make it counter-clockwise in (Y, Z)
    area = sum(a[0] * b[1] - b[0] * a[1] for a, b in zip(pts, pts[1:] + pts[:1]))
    if area < 0:
        pts.reverse()
    o = prism(name, pts, x0, x1, mats, bevel=bevel, segs=segs)
    if mirror:
        return join([o, mirror_obj(o, name + '_R')], name)
    return o


def recess_slots(spec, body, slots, M_floor, M_wall, depth=0.04, view='front'):
    """Grille slots etc.: slots = [(u, v, rx, ry, squircle)] in front (or back) px."""
    from kit_core import bvh_of
    from kit_cut import recess, round_outline
    R = spec.REF
    tree = bvh_of([body])
    cut = []
    for i, (u, v, rx, ry, sq) in enumerate(slots):
        ol = round_outline(R.X(u, view) if view == 'front' else -R.X(u, view), R.Zf(v, view), R.W(rx, view), R.W(ry, view), n=18, squircle=sq)
        if view == 'front':
            cut.append(recess(f'slot{i}', tree, ol, lambda a, b: Vector((a, -3.0, b)), (0, 1, 0), depth, [M_floor, M_wall], spacing=0.05))
        else:
            cut.append(recess(f'slot{i}', tree, ol, lambda a, b: Vector((a, 3.0, b)), (0, -1, 0), depth, [M_floor, M_wall], spacing=0.05))
    if cut:
        boolean(body, join(cut, 'slot_cut'))


def lamp(spec, body, view, u, v, lens, bezel, mats, bowl, tilt=0.5, depth=0.04, dome=0.3, name='lamp'):
    """Round lamp on the front (view='front') or back face. mats = [lens, bezel]."""
    from kit_core import bvh_of
    from kit_parts import lamp as kl
    R = spec.REF
    out = []
    for sgn, tag in ((1, 'L'), (-1, 'R')):
        tree = bvh_of([body])
        x = sgn * R.W(abs(u - (R.front if view == 'front' else R.back)['centre']), view)
        if view == 'front':
            o, d = (x, -3, R.Zf(v, view)), (0, 1, 0)
        else:
            o, d = (x, 3, R.Zf(v, view)), (0, -1, 0)
        out += kl(body, tree, o, d, R.W(lens, view), mats, r_bezel=R.W(bezel, view) if bezel else None,
                  depth=depth, dome=dome, tilt=tilt, bowl_mat=bowl, name=name + tag)
    return out


# ---------------------------------------------------------------------------------------------
# final assembly

def finish(objs, extra_body=(), extra_trim=(), extra_chrome=()):
    """kit_build.assemble with extra parts: names in extra_body join the body node (painted
    parts, livery, seats), extra_trim the trim node, extra_chrome the chrome node."""
    import kit_build as kb
    by = {o.name: o for o in objs}
    body = by['body']
    eb = [by[n] for n in extra_body if n in by]
    et = [by[n] for n in extra_trim if n in by]
    ec = [by[n] for n in extra_chrome if n in by]
    rest = [o for o in objs if o not in eb and o not in et and o not in ec and o is not body]
    # trim/chrome extras ride on the kit's pillar/exhaust slots (joined into those nodes)
    trim = join(et, 'pillar_extra') if et else None
    chrome = join(ec, 'exhaust_extra') if ec else None
    b = join([body] + eb, 'body')
    return kb.assemble([b] + rest + [o for o in (trim, chrome) if o is not None])
