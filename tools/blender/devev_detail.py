"""Dev Ev (Giant House) small things modelled in Blender, replacing the last primitive shapes:
hardcover books, mugs, a place setting, a cooking pot, a beach ball, dominoes, a bar of soap,
a soda can, a hex bolt, pebbles, a wooden toy train, crayons, a pencil, a cereal box, a
spanner, a window (frame, sill, mullions) with folded curtains, ceiling, pendant and wall
lamps, and a fern for the flower pot. One GLB each (Draco) plus a '_lo' twin, to
public/models/devev/. Conventions as devev_furniture.py (game coordinates: x across, y up,
z forward; vertex colours; material name = Dev Ev material key; '.tint' = painted per
instance).

Usage: "C:/Program Files/Blender Foundation/Blender 4.2/blender.exe" -b -P devev_detail.py -- <out_dir> [name ...]
"""
import bpy, math, os, random, sys
sys.path.insert(0, os.path.dirname(__file__))
from devev_props import active, finish, run
from devev_furniture import B, ball, box, cyl, glathe, ring, rod


def book():
    """Hardcover book lying flat, 24 x 2.6 x 16 (x, y, z): boards overhanging a recessed page
    block, a rounded spine on -x, a bookmark ribbon."""
    for y in (0.15, 2.45):
        box((24, 0.3, 16), (0, y, 0), 'matte.tint', 0xffffff, bevel=0.1)
    cyl(1.3, 16, (-11.9, 1.3, 0), 'matte.tint', 0xffffff, axis='z', verts=12)
    box((23.0, 2.0, 15.2), (0.4, 1.3, 0), 'matte', 0xfbf1dc, bevel=0.15)
    for k in range(3):
        box((22.9, 0.04, 15.25), (0.45, 0.6 + k * 0.5, 0), 'matte', 0xe8dcc0)
    box((0.6, 0.1, 5), (6, 2.65, 7.6), 'fabric', 0xd8342c)


def mug():
    """Tea mug, 6 tall: rolled rim, a thick handle, a band."""
    glathe([(0, 0), (2.4, 0), (2.6, 0.3), (2.7, 5.7), (2.9, 6.0), (2.6, 6.1), (2.4, 0.8), (0, 0.8)], (0, 0, 0), 'plastic.tint', 0xffffff, steps=24)
    ring(1.6, 0.42, (3.2, 3.2, 0), 'plastic.tint', 0xffffff, axis='z', maj=16, mn=8, scale=(0.8, 1.0, 1.0))
    cyl(2.75, 0.8, (0, 4.6, 0), 'plastic', 0xffffff, verts=24)
    cyl(1.9, 0.05, (0, 4.9, 0), 'matte', 0x6b3e22, verts=20)


def plate_set():
    """Place setting: plate with a raised rim, a smaller plate, a cup and saucer."""
    glathe([(0, 0), (8, 0), (11.5, 0.9), (12, 1.3), (11.4, 1.3), (8, 0.5), (0, 0.5)], (0, 0, 0), 'plastic', 0xffffff, steps=40)
    glathe([(0, 0.5), (5.2, 0.5), (7.4, 1.2), (7.8, 1.5), (7.3, 1.5), (5.2, 0.9), (0, 0.9)], (0, 0, 0), 'plastic.tint', 0xffffff, steps=32)
    glathe([(0, 0), (3.6, 0), (4.8, 0.7), (4.4, 0.8), (0, 0.4)], (11, 0, 9), 'plastic', 0xffffff, steps=24)
    glathe([(0, 0.4), (1.8, 0.4), (2.6, 3.6), (2.8, 3.8), (2.5, 3.8), (1.7, 0.9), (0, 0.9)], (11, 0, 9), 'plastic.tint', 0xffffff, steps=24)
    ring(1.0, 0.3, (13.7, 2.4, 9), 'plastic.tint', 0xffffff, axis='z', maj=12, mn=6)
    rod((-14, 0.35, -2), (-14, 0.35, 9), 0.35, 'metal', 0xd9dde3, verts=6)
    box((1.4, 0.3, 3), (-14, 0.35, -3.5), 'metal', 0xd9dde3, bevel=0.1)


