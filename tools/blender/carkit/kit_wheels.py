"""Wheels: a revolved tyre (bulged sidewalls, rounded shoulders, two staggered rows of raised
tread blocks) and a rim in one of several styles. One object per wheel, origin on the axle,
axle along X, outer face towards +X on the car's left (side=+1) and -X on the right (side=-1),
so the game can spin it about X and steer it about Z(Blender)/Y(game)."""
import math

import bmesh
from mathutils import Vector

from kit_core import obj_from_bm


def _revolve(bm, profile, segs):
    """Revolves (x, r) points about X into vertex rings; r == 0 gives a single pole vertex."""
    rings = []
    for x, r in profile:
        if r <= 1e-9:
            rings.append([bm.verts.new((x, 0, 0))])
        else:
            rings.append([bm.verts.new((x, r * math.cos(2 * math.pi * a / segs), r * math.sin(2 * math.pi * a / segs))) for a in range(segs)])
    faces = []
    return rings, faces


def _bridge(bm, a, b, segs, mi, out):
    if len(a) == 1 and len(b) == 1:
        return
    if len(a) == 1:
        for j in range(segs):
            f = bm.faces.new((a[0], b[j], b[(j + 1) % segs]))
            f.material_index = mi
            out.append(f)
    elif len(b) == 1:
        for j in range(segs):
            f = bm.faces.new((a[j], b[0], a[(j + 1) % segs]))
            f.material_index = mi
            out.append(f)
    else:
        for j in range(segs):
            f = bm.faces.new((a[j], b[j], b[(j + 1) % segs], a[(j + 1) % segs]))
            f.material_index = mi
            out.append(f)


def tyre(bm, R, w, rim_r, segs=28, groove=0.022, mi=0):
    """Closed tyre ring centred at the origin (axle X). Returns nothing; faces get index mi."""
    h = w / 2
    Rb = R - groove
    sw = R - rim_r
    prof = [
        (-h + 0.03, rim_r), (-h + 0.004, rim_r + 0.18 * sw), (-h, rim_r + 0.5 * sw), (-h + 0.012, rim_r + 0.8 * sw),
        (-h + 0.04, Rb - 0.012), (-h + 0.065, Rb), (-0.014, Rb), (0.014, Rb), (h - 0.065, Rb),
        (h - 0.04, Rb - 0.012), (h - 0.012, rim_r + 0.8 * sw), (h, rim_r + 0.5 * sw), (h - 0.004, rim_r + 0.18 * sw),
        (h - 0.03, rim_r),
    ]
    rings, _ = _revolve(bm, prof, segs)
    faces = []
    rows = {5: [], 7: []}  # band faces between profile points 5-6 (row A) and 7-8 (row B)
    for k in range(len(rings)):
        a, b = rings[k], rings[(k + 1) % len(rings)]
        start = len(faces)
        _bridge(bm, a, b, segs, mi, faces)
        if k in rows:
            rows[k] = faces[start:]
    # raised tread blocks, the two rows staggered by one segment
    pick = [f for j, f in enumerate(rows[5]) if j % 2 == 0] + [f for j, f in enumerate(rows[7]) if j % 2 == 1]
    res = bmesh.ops.extrude_discrete_faces(bm, faces=pick)
    for f in res['faces']:
        mid = f.calc_center_median()
        n = Vector((0, mid.y, mid.z)).normalized()
        for v in f.verts:
            v.co += n * groove
        # bevel the block's leading edges a touch inwards so blocks read as chunky lugs
        c = f.calc_center_median()
        for v in f.verts:
            v.co += (c - v.co) * 0.12


