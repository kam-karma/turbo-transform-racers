"""Mesh repairs for the Tripo cars (used by clean_cars.py): hidden interior parts, small holes,
and the wheel UV channel the tyre shader draws sidewall rings and tread grooves with."""
import bmesh, math
from mathutils.bvhtree import BVHTree
import mathutils

# 14 directions: axes and diagonals.
DIRS = [mathutils.Vector(d).normalized() for d in (
    (1, 0, 0), (-1, 0, 0), (0, 1, 0), (0, -1, 0), (0, 0, 1), (0, 0, -1),
    (1, 1, 1), (1, 1, -1), (1, -1, 1), (1, -1, -1), (-1, 1, 1), (-1, 1, -1), (-1, -1, 1), (-1, -1, -1))]


def face_islands(bm):
    seen, comps = set(), []
    for f in bm.faces:
        if f.index in seen:
            continue
        stack, comp = [f], []
        seen.add(f.index)
        while stack:
            u = stack.pop()
            comp.append(u)
            for e in u.edges:
                for g in e.link_faces:
                    if g.index not in seen:
                        seen.add(g.index)
                        stack.append(g)
        comps.append(comp)
    return comps


def remove_hidden(bm, max_faces=400):
    """Deletes small parts that cannot be seen: every sampled vertex is boxed in by the rest of
    the car in all 14 directions (interior junk behind windows and inside the shell)."""
    bm.faces.ensure_lookup_table()
    comps = face_islands(bm)
    dead = []
    for comp in comps:
        if len(comp) > max_faces:
            continue
        ids = {f.index for f in comp}
        others = [f for f in bm.faces if f.index not in ids]
        if not others:
            continue
        index = {}
        for f in others:
            for v in f.verts:
                index.setdefault(v.index, len(index))
        vlist = [None] * len(index)
        for f in others:
            for v in f.verts:
                vlist[index[v.index]] = v.co.copy()
        tree = BVHTree.FromPolygons(vlist, [[index[v.index] for v in f.verts] for f in others])
        pts = list({v for f in comp for v in f.verts})
        step = max(1, len(pts) // 24)
        hidden = True
        for v in pts[::step]:
            for d in DIRS:
                if tree.ray_cast(v.co + d * 1e-4, d)[0] is None:
                    hidden = False
                    break
            if not hidden:
                break
        if hidden:
            dead.extend(comp)
    if dead:
        bmesh.ops.delete(bm, geom=list(set(dead)), context='FACES')
        loose = [v for v in bm.verts if not v.link_faces]
        bmesh.ops.delete(bm, geom=loose, context='VERTS')
    bm.faces.ensure_lookup_table()
    return len(dead)


def fill_holes(bm, max_sides=24):
    """Caps small open boundary loops (Tripo fender/wing holes); new faces copy their corner UVs
    from the neighbouring faces, so they sample the surrounding texture colour."""
    uv_layers = list(bm.loops.layers.uv.values())
    before = set(bm.faces)
    res = bmesh.ops.holes_fill(bm, edges=[e for e in bm.edges if e.is_boundary], sides=max_sides)
    new = [f for f in res['faces'] if f not in before]
    for f in new:
        for loop in f.loops:
            src = next((l for l in loop.vert.link_loops if l.face not in new), None)
            if src is None:
                continue
            for layer in uv_layers:
                loop[layer].uv = src[layer].uv
    if new:
        bmesh.ops.recalc_face_normals(bm, faces=new)
    bm.faces.ensure_lookup_table()
    return len(new)


def wheel_uv(bm, M, wheels, cx, roles):
    """UV channel 'wheel': (radius / wheel radius, depth from the tyre's outer face 0..1) on tyre
    and rim faces, (-1, 0) elsewhere."""
    layer = bm.loops.layers.uv.new('wheel')
    for f in bm.faces:
        wheel = None
        if roles[f.index] in ('tyre', 'rim'):
            c = M @ f.calc_center_median()
            best = None
            for side, wy, wz, r, x_in, x_out in wheels:
                if (c.x - cx) * side <= 0:
                    continue
                d = math.hypot(c.y - wy, c.z - wz) / r
                if d < 1.25 and (best is None or d < best[0]):
                    best = (d, side, wy, wz, r, x_in, x_out)
            wheel = best
        for loop in f.loops:
            if wheel is None:
                loop[layer].uv = (-1.0, 0.0)
                continue
            _, side, wy, wz, r, x_in, x_out = wheel
            p = M @ loop.vert.co
            depth = min(1.0, max(0.0, (x_out - abs(p.x - cx)) / max(1e-6, x_out - x_in)))
            loop[layer].uv = (math.hypot(p.y - wy, p.z - wz) / r, depth)
