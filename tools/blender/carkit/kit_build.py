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


def body_shell(spec, n=44, K=24, extra_px=(), displace=None):
    R = spec.REF
    top_c, bot_c, width = tub_and_cabin(spec)
    ys = stations(R.Y(R.side['nose']), R.Y(R.side['tail']), n, extra=[R.Y(x) for x in extra_px])
    paint = material('paint', spec.COLORS['paint'], {'kupaBody': spec.COLORS['paint']})
    return loft('body', ys, top_c, bot_c, width, paint, K=K, displace=displace)


# ---------------------------------------------------------------------------------------------
# standard parts

LIVERY_KEYS = {'stripe': 'detail-stripe', 'pinstripe': 'detail-pinstripe'}


def mats(spec):
    """Role materials from spec.COLORS; livery colours become 'detail-<key>' (they keep their
    colour when the car is repainted). 'paint-inner' marks paint that never gets livery
    (merged back into 'paint' at the end)."""
    C = spec.COLORS
    M = {}
    for k, v in C.items():
        M[k] = material(LIVERY_KEYS.get(k, k), v, {'kupaBody': v} if k == 'paint' else None)
    M['paint-inner'] = material('paint-inner', C['paint'])
    return M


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
        cut.append(cylinder('arch_' + name, (side * (inner + L / 2), c[1], c[2]), 'X', arch, L, [M['trim']], segs=36))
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
        ol = smooth_outline([R.side_pt(x, y) for x, y in spec.SIDE_WINDOW], n=40)
        o = recess('win_side', tree, ol, lambda a, b: Vector((2.5, a, b)), (-1, 0, 0), depth, cm, spacing=0.07)
        cut.append(mirror_x(o))
    if hasattr(spec, 'WINDSCREEN'):
        half = [(R.X(u), R.Zf(v)) for u, v in spec.WINDSCREEN]
        bottom = [(R.X(u), R.Zf(v)) for u, v in getattr(spec, 'WINDSCREEN_BOTTOM', [])]
        full = half + [(-a, b) for a, b in reversed(half)] + [(-a, b) for a, b in reversed(bottom)] + bottom
        ol = smooth_outline(_dedupe(full), n=44)
        cut.append(recess('win_front', tree, ol, lambda a, b: Vector((a, -3.0, b)), (0, 1, 0), depth * 1.6, cm, spacing=0.07))
    if hasattr(spec, 'REAR_WINDOW'):
        W = spec.REAR_WINDOW
        ol = round_outline(0.0, R.Zf(W['cy'], 'back'), R.W(W['rx'], 'back'), R.W(W['ry'], 'back'), n=40, squircle=W['sq'])
        cut.append(recess('win_rear', tree, ol, lambda a, b: Vector((a, 3.0, b)), (0, -1, 0), depth * 1.6, cm, spacing=0.07))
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


def lamps(spec, body, M):
    from kit_core import bvh_of
    from kit_parts import lamp
    R = spec.REF
    out = []
    if hasattr(spec, 'HEADLIGHT'):
        H = spec.HEADLIGHT
        for sgn, tag in ((1, 'L'), (-1, 'R')):
            tree = bvh_of([body])
            x = sgn * R.W(abs(H['u'] - R.front['centre']))
            out += lamp(body, tree, (x, -3, R.Zf(H['v'])), (0, 1, 0), R.W(H['lens']), [M['lamp_front'], M['chrome']],
                        r_bezel=R.W(H['bezel']), depth=0.05, dome=0.3, tilt=H.get('tilt', 0.5), bowl_mat=M['chrome'], name='head' + tag)
    if hasattr(spec, 'TAILLIGHT'):
        T = spec.TAILLIGHT
        for sgn, tag in ((1, 'L'), (-1, 'R')):
            tree = bvh_of([body])
            x = sgn * R.W(abs(T['u'] - R.back['centre']), 'back')
            out += lamp(body, tree, (x, 3, R.Zf(T['v'], 'back')), (0, -1, 0), R.W(T['lens'], 'back'), [M['lamp_rear']],
                        depth=0.035, dome=0.32, tilt=T.get('tilt', 0.5), bowl_mat=M['trim'], name='tail' + tag)
    return out


