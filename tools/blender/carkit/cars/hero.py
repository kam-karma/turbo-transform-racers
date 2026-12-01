"""Kıvılcım / Sparky (hero.glb): chubby yellow coupe, wide pink stripe with white pinstripes.
Every number is traced from assets/ref/car-hero-{left,front,back}.png (pixel coordinates);
kit_ref.Ref turns them into metres."""
from kit_ref import Ref

ID = 'hero'
OUT = 'public/models/hero.glb'

REF = Ref(side={'nose': 111, 'tail': 1272, 'ground': 965},
          front={'centre': 688, 'ground': 998, 'k': 0.986},
          back={'centre': 688, 'ground': 998, 'k': 0.986})

COLORS = {
    'paint': '#f5b01c',
    'stripe': '#ea3a84',
    'pinstripe': '#f6f3f1',
    'glass': '#2a2540',
    'trim': '#232228',
    'tyre': '#1b1b1f',
    'rim': '#e0306f',
    'lamp_front': '#fff4de',
    'lamp_rear': '#ff2f63',
    'chrome': '#d9dde4',
}

# side view: body silhouette (no wing, no wheels): x_px -> y_px
TOP = [(111, 820), (113, 808), (118, 797), (126, 784), (135, 770), (145, 754), (160, 733), (180, 710), (200, 693),
       (220, 678), (240, 666), (260, 656), (280, 647), (300, 639), (320, 632), (340, 626), (360, 621), (380, 617),
       (400, 613), (420, 610), (440, 608), (458, 607), (468, 604), (480, 576), (500, 538), (520, 509), (540, 487),
       (560, 469), (580, 453), (600, 438), (620, 427), (640, 419), (660, 414), (680, 410), (700, 407), (720, 406),
       (740, 405), (760, 405), (780, 407), (800, 409), (820, 413), (840, 417), (860, 422), (880, 429), (900, 436),
       (920, 446), (940, 458), (960, 470), (980, 483), (1000, 497), (1020, 512), (1040, 528), (1060, 546),
       (1075, 564), (1090, 578), (1110, 587), (1140, 596), (1170, 604), (1200, 615), (1220, 628), (1235, 643),
       (1248, 663), (1258, 692), (1265, 727), (1269, 758), (1271, 778), (1272, 790)]
BOT = [(111, 820), (113, 830), (118, 842), (124, 868), (132, 890), (145, 901), (170, 905), (300, 905), (560, 901),
       (840, 899), (1100, 894), (1200, 892), (1235, 889), (1252, 878), (1262, 858), (1268, 830), (1271, 805),
       (1272, 790)]

# front view: half-width (front px) by height (front y px)
ENV = [(430, 0), (432, 40), (436, 78), (445, 127), (460, 165), (475, 188), (490, 198), (505, 208), (520, 216),
       (550, 228), (580, 240), (600, 252), (612, 262), (622, 280), (632, 298), (645, 316), (660, 330), (675, 339),
       (690, 343), (720, 343), (760, 340), (800, 336), (840, 331), (880, 327), (940, 324), (1000, 324)]

# plan-view taper (side x px): rounded nose and tail, light waist at the doors
PLAN = {'nose_len': 225, 'nose_q': 2.2, 'tail_len': 170, 'tail_q': 2.5, 'waist': 0.03, 'waist_x': 705, 'waist_w': 150}

# two-volume body: belt line (side px) under the greenhouse, crowns in metres
BODY = {
    'cabin': (468, 1090),
    'belt': [(440, 607), (468, 606), (520, 610), (600, 613), (700, 614), (800, 612), (880, 607), (960, 598),
             (1030, 588), (1075, 581), (1090, 578), (1120, 590)],
    'tub_env_top': 640, 'cab_env_bottom': 612,
    'tub_crown': (0.15, 2.2), 'roof_crown': (0.13, 2.2), 'floor_crown': (0.07, 2.0), 'fillet': 0.22,
    # valleys between the raised fenders / rear haunches: (x0, x1 side px, depth m, half-width m)
    'dips': [(150, 470, 0.05, 0.62), (1085, 1250, 0.03, 0.6)],
}

