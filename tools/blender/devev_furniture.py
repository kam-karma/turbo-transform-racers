"""Dev Ev (Giant House) furniture modelled in Blender: the hero pieces the road rests on (bed,
desk, dining table, toy box, toolbox, flower pot), the repeated runs under the road (kitchen
counters, bathtub, bookshelf, garden bench) and the room pieces (wardrobe, bookcase, chairs,
fridge, stove, toilet, towel rail, vanity, workbench, garage shelving, boxes, trunk, block
castle, dining set, bicycle). One GLB each (Draco) plus a decimated '_lo' twin, to
public/models/devev/. Same conventions as devev_props.py (vertex colours, material name =
Dev Ev material key, '.tint' = painted per instance).

Everything here is written in GAME coordinates (x across, y up, z forward = the way the
piece faces, or along the road for road furniture) and converted to Blender's Z-up space.

Usage: "C:/Program Files/Blender Foundation/Blender 4.2/blender.exe" -b -P devev_furniture.py -- <out_dir> [name ...]
"""
import bpy, math, os, random, sys
from mathutils import Vector
sys.path.insert(0, os.path.dirname(__file__))
from devev_props import active, finish, lathe, run, torus as btorus


def B(x, y, z):
    """Game point -> Blender point."""
    return (x, -z, y)


def box(size, at, mat, color, bevel=0.0, segs=2, ry=0.0, rx=0.0, rz=0.0):
    sx, sy, sz = size
    bpy.ops.mesh.primitive_cube_add(size=1, location=B(*at), rotation=(rx, rz, ry))
    o = active()
    o.scale = (sx, sz, sy)
    return finish(o, mat, color, bevel=min(bevel, 0.45 * min(size)) if bevel > 0 else 0, segs=segs)


def cyl(r, h, at, mat, color, axis='y', verts=16, r2=None, bevel=0.0):
    rot = {'y': (0, 0, 0), 'x': (0, math.pi / 2, 0), 'z': (math.pi / 2, 0, 0)}[axis]
    if r2 is None:
        bpy.ops.mesh.primitive_cylinder_add(vertices=verts, radius=r, depth=h, location=B(*at), rotation=rot)
    else:
        bpy.ops.mesh.primitive_cone_add(vertices=verts, radius1=r, radius2=r2, depth=h, location=B(*at), rotation=rot)
    return finish(active(), mat, color, bevel=bevel, segs=2)


def rod(a, b, r, mat, color, verts=10):
    """A cylinder from game point a to game point b."""
    pa = Vector(B(*a))
    pb = Vector(B(*b))
    d = pb - pa
    bpy.ops.mesh.primitive_cylinder_add(vertices=verts, radius=r, depth=d.length, location=(pa + pb) / 2)
    o = active()
    o.rotation_mode = 'QUATERNION'
    o.rotation_quaternion = d.normalized().to_track_quat('Z', 'Y')
    return finish(o, mat, color)


def ball(r, at, mat, color, scale=(1, 1, 1), seg=16, rings=10, sub=0):
    bpy.ops.mesh.primitive_uv_sphere_add(segments=seg, ring_count=rings, radius=r, location=B(*at))
    o = active()
    o.scale = (scale[0], scale[2], scale[1])
    return finish(o, mat, color, sub=sub)


def ring(R, r, at, mat, color, axis='y', maj=24, mn=8, scale=(1, 1, 1)):
    rot = {'y': (0, 0, 0), 'x': (0, math.pi / 2, 0), 'z': (math.pi / 2, 0, 0)}[axis]
    return btorus(R, r, B(*at), mat, color, rot=rot, maj=maj, mn=mn, scale=scale)


def glathe(profile, at, mat, color, steps=24, **kw):
    """Lathe around the game's vertical axis: profile of (radius, y)."""
    return lathe(profile, mat, color, steps=steps, loc=B(*at), **kw)


BOOKS = [0xe8473f, 0x2f7de1, 0xf2b532, 0x36b37e, 0x8e5bd6, 0xff8a3d, 0x1fb5b0, 0xd94f8a, 0x6b4f3a, 0x2b3a67, 0xf4efe6, 0x9c2f2f]


def book_row(x0, x1, y, z, depth, hmin, hmax, rnd, facing_z=True):
    """Books standing on a shelf from x0 to x1 (spines toward +z if facing_z, else toward +x)."""
    x = x0
    while x < x1 - 1.2:
        w = 1.2 + rnd.random() * 1.6
        h = hmin + rnd.random() * (hmax - hmin)
        tilt = (rnd.random() - 0.5) * 0.12 if rnd.random() < 0.2 else 0.0
        c = BOOKS[rnd.randrange(len(BOOKS))]
        if facing_z:
            box((w, h, depth), (x + w / 2, y + h / 2, z), 'matte', c, rz=tilt)
        else:
            box((depth, h, w), (z, y + h / 2, x + w / 2), 'matte', c, rx=tilt)
        x += w + 0.15
        if rnd.random() < 0.08:
            x += 3


# --- road furniture (scaled to the road by the game) -----------------------------------------