def intake_and_diffuser(spec, body, M):
    from kit_core import boolean, bvh_of, join
    from kit_cut import box, recess, round_outline
    R = spec.REF
    cut = []
    if hasattr(spec, 'INTAKE'):
        I = spec.INTAKE
        tree = bvh_of([body])
        ol = round_outline(R.X(I['u']), R.Zf(I['v']), R.W(I['rx']), R.W(I['ry']), n=40, squircle=I.get('sq', 4))
        cut.append(recess('intake', tree, ol, lambda a, b: Vector((a, -3.0, b)), (0, 1, 0), I['depth'], [M['trim'], M['paint-inner']]))
    if hasattr(spec, 'DIFFUSER'):
        D = spec.DIFFUSER
        tail = R.Y(R.side['tail'])
        w = R.W(D['half'], 'back')
        cut.append(box('diffuser', (-w, tail - D['depth_px'] * R.s, -0.2), (w, tail + 0.5, R.Zf(D['top'], 'back')), [M['trim']]))
    if cut:
        boolean(body, join(cut, 'front_rear_cut'))


def grooves(spec, body, M, width=0.011, depth=0.012):
    from kit_core import boolean, bvh_of, join
    from kit_cut import groove, mirror_x, smooth_outline
    R = spec.REF
    tree = bvh_of([body])
    cut = []
    if hasattr(spec, 'DOOR_SEAM'):
        line = smooth_outline([R.side_pt(x, y) for x, y in spec.DOOR_SEAM], n=18, closed=False)
        g = groove('door_seam', tree, line, lambda a, b: Vector((2.5, a, b)), (-1, 0, 0), width, depth, [M['trim']])
        cut.append(mirror_x(g))
    if hasattr(spec, 'BONNET_SEAM'):
        half = [(R.X(u), R.Zf(v)) for u, v in spec.BONNET_SEAM]
        full = half + [(-a, b) for a, b in reversed(half[:-1])]
        line = smooth_outline(full, n=16, closed=False)
        cut.append(groove('bonnet_seam', tree, line, lambda a, b: Vector((a, -3.0, b)), (0, 1, 0), width * 0.8, depth, [M['trim']]))
    if cut:
        boolean(body, join(cut, 'groove_cut'))


def trim_bits(spec, body, M):
    from kit_core import bvh_of
    from kit_parts import capsule_on_surface, mirror_obj, strip
    R = spec.REF
    tree = bvh_of([body])
    out = []
    if hasattr(spec, 'HANDLE'):
        H = spec.HANDLE
        h = capsule_on_surface('handle_L', tree, (2.5, R.Y(H['x']), R.Zs(H['y'])), (-1, 0, 0), H['len'] * R.s, H['h'] * R.s, 0.03, [M['paint']])
        out += [h, mirror_obj(h, 'handle_R')]
    if hasattr(spec, 'B_PILLAR'):
        B = spec.B_PILLAR
        b = strip('pillar_L', tree, (2.5, R.Y(B['x0']), R.Zs(B['y0'])), (2.5, R.Y(B['x1']), R.Zs(B['y1'])), (-1, 0, 0), B['w'] * R.s, 0.02, [M['trim']])
        out += [b, mirror_obj(b, 'pillar_R')]
    return out


def exhaust(spec, M):
    from kit_parts import exhaust_tip
    R = spec.REF
    E = spec.EXHAUST
    out = []
    for u in E['us']:
        for sgn in (1, -1):
            x = sgn * R.W(abs(u - R.back['centre']), 'back')
            out.append(exhaust_tip('exhaust', (x, R.Y(E['tip_x']), R.Zf(E['v'], 'back')), R.W(E['r'], 'back'), E['len_px'] * R.s * 3, (M['chrome'], M['trim'])))
    return out


def wing(spec, M):
    """stock_spoiler: blade + two end plates + two posts in body paint (repaints with the car)."""
    from kit_core import join
    from kit_parts import prism
    R = spec.REF
    W = spec.WING
    span = R.W(W['half_span'], 'back')
    pt = R.W(W['plate_half'], 'back')
    parts = []
    blade = [R.side_pt(x, y) for x, y in spec.WING_BLADE]
    parts.append(prism('blade', blade, -span + pt, span - pt, [M['paint']], bevel=0.008))
    plate = [R.side_pt(x, y) for x, y in spec.WING_PLATE]
    for sgn in (1, -1):
        parts.append(prism('plate', plate, sgn * span - pt, sgn * span + pt, [M['paint']], bevel=0.016, segs=3))
        px = R.W(W['post_u'], 'back')
        pw = R.W(W['post_w'], 'back')
        post = [R.side_pt(x, y) for x, y in W['post']]
        parts.append(prism('post', post, sgn * px - pw, sgn * px + pw, [M['paint']], bevel=0.012))
    return join(parts, 'stock_spoiler')


