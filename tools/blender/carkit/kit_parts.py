"""Small parts: round lamps (chrome bowl + domed lens + bezel ring), exhaust tips, prisms
(wings, end plates, posts, handles), door handles, mirrors, a pillar strip, and the livery
stripes cut into the paint."""
import math

import bmesh
from mathutils import Matrix, Vector

from kit_core import bm_of, boolean, cast, mat_index, obj_from_bm, set_bm


def _frame(axis):
    a = Vector(axis).normalized()
    return Vector((0, 0, 1)).rotation_difference(a).to_matrix().to_4x4()


def revolve(name, profile, centre, axis, mats, segs=24, closed=False, mi=0):
    """Revolves (axial, radial) points about `axis` through `centre`. radial == 0 -> pole."""
    bm = bmesh.new()
    rings = []
    for z, r in profile:
        if r <= 1e-9:
            rings.append([bm.verts.new((0, 0, z))])
        else:
            rings.append([bm.verts.new((r * math.cos(2 * math.pi * i / segs), r * math.sin(2 * math.pi * i / segs), z)) for i in range(segs)])
    pairs = list(zip(rings, rings[1:])) + ([(rings[-1], rings[0])] if closed else [])
    for a, b in pairs:
        if len(a) == 1 and len(b) == 1:
            continue
        if len(a) == 1:
            fs = [bm.faces.new((a[0], b[(j + 1) % segs], b[j])) for j in range(segs)]
        elif len(b) == 1:
            fs = [bm.faces.new((a[j], a[(j + 1) % segs], b[0])) for j in range(segs)]
        else:
            fs = [bm.faces.new((a[j], a[(j + 1) % segs], b[(j + 1) % segs], b[j])) for j in range(segs)]
        for f in fs:
            f.material_index = mi
    bmesh.ops.remove_doubles(bm, verts=bm.verts, dist=1e-7)
    bm.transform(Matrix.Translation(Vector(centre)) @ _frame(axis))
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    for f in bm.faces:
        f.smooth = True
    return obj_from_bm(name, bm, mats)


def lamp(body, tree, origin, direction, r_lens, mats, r_bezel=None, depth=0.05, dome=0.35, tilt=0.5, bowl_mat=None, name='lamp'):
    """Round lamp set into the body: a hole (walls/floor in bowl_mat: chrome reflector or dark),
    a domed lens (mats[0]) and an optional chrome bezel ring (mats[1]). Returns the new objects.
    `tilt` blends the lamp axis between the view direction (0) and the surface normal (1)."""
    d = Vector(direction).normalized()
    P, n = cast(tree, Vector(origin) - d * 3.0, d)
    if P is None:
        raise RuntimeError(f'{name}: ray missed the body at {origin}')
    a = (n * tilt + (-d) * (1 - tilt)).normalized()
    hole = r_bezel if r_bezel is not None else r_lens
    from kit_cut import cylinder
    cut = cylinder(name + '_hole', P, a, hole, depth * 2, [bowl_mat], segs=32)
    boolean(body, cut)
    out = []
    h = r_lens * dome
    prof = [(-depth + 0.004, 0), (-depth + 0.004, r_lens)]
    for i in range(5):
        t = i / 4
        ang = t * math.pi / 2
        prof.append((-0.006 + h * math.sin(ang), r_lens * math.cos(ang)))
    prof[-1] = (prof[-1][0], 0)
    out.append(revolve(name + '_lens', prof, P, a, [mats[0]], segs=18))
    if r_bezel is not None and len(mats) > 1:
        m = (r_bezel - r_lens) * 0.75
        ring = []
        rc = (r_bezel + r_lens) / 2
        for i in range(6):
            t = 2 * math.pi * i / 6
            ring.append((-0.004 + m * 0.8 * math.sin(t), rc + m * math.cos(t)))
        out.append(revolve(name + '_bezel', ring, P, a, [mats[1]], segs=22, closed=True))
    return out


def exhaust_tip(name, tip, r, length, mats):
    """Chrome tube along +Y ending at `tip` (rear of the car is +Y), dark inside. mats=(chrome, dark)."""
    w = r * 0.18
    prof = [(-length, r * 0.9), (-0.03, r), (0, r), (0.006, r - w * 0.5), (0, r - w), (-0.04, r - w), (-0.04, 0)]
    o = revolve(name, prof, tip, (0, 1, 0), list(mats), segs=14)
    bm = bm_of(o)
    for f in bm.faces:
        c = f.calc_center_median()
        if (Vector((c.x, 0, c.z)) - Vector((tip[0], 0, tip[2]))).length < r - w * 0.9 and c.y < tip[1] - 0.005:
            f.material_index = 1
    set_bm(o, bm)
    return o