def bed_head():
    """Head end of the bed (z = 0 is the outer face; the bed runs toward -z), canonical top 30.
    The road runs down the middle of the bed: the headboard rises on both sides of it (arched
    panels on tall posts) and stays below the deck in the middle."""
    wood = 0xb87440
    for sx in (-1, 1):
        cyl(2.3, 48, (sx * 24, 24, -1.6), 'wood', wood, verts=14, bevel=0.3)
        ball(2.9, (sx * 24, 49.6, -1.6), 'wood', 0xc98450)
        box((12, 18, 2.2), (sx * 16.5, 35, -1.6), 'wood', 0xc98450, bevel=0.6)
        cyl(6, 1.9, (sx * 16.5, 44, -1.6), 'wood', 0xc98450, axis='z', verts=20)
        box((9, 12, 0.6), (sx * 16.5, 36, -0.15), 'wood', 0xb07040, bevel=0.2)
        ball(7, (sx * 17, 30.6, -9), 'fabric', 0xfdfaf2 if sx < 0 else 0xffe7a8, scale=(1.0, 0.4, 0.75), seg=18, rings=10, sub=1)
    box((46, 3, 3.2), (0, 26.6, -1.6), 'wood', wood, bevel=0.5)
    box((18, 2.2, 3.2), (0, 23, -1.6), 'wood', 0xc98450, bevel=0.5)


def bed_foot():
    """Foot end of the bed (z = 0 outer face, bed toward +z): posts and side panels, low middle."""
    wood = 0xb87440
    for sx in (-1, 1):
        cyl(2.3, 36, (sx * 24, 18, 1.6), 'wood', wood, verts=14, bevel=0.3)
        ball(2.7, (sx * 24, 37.4, 1.6), 'wood', 0xc98450)
        box((12, 12, 2.2), (sx * 16.5, 26, 1.6), 'wood', 0xc98450, bevel=0.6)
    box((46, 3, 3.2), (0, 21, 1.6), 'wood', wood, bevel=0.5)


def bed_body():
    """Rails, mattress and quilt, canonical 100 long (z -50..50, head at +50), top 30."""
    wood = 0xa8642f
    for sx in (-1, 1):
        box((2.6, 7, 100), (sx * 24, 12, 0), 'wood', wood, bevel=0.5)
    box((46, 9, 99), (0, 21, 0), 'fabric', 0xf4f7ff, bevel=2.5, segs=3)
    box((51.5, 5.5, 80), (0, 26.5, -9.5), 'fabric', 0xd8443c, bevel=2.2, segs=3)
    for sx in (-1, 1):
        box((1.6, 13, 78), (sx * 25.6, 20.5, -9.5), 'fabric', 0xd8443c, bevel=0.7, segs=2)
    rnd = random.Random(3)
    for k in range(7):
        z = -45 + k * 11 + rnd.random() * 4
        cyl(0.9, 50, (0, 29.1, z), 'fabric', 0xc93a33, axis='x', verts=8)
    box((52, 2.2, 7), (0, 29.2, 32), 'fabric', 0x9fd2ff, bevel=0.9, segs=2)


def desk():
    """Writing desk, canonical 48 across x 56 along, top 40; drawers on the -x side."""
    wood = 0xc98a52
    box((48, 2.6, 56), (0, 38.7, 0), 'wood', wood, bevel=0.8)
    for sx in (-1, 1):
        for sz in (-1, 1):
            cyl(1.9, 37.4, (sx * 21.5, 18.7, sz * 25), 'wood', 0xb8773f, verts=12, r2=1.3)
    box((44, 5, 1.6), (0, 34.5, 25), 'wood', 0xb8773f, bevel=0.3)
    box((44, 5, 1.6), (0, 34.5, -25), 'wood', 0xb8773f, bevel=0.3)
    box((18, 16, 50), (-14, 29, 0), 'wood', 0xbf7f46, bevel=0.6)
    for y in (32.5, 25):
        box((0.6, 6.4, 22), (-23.3, y, -12), 'wood', 0xd49a62, bevel=0.2)
        box((0.6, 6.4, 22), (-23.3, y, 12), 'wood', 0xd49a62, bevel=0.2)
        for z in (-12, 12):
            cyl(0.6, 1.6, (-24.2, y, z), 'metal', 0xe8c27a, axis='x', verts=10)


def desk_lamp():
    """Angle-poise desk lamp, ~20 tall (base at y 0), shade facing +x."""
    c = 0x2ab3c9
    cyl(4.5, 1.4, (0, 0.7, 0), 'plastic', c, verts=24, bevel=0.4)
    rod((0, 1.2, 0), (2.5, 11, 0), 0.6, 'metal', 0xc9ced6)
    ball(0.9, (2.5, 11, 0), 'metal', 0xc9ced6)
    rod((2.5, 11, 0), (8.5, 16.5, 0), 0.55, 'metal', 0xc9ced6)
    o = cyl(4.2, 6, (10.5, 14.8, 0), 'plastic', c, verts=20, r2=1.4)
    o.rotation_euler = (0, -0.9, 0)
    ball(1.7, (11.6, 13.2, 0), 'glow', 0xfff0c0)


