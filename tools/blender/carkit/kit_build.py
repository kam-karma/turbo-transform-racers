"""Turns a car spec (tools/blender/carkit/cars/<id>.py: traced numbers only) into the body shell
and the standard parts. Each step is a function so a car spec can skip or replace one."""
import math

from mathutils import Vector

from kit_body import crown, loft, stations
from kit_core import material
from kit_ref import Curve


def plan_fn(spec):
    R, P = spec.REF, spec.PLAN
    n0, n1 = spec.REF.side['nose'], spec.REF.side['tail']

    def plan(Y):
        x = Y / R.s + R.xc
        w = 1.0
        d = (n0 + P['nose_len']) - x
        if d > 0:
            w *= max(0.0, 1 - min(1.0, d / P['nose_len']) ** P['nose_q']) ** (1 / P['nose_q'])
        d = x - (n1 - P['tail_len'])
        if d > 0:
            w *= max(0.0, 1 - min(1.0, d / P['tail_len']) ** P['tail_q']) ** (1 / P['tail_q'])
        w *= 1 - P['waist'] * math.exp(-((x - P['waist_x']) / P['waist_w']) ** 2)
        return w
    return plan


def profiles(spec):
    R = spec.REF
    top_c = Curve([(R.Y(x), R.Zs(y)) for x, y in spec.TOP])
    bot_c = Curve([(R.Y(x), R.Zs(y)) for x, y in spec.BOT])
    env_c = Curve([(R.Zf(y), R.W(h)) for y, h in spec.ENV])
    return top_c, bot_c, env_c


def soft_max(a, b, k):
    h = max(k - abs(a - b), 0.0) / k
    return max(a, b) + h * h * k / 4


def smoothstep(a, b, x):
    t = min(1.0, max(0.0, (x - a) / (b - a)))
    return t * t * (3 - 2 * t)


def tub_and_cabin(spec):
    """width(Y, z) of a two-volume body: the lower body (front silhouette below the shoulder)
    blends into the greenhouse (front silhouette above it) across the belt line with a smooth
    S-curve (tumblehome), and every section is crowned over its own top (bonnet, roof, boot)
    and floor. Outside the cabin the belt rides above the top, so the blend fades out."""
    R = spec.REF
    B = spec.BODY
    top_c, bot_c, env_c = profiles(spec)
    belt_c = Curve([(R.Y(x), R.Zs(y)) for x, y in B['belt']])
    y0, y1 = R.Y(B['cabin'][0]), R.Y(B['cabin'][1])
    z_tub = R.Zf(B['tub_env_top'])
    z_cab = R.Zf(B['cab_env_bottom'])
    plan = plan_fn(spec)
    ct, pt = B['tub_crown']
    cr, pr = B['roof_crown']
    cb, pb = B['floor_crown']
    below, above = B.get('belt_blend', (0.08, 0.16))
    ramp = B.get('cabin_ramp', 0.14)

    def cabin_w(Y):
        return smoothstep(y0, y0 + ramp, Y) * (1 - smoothstep(y1 - ramp, y1, Y))

    def width(Y, z):
        cw = cabin_w(Y)
        zt = top_c(Y)
        belt = (belt_c(Y) if y0 < Y < y1 else zt) + (below + above) * (1 - cw)
        s = smoothstep(belt - below, belt + above, z)
        w = env_c(min(z, z_tub)) * (1 - s) + env_c(max(z, z_cab)) * s
        c = ct + (cr - ct) * cw
        p = pt + (pr - pt) * cw
        return plan(Y) * w * crown(zt - z, c, p) * crown(z - bot_c(Y), cb, pb)
    return top_c, bot_c, width


def dips(spec):
    """Displacement: shallow valleys in the top surface (bonnet between raised fenders, boot
    between the rear haunches). spec.BODY['dips'] = [(x0, x1 side px, depth m, half-width m)]."""
    from mathutils import Vector
    R = spec.REF
    top_c, _b, _e = profiles(spec)
    zones = [(R.Y(a), R.Y(b), d, w) for a, b, d, w in spec.BODY.get('dips', [])]

    def f(p):
        dz = 0.0
        for y0, y1, d, w in zones:
            if not (y0 < p.y < y1):
                continue
            t = (p.y - y0) / (y1 - y0)
            along = math.sin(math.pi * t) ** 0.6
            across = max(0.0, 1 - (p.x / w) ** 2) ** 1.5
            depth = max(0.0, 1 - (top_c(p.y) - p.z) / 0.18)
            dz -= d * along * across * depth
        return Vector((0, 0, dz))
    return f


