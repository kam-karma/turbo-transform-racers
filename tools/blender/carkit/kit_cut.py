"""Cutters for exact booleans against the body shell. The faces a cutter leaves behind keep the
cutter's materials, so a window recess comes out as glass with a rubber gasket, a wheel well as
dark trim, a lamp hole as a chrome bowl.

Projected cutters take an outline traced on a reference view (2D, in metres of that view's
plane) and a view direction; each point is ray-cast onto the body so the recess follows the
curved surface.
"""
import math

import bmesh
from mathutils import Vector
from mathutils.geometry import delaunay_2d_cdt

from kit_core import cast, obj_from_bm


def cylinder(name, centre, axis, radius, length, mats, segs=40, cap_mi=0, side_mi=0):
    """Closed cylinder (axis 'X'|'Y'|'Z' or a vector) centred at `centre`."""
    bm = bmesh.new()
    res = bmesh.ops.create_cone(bm, cap_ends=True, cap_tris=False, segments=segs, radius1=radius, radius2=radius, depth=length)
    for f in bm.faces:
        f.material_index = cap_mi if len(f.verts) > 4 else side_mi
    a = Vector(axis) if not isinstance(axis, str) else Vector({'X': (1, 0, 0), 'Y': (0, 1, 0), 'Z': (0, 0, 1)}[axis])
    rot = Vector((0, 0, 1)).rotation_difference(a.normalized()).to_matrix().to_4x4()
    bm.transform(rot)
    bmesh.ops.translate(bm, verts=bm.verts, vec=Vector(centre))
    del res
    return obj_from_bm(name, bm, mats)


def box(name, mn, mx, mats, mi=0):
    bm = bmesh.new()
    bmesh.ops.create_cube(bm, size=1.0)
    c = (Vector(mn) + Vector(mx)) / 2
    s = Vector(mx) - Vector(mn)
    for v in bm.verts:
        v.co = Vector((v.co.x * s.x, v.co.y * s.y, v.co.z * s.z)) + c
    for f in bm.faces:
        f.material_index = mi
    return obj_from_bm(name, bm, mats)


def _plane_basis(direction):
    d = Vector(direction).normalized()
    up = Vector((0, 0, 1)) if abs(d.z) < 0.9 else Vector((0, 1, 0))
    u = up.cross(d).normalized()
    v = d.cross(u).normalized()
    return d, u, v


def recess(name, tree, outline, to3d, direction, depth, mats, floor_mi=0, wall_mi=1, spacing=0.11, lift=0.35):
    """A recess cutter from a closed 2D outline [(a, b), …] (no repeated end point).
    to3d(a, b) -> a 3D point on the view plane in front of the body; rays go along `direction`.
    The floor is the surface moved `depth` along the view ray: glass, lens seat, intake."""
    d = Vector(direction).normalized()
    n = len(outline)
    # interior points on a grid, then a constrained Delaunay triangulation
    xs = [p[0] for p in outline]
    ys = [p[1] for p in outline]
    pts = [Vector((a, b)) for a, b in outline]
    gx = int((max(xs) - min(xs)) / spacing)
    gy = int((max(ys) - min(ys)) / spacing)
    for i in range(1, gx):
        for j in range(1, gy):
            a = min(xs) + (max(xs) - min(xs)) * i / gx
            b = min(ys) + (max(ys) - min(ys)) * j / gy
            # a deterministic jitter keeps grid rows off exact alignments (exact-boolean slivers)
            a += spacing * 0.17 * math.sin(i * 12.9898 + j * 78.233)
            b += spacing * 0.17 * math.sin(i * 39.346 + j * 11.135)
            if _inside((a, b), outline) and _dist_to_poly((a, b), outline) > spacing * 0.45:
                pts.append(Vector((a, b)))
    edges = [(i, (i + 1) % n) for i in range(n)]
    out = delaunay_2d_cdt(pts, edges, [list(range(n))], 1, 1e-6)
    verts2, _e, faces = out[0], out[1], out[2]
    bm = bmesh.new()
    floor, top = [], []
    for p in verts2:
        o = to3d(p.x, p.y)
        hit, nrm = cast(tree, o - d * 3.0, d)
        if hit is None:
            print('  recess', name, 'ray missed at', tuple(round(c, 3) for c in o))
            hit, nrm = o, -d
        # along the view ray, not the normal: the floor is the surface itself, shifted (smooth glass)
        floor.append(bm.verts.new(hit + d * depth))
        top.append(bm.verts.new(hit - d * lift))
    count = {}
    for f in faces:
        ff = bm.faces.new([floor[i] for i in f])
        ff.material_index = floor_mi
        tf = bm.faces.new([top[i] for i in reversed(f)])
        tf.material_index = floor_mi
        for i in range(len(f)):
            e = tuple(sorted((f[i], f[(i + 1) % len(f)])))
            count[e] = count.get(e, 0) + 1
    for f in faces:
        for i in range(len(f)):
            a, b = f[i], f[(i + 1) % len(f)]
            if count[tuple(sorted((a, b)))] == 1:
                w = bm.faces.new((floor[b], floor[a], top[a], top[b]))
                w.material_index = wall_mi
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    return obj_from_bm(name, bm, mats)