# wheels (side px): centre x, centre y, tyre radius, arch radius; tyre faces (front px half-widths)
WHEELS = {
    'front': {'x': 423.5, 'y': 829.5, 'r': 135, 'arch': 147},
    'rear': {'x': 982, 'y': 819, 'r': 145, 'arch': 158},
    'outer_half': 389, 'width': 160,
}


# windows: side (side px), windscreen (front px, left half; mirrored), rear (back px superellipse)
SIDE_WINDOW = [(590, 631), (600, 576), (614, 523), (630, 498), (652, 482), (682, 472), (722, 467), (772, 467),
               (812, 471), (850, 482), (880, 498), (899, 516), (910, 540), (907, 565), (892, 585), (864, 600),
               (830, 610), (790, 615), (740, 619), (690, 623), (640, 627)]
WINDSCREEN = [(470, 636), (477, 600), (488, 562), (503, 527), (522, 499), (548, 481), (590, 472), (640, 469)]
WINDSCREEN_BOTTOM = [(640, 628), (560, 632)]
REAR_WINDOW = {'cx': 686.5, 'cy': 539, 'rx': 152, 'ry': 61, 'sq': 3.4}


# lamps: front (front px), rear (back px); radii in px of that view
HEADLIGHT = {'u': 439, 'v': 753, 'lens': 44, 'bezel': 54, 'tilt': 0.45}
TAILLIGHT = {'u': 455.5, 'v': 725.5, 'lens': 33, 'tilt': 0.5}
# front intake slot (front px), rear diffuser notch (back px), exhaust tips (back px + side px)
INTAKE = {'u': 687, 'v': 884, 'rx': 166, 'ry': 24, 'sq': 5, 'depth': 0.05}
DIFFUSER = {'half': 214, 'top': 868, 'depth_px': 70}
EXHAUST = {'us': [520.5, 570.5], 'v': 900.5, 'r': 22, 'tip_x': 1252, 'len_px': 80}
# stripe (front px half-widths): pink core to 73.5, white pinstripe to 96.5
STRIPE = {'core': 73.5, 'pin': 96.5}
# grooves: door seam (side px), bonnet line (front px, left half; mirrored)
DOOR_SEAM = [(589, 640), (585, 700), (584, 800), (586, 852), (594, 876), (612, 887), (700, 889), (768, 887),
             (787, 878), (799, 850), (811, 762), (822, 682), (831, 614)]
BONNET_SEAM = [(497, 650), (512, 680), (532, 708), (560, 732), (600, 750), (650, 757), (688, 758)]
HANDLE = {'x': 768, 'y': 657, 'len': 64, 'h': 15}
B_PILLAR = {'x0': 827, 'y0': 474, 'x1': 830, 'y1': 612, 'w': 11}
# rear wing (stock_spoiler): end-plate paddle (side px), blade airfoil (side px), span and posts (back px)
WING_PLATE = [(1112, 546), (1117, 529), (1134, 518), (1180, 505), (1228, 491), (1249, 487), (1258, 495),
              (1256, 514), (1244, 529), (1200, 545), (1150, 557), (1125, 562), (1114, 557)]
WING_BLADE = [(1122, 543), (1140, 530), (1190, 516), (1240, 502), (1250, 506), (1244, 520), (1196, 536), (1140, 550),
              (1125, 552)]
WING = {'half_span': 279, 'plate_half': 11, 'post_u': 163, 'post_w': 13,
        'post': [(1148, 625), (1166, 546), (1204, 536), (1196, 625)]}

def build(stage='all'):
    import kit_build as kb
    spec = __import__(__name__)
    body = kb.body_shell(spec, extra_px=(468, 1080), displace=kb.dips(spec))
    if stage == 'body':
        return [body]
    parts = kb.standard_parts(spec, body)
    return [body] + parts


def finish(objs):
    import kit_build as kb
    return kb.assemble(objs)