def pencil_cup():
    """A cup of crayons and pencils, ~14 tall."""
    glathe([(0, 0), (3.4, 0), (3.6, 7.6), (3.3, 7.8), (3.1, 0.6), (0, 0.6)], (0, 0, 0), 'plastic', 0x5ccf4a, steps=20)
    rnd = random.Random(7)
    for k in range(6):
        a = k * 1.05
        x = math.cos(a) * 1.6
        z = math.sin(a) * 1.6
        top = (x * 1.6, 12 + rnd.random() * 3, z * 1.6)
        rod((x, 1, z), top, 0.45, 'matte', BOOKS[k], verts=6)


def table():
    """Dining table, canonical 56 across x 70 along, top 40, turned legs."""
    wood = 0xd3a26a
    box((56, 2.8, 70), (0, 38.6, 0), 'wood', wood, bevel=1.0, segs=3)
    for sz in (-1, 1):
        box((47.6, 4.0, 1.6), (0, 34.85, sz * 31), 'wood', 0xb8803f, bevel=0.3)
    for sx in (-1, 1):
        box((1.6, 4.1, 61.4), (sx * 24, 34.8, 0), 'wood', 0xb8803f, bevel=0.3)
        for sz in (-1, 1):
            glathe([(0, 0), (1.6, 0), (2.2, 3), (1.4, 8), (2.4, 14), (1.5, 20), (1.7, 33), (2.4, 34), (2.4, 37.05), (0, 37.05)], (sx * 24, 0, sz * 31), 'wood', 0xb8803f, steps=12)


def toy_box():
    """Painted toy chest, canonical 34 x 34, top 30: panels, metal corners, rope handles, star."""
    blue = 0x3f7fd0
    box((34, 27, 34), (0, 13.5, 0), 'plastic', blue, bevel=0.8)
    box((36, 3, 36), (0, 28.5, 0), 'plastic', 0x2f63ad, bevel=1.0)
    for sx in (-1, 1):
        for sz in (-1, 1):
            box((2.2, 26.6, 2.2), (sx * 16.6, 13.3, sz * 16.6), 'metal', 0xe8c06a, bevel=0.3)
        ring(3.2, 0.5, (sx * 17.4, 20, 0), 'fabric', 0xd9b36a, axis='x', maj=16, mn=6)
        box((0.6, 18, 26), (sx * 17.1, 13, 0), 'plastic', 0x2f63ad, bevel=0.3)
    star = []
    for k in range(10):
        a = math.pi / 2 + k * math.pi / 5
        r = 6.5 if k % 2 == 0 else 2.8
        star.append((math.cos(a) * r, math.sin(a) * r))
    for sz in (-1, 1):
        me = bpy.data.meshes.new('star')
        verts = [(x, sz * -17.5, 14 + y) for x, y in star] + [(0, sz * -17.5, 14)]
        faces = [((k + 1) % 10, k, 10) if sz > 0 else (k, (k + 1) % 10, 10) for k in range(10)]
        me.from_pydata(verts, [], faces)
        me.update()
        o = bpy.data.objects.new('star', me)
        bpy.context.scene.collection.objects.link(o)
        m = o.modifiers.new('s', 'SOLIDIFY')
        m.thickness = 0.4
        bpy.context.view_layer.objects.active = o
        bpy.ops.object.select_all(action='DESELECT')
        o.select_set(True)
        bpy.ops.object.modifier_apply(modifier=m.name)
        finish(o, 'plastic', 0xffd23f, smooth=0)


def toolbox():
    """Red rolling tool chest, canonical 32 x 40, top 30: drawers, steel handles, castors."""
    red = 0xd8342c
    box((32, 26, 40), (0, 16, 0), 'plastic', red, bevel=0.6)
    for k in range(4):
        y = 7 + k * 6.2
        for sx in (-1, 1):
            box((0.5, 5.2, 36), (sx * 16.1, y, 0), 'plastic', 0xb82a24, bevel=0.15)
            box((1.0, 0.8, 12), (sx * 16.7, y + 1.2, 0), 'metal', 0xc9ced6, bevel=0.2)
    box((33, 2.2, 41), (0, 29.6, 0), 'plastic', 0x9c1f1a, bevel=0.5)
    for sx in (-1, 1):
        for sz in (-1, 1):
            cyl(1.4, 1.2, (sx * 13, 1.5, sz * 16), 'matte', 0x2a2b30, axis='x', verts=12)


def pot():
    """Terracotta flower pot, canonical radius 22, top 30, with a rolled rim and soil."""
    glathe([(0, 0), (16.5, 0), (17, 0.6), (20.2, 24), (22.6, 24.4), (23, 26), (22.6, 29.6), (21, 30), (19.6, 28.6), (0, 28.6)], (0, 0, 0), 'matte', 0xc8643c, steps=40)
    cyl(19.4, 0.6, (0, 28.2, 0), 'matte', 0x5a3a22, verts=40)


