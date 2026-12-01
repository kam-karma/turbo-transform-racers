"""Body shell: a loft of cross-sections built from the reference silhouettes (a smooth "visual
hull"). Every station along the car gets one closed section:

  top / bot   side-view silhouette (body only: no wheels, no wing)
  width(Y,z)  half-width at height z; kit_build.tub_and_cabin() composes it from the front-view
              silhouette, a plan-view taper and superelliptic crowns (lower tub up to the belt
              line, greenhouse above it, blended with a smooth max)

The sections are resampled by curvature-weighted arc length to the same vertex count, so the
grid is all quads (two poles: nose and tail tips) and stays clean through booleans.
"""
import math

import bmesh
from mathutils import Vector

from kit_core import obj_from_bm


def _crown(d, c, p):
    if c <= 0:
        return 1.0
    t = min(1.0, max(0.0, d / c))
    return (1.0 - (1.0 - t) ** p) ** (1.0 / p)


def crown(d, c, p):
    """Superelliptic roll-off: 0 at d = 0 (the section's top or floor), 1 from d >= c."""
    return _crown(d, c, p)


def smooth_max(a, b, p=6.0):
    return (a ** p + b ** p) ** (1.0 / p) if a > 0 or b > 0 else 0.0


def section_rays(Y, top, bot, width, K, centre=0.42):
    """Like section(), but each vertex sits where a fixed-angle ray from an interior centre
    meets the outline: vertices slide smoothly along the car even across creases, so long
    highlights stay straight (no zig-zag)."""
    zt, zb = top(Y), bot(Y)
    if zt - zb < 1e-4 or width(Y, (zt + zb) / 2) < 1e-4:
        return None
    zc = zb + centre * (zt - zb)
    wmax = max(width(Y, zb + (zt - zb) * i / 24) for i in range(25))
    out = []
    for j in range(K + 1):
        a = -math.pi / 2 + math.pi * j / K
        # slightly denser round the corners (|a| ~ 45 deg) than along the flanks
        a = a - 0.12 * math.sin(2 * a) * 0
        dx = math.cos(a) * wmax
        dz = math.sin(a) * ((zt - zc) if a > 0 else (zc - zb))
        lo, hi = 0.0, 1.0
        for _ in range(40):
            t = (lo + hi) / 2
            x, z = dx * t, zc + dz * t
            inside = zb <= z <= zt and x <= width(Y, z)
            lo, hi = (t, hi) if inside else (lo, t)
        out.append((dx * lo, zc + dz * lo))
    out[0] = (0.0, zb)
    out[-1] = (0.0, zt)
    return out


def section(Y, top, bot, width, K, samples=200):
    """Right half of one section: K+1 points (x, z) from the floor centre to the roof centre,
    or None for a pole (zero width or height). width(Y, z) is the half-width at height z."""
    zt, zb = top(Y), bot(Y)
    if zt - zb < 1e-4 or width(Y, (zt + zb) / 2) < 1e-4:
        return None
    pts = []
    for i in range(samples + 1):
        u = (1 - math.cos(math.pi * i / samples)) / 2
        z = zb + (zt - zb) * u
        pts.append((width(Y, z), z))
    pts[0] = (0.0, zb)
    pts[-1] = (0.0, zt)
    # curvature-weighted arc length: more vertices round the shoulders and floor corners
    acc = [0.0]
    for i in range(1, len(pts)):
        dx, dz = pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]
        ds = math.hypot(dx, dz)
        turn = 0.0
        if 1 < i:
            a0 = math.atan2(pts[i - 1][1] - pts[i - 2][1], pts[i - 1][0] - pts[i - 2][0])
            a1 = math.atan2(dz, dx)
            turn = abs((a1 - a0 + math.pi) % (2 * math.pi) - math.pi)
        acc.append(acc[-1] + ds + 0.1 * turn)
    out = []
    j = 0
    for k in range(K + 1):
        target = acc[-1] * k / K
        while j < len(acc) - 2 and acc[j + 1] < target:
            j += 1
        span = acc[j + 1] - acc[j]
        t = 0.0 if span <= 0 else (target - acc[j]) / span
        out.append((pts[j][0] + (pts[j + 1][0] - pts[j][0]) * t, pts[j][1] + (pts[j + 1][1] - pts[j][1]) * t))
    out[0] = (0.0, out[0][1])
    out[-1] = (0.0, out[-1][1])
    return out


def loft(name, stations, top, bot, width, mat, K=20, displace=None, rays=False, relax=3):
    """Builds the body shell object from the profile functions (all metres, Y along the car)."""
    bm = bmesh.new()
    rings = []
    for Y in stations:
        sec = (section_rays if rays else section)(Y, top, bot, width, K)
        if sec is None:
            z = (top(Y) + bot(Y)) / 2
            rings.append([bm.verts.new(Vector((0.0, Y, z)))])
            continue
        ring = []
        full = [(x, z) for x, z in sec] + [(-x, z) for x, z in reversed(sec[1:-1])]
        for x, z in full:
            p = Vector((x, Y, z))
            if displace is not None:
                p = p + displace(p)
            ring.append(bm.verts.new(p))
        rings.append(ring)
    for a, b in zip(rings, rings[1:]):
        if len(a) == 1 and len(b) == 1:
            continue
        if len(a) == 1:
            n = len(b)
            for j in range(n):
                bm.faces.new((a[0], b[(j + 1) % n], b[j]))
        elif len(b) == 1:
            n = len(a)
            for j in range(n):
                bm.faces.new((a[j], a[(j + 1) % n], b[0]))
        else:
            n = len(a)
            for j in range(n):
                bm.faces.new((a[j], a[(j + 1) % n], b[(j + 1) % n], b[j]))
    bmesh.ops.remove_doubles(bm, verts=bm.verts, dist=1e-6)
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    # relax the grid: irons out the small zig-zags where a crease runs across the quads
    for _ in range(relax):
        bmesh.ops.smooth_laplacian_vert(bm, verts=bm.verts, lambda_factor=0.6, lambda_border=0.0,
                                        use_x=True, use_y=True, use_z=True, preserve_volume=True)
    for f in bm.faces:
        f.smooth = True
    return obj_from_bm(name, bm, [mat])


def stations(y0, y1, n, extra=(), mix=0.45):
    """Stations from y0 to y1: denser at both ends (round nose and tail), plus `extra` ones
    (feature lines such as the windscreen base) snapped in."""
    ys = []
    for i in range(n):
        t = i / (n - 1)
        u = (1 - mix) * t + mix * (1 - math.cos(math.pi * t)) / 2
        ys.append(y0 + (y1 - y0) * u)
    for e in extra:
        k = min(range(1, n - 1), key=lambda i: abs(ys[i] - e))
        ys[k] = e
    return sorted(ys)
