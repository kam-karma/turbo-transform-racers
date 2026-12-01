"""Çakal / Jackal (car-cakal.glb): open-top off-road jeep. Lime tub, olive bonnet and bumpers,
dark-green fender flares and roll cage, tan seats, spare wheel on the tail, five-slot grille.
Every number is traced from assets/ref/car-cakal-{left,front,back}.png (1024 px images)."""
from kit_ref import Ref

ID = 'cakal'
OUT = 'public/models/car-cakal.glb'

REF = Ref(side={'nose': 47, 'tail': 980, 'ground': 906},
          front={'centre': 510.5, 'ground': 854, 'k': 0.897},
          back={'centre': 512.5, 'ground': 854, 'k': 0.897})

COLORS = {
    'paint': '#a3b440',      # lime tub (factory colour)
    'olive': '#7c7b45',      # bonnet, cowl, bumpers (livery: keeps its colour)
    'green': '#3c5233',      # fender flares, rocker, roll cage
    'trim': '#2a2a24',
    'trim_seat': '#b89d6b',
    'trim_spare': '#2e2a26',
    'tyre': '#2e2a26',
    'rim': '#caa36c',
    'lamp_front': '#fff8e6',
    'lamp_rear': '#ff2a22',
    'chrome': '#d9dde4',
}
LIVERY = ('olive', 'green')

# loft ends (side px): grille face and tub tail panel
BODY_ENDS = (108, 888)
# side view: body silhouette (no bumpers, cage, spare, wheels): x_px -> y_px
TOP = [(108, 610), (110, 575), (113, 548), (118, 532), (127, 522), (150, 515), (200, 508), (250, 504), (300, 500),
       (345, 498), (400, 497), (424, 499), (433, 510), (437, 540), (439, 580), (443, 608), (452, 621), (470, 625),
       (560, 625), (578, 622), (590, 612), (600, 595), (610, 568), (622, 545), (636, 530), (655, 523), (700, 522),
       (800, 521), (860, 522), (876, 526), (884, 540), (887, 570), (888, 610)]
BOT = [(108, 610), (110, 650), (114, 680), (122, 692), (200, 694), (330, 697), (345, 712), (360, 720), (600, 720),
       (612, 708), (625, 698), (860, 694), (878, 688), (885, 670), (888, 610)]
# front view: half-width (front px) by height (front y px); the crowns round the top off
ENV = [(720, 190), (680, 225), (650, 242), (600, 247), (500, 247), (420, 247), (360, 247), (300, 247)]
PLAN = {'nose_len': 22, 'nose_q': 3.0, 'tail_len': 18, 'tail_q': 3.0, 'waist': 0.0, 'waist_x': 500, 'waist_w': 100}
SCALE = [(100, 0.94), (425, 0.94), (520, 0.985), (620, 1.0), (900, 1.0)]
# top crown (m): domed bonnet, flat cockpit sills and tub
CROWN = [(100, 0.2), (425, 0.2), (446, 0.05), (590, 0.05), (640, 0.065), (900, 0.065)]
CROWN_P = 2.2
FLOOR_CROWN = 0.04

WHEELS = {
    'front': {'x': 245, 'y': 781, 'r': 125, 'arch': 168},
    'rear': {'x': 730, 'y': 781, 'r': 125, 'arch': 168},
    'outer_half': 319.5, 'width': 117,
}

# fender flares (side px outlines) and the rocker strip between them
FLARE_F = [(104, 628), (112, 612), (130, 600), (160, 590), (200, 582), (250, 580), (290, 585), (320, 600), (345, 630),
           (365, 665), (385, 690), (402, 698), (395, 719), (372, 712), (352, 688), (335, 660), (315, 628), (290, 610),
           (250, 603), (210, 605), (170, 612), (140, 625), (118, 640), (106, 646)]
FLARE_R = [(596, 698), (612, 640), (632, 600), (660, 580), (700, 568), (740, 565), (780, 572), (810, 590), (832, 620),
           (846, 660), (853, 700), (860, 717), (838, 717), (832, 690), (820, 650), (800, 625), (770, 608), (730, 603),
           (690, 612), (660, 630), (640, 660), (628, 697), (622, 720), (600, 720)]