def prism(name, outline_yz, x0, x1, mats, bevel=0.0, segs=2, mi=0):
    """Extrudes a (Y, Z) outline across X from x0 to x1, optionally with rounded edges."""
    bm = bmesh.new()
    vs = [bm.verts.new((x0, y, z)) for y, z in outline_yz]
    f = bm.faces.new(vs)
    res = bmesh.ops.extrude_face_region(bm, geom=[f])
    nv = [g for g in res['geom'] if isinstance(g, bmesh.types.BMVert)]
    for v in nv:
        v.co.x = x1
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    if bevel > 0:
        cap_edges = [e for e in bm.edges if abs(e.verts[0].co.x - e.verts[1].co.x) < 1e-6]
        bmesh.ops.bevel(bm, geom=cap_edges, offset=bevel, segments=segs, profile=0.5, affect='EDGES', clamp_overlap=True)
    bmesh.ops.triangulate(bm, faces=[f for f in bm.faces if len(f.verts) > 4], quad_method='BEAUTY', ngon_method='BEAUTY')
    for f in bm.faces:
        f.material_index = mi
        f.smooth = True
    return obj_from_bm(name, bm, mats)


def capsule_on_surface(name, tree, origin, direction, length, height, thick, mats, along=(0, 1, 0), sink=0.4):
    """A rounded bar lying on the surface (door handle, pillar strip)."""
    d = Vector(direction).normalized()
    P, n = cast(tree, Vector(origin) - d * 3.0, d)
    if P is None:
        raise RuntimeError(f'{name}: ray missed')
    t = Vector(along)
    t = (t - n * t.dot(n)).normalized()
    b = n.cross(t)
    bm = bmesh.new()
    bmesh.ops.create_uvsphere(bm, u_segments=12, v_segments=6, radius=0.5)
    for v in bm.verts:
        x, y, z = v.co
        # stretch the sphere into a capsule: flatten the middle
        sx = math.copysign(min(abs(x) * 2, 1) ** 0.35, x) * length / 2
        v.co = t * sx + b * (y * height) + n * (z * thick)
    bm.transform(Matrix.Translation(P - n * thick * sink))
    for f in bm.faces:
        f.smooth = True
    return obj_from_bm(name, bm, mats)


def strip(name, tree, p0, p1, direction, width, thick, mats):
    """A thin flat bar between two points projected on the surface (B-pillar trim)."""
    d = Vector(direction).normalized()
    A, na = cast(tree, Vector(p0) - d * 3.0, d)
    B, nb = cast(tree, Vector(p1) - d * 3.0, d)
    n = (na + nb).normalized()
    t = (B - A)
    L = t.length
    t.normalize()
    b = n.cross(t)
    bm = bmesh.new()
    bmesh.ops.create_cube(bm, size=1.0)
    for v in bm.verts:
        x, y, z = v.co
        v.co = (A + B) / 2 + t * (z * L) + b * (x * width) + n * (y * thick)
    return obj_from_bm(name, bm, mats)


def mirror_obj(o, name):
    """Mirrored copy (X -> -X) as a new object."""
    bm = bm_of(o)
    bm.transform(Matrix.Scale(-1, 4, (1, 0, 0)))
    bmesh.ops.reverse_faces(bm, faces=bm.faces)
    new = obj_from_bm(name, bm, list(o.data.materials))
    new.location = Vector((-o.location.x, o.location.y, o.location.z))
    return new


def mirror_mesh(o):
    """Adds the X-mirror of the mesh to itself."""
    from kit_cut import mirror_x
    return mirror_x(o)


def livery_stripes(o, bands, base_mat, exclude_down=-0.6, keep=()):
    """Cuts straight bands along the car into the paint: bands = [(x_from, x_to, material)],
    symmetric about X = 0 (x >= 0 given). Faces of `base_mat` whose centre lies in a band get
    that band's material (underside excluded)."""
    bm = bm_of(o)
    cuts = sorted({abs(v) for a, b, _m in bands for v in (a, b) if v > 0})
    for c in cuts:
        for s in (1, -1):
            geom = bm.verts[:] + bm.edges[:] + bm.faces[:]
            bmesh.ops.bisect_plane(bm, geom=geom, dist=1e-6, plane_co=(s * c, 0, 0), plane_no=(1, 0, 0))
    base = mat_index(o, base_mat)
    idx = [(a, b, mat_index(o, m)) for a, b, m in bands]
    for f in bm.faces:
        if f.material_index != base:
            continue
        if f.normal.z < exclude_down:
            continue
        x = abs(f.calc_center_median().x)
        for a, b, mi in idx:
            if a <= x < b:
                f.material_index = mi
                break
    set_bm(o, bm)


def remap_material(o, src, dst):
    si, di = mat_index(o, src), mat_index(o, dst)
    for p in o.data.polygons:
        if p.material_index == si:
            p.material_index = di