def cooking_pot():
    """Saucepan with a lid and knob, two handles, ~12 tall."""
    glathe([(0, 0), (8, 0), (8.4, 0.6), (8.4, 9.5), (8.8, 9.8), (8.3, 9.9), (7.9, 0.9), (0, 0.9)], (0, 0, 0), 'metal', 0xd9dde3, steps=36)
    glathe([(0, 11.2), (3, 11.0), (8.6, 10.0), (8.8, 9.7), (0, 9.9)], (0, 0, 0), 'metal', 0xc9ced6, steps=36)
    ball(1.3, (0, 11.8, 0), 'plastic', 0x22252d, scale=(1, 0.6, 1))
    for sx in (-1, 1):
        ring(2.0, 0.45, (sx * 9.8, 7.5, 0), 'plastic', 0x22252d, axis='z', maj=14, mn=6, scale=(1, 0.5, 1))


def beach_ball():
    """Beach ball, diameter 22: six coloured gores, white caps, a valve."""
    cols = [0xff5a5a, 0xffffff, 0x3fa9ff, 0xffd23f, 0xffffff, 0x4fd16a]
    for k, c in enumerate(cols):
        bpy.ops.mesh.primitive_uv_sphere_add(segments=24, ring_count=16, radius=11, location=B(0, 11, 0))
        o = active()
        bpy.ops.object.mode_set(mode='EDIT')
        bpy.ops.mesh.select_all(action='DESELECT')
        bpy.ops.object.mode_set(mode='OBJECT')
        a0 = k * math.pi / 3
        a1 = (k + 1) * math.pi / 3
        for v in o.data.vertices:
            ang = math.atan2(v.co.y, v.co.x) % (2 * math.pi)
            v.select = not (a0 - 1e-4 <= ang <= a1 + 1e-4)
        bpy.ops.object.mode_set(mode='EDIT')
        bpy.ops.mesh.delete(type='VERT')
        bpy.ops.object.mode_set(mode='OBJECT')
        finish(o, 'plastic', c)
    for yy in (0.15, 21.85):
        cyl(2.2, 0.5, (0, yy, 0), 'plastic', 0xffffff, verts=16)
    cyl(0.6, 0.6, (0, 22.1, 0), 'plastic', 0xffffff, verts=10)


def domino():
    """Domino tile standing on end, 2.4 x 4 x 0.9: ivory body, divider, sunken black pips."""
    box((2.4, 4, 0.9), (0, 2, 0), 'plastic', 0xfbf6ea, bevel=0.2)
    box((2.0, 0.08, 0.1), (0, 2, 0.47), 'matte', 0x1a1a22)
    for (x, y) in ((-0.6, 0.8), (0.6, 0.8), (0, 1.3), (-0.6, 2.8), (0.6, 3.5), (0, 3.15), (-0.6, 3.5), (0.6, 2.8)):
        cyl(0.2, 0.06, (x, y, 0.46), 'matte', 0x1a1a22, axis='z', verts=10)


def soap_bar():
    """Bar of soap with a pressed oval and a few bubbles, 3.2 x 1.6 x 2."""
    box((3.2, 1.4, 2.0), (0, 0.7, 0), 'plastic.tint', 0xffffff, bevel=0.45, segs=3)
    o = cyl(0.8, 0.06, (0, 1.42, 0), 'plastic.tint', 0xffffff, verts=20)
    o.scale = (1.4, 1, 1)
    for (x, z, r) in ((-1.0, -0.5, 0.35), (-0.6, 0.4, 0.25), (1.1, 0.6, 0.3)):
        ball(r, (x, 1.45 + r * 0.6, z), 'glow', 0xe8f8ff, seg=10, rings=6)