def rim(bm, R_rim, x_o, style='dish', segs=24, mi=0, mi_dark=None, spokes=5):
    """Rim inside the tyre seat. x_o = its outer face (relative to the wheel centre).
    Styles: 'dish' (smooth dish, lip, centre cap), 'spokes' (lip, dark deep centre, N spokes,
    cap), 'star' (dish with N raised ribs)."""
    r = R_rim
    if style == 'dish':
        prof = [(x_o - 0.09, 0), (x_o - 0.09, r), (x_o, r), (x_o + 0.004, 0.93 * r), (x_o - 0.012, 0.84 * r),
                (x_o - 0.034, 0.72 * r), (x_o - 0.038, 0.5 * r), (x_o - 0.018, 0.44 * r), (x_o - 0.014, 0.36 * r),
                (x_o + 0.012, 0.3 * r), (x_o + 0.03, 0.17 * r), (x_o + 0.035, 0)]
        rings, _ = _revolve(bm, prof, segs)
        out = []
        for a, b in zip(rings, rings[1:]):
            _bridge(bm, a, b, segs, mi, out)
        return
    # lip ring + deep (dark) centre + spokes + cap
    dark = mi if mi_dark is None else mi_dark
    prof = [(x_o - 0.09, 0), (x_o - 0.09, r), (x_o, r), (x_o + 0.004, 0.93 * r), (x_o - 0.014, 0.85 * r)]
    rings, _ = _revolve(bm, prof, segs)
    out = []
    for a, b in zip(rings, rings[1:]):
        _bridge(bm, a, b, segs, mi, out)
    inner = [(x_o - 0.014, 0.85 * r), (x_o - 0.07, 0.8 * r), (x_o - 0.07, 0)]
    rings2, _ = _revolve(bm, inner, segs)
    for a, b in zip(rings2, rings2[1:]):
        _bridge(bm, a, b, segs, dark, out)
    cap = [(x_o - 0.06, 0), (x_o - 0.06, 0.34 * r), (x_o + 0.01, 0.3 * r), (x_o + 0.03, 0.15 * r), (x_o + 0.034, 0)]
    rings3, _ = _revolve(bm, cap, segs)
    for a, b in zip(rings3, rings3[1:]):
        _bridge(bm, a, b, segs, mi, out)
    for k in range(spokes):
        ang = 2 * math.pi * k / spokes
        d = Vector((0, math.cos(ang), math.sin(ang)))
        t = Vector((0, -math.sin(ang), math.cos(ang)))
        wdt = 0.16 * r if style == 'spokes' else 0.1 * r
        r0, r1 = 0.3 * r, 0.88 * r
        x0, x1 = x_o - 0.065, x_o - 0.008
        corners = [d * r0 - t * wdt * 0.6, d * r0 + t * wdt * 0.6, d * r1 + t * wdt, d * r1 - t * wdt]
        vs = [bm.verts.new(c + Vector((x, 0, 0))) for x in (x0, x1) for c in corners]
        quads = [(0, 1, 2, 3), (7, 6, 5, 4), (0, 4, 5, 1), (1, 5, 6, 2), (2, 6, 7, 3), (3, 7, 4, 0)]
        for q in quads:
            f = bm.faces.new([vs[i] for i in q])
            f.material_index = mi


def wheel(name, centre, R, w, side, mats, style='dish', rim_frac=0.54, segs=28):
    """A wheel object at `centre` (axle point; tyre outer face at centre.x + side*w/2).
    mats = (tyre material, rim material[, dark material])."""
    bm = bmesh.new()
    rim_r = R * rim_frac
    tyre(bm, R, w, rim_r, segs=segs, mi=0)
    rim(bm, rim_r * 1.02, w / 2 - 0.035, style=style, segs=24, mi=1, mi_dark=2 if len(mats) > 2 else 1)
    bmesh.ops.remove_doubles(bm, verts=bm.verts, dist=1e-6)
    if side < 0:
        bm.transform(__import__('mathutils').Matrix.Scale(-1, 4, (1, 0, 0)))
        bmesh.ops.reverse_faces(bm, faces=bm.faces)
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    for f in bm.faces:
        f.smooth = True
    o = obj_from_bm(name, bm, list(mats))
    o.location = Vector(centre)
    return o