def counter():
    """Kitchen base cabinet run, canonical 36 across x 24 along, top 40; doors face +-x."""
    cream = 0xf6f0e4
    box((32, 3, 23), (0, 1.5, 0), 'matte', 0x4a3b33)
    box((36, 34, 24), (0, 20, 0), 'matte', cream, bevel=0.3)
    for sx in (-1, 1):
        for sz in (-1, 1):
            box((0.7, 30, 10.6), (sx * 18.2, 19.6, sz * 5.7), 'matte', 0xb9d7e6, bevel=0.35)
            box((0.4, 24, 8), (sx * 18.6, 19.6, sz * 5.7), 'matte', 0xa7cbdf, bevel=0.2)
            box((1.0, 7, 0.9), (sx * 19.0, 30, sz * 1.8), 'metal', 0xd9dde3, bevel=0.3)
    box((39, 2.4, 24.3), (0, 38.8, 0), 'plastic', 0xe7e2da, bevel=0.5)
    box((39.2, 0.6, 24.4), (0, 37.4, 0), 'plastic', 0xcfc8bd)


def tub():
    """Bathtub run, canonical 34 across x 24 along, rim at 30: thick rolled rims, side panels."""
    white = 0xfbfbfa
    box((34, 3, 24), (0, 1.5, 0), 'plastic', white, bevel=0.6)
    for sx in (-1, 1):
        box((5, 26.2, 23.8), (sx * 13.5, 16.1, 0), 'plastic', white, bevel=1.4, segs=3)
        cyl(2.8, 23.7, (sx * 13.2, 29.2, 0), 'plastic', white, axis='z', verts=16)
        box((0.4, 20, 23.4), (sx * 16.15, 14, 0), 'plastic', 0xe8eef0)


def shelf():
    """Low bookshelf run under the road, canonical 30 across x 24 along, top 40; open on +-x."""
    wood = 0xf2e3c8
    box((30, 1.6, 24), (0, 39.2, 0), 'wood', wood, bevel=0.3)
    box((29.2, 1.4, 21.6), (0, 20, 0), 'wood', wood, bevel=0.2)
    box((29.2, 1.4, 21.6), (0, 1.2, 0), 'wood', wood, bevel=0.2)
    for sz in (-1, 1):
        box((29.6, 38.2, 1.4), (0, 19.3, sz * 11.3), 'wood', 0xe6d2b0, bevel=0.2)
    box((1, 37.2, 23.4), (0, 19.4, 0), 'wood', 0xd9c39c)
    rnd = random.Random(11)
    for sx in (-1, 1):
        for y in (2, 20.8):
            book_row(-10.4, 10.4, y, sx * 7.5, 13, 11, 16.5, rnd, facing_z=False)


def bench():
    """Garden bench run, canonical 32 across x 24 along, seat at 20: slats on cast-iron frames."""
    for k in range(-2, 3):
        box((5.4, 1.6, 24), (k * 6.3, 19.2, 0), 'wood', 0x9b6337, bevel=0.4)
    for sz in (-1, 1):
        z = sz * 9.5
        for sx in (-1, 1):
            rod((sx * 14, 0, z), (sx * 12, 18.4, z), 0.9, 'matte', 0x2d3a35, verts=8)
        rod((-14, 17.8, z), (14, 17.8, z), 0.8, 'matte', 0x2d3a35, verts=8)
        rod((-12.6, 6, z), (12.6, 6, z), 0.6, 'matte', 0x2d3a35, verts=8)


# --- room pieces -----------------------------------------------------------------------------

def wardrobe():
    """Wardrobe, 52 wide 92 tall 24 deep, front +z: two raised-panel doors, cornice, plinth, feet."""
    c = 0xe9d4b1
    box((52, 84, 24), (0, 46, 0), 'wood', c, bevel=0.5)
    box((56, 3.5, 27), (0, 89.6, 0.6), 'wood', 0xf5e6c8, bevel=1.0)
    box((54, 3, 25.5), (0, 4.6, 0.3), 'wood', 0xd8bf96, bevel=0.6)
    for sx in (-1, 1):
        box((24.4, 76, 1.2), (sx * 12.8, 47, 12.4), 'wood', 0xf5e6c8, bevel=0.4)
        for y in (30, 66):
            box((18, 28 if y == 30 else 30, 0.8), (sx * 12.8, y, 13.2), 'wood', 0xeedcbc, bevel=0.6)
        ball(1.1, (sx * 2.6, 48, 13.8), 'metal', 0xd9b36a)
        for sz in (-1, 1):
            cyl(1.6, 3.2, (sx * 24, 1.6, sz * 10), 'wood', 0xb8955f, verts=10, r2=1.1)


def bookcase():
    """Tall bookcase, 40 wide 74 tall 20 deep, front +z, four shelves of varied books and a toy."""
    wood = 0xb8773f
    box((38.4, 72, 1.2), (0, 36, -9.3), 'wood', 0x9a6234)
    for sx in (-1, 1):
        box((1.8, 74, 20), (sx * 20, 37, 0), 'wood', wood, bevel=0.4)
    for k in range(5):
        box((38.0, 1.8, 19.4), (0, 0.9 + k * 17.6, -0.1), 'wood', 0xc98a52, bevel=0.3)
    box((44, 2.4, 22), (0, 74.4, 0.5), 'wood', wood, bevel=0.6)
    rnd = random.Random(21)
    for k in range(4):
        book_row(-18.6, 18.6, 1.8 + k * 17.6, 0.5, 14, 10, 15.5, rnd)
    ball(3.2, (12, 58.8, 3), 'plastic', 0xff5a5a)