def body_shell(spec, n=52, K=32, extra_px=(), displace=None):
    R = spec.REF
    top_c, bot_c, width = tub_and_cabin(spec)
    ys = stations(R.Y(R.side['nose']), R.Y(R.side['tail']), n, extra=[R.Y(x) for x in extra_px])
    paint = material('paint', spec.COLORS['paint'], {'kupaBody': spec.COLORS['paint']})
    return loft('body', ys, top_c, bot_c, width, paint, K=K, displace=displace)


# ---------------------------------------------------------------------------------------------
# standard parts

def mats(spec):
    C = spec.COLORS
    return {k: material(k if k != 'stripe' else 'detail-stripe', v, {'kupaBody': v} if k == 'paint' else None) for k, v in C.items()}


def wheel_layout(spec):
    """[(name, centre (x, y, z), radius, width, side)] from spec.WHEELS."""
    R, W = spec.REF, spec.WHEELS
    w = W['width'] * R.s
    outer = R.W(W['outer_half'])
    out = []
    for axle, tag in (('front', 'F'), ('rear', 'R')):
        a = W[axle]
        for side, lr in ((1, 'L'), (-1, 'R')):
            out.append((f'wheel_{tag}{lr}', (side * (outer - w / 2), R.Y(a['x']), R.Zs(a['y'])), a['r'] * R.s, w, side, a['arch'] * R.s))
    return out


def arches(spec, body, M, inner=0.56):
    from kit_cut import cylinder
    cut = []
    for name, c, r, w, side, arch in wheel_layout(spec):
        L = 2.2 - inner
        cut.append(cylinder('arch_' + name, (side * (inner + L / 2), c[1], c[2]), 'X', arch, L, [M['trim']], segs=48))
    from kit_core import boolean, join
    boolean(body, join(cut, 'arch_cut'))


def windows(spec, body, M, depth=0.016):
    from kit_core import boolean, bvh_of
    from kit_cut import mirror_x, recess, round_outline, smooth_outline
    R = spec.REF
    tree = bvh_of([body])
    cm = [M['glass'], M['trim']]
    cut = []
    if hasattr(spec, 'SIDE_WINDOW'):
        ol = smooth_outline([R.side_pt(x, y) for x, y in spec.SIDE_WINDOW], n=56)
        o = recess('win_side', tree, ol, lambda a, b: Vector((2.5, a, b)), (-1, 0, 0), depth, cm)
        cut.append(mirror_x(o))
    if hasattr(spec, 'WINDSCREEN'):
        half = [(R.X(u), R.Zf(v)) for u, v in spec.WINDSCREEN]
        bottom = [(R.X(u), R.Zf(v)) for u, v in getattr(spec, 'WINDSCREEN_BOTTOM', [])]
        full = half + [(-a, b) for a, b in reversed(half)] + [(-a, b) for a, b in bottom] + [(a, b) for a, b in reversed(bottom)]
        ol = smooth_outline(_dedupe(full), n=64)
        cut.append(recess('win_front', tree, ol, lambda a, b: Vector((a, -3.0, b)), (0, 1, 0), depth, cm))
    if hasattr(spec, 'REAR_WINDOW'):
        W = spec.REAR_WINDOW
        ol = round_outline(0.0, R.Zf(W['cy'], 'back'), R.W(W['rx'], 'back'), R.W(W['ry'], 'back'), n=56, squircle=W['sq'])
        cut.append(recess('win_rear', tree, ol, lambda a, b: Vector((a, 3.0, b)), (0, -1, 0), depth, cm))
    from kit_core import join
    if cut:
        boolean(body, join(cut, 'win_cut'))


def _dedupe(pts, eps=1e-5):
    out = []
    for p in pts:
        if not out or abs(p[0] - out[-1][0]) + abs(p[1] - out[-1][1]) > eps:
            out.append(p)
    if len(out) > 1 and abs(out[0][0] - out[-1][0]) + abs(out[0][1] - out[-1][1]) <= eps:
        out.pop()
    return out


def wheels(spec, M, style='dish'):
    from kit_wheels import wheel
    return [wheel(name, c, r, w, side, (M['tyre'], M['rim'], M['trim']), style=style)
            for name, c, r, w, side, _a in wheel_layout(spec)]


def standard_parts(spec, body):
    M = mats(spec)
    arches(spec, body, M)
    windows(spec, body, M)
    return wheels(spec, M, getattr(spec, 'RIM_STYLE', 'dish'))