def groove(name, tree, line, to3d, direction, width, depth, mats, mi=0, closed=False, lift=0.03):
    """A thin groove cutter along a 2D polyline (door seams, bonnet lines, panel gaps)."""
    d = Vector(direction).normalized()
    P, N = [], []
    for a, b in line:
        o = to3d(a, b)
        hit, nrm = cast(tree, o - d * 3.0, d)
        if hit is None:
            continue
        P.append(hit)
        N.append(nrm)
    bm = bmesh.new()
    rings = []
    m = len(P)
    for i in range(m):
        i0 = (i - 1) % m if closed else max(0, i - 1)
        i1 = (i + 1) % m if closed else min(m - 1, i + 1)
        t = (P[i1] - P[i0]).normalized()
        b = N[i].cross(t).normalized()
        hw = width / 2
        rings.append([bm.verts.new(P[i] + b * s * hw + N[i] * z) for s, z in ((-1, -depth), (1, -depth), (1, lift), (-1, lift))])
    segs = m if closed else m - 1
    for i in range(segs):
        a, c = rings[i], rings[(i + 1) % m]
        for k in range(4):
            f = bm.faces.new((a[k], a[(k + 1) % 4], c[(k + 1) % 4], c[k]))
            f.material_index = mi
    if not closed:
        for r in (rings[0], rings[-1]):
            f = bm.faces.new(r)
            f.material_index = mi
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    return obj_from_bm(name, bm, mats)


def mirror_x(o):
    """Adds a mirrored copy (X -> -X) of the object's mesh to itself (symmetric cutters)."""
    bm = bmesh.new()
    bm.from_mesh(o.data)
    geom = bm.verts[:] + bm.edges[:] + bm.faces[:]
    res = bmesh.ops.duplicate(bm, geom=geom)
    vs = [g for g in res['geom'] if isinstance(g, bmesh.types.BMVert)]
    for v in vs:
        v.co.x = -v.co.x
    fs = [g for g in res['geom'] if isinstance(g, bmesh.types.BMFace)]
    bmesh.ops.reverse_faces(bm, faces=fs)
    bm.to_mesh(o.data)
    bm.free()
    return o


def round_outline(cx, cy, rx, ry, n=32, squircle=2.0):
    """Superellipse outline (n points)."""
    out = []
    for i in range(n):
        t = 2 * math.pi * i / n
        c, s = math.cos(t), math.sin(t)
        out.append((cx + rx * math.copysign(abs(c) ** (2 / squircle), c), cy + ry * math.copysign(abs(s) ** (2 / squircle), s)))
    return out


def smooth_outline(pts, n=48, closed=True):
    """Catmull-Rom resample of a traced outline (closed) or polyline to n points."""
    m = len(pts)
    out = []
    segs = m if closed else m - 1
    for k in range(n if closed else n + 1):
        u = k * segs / n
        i = min(int(u), segs - 1)
        t = u - i
        p0 = pts[(i - 1) % m] if closed else pts[max(0, i - 1)]
        p1 = pts[i % m]
        p2 = pts[(i + 1) % m] if closed else pts[min(m - 1, i + 1)]
        p3 = pts[(i + 2) % m] if closed else pts[min(m - 1, i + 2)]
        out.append(tuple(0.5 * (2 * p1[j] + (-p0[j] + p2[j]) * t + (2 * p0[j] - 5 * p1[j] + 4 * p2[j] - p3[j]) * t * t
                                + (-p0[j] + 3 * p1[j] - 3 * p2[j] + p3[j]) * t * t * t) for j in (0, 1)))
    return out


def _inside(p, poly):
    x, y = p
    c = False
    n = len(poly)
    for i in range(n):
        x1, y1 = poly[i]
        x2, y2 = poly[(i + 1) % n]
        if (y1 > y) != (y2 > y) and x < (x2 - x1) * (y - y1) / (y2 - y1) + x1:
            c = not c
    return c


def _dist_to_poly(p, poly):
    best = 1e9
    px, py = p
    n = len(poly)
    for i in range(n):
        ax, ay = poly[i]
        bx, by = poly[(i + 1) % n]
        dx, dy = bx - ax, by - ay
        L = dx * dx + dy * dy
        t = 0 if L == 0 else max(0, min(1, ((px - ax) * dx + (py - ay) * dy) / L))
        best = min(best, math.hypot(px - ax - t * dx, py - ay - t * dy))
    return best