def chair():
    """Kitchen chair, seat 18 high, back to 42, facing +z."""
    wood = 0xc98a52
    box((20, 2.2, 19), (0, 18, 0), 'wood', wood, bevel=0.7)
    for sx in (-1, 1):
        for sz in (-1, 1):
            cyl(1.0, 17, (sx * 8.4, 8.5, sz * 8), 'wood', 0xb8773f, verts=10, r2=0.75)
        rod((sx * 8.4, 18, -8.4), (sx * 8.8, 42, -9.6), 1.0, 'wood', 0xb8773f, verts=10)
    box((19, 4.2, 1.6), (0, 40, -9.4), 'wood', wood, bevel=0.5)
    for x in (-4, 0, 4):
        rod((x, 19, -8.6), (x, 38, -9.4), 0.55, 'wood', 0xb8773f, verts=8)
    box((16.4, 1.0, 16), (0, 19.6, 0.5), 'fabric', 0xe86a5a, bevel=0.45)


def fridge():
    """Retro fridge, 40 wide 98 tall 32 deep, front +z: two doors, chrome handles, magnets."""
    body = 0xf4f9ff
    box((40, 94, 32), (0, 50, 0), 'plastic', body, bevel=3.0, segs=3)
    box((38.6, 0.8, 0.6), (0, 64, 16.1), 'matte', 0xb8c4d0)
    for y0, y1 in ((6, 63.4), (64.6, 95)):
        box((38, y1 - y0, 1.2), (0, (y0 + y1) / 2, 16.2), 'plastic', 0xf8fbff, bevel=0.8)
    for y, hgt in ((44, 18), (78, 12)):
        rod((-15, y - hgt / 2, 18.2), (-15, y + hgt / 2, 18.2), 0.8, 'metal', 0xd9dde3, verts=10)
        for dy in (-hgt / 2, hgt / 2):
            rod((-15, y + dy, 16.6), (-15, y + dy, 18.4), 0.6, 'metal', 0xd9dde3, verts=8)
    for (x, y, c) in ((6, 82, 0xff6b5a), (12, 74, 0x3fa9ff), (2, 72, 0xffd23f), (10, 88, 0x4fd16a)):
        box((4, 4, 0.8), (x, y, 17.1), 'plastic', c, bevel=0.3)
    box((34, 4, 30), (0, 2, 0), 'matte', 0x9aa4ae, bevel=0.6)


def stove():
    """Cooker, 36 wide 40 tall 26 deep, front +z: glass hob, burners, oven door, knobs, a pot."""
    box((36, 36, 26), (0, 18, 0), 'plastic', 0xfafafa, bevel=0.8)
    box((35, 0.8, 25), (0, 36.4, 0), 'plastic', 0x22252d)
    for x in (-8.5, 8.5):
        for z in (-6, 6):
            ring(4.2, 0.35, (x, 36.9, z), 'metal', 0x777b85, maj=20, mn=5)
    box((28, 18, 1.0), (0, 15, 13.2), 'plastic', 0x2a2d36, bevel=0.6)
    box((22, 10, 0.4), (0, 15, 13.8), 'glow', 0xffb060)
    rod((-11, 26, 14.6), (11, 26, 14.6), 0.7, 'metal', 0xc9ced6, verts=10)
    for k in range(4):
        cyl(1.4, 1.4, (-10.5 + k * 7, 31.5, 13.4), 'plastic', 0x30333b, axis='z', verts=14)
    glathe([(0, 0), (6.6, 0), (6.8, 8), (7.4, 8.4), (6.4, 8.6), (6.3, 1), (0, 1)], (-8.5, 37, -6), 'metal', 0xd9dde3, steps=24)
    for sx in (-1, 1):
        rod((-8.5 + sx * 6.8, 6.5 + 37, -6), (-8.5 + sx * 9.2, 6.5 + 37, -6), 0.5, 'metal', 0x30333b, verts=6)


def toilet():
    """Toilet, 44 tall, front +z: oval bowl on a pedestal, seat and lid, tank with button."""
    w = 0xffffff
    o = glathe([(0, 0), (6, 0), (5.2, 4), (6.5, 10), (9.4, 15), (10, 17), (8.6, 17.6), (0, 14)], (0, 0, 3), 'plastic', w, steps=28)
    o.scale = (1, 1.3, 1)
    ring(8.4, 1.1, (0, 18.2, 3.5), 'plastic', 0xf4f4f4, maj=28, mn=8, scale=(1, 1.3, 1))
    box((17, 1.2, 4), (0, 19.2, -8.6), 'plastic', w, bevel=0.5)
    box((22, 20, 9), (0, 29, -11.5), 'plastic', w, bevel=1.4, segs=3)
    box((23, 1.8, 10), (0, 39.6, -11.4), 'plastic', 0xf3f3f3, bevel=0.7)
    cyl(1.4, 0.8, (0, 40.6, -11.4), 'metal', 0xc9ced6, verts=14)