def soda_can():
    """Soda can, 3.4 tall: domed base, neck, rolled lid, pull tab, a printed band."""
    glathe([(0, 0.15), (0.9, 0), (1.3, 0.25), (1.45, 0.6), (1.45, 2.9), (1.2, 3.3), (1.18, 3.4), (1.05, 3.36), (0, 3.3)], (0, 0, 0), 'metal', 0xd9dde3, steps=24)
    cyl(1.47, 1.8, (0, 1.75, 0), 'plastic.tint', 0xffffff, verts=24)
    box((0.5, 0.06, 0.9), (0, 3.36, 0.2), 'metal', 0xc9ced6, bevel=0.05)


def bolt():
    """Hex bolt lying on its side: hex head, washer face, threaded shank."""
    cyl(1.0, 0.7, (0, 0.95, -1.1), 'metal', 0xb8bec8, axis='z', verts=6)
    cyl(0.95, 0.12, (0, 0.95, -0.7), 'metal', 0xc9ced6, axis='z', verts=20)
    cyl(0.5, 2.4, (0, 0.95, 0.6), 'metal', 0xa8aeb8, axis='z', verts=12)
    for k in range(6):
        ring(0.5, 0.07, (0, 0.95, -0.3 + k * 0.32), 'metal', 0x9aa0aa, axis='z', maj=12, mn=4)


def pebble():
    """A smooth river pebble (and a smaller one beside it)."""
    rnd = random.Random(4)
    for (x, z, r, c) in ((0, 0, 1.5, 0xa9a59c), (1.6, 0.9, 0.7, 0x8f8a80)):
        bpy.ops.mesh.primitive_ico_sphere_add(subdivisions=3, radius=r, location=B(x, r * 0.55, z))
        o = active()
        o.scale = (1.0 + rnd.random() * 0.3, 0.85, 0.6)
        for v in o.data.vertices:
            v.co *= 1 + (rnd.random() - 0.5) * 0.06
        finish(o, 'plastic', c, smooth=1.5)


def train():
    """Wooden toy train: engine with a cab, boiler, chimney and cow-catcher, two wagons with
    loads, red wheels on axles, couplings. About 40 long, 16 tall."""
    wood = 0xe8c48c
    def wheels(z0):
        for z in (z0 - 3, z0 + 3):
            for sx in (-1, 1):
                cyl(2.2, 1.0, (sx * 4.5, 2.2, z), 'plastic', 0xe8352c, axis='x', verts=16, bevel=0.15)
                cyl(0.6, 1.2, (sx * 4.9, 2.2, z), 'wood', wood, axis='x', verts=8)
    # Engine (front +z).
    box((8, 2, 13), (0, 3.2, 0), 'wood', wood, bevel=0.4)
    cyl(3.0, 8, (0, 7.2, 2), 'plastic', 0xe8352c, axis='z', verts=20, bevel=0.3)
    cyl(3.2, 0.6, (0, 7.2, 6.1), 'plastic', 0x22252d, axis='z', verts=20)
    box((8, 7, 5), (0, 7.7, -4), 'plastic', 0x3fa9ff, bevel=0.4)
    box((9, 1, 6), (0, 11.6, -4), 'plastic', 0xffd23f, bevel=0.3)
    for sx in (-1, 1):
        box((0.3, 2.6, 2.6), (sx * 4.05, 8.6, -4), 'matte', 0x2b3a67)
    cyl(1.0, 4, (0, 11.4, 4), 'plastic', 0x22252d, verts=12, r2=1.4)
    o = cyl(2.4, 2.4, (0, 2.6, 7.4), 'plastic', 0xffd23f, verts=4, r2=0.2)
    o.rotation_euler = (math.pi / 2, 0, math.pi / 4)
    wheels(0)
    for k, (z, c, load) in enumerate(((-15, 0x4fd16a, 'logs'), (-29, 0xffd23f, 'blocks'))):
        box((8, 4, 11), (0, 4.6, z), 'plastic', c, bevel=0.4)
        box((8.4, 1, 11.4), (0, 2.4, z), 'wood', wood, bevel=0.3)
        wheels(z)
        rod((0, 3, z + 5.5), (0, 3, z + 8.5), 0.4, 'wood', 0x9b6337, verts=6)
        if load == 'logs':
            for (x, y) in ((-2, 7.6), (0, 7.6), (2, 7.6), (-1, 9.4), (1, 9.4)):
                cyl(0.9, 9, (x, y, z), 'wood', 0x9b6337, axis='z', verts=10)
        else:
            for (x, y, zz, cc) in ((-1.8, 7.8, -2, 0xff5a5a), (1.8, 7.8, 1.5, 0x3fa9ff), (0, 10.6, 0, 0xa77bff)):
                box((3, 3, 3), (x, y, z + zz), 'plastic', cc, bevel=0.3)