def standard_parts(spec, body):
    """Arches, windows, lamps, intake, diffuser, seams, livery, wheels, wing, exhaust, trim.
    Each step runs when the spec has its data. Returns the new objects (the body is cut in place)."""
    from kit_parts import livery_stripes, remap_material
    from kit_core import tris
    M = mats(spec)
    print('  body loft', tris(body))
    arches(spec, body, M)
    print('  + arches', tris(body))
    windows(spec, body, M)
    print('  + windows', tris(body))
    out = lamps(spec, body, M)
    print('  + lamps', tris(body))
    intake_and_diffuser(spec, body, M)
    print('  + intake/diffuser', tris(body))
    grooves(spec, body, M)
    print('  + grooves', tris(body))
    out += trim_bits(spec, body, M)
    sp = wing(spec, M) if hasattr(spec, 'WING') else None
    if hasattr(spec, 'STRIPE'):
        S = spec.STRIPE
        R = spec.REF
        bands = [(0.0, R.W(S['core']), M['stripe']), (R.W(S['core']), R.W(S['pin']), M['pinstripe'])]
        livery_stripes(body, bands, M['paint'])
        if sp is not None:
            livery_stripes(sp, bands, M['paint'])
    remap_material(body, M['paint-inner'], M['paint'])
    if sp is not None:
        out.append(sp)
    if hasattr(spec, 'EXHAUST'):
        out += exhaust(spec, M)
    return out + wheels(spec, M, getattr(spec, 'RIM_STYLE', 'dish'))


# ---------------------------------------------------------------------------------------------
# final assembly (node names = the game contract, docs/cars/ARAC-KITI.md)

def drop_unused_materials(o):
    used = sorted({p.material_index for p in o.data.polygons})
    keep = [o.data.materials[i] for i in used]
    remap = {old: new for new, old in enumerate(used)}
    idx = [remap[p.material_index] for p in o.data.polygons]
    o.data.materials.clear()
    for m in keep:
        o.data.materials.append(m)
    for p, i in zip(o.data.polygons, idx):
        p.material_index = i


def assemble(objs, length=1.0):
    """Splits and joins the built objects into the contract nodes, smooths, normalises the car
    to `length` (bounding length, nose to tail incl. wing) and returns the final objects:
    body, glass, trim, chrome, lamp_front, lamp_rear, stock_spoiler, wheel_FL/FR/RL/RR."""
    from kit_core import join, separate_by_material, smooth_by_angle, normalise, clean
    import bpy
    by = {o.name: o for o in objs}
    body = by['body']
    wheels = [o for o in objs if o.name.startswith('wheel_')]
    sep = separate_by_material(body, {'glass': ['glass'], 'trim_b': ['trim'], 'chrome_b': ['chrome']})
    lenses_f = [o for o in objs if o.name.startswith('head') and o.name.endswith('_lens')]
    lenses_r = [o for o in objs if o.name.startswith('tail') and o.name.endswith('_lens')]
    bezels = [o for o in objs if o.name.endswith('_bezel')]
    exh = [o for o in objs if o.name.startswith('exhaust')]
    handles = [o for o in objs if o.name.startswith('handle')]
    pillars = [o for o in objs if o.name.startswith('pillar')]
    final = [join([body] + handles, 'body')]
    if 'glass' in sep:
        final.append(sep['glass'])
    final.append(join([sep.get('trim_b')] + pillars, 'trim'))
    final.append(join([sep.get('chrome_b')] + bezels + exh, 'chrome'))
    final.append(join(lenses_f, 'lamp_front'))
    final.append(join(lenses_r, 'lamp_rear'))
    if 'stock_spoiler' in by:
        final.append(by['stock_spoiler'])
    final += wheels
    final = [o for o in final if o is not None]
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