def towel_rail():
    """Chrome towel rail at 46 with two draped towels, against the wall (back at z = -1)."""
    rod((-18, 46, 0), (18, 46, 0), 0.7, 'metal', 0xd9dde3, verts=10)
    for sx in (-1, 1):
        rod((sx * 18, 46, 0), (sx * 18, 46, -2.4), 0.7, 'metal', 0xd9dde3, verts=8)
        cyl(1.6, 0.6, (sx * 18, 46, -2.6), 'metal', 0xd9dde3, axis='z', verts=12)
    for x, c, h in ((-7, 0x58c7b8, 24), (8, 0xff9ec0, 20)):
        box((13, h, 1.4), (x, 46 - h / 2 + 0.6, 1.3), 'fabric', c, bevel=0.5)
        box((13, h * 0.8, 1.4), (x, 46 - h * 0.4 + 0.6, -1.2), 'fabric', c, bevel=0.5)
        box((13.2, 1.4, 1.2), (x, 46 - h + 2.6, 2.1), 'fabric', 0xffffff, bevel=0.3)


def vanity():
    """Bathroom vanity: cabinet with doors, basin with chrome tap, a framed mirror and a lamp."""
    box((50, 30, 24), (0, 17, 0), 'plastic', 0xf2f7f6, bevel=0.6)
    box((46, 3, 22), (0, 1.5, 0), 'matte', 0x8fbfb8)
    for sx in (-1, 1):
        box((22, 24, 0.8), (sx * 11.6, 17, 12.2), 'plastic', 0xe1eeec, bevel=0.5)
        ball(0.9, (sx * 2.4, 22, 12.9), 'metal', 0xd9dde3)
    box((52, 2.4, 25), (0, 33.2, 0.5), 'plastic', 0xe9ecef, bevel=0.6)
    glathe([(0, 0), (9.5, 0), (10.5, 5), (10.6, 6), (9.6, 6), (8.8, 1.2), (0, 1.2)], (0, 34.4, 2), 'plastic', 0xffffff, steps=28)
    rod((0, 34.4, -8), (0, 44, -8), 0.9, 'metal', 0xd9dde3, verts=10)
    rod((0, 44, -8), (0, 44, -2.5), 0.8, 'metal', 0xd9dde3, verts=10)
    for sx in (-1, 1):
        cyl(1.1, 1.4, (sx * 3.6, 40, -8), 'metal', 0xd9dde3, verts=10)
    box((40, 34, 1.6), (0, 66, -11.4), 'plastic', 0xffffff, bevel=1.2)
    box((35, 29, 0.4), (0, 66, -10.4), 'metal', 0xcfe6f0)
    box((14, 3, 3), (0, 86, -10), 'metal', 0xd9dde3, bevel=0.6)
    box((12, 1.2, 1.2), (0, 84.6, -8.8), 'glow', 0xfff2d0)


def workbench():
    """Workbench, top at 30, 60 wide 24 deep, front +z: steel legs, shelf, vise, pegboard, tools."""
    box((60, 3, 24), (0, 28.5, 0), 'wood', 0xc98a52, bevel=0.6)
    for sx in (-1, 1):
        for sz in (-1, 1):
            box((2.4, 27, 2.4), (sx * 27, 13.5, sz * 10), 'plastic', 0x45505e, bevel=0.3)
    box((56, 1.4, 20), (0, 8, 0), 'wood', 0xb8773f, bevel=0.3)
    box((60, 40, 1.4), (0, 52, -11.4), 'wood', 0xd9b98a, bevel=0.4)
    box((12, 5, 8), (22, 33, 6), 'plastic', 0x2f5fa0, bevel=0.6)
    rod((22, 33, 10), (22, 33, 14), 0.6, 'metal', 0xc9ced6, verts=8)
    # Tools on the pegboard.
    rod((-22, 44, -10.4), (-22, 60, -10.4), 0.7, 'wood', 0x9b6337, verts=8)
    box((7, 2.4, 2.4), (-22, 61, -10.4), 'metal', 0x6b7380, bevel=0.3)
    rod((-12, 46, -10.4), (-12, 62, -10.4), 0.8, 'metal', 0xc9ced6, verts=8)
    ring(2.4, 0.6, (-12, 63, -10.4), 'metal', 0xc9ced6, axis='z', maj=14, mn=6)
    box((10, 12, 0.4), (0, 54, -10.4), 'metal', 0xc9ced6)
    box((3, 8, 1.6), (0, 46, -10.4), 'wood', 0x9b6337, bevel=0.4)
    for k in range(4):
        x = 10 + k * 4
        rod((x, 46, -10.2), (x, 56, -10.2), 0.4, 'metal', 0xc9ced6, verts=6)
        box((1.6, 5, 1.6), (x, 58.5, -10.2), 'plastic', [0xd8342c, 0xffd23f, 0x3fa9ff, 0x4fd16a][k], bevel=0.4)
    box((20, 7, 10), (-14, 33.5, 2), 'plastic', 0xd8342c, bevel=0.5)


def can(x, y, z, c, r=3.2, h=7):
    cyl(r, h, (x, y + h / 2, z), 'metal', 0xc9ced6, verts=14)
    cyl(r + 0.16, h * 0.55, (x, y + h / 2, z), 'matte', c, verts=14)