def crayon():
    """Crayon lying down, 11 long: wax body, paper wrapper with two stripes, sharpened tip."""
    cyl(0.9, 9, (0, 0.9, 0), 'matte.tint', 0xffffff, axis='z', verts=12)
    cyl(0.95, 6.4, (0, 0.9, -0.6), 'matte', 0xf4ecd8, axis='z', verts=12)
    for z in (-3.2, 2.0):
        cyl(0.97, 0.35, (0, 0.9, z), 'matte.tint', 0xffffff, axis='z', verts=12)
    cyl(0.9, 2.2, (0, 0.9, 5.6), 'matte.tint', 0xffffff, axis='z', verts=12, r2=0.15)


def pencil():
    """Pencil lying down, 30 long: hexagonal painted body, wood cone, graphite tip, ferrule, eraser."""
    cyl(1.4, 30, (0, 1.4, 0), 'wood.tint', 0xffffff, axis='z', verts=6)
    cyl(1.4, 4.2, (0, 1.4, 17.1), 'wood', 0xf3d1a0, axis='z', verts=12, r2=0.45)
    cyl(0.45, 1.1, (0, 1.4, 19.7), 'matte', 0x333333, axis='z', verts=8, r2=0.05)
    cyl(1.45, 2.2, (0, 1.4, -16.1), 'metal', 0xd9c07a, axis='z', verts=16)
    for k in range(3):
        ring(1.45, 0.12, (0, 1.4, -15.4 - k * 0.7), 'metal', 0xb8a060, axis='z', maj=16, mn=4)
    cyl(1.35, 2.4, (0, 1.4, -18.4), 'plastic', 0xff9ec0, axis='z', verts=16, bevel=0.3)


def cereal_box():
    """Cereal box, 18 x 28 x 6: printed front as geometry (panel, bowl, flakes, title band)."""
    box((18, 28, 6), (0, 14, 0), 'matte', 0xffc93c, bevel=0.15)
    box((15, 6, 0.12), (0, 22.5, 3.05), 'matte', 0xe8352c)
    box((12, 1.2, 0.14), (0, 22.5, 3.12), 'matte', 0xffffff)
    glathe([(0, 0), (3.5, 0), (5.5, 2.6), (5.2, 2.8), (0, 0.3)], (0, 7, 0), 'plastic', 0x3fa9ff, steps=24)
    for c in [b for b in bpy.context.scene.objects if b.name.startswith('lathe')][-1:]:
        c.scale = (1, 0.25, 1)
        c.location = B(0, 8.5, 3.2)
        c.rotation_euler = (math.pi / 2, 0, 0)
    rnd = random.Random(9)
    for k in range(9):
        ball(0.8, (-3 + rnd.random() * 6, 12.2 + rnd.random() * 1.6, 3.25), 'matte', 0xf2b03c, scale=(1, 0.7, 0.25), seg=8, rings=5)
    box((18.1, 1.2, 6.1), (0, 27.0, 0), 'matte', 0x3fa9ff)