ROCKER = [(380, 697), (612, 697), (612, 721), (380, 721)]
FLARE_OUT = 300          # front px half-width of the flares
HOOD_SEAM = [(121, 568), (200, 569), (300, 569), (341, 567), (346, 548), (347, 505)]
GRILLE = [(u, 527, 10, 62, 4) for u in (435.5, 473, 510.5, 548, 585.5)]
HEADLIGHT = {'u': 377, 'v': 500, 'lens': 27, 'bezel': 35}
TAILLIGHT = {'u': 325, 'v': 548, 'lens': 22}


def build(stage='all'):
    import offroad as ofr
    spec = __import__(__name__)
    body = ofr.body(spec, n=40, K=20, extra_px=(437, 447, 600, 640, 345))
    if stage == 'body':
        return [body]
    return [body] + parts(spec, body, ofr)


def parts(spec, body, ofr):
    import kit_build as kb
    from mathutils import Vector
    from kit_core import boolean, bvh_of, join
    from kit_cut import box, groove, mirror_x, smooth_outline
    R = spec.REF
    M = ofr.mats(spec.COLORS, LIVERY)
    Y, Zs, Zf, W, X = R.Y, R.Zs, R.Zf, R.W, R.X
    half_tub = W(247)

    # wheel wells, then the open cockpit and the rear tub
    kb.arches(spec, body, M, inner=0.55)
    cut = [box('cockpit', (-half_tub + 0.07, Y(447), Zs(640)), (half_tub - 0.07, Y(641), 3), [M['paint-inner']]),
           box('tub', (-half_tub + 0.07, Y(600), Zs(606)), (half_tub - 0.07, Y(867), 3), [M['paint-inner']])]
    for c in cut:
        boolean(body, c)

    # grille slots, lamps
    ofr.recess_slots(spec, body, GRILLE, M['trim'], M['trim'], depth=0.05)
    H, T = HEADLIGHT, TAILLIGHT
    out = ofr.lamp(spec, body, 'front', H['u'], H['v'], H['lens'], H['bezel'], [M['lamp_front'], M['olive']], M['chrome'],
                   tilt=0.15, depth=0.05, name='head')
    out += ofr.lamp(spec, body, 'back', T['u'], T['v'], T['lens'], None, [M['lamp_rear'], M['trim']], M['trim'],
                    tilt=0.2, depth=0.03, name='tail')

    # bonnet seams: along the side (mirrored) and across the top behind the bonnet
    tree = bvh_of([body])
    line = smooth_outline([R.side_pt(x, y) for x, y in HOOD_SEAM], n=16, closed=False)
    g = [mirror_x(groove('hood_side', tree, line, lambda a, b: Vector((2.5, a, b)), (-1, 0, 0), 0.011, 0.012, [M['trim']]))]
    across = [(-0.66 + 1.32 * i / 16, Y(346.5)) for i in range(17)]
    g.append(groove('hood_back', tree, across, lambda a, b: Vector((a, b, 3.0)), (0, 0, -1), 0.011, 0.012, [M['trim']]))
    for c in g:
        boolean(body, c)

    # two-tone: olive in front of the cockpit
    ofr.split_paint(body, Y(437.5), M['olive'], M['paint'])
    from kit_parts import remap_material
    remap_material(body, M['paint-inner'], M['paint'])

    names_body, names_trim = [], []

    def add(o, where):
        (names_body if where == 'body' else names_trim).append(o.name)
        out.append(o)

    # flares + rocker strips (dark green)
    xo = W(FLARE_OUT)
    add(ofr.side_prism(spec, 'flare_f', FLARE_F, 0.66, xo, [M['green']], bevel=0.02, segs=1), 'body')
    add(ofr.side_prism(spec, 'flare_r', FLARE_R, 0.72, xo, [M['green']], bevel=0.02, segs=1), 'body')
    add(ofr.side_prism(spec, 'rocker', ROCKER, 0.7, 0.84, [M['green']], bevel=0.012), 'body')

    # bumpers, bull bar (olive)
    bp = [ofr.rbox('bump_f', (-W(279), Y(60), Zs(738)), (W(279), Y(124), Zs(677)), 0.03, [M['olive']])]
    for s in (1, -1):
        bp.append(ofr.rbox('bump_blk', (s * W(123) - W(24), Y(47), Zs(749)), (s * W(123) + W(24), Y(118), Zs(670)), 0.025, [M['olive']], segs=1))
    bar = [(X(396), Y(67), Zf(655)), (X(403), Y(62), Zf(532)), (X(618), Y(62), Zf(532)), (X(625), Y(67), Zf(655))]
    bp.append(ofr.tube('bullbar', bar, 0.042, [M['olive']], segs=9, bend=0.09))
    bp.append(ofr.rbox('bump_r', (-W(272, 'back'), Y(850), Zs(731)), (W(272, 'back'), Y(925), Zs(674)), 0.03, [M['olive']]))
    add(join(bp, 'bumpers'), 'body')

    # roll cage (dark green): windscreen frame, rear hoop, side bars
    x0, x1 = W(205), W(196, 'back')
    cage = [ofr.tube('frame', [(x0, Y(398), Zs(545)), (x0, Y(452), Zs(352)), (-x0, Y(452), Zs(352)), (-x0, Y(398), Zs(545))],
                     0.045, [M['green']], segs=9, bend=0.1)]
    cage.append(ofr.tube('hoop', [(x1, Y(667), Zs(545)), (x1, Y(667), Zs(333)), (-x1, Y(667), Zs(333)), (-x1, Y(667), Zs(545))],
                         0.052, [M['green']], segs=9, bend=0.09))
    for s in (1, -1):
        cage.append(ofr.tube('sidebar', [(s * x1, Y(667), Zs(372)), (s * x1, Y(768), Zs(372)), (s * x1, Y(846), Zs(540))],
                             0.046, [M['green']], segs=9, bend=0.12))
    add(join(cage, 'cage'), 'body')

    # interior: seats, dash, steering wheel, gear lever
    inner = []
    for s in (1, -1):
        inner.append(ofr.seat('seat', s * W(103), Y(495), Y(642), Zs(641), Zs(588), Zs(462), W(66), [M['trim_seat']],
                              back_t=Y(642) - Y(612), tilt=10))
    add(join(inner, 'seats'), 'body')
    dash = [ofr.rbox('dash', (-half_tub + 0.09, Y(432), Zs(575)), (half_tub - 0.09, Y(447), Zs(508)), 0.012, [M['trim']])]
    sx = W(103)
    dash.append(ofr.steering_wheel('steer', (sx, Y(470), Zs(522)), (0, 0.89, 0.45), 0.14, [M['trim']],
                                   column_to=(sx, Y(440), Zs(546))))
    dash.append(ofr.tube('lever', [(0.1, Y(452), Zs(640)), (0.12, Y(463), Zs(590))], 0.013, [M['trim']], segs=8))
    dash.append(ofr.tube('knob', [(0.12, Y(463), Zs(588)), (0.121, Y(465), Zs(578))], 0.026, [M['trim']], segs=10))
    add(join(dash, 'dash'), 'trim')

    # chassis rails, axles, diffs (dark)
    ch = [ofr.rbox('frame_rails', (-W(176), Y(140), Zs(752)), (W(176), Y(852), Zs(700)), 0.03, [M['trim']])]
    for wx in (245, 730):
        ch.append(ofr.tube('axle', [(-W(250), Y(wx), Zs(781)), (W(250), Y(wx), Zs(781))], 0.045, [M['trim']], segs=10, caps=False))
        ch.append(ofr.rbox('diff', (-0.16, Y(wx) - 0.13, Zs(818)), (0.16, Y(wx) + 0.13, Zs(762)), 0.05, [M['trim']]))
    ch.append(ofr.rbox('spare_mount', (-0.09, Y(880), Zs(585)), (0.09, Y(902), Zs(515)), 0.015, [M['trim']]))
    add(join(ch, 'chassis'), 'trim')

    # spare wheel on the tail (not a wheel node: trim-spare tyre so the game ignores it)
    sp = ofr.spare_wheel('spare', (0, Y(929), Zs(550)), 118 * R.s, 98 * R.s, (M['trim_spare'], M['rim'], M['trim']),
                         style='dish', rim_frac=0.53, groove=0.04, segs=18, holes=5)
    add(sp, 'body')

    spec._EXTRA = (names_body, names_trim)
    return out + ofr.wheels(spec, M, style='dish', rim_frac=0.54, groove=0.045, segs=18, holes=5)


def finish(objs):
    import offroad as ofr
    spec = __import__(__name__)
    eb, et = getattr(spec, '_EXTRA', ([], []))
    return ofr.finish(objs, extra_body=eb, extra_trim=et)