def garage_shelf():
    """Steel shelving, 50 wide 72 tall 18 deep: boxes, paint tins, a bin, against the wall."""
    grey = 0x7d8794
    for sx in (-1, 1):
        for sz in (-1, 1):
            box((1.4, 72, 1.4), (sx * 24.3, 36, sz * 8.3), 'plastic', grey)
    for k in range(4):
        y = 4 + k * 22
        box((47.8, 1.0, 17.2), (0, y, 0), 'plastic', 0x9aa4ae, bevel=0.2)
    box((16, 12, 14), (-14, 10.5, 0), 'matte', 0xc99a5e, bevel=0.3)
    box((16, 0.6, 14.2), (-14, 16.6, 0), 'matte', 0xd8c08a)
    box((14, 10, 12), (8, 31.5, 0), 'matte', 0xb98a52, bevel=0.3)
    box((1.6, 10.2, 12.2), (8, 31.5, 0), 'matte', 0xe8dcc0)
    for i, c in enumerate((0xd8342c, 0x3fa9ff, 0x4fd16a)):
        can(-21 + i * 7, 26.5, 2, c)
    box((18, 14, 14), (12, 55, 0), 'plastic', 0x2f6ad8, bevel=0.6)
    box((19, 1.6, 15), (12, 62.6, 0), 'plastic', 0xffc93c, bevel=0.4)
    can(-12, 48.5, 2, 0xffd23f, r=4, h=9)


def boxes():
    """A stack of taped cardboard boxes (attic and garage clutter)."""
    for (x, y, z, sx, sy, sz, ry) in ((0, 0, 0, 22, 16, 18, 0.1), (13, 0, 8, 16, 12, 14, -0.3), (1, 16.3, -1, 18, 12, 15, 0.35)):
        o = box((sx, sy, sz), (x, y + sy / 2, z), 'matte', 0xc99a5e, bevel=0.25, ry=ry)
        t = box((3, 0.3, sz + 0.1), (x, y + sy + 0.12, z), 'matte', 0xe6d7b0, ry=ry)
        bpy.ops.object.select_all(action='DESELECT')


def trunk():
    """Steamer trunk with a domed lid, leather straps, brass corners and a latch."""
    brown = 0x6e4024
    box((36, 18, 20), (0, 9, 0), 'wood', brown, bevel=0.6)
    o = cyl(10, 36.5, (0, 18, 0), 'wood', 0x7a4a2c, axis='x', verts=24)
    o.scale = (0.45, 1, 1)
    for x in (-10, 10):
        box((3, 18.4, 20.4), (x, 9, 0), 'fabric', 0x3a2416)
        ring(10.1, 0.0001 + 1.4, (x, 18, 0), 'fabric', 0x3a2416, axis='x', maj=24, mn=4, scale=(1, 0.45, 0.14))
    for sx in (-1, 1):
        for sz in (-1, 1):
            box((2.6, 2.6, 2.6), (sx * 17.5, 1.6, sz * 9.5), 'metal', 0xd9b36a, bevel=0.4)
    box((4, 4, 1), (0, 17, 10.4), 'metal', 0xd9b36a, bevel=0.4)


def castle():
    """Toy block castle, ~60 tall: four towers of round blocks with crenellated tops and cone
    roofs, walls with merlons, an arched gate and flags."""
    cols = [0xff5a5a, 0x3fa9ff, 0xffd23f, 0x4fd16a, 0xa77bff, 0xff9a3c]
    for i, (x, z) in enumerate(((-22, -22), (22, -22), (-22, 22), (22, 22))):
        for k in range(5):
            cyl(7.0, 8, (x, 4 + k * 8, z), 'plastic', cols[(k + i) % 6], verts=18)
            ring(7.0, 0.35, (x, k * 8 + 0.2, z), 'plastic', cols[(k + i) % 6], maj=18, mn=4)
        for m in range(6):
            a = m * math.pi / 3
            box((3, 3.6, 3), (x + math.cos(a) * 6, 41.8, z + math.sin(a) * 6), 'plastic', cols[(i + 2) % 6], bevel=0.4)
        cyl(8.2, 14, (x, 47.4, z), 'plastic', 0xe8352c, verts=20, r2=0.4)
        rod((x, 54, z), (x, 61, z), 0.3, 'metal', 0xc9ced6, verts=6)
        box((4.4, 2.6, 0.3), (x + 2.2, 59.6, z), 'matte', cols[(i + 4) % 6])
    for (cx, cz, sx, sz) in ((0, -22, 30, 6), (0, 22, 30, 6), (-22, 0, 6, 30), (22, 0, 6, 30)):
        for k in range(3):
            box((sx, 8, sz), (cx, 4 + k * 8, cz), 'plastic', cols[(k + 3) % 6], bevel=0.7)
        n = 4
        for m in range(n):
            t = (m + 0.5) / n - 0.5
            box((4 if sx > sz else sx, 3.6, 4 if sz > sx else sz), (cx + t * sx * (1 if sx > sz else 0), 25.8, cz + t * sz * (1 if sz > sx else 0)), 'plastic', cols[m % 6], bevel=0.4)
    box((12, 14, 6.6), (0, 7, 22), 'plastic', 0x5a3a22, bevel=0.4)
    cyl(6, 6.2, (0, 14, 22), 'plastic', 0x5a3a22, axis='z', verts=16)