def wrench():
    """Combination spanner lying flat, 26 long: open jaw, offset ring end, I-beam handle."""
    box((2.4, 0.8, 18), (0, 0.4, 0), 'metal', 0xc9ced6, bevel=0.3)
    box((1.0, 0.3, 14), (0, 0.85, 0), 'metal', 0xa8aeb8, bevel=0.1)
    ring(2.6, 0.75, (0, 0.5, -11), 'metal', 0xc9ced6, axis='y', maj=12, mn=6, scale=(1, 1, 0.6))
    cyl(3.2, 0.9, (0, 0.45, 11.5), 'metal', 0xc9ced6, verts=16)
    box((2.2, 1.0, 3.4), (0, 0.45, 13.6), 'metal', 0x3a3f48)


def window():
    """Sash window, opening 62 x 56 centred at y 0, on a wall at z = 0 facing +z: deep frame,
    mullion and transom, a sill with an apron below, all clear of the wall face."""
    W, H = 62, 56
    for y in (H / 2 + 1.6, -H / 2 - 1.6):
        box((W + 6.4, 3.2, 3.2), (0, y, 1.8), 'wood', 0xfdfaf4, bevel=0.4)
    for x in (-W / 2 - 1.6, W / 2 + 1.6):
        box((3.2, H, 3.0), (x, 0, 1.7), 'wood', 0xfdfaf4, bevel=0.4)
    box((1.6, H, 1.2), (0, 0, 0.9), 'wood', 0xfdfaf4, bevel=0.3)
    box((W, 1.6, 1.2), (0, 6, 0.95), 'wood', 0xfdfaf4, bevel=0.3)
    box((W + 12, 2.0, 6.2), (0, -H / 2 - 4.2, 3.3), 'wood', 0xfdfaf4, bevel=0.5)
    box((W + 4, 3.2, 1.2), (0, -H / 2 - 6.6, 0.8), 'wood', 0xf2ece0, bevel=0.3)


def curtain():
    """One curtain panel, 14 wide and 82 tall (top at y 0), gathered in soft folds, with rings."""
    me = bpy.data.meshes.new('curtain')
    cols = 28
    rows = 12
    verts = []
    faces = []
    for j in range(rows + 1):
        y = -82 * j / rows
        flare = 1 + 0.25 * (j / rows)
        for i in range(cols + 1):
            u = i / cols
            x = (u - 0.5) * 14 * flare
            z = 1.6 * math.sin(u * math.pi * 7) * (0.6 + 0.4 * j / rows)
            verts.append(B(x, y, z))
    for j in range(rows):
        for i in range(cols):
            a = j * (cols + 1) + i
            faces.append((a, a + 1, a + cols + 2, a + cols + 1))
    me.from_pydata(verts, [], faces)
    me.update()
    o = bpy.data.objects.new('curtain', me)
    bpy.context.scene.collection.objects.link(o)
    m = o.modifiers.new('s', 'SOLIDIFY')
    m.thickness = 0.35
    bpy.context.view_layer.objects.active = o
    bpy.ops.object.select_all(action='DESELECT')
    o.select_set(True)
    bpy.ops.object.modifier_apply(modifier=m.name)
    finish(o, 'fabric.tint', 0xffffff, smooth=1.2)
    box((14.6, 1.6, 0.6), (0, -66, 2.4), 'fabric.tint', 0xffffff, bevel=0.3)
    for k in range(6):
        ring(0.9, 0.18, ((k - 2.5) * 2.6, 0.6, 0), 'metal', 0xd9b36a, axis='z', maj=12, mn=4)


def ceiling_lamp():
    """Flush dome ceiling light (hangs from y 0 down): brass rim, frosted dome, glowing core."""
    glathe([(0, 0), (17, 0), (17, -1.6), (15.8, -2.0), (0, -2.0)], (0, 0, 0), 'metal', 0xd9b36a, steps=40)
    glathe([(15.6, -2.0), (14, -5.5), (9, -8.6), (0, -9.6), (0, -2.0)], (0, 0, 0), 'glow', 0xfff2d2, steps=40)