def dining_set():
    """Small dining set: a round table with a fruit bowl and four chairs around it."""
    glathe([(0, 0), (9, 0), (9.4, 1.6), (3, 3), (2.2, 6), (2.6, 30), (0, 30)], (0, 0, 0), 'wood', 0xb8803f, steps=24)
    cyl(26, 2.4, (0, 31.2, 0), 'wood', 0xd3a26a, verts=40, bevel=0.6)
    glathe([(0, 0), (4, 0), (8, 3), (9, 4), (0, 1)], (0, 32.4, 0), 'plastic', 0xffffff, steps=24)
    for (x, z, c) in ((-2, 1, 0xe8352c), (2.5, -1, 0xff9a1f), (0, 3, 0x8fd14a)):
        ball(2.6, (x, 36, z), 'plastic', c)
    for k in range(4):
        a = k * math.pi / 2 + math.pi / 4
        x = math.cos(a) * 30
        z = math.sin(a) * 30
        yaw = math.atan2(-x, -z)
        # Chairs facing the table: seat, legs, back.
        s = math.sin(yaw)
        c = math.cos(yaw)
        def tr(lx, lz):
            return (x + lx * c + lz * s, z - lx * s + lz * c)
        px, pz = tr(0, 0)
        box((18, 2, 17), (px, 17, pz), 'wood', 0xc98a52, bevel=0.6, ry=yaw)
        for lx in (-7.5, 7.5):
            for lz in (-7, 7):
                qx, qz = tr(lx, lz)
                cyl(0.9, 16, (qx, 8, qz), 'wood', 0xb8773f, verts=8)
            bx, bz = tr(lx, -7.6)
            rod((bx, 17, bz), (bx, 38, bz), 0.9, 'wood', 0xb8773f, verts=8)
        tx, tz = tr(0, -7.8)
        box((17, 5, 1.4), (tx, 35, tz), 'wood', 0xc98a52, bevel=0.5, ry=yaw)


def bicycle():
    """Child's bicycle on its stand, ~70 tall, 100 long (wheels at z = +-30)."""
    frame = 0x3fa9ff
    for z in (-30, 30):
        ring(22, 1.9, (0, 24, z), 'matte', 0x26272c, axis='x', maj=40, mn=8)
        ring(19.6, 0.7, (0, 24, z), 'metal', 0xc9ced6, axis='x', maj=40, mn=6)
        cyl(1.8, 4, (0, 24, z), 'metal', 0xc9ced6, axis='x', verts=12)
        for k in range(12):
            a = k * math.pi / 6
            rod((0, 24, z), (0, 24 + math.sin(a) * 19.4, z + math.cos(a) * 19.4), 0.18, 'metal', 0xd9dde3, verts=4)
    bb = (0, 22, 2)
    seat = (0, 46, -10)
    head = (0, 50, 20)
    rod(bb, seat, 1.3, 'metal', frame)
    rod(seat, head, 1.3, 'metal', frame)
    rod(bb, head, 1.4, 'metal', frame)
    rod(bb, (0, 24, -30), 1.1, 'metal', frame)
    rod((0, 44, -9), (0, 24, -30), 1.0, 'metal', frame)
    rod(head, (0, 24, 30), 1.2, 'metal', frame)
    rod(head, (0, 60, 18), 1.0, 'metal', 0xc9ced6)
    rod((-13, 60, 18), (13, 60, 18), 0.9, 'metal', 0xc9ced6)
    for sx in (-1, 1):
        cyl(1.3, 5, (sx * 15, 60, 18), 'matte', 0x2a2b30, axis='x', verts=10)
    rod(seat, (0, 52, -11), 0.9, 'metal', 0xc9ced6)
    box((6, 2.4, 13), (0, 53.6, -11), 'fabric', 0x2a2b30, bevel=0.9)
    ring(5, 0.5, (2, 22, 2), 'metal', 0xc9ced6, axis='x', maj=20, mn=5)
    for sx in (-1, 1):
        rod((sx * 2.6, 22, 2), (sx * 4, 22 + sx * 7, 2 - sx * 3), 0.5, 'metal', 0x6b7380, verts=6)
        box((4, 1.2, 2.6), (sx * 5.5, 22 + sx * 7, 2 - sx * 3), 'matte', 0x2a2b30)
    rod((0, 22, 2), (-6, 0, -6), 0.7, 'metal', 0x6b7380, verts=6)


FURNITURE = {
    'bed_head': bed_head, 'bed_foot': bed_foot, 'bed_body': bed_body, 'desk': desk, 'desk_lamp': desk_lamp, 'pencil_cup': pencil_cup,
    'table': table, 'toy_box': toy_box, 'toolbox': toolbox, 'pot': pot, 'counter': counter, 'tub': tub, 'shelf': shelf, 'bench': bench,
    'wardrobe': wardrobe, 'bookcase': bookcase, 'chair': chair, 'fridge': fridge, 'stove': stove, 'toilet': toilet, 'towel_rail': towel_rail,
    'vanity': vanity, 'workbench': workbench, 'garage_shelf': garage_shelf, 'boxes': boxes, 'trunk': trunk, 'castle': castle,
    'dining_set': dining_set, 'bicycle': bicycle,
}

if __name__ == '__main__':
    run(FURNITURE)