def pendant_lamp():
    """Pendant lamp hanging 26 below y 0: ceiling rose, cord, enamel shade, bulb."""
    cyl(3, 1.0, (0, -0.5, 0), 'plastic', 0xffffff, verts=20, bevel=0.3)
    rod((0, -1, 0), (0, -16, 0), 0.3, 'matte', 0x333333, verts=6)
    glathe([(0, -15), (1.6, -15), (2.2, -17), (6, -21.5), (7.6, -23.5), (7.4, -23.8), (5.6, -22.2), (1.8, -17.6), (0, -17.2)], (0, 0, 0), 'plastic.tint', 0xffffff, steps=28)
    ball(2.6, (0, -22.6, 0), 'glow', 0xfff0c8, seg=14, rings=8)


def wall_lamp():
    """Wall sconce (back plate at z 0, facing +z): brass plate, swan-neck arm, fabric shade, bulb."""
    cyl(1.6, 0.6, (0, 0, 0.4), 'metal', 0xd9b36a, axis='z', verts=20, bevel=0.15)
    rod((0, 0, 0.7), (0, 1.0, 2.4), 0.25, 'metal', 0xd9b36a, verts=8)
    rod((0, 1.0, 2.4), (0, 2.4, 4.2), 0.25, 'metal', 0xd9b36a, verts=8)
    ball(1.0, (0, 2.6, 4.2), 'glow', 0xfff0c8, seg=12, rings=8)
    glathe([(1.4, 6.0), (3.0, 1.8), (3.1, 1.7), (1.5, 5.9)], (0, 1.0, 4.2), 'fabric', 0xf6ead2, steps=24)


def fern():
    """Fern for a flower pot (base at y 0): a dozen arching fronds with leaflets."""
    rnd = random.Random(12)
    for k in range(10):
        a = k * math.pi * 2 / 10 + rnd.random() * 0.3
        L = 14 + rnd.random() * 6
        pts = []
        for t in range(6):
            u = t / 5
            r = L * u
            pts.append((math.cos(a) * r, 2 + 14 * math.sin(u * math.pi * 0.75) * (1 - 0.35 * u), math.sin(a) * r))
        for t in range(5):
            rod(pts[t], pts[t + 1], 0.28 * (1 - t / 6), 'matte', 0x3f8f2f, verts=5)
            mx = (pts[t][0] + pts[t + 1][0]) / 2
            my = (pts[t][1] + pts[t + 1][1]) / 2
            mz = (pts[t][2] + pts[t + 1][2]) / 2
            for sgn in (-1, 1):
                ox = -math.sin(a) * sgn * 1.4 * (1 - t / 6)
                oz = math.cos(a) * sgn * 1.4 * (1 - t / 6)
                o = ball(1.3 * (1 - t / 7), (mx + ox, my, mz + oz), 'matte', 0x58b23e if t % 2 else 0x4ea536, scale=(1.0, 0.18, 0.45), seg=6, rings=4)
                o.rotation_euler = (0, 0, -a)


DETAIL = {
    'book': book, 'mug': mug, 'plate_set': plate_set, 'cooking_pot': cooking_pot, 'beach_ball': beach_ball, 'domino': domino,
    'soap_bar': soap_bar, 'soda_can': soda_can, 'bolt': bolt, 'pebble': pebble, 'train': train, 'crayon': crayon, 'pencil': pencil,
    'cereal_box': cereal_box, 'wrench': wrench, 'window': window, 'curtain': curtain, 'ceiling_lamp': ceiling_lamp,
    'pendant_lamp': pendant_lamp, 'wall_lamp': wall_lamp, 'fern': fern,
}

if __name__ == '__main__':
    run(DETAIL)
