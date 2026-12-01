"""Dev Ev (Giant House) props modelled in Blender: bevelled, smooth-shaded toys and household
things for the toy-car-scale rooms, exported one GLB each (Draco) to public/models/devev/.

Conventions (Blender Z-up, exported to glTF Y-up; 1 unit = 1 game metre, toy scale):
  - the prop stands on z = 0, centred on the origin, facing -Y (glTF +Z);
  - colours are vertex colours (COLOR_0); the material name says which shared Dev Ev
    material the game batches it into: plastic, matte, wood, fabric, metal, glow;
    a '.tint' suffix means "white here, tinted per instance by the game".

Usage: "C:/Program Files/Blender Foundation/Blender 4.2/blender.exe" -b -P devev_props.py -- <out_dir> [name ...]
"""
import bpy, math, os, sys
from mathutils import Vector
sys.path.insert(0, os.path.dirname(__file__))
from common import args, reset

ARGS = args()
OUT = ARGS[0]
ONLY = set(ARGS[1:])
os.makedirs(OUT, exist_ok=True)


def lin(h):
    """sRGB hex -> linear RGBA."""
    c = [((h >> 16) & 255) / 255, ((h >> 8) & 255) / 255, (h & 255) / 255]
    return tuple(x / 12.92 if x <= 0.04045 else ((x + 0.055) / 1.055) ** 2.4 for x in c) + (1.0,)


def material(name):
    m = bpy.data.materials.get(name) or bpy.data.materials.new(name)
    m.use_nodes = True
    return m


def active():
    return bpy.context.view_layer.objects.active


def finish(o, mat, color, smooth=0.7, bevel=0.0, segs=3, sub=0):
    """Modifiers applied, smooth by angle, one vertex colour, one material."""
    bpy.ops.object.select_all(action='DESELECT')
    o.select_set(True)
    bpy.context.view_layer.objects.active = o
    bpy.ops.object.transform_apply(location=False, rotation=False, scale=True)
    if bevel > 0:
        m = o.modifiers.new('bevel', 'BEVEL')
        m.width = bevel
        m.segments = segs
        m.limit_method = 'ANGLE'
        m.harden_normals = False
        bpy.ops.object.modifier_apply(modifier=m.name)
    if sub > 0:
        m = o.modifiers.new('sub', 'SUBSURF')
        m.levels = sub
        m.render_levels = sub
        bpy.ops.object.modifier_apply(modifier=m.name)
    if smooth > 0:
        bpy.ops.object.shade_smooth_by_angle(angle=smooth)
    me = o.data
    while me.color_attributes:
        me.color_attributes.remove(me.color_attributes[0])
    ca = me.color_attributes.new(name='Col', type='FLOAT_COLOR', domain='CORNER')
    c = lin(color)
    for d in ca.data:
        d.color = c
    me.color_attributes.active_color = ca
    me.materials.clear()
    me.materials.append(material(mat))
    return o


def cube(size, loc, mat, color, rot=(0, 0, 0), **kw):
    bpy.ops.mesh.primitive_cube_add(size=1, location=loc, rotation=rot)
    o = active()
    o.scale = size
    return finish(o, mat, color, **kw)


def cyl(r, h, loc, mat, color, verts=32, r2=None, rot=(0, 0, 0), **kw):
    if r2 is None:
        bpy.ops.mesh.primitive_cylinder_add(vertices=verts, radius=r, depth=h, location=loc, rotation=rot)
    else:
        bpy.ops.mesh.primitive_cone_add(vertices=verts, radius1=r, radius2=r2, depth=h, location=loc, rotation=rot)
    return finish(active(), mat, color, **kw)


def sphere(r, loc, mat, color, scale=(1, 1, 1), seg=24, rings=14, rot=(0, 0, 0), **kw):
    bpy.ops.mesh.primitive_uv_sphere_add(segments=seg, ring_count=rings, radius=r, location=loc, rotation=rot)
    o = active()
    o.scale = scale
    return finish(o, mat, color, **kw)


def torus(R, r, loc, mat, color, rot=(0, 0, 0), maj=40, mn=14, scale=(1, 1, 1), **kw):
    bpy.ops.mesh.primitive_torus_add(major_radius=R, minor_radius=r, major_segments=maj, minor_segments=mn, location=loc, rotation=rot)
    o = active()
    o.scale = scale
    return finish(o, mat, color, **kw)


def lathe(profile, mat, color, steps=40, loc=(0, 0, 0), **kw):
    """Revolves a list of (radius, z) points around Z."""
    me = bpy.data.meshes.new('lathe')
    verts = []
    faces = []
    n = len(profile)
    for i in range(steps):
        a = 2 * math.pi * i / steps
        for (r, z) in profile:
            verts.append((r * math.cos(a), r * math.sin(a), z))
    for i in range(steps):
        j = (i + 1) % steps
        for k in range(n - 1):
            faces.append((i * n + k, j * n + k, j * n + k + 1, i * n + k + 1))
    me.from_pydata(verts, [], faces)
    me.update()
    o = bpy.data.objects.new('lathe', me)
    bpy.context.scene.collection.objects.link(o)
    o.location = loc
    bpy.ops.object.select_all(action='DESELECT')
    o.select_set(True)
    bpy.context.view_layer.objects.active = o
    bpy.ops.object.mode_set(mode='EDIT')
    bpy.ops.mesh.select_all(action='SELECT')
    bpy.ops.mesh.remove_doubles(threshold=1e-4)
    bpy.ops.mesh.normals_make_consistent(inside=False)
    bpy.ops.object.mode_set(mode='OBJECT')
    return finish(o, mat, color, **kw)


def text(body, size, loc, rot, mat, color, depth=0.25):
    bpy.ops.object.text_add(location=loc, rotation=rot)
    t = active()
    t.data.body = body
    t.data.size = size
    t.data.extrude = depth
    t.data.align_x = 'CENTER'
    t.data.align_y = 'CENTER'
    t.data.bevel_depth = 0
    t.data.resolution_u = 3
    bpy.ops.object.convert(target='MESH')
    return finish(active(), mat, color, smooth=0.5)


def export(name):
    """Joins the objects of each material and exports the scene as public/models/devev/<name>.glb."""
    by_mat = {}
    for o in list(bpy.context.scene.objects):
        if o.type != 'MESH':
            continue
        by_mat.setdefault(o.data.materials[0].name, []).append(o)
    for objs in by_mat.values():
        bpy.ops.object.select_all(action='DESELECT')
        for o in objs:
            o.select_set(True)
        bpy.context.view_layer.objects.active = objs[0]
        if len(objs) > 1:
            bpy.ops.object.join()
    tris = sum(sum(len(p.vertices) - 2 for p in o.data.polygons) for o in bpy.context.scene.objects if o.type == 'MESH')
    path = os.path.join(OUT, f'{name}.glb')
    bpy.ops.export_scene.gltf(
        filepath=path, export_format='GLB', export_apply=True, export_yup=True,
        export_draco_mesh_compression_enable=True, export_draco_mesh_compression_level=7,
        export_vertex_color='ACTIVE', export_all_vertex_colors=False, export_texcoords=False,
    )
    print(f'exported {path} tris={tris}')
    # Low-quality twin: the same prop collapsed to about a third of the triangles.
    for o in bpy.context.scene.objects:
        if o.type == 'MESH' and len(o.data.polygons) > 60:
            m = o.modifiers.new('lod', 'DECIMATE')
            m.ratio = 0.35
    lo = os.path.join(OUT, f'{name}_lo.glb')
    bpy.ops.export_scene.gltf(
        filepath=lo, export_format='GLB', export_apply=True, export_yup=True,
        export_draco_mesh_compression_enable=True, export_draco_mesh_compression_level=7,
        export_vertex_color='ACTIVE', export_all_vertex_colors=False, export_texcoords=False,
    )
    print(f'exported {lo}')


# --- props ------------------------------------------------------------------------------------

def brick():
    """Studded building brick, 10 x 10 x 8 (tinted), studs with a lip and a moulded logo ring."""
    cube((10, 10, 8), (0, 0, 4), 'plastic.tint', 0xffffff, bevel=0.55, segs=3)
    for x in (-2.5, 2.5):
        for y in (-2.5, 2.5):
            cyl(1.55, 1.3, (x, y, 8.6), 'plastic.tint', 0xffffff, verts=18, bevel=0.22, segs=2)


def letter_block():
    """Wooden alphabet block, 10 m, with raised letters and an inset border on every face."""
    cube((10, 10, 10), (0, 0, 5), 'wood', 0xf3dfb8, bevel=0.6, segs=4)
    faces = [
        ('A', (0, -5.02, 5), (math.pi / 2, 0, 0), 0xe8473f), ('B', (0, 5.02, 5), (math.pi / 2, 0, math.pi), 0x2f7de1),
        ('C', (5.02, 0, 5), (math.pi / 2, 0, math.pi / 2), 0x36b37e), ('1', (-5.02, 0, 5), (math.pi / 2, 0, -math.pi / 2), 0xf2b532),
        ('2', (0, 0, 10.02), (0, 0, 0), 0x8e5bd6),
    ]
    for body, loc, rot, col in faces:
        text(body, 6.2, loc, rot, 'plastic', col, depth=0.22)
        # Inset frame around the letter.
        n = Vector(loc) - Vector((0, 0, 5)) if loc[2] != 10.02 else Vector((0, 0, 1))
        n.normalize()
        c = Vector(loc) - n * 0.02
        for k in range(4):
            a = k * math.pi / 2
            if abs(n.z) > 0.5:
                d = Vector((math.cos(a), math.sin(a), 0))
                size = (8.2, 0.45, 0.2) if k % 2 == 1 else (0.45, 8.2, 0.2)
            else:
                side = n.cross(Vector((0, 0, 1)))
                d = side * math.cos(a) + Vector((0, 0, 1)) * math.sin(a)
                sx = 0.45 if k % 2 == 0 else 8.2
                sz = 8.2 if k % 2 == 0 else 0.45
                size = (abs(side.x) * sx + abs(n.x) * 0.2, abs(side.y) * sx + abs(n.y) * 0.2, sz)
            cube(size, tuple(c + d * 4.1), 'plastic', col, bevel=0.08, segs=2)


def rings():
    """Stacking rings: wooden base and pole, six glossy rings, a red cap ball."""
    lathe([(0, 0), (8.6, 0), (9.0, 0.4), (9.0, 2.6), (8.6, 3.0), (0, 3.0)], 'wood', 0xe8c48c, steps=40)
    cyl(1.3, 30, (0, 0, 17), 'wood', 0xe8c48c, verts=20, bevel=0.3)
    cols = [0xe8473f, 0xff8a3d, 0xf2c232, 0x4fc25a, 0x2f8de1, 0x8e5bd6]
    z = 4.6
    for i, c in enumerate(cols):
        R = 7.2 - i * 0.85
        r = 2.0 - i * 0.12
        torus(R, r, (0, 0, z), 'plastic', c, maj=26, mn=10, scale=(1, 1, 0.82))
        z += r * 2 * 0.82 + 0.05
    sphere(3.0, (0, 0, z + 2.4), 'plastic', 0xe8473f, seg=24, rings=14)


def top():
    """Spinning top (lathe): striped body and a wooden handle."""
    lathe([(0, 0.2), (0.8, 0.4), (3.5, 2.6), (7.2, 6.4), (8.2, 8.0), (8.0, 9.0), (6.5, 10.4), (2.0, 11.4), (0, 11.6)], 'plastic.tint', 0xffffff, steps=48)
    torus(8.25, 0.42, (0, 0, 8.1), 'plastic', 0xffffff, maj=48, mn=8)
    torus(6.2, 0.35, (0, 0, 5.9), 'plastic', 0xffffff, maj=48, mn=8)
    cyl(0.9, 6.5, (0, 0, 14.4), 'wood', 0xe8c48c, verts=16, bevel=0.25)
    sphere(1.3, (0, 0, 17.9), 'wood', 0xe8c48c, seg=16, rings=10)


def duck():
    """Rubber duck: soft body and head, orange bill, glossy eyes."""
    sphere(5.0, (0, 0.4, 4.4), 'plastic', 0xffd21f, scale=(1.0, 1.35, 0.82), sub=1, seg=12, rings=8)
    sphere(1.8, (0, 6.2, 6.2), 'plastic', 0xffd21f, scale=(0.9, 1.4, 0.8), rot=(-0.6, 0, 0), sub=1, seg=14, rings=8)
    sphere(3.3, (0, -3.0, 9.6), 'plastic', 0xffd21f, sub=1, seg=12, rings=8)
    sphere(1.7, (0, -6.4, 9.0), 'plastic', 0xff8a1f, scale=(1.15, 1.25, 0.42), sub=1, seg=12, rings=8)
    for sx in (-1, 1):
        sphere(0.72, (sx * 1.55, -5.55, 10.6), 'plastic', 0x1a1a22, seg=14, rings=8)
        sphere(0.24, (sx * 1.45, -6.18, 10.85), 'glow', 0xffffff, seg=8, rings=6)
        sphere(1.6, (sx * 4.4, 0.4, 4.6), 'plastic', 0xffc400, scale=(0.35, 1.0, 0.7), sub=1, seg=14, rings=8)


def mushroom():
    """Toadstool: tapered stem with a skirt, red cap with white spots."""
    lathe([(0, 0), (3.0, 0), (3.4, 0.6), (2.6, 3.0), (2.3, 8.0), (2.5, 10.5), (0, 10.5)], 'matte', 0xf6ecd8, steps=32)
    torus(2.6, 0.5, (0, 0, 7.6), 'matte', 0xf6ecd8, maj=28, mn=8, scale=(1, 1, 0.6))
    lathe([(0, 15.6), (3.0, 15.3), (6.0, 14.2), (8.2, 12.2), (9.0, 10.6), (8.4, 9.9), (2.4, 10.4), (0, 10.4)], 'plastic', 0xe23a32, steps=40)
    import random
    rnd = random.Random(5)
    for k in range(12):
        a = rnd.random() * 2 * math.pi
        t = 0.25 + rnd.random() * 0.6
        R = 9.0 * math.sin(t * 1.35)
        z = 15.6 - 5.0 * t * t
        sphere(0.9 + rnd.random() * 0.6, (R * math.cos(a), R * math.sin(a), z), 'matte', 0xffffff, scale=(1, 1, 0.35), seg=12, rings=6,
               rot=(0, -math.atan2(R, 6) * math.cos(a) * 0.0, 0))


def daisy():
    """Giant daisy, 50 m: curved stem, two leaves, twelve petals, a domed heart."""
    pts = [(0, 0, 0), (0.6, 0, 12), (0.2, 0, 26), (-0.8, 0, 38), (0, 0, 46)]
    curve = bpy.data.curves.new('stem', 'CURVE')
    curve.dimensions = '3D'
    sp = curve.splines.new('NURBS')
    sp.points.add(len(pts) - 1)
    for p, c in zip(sp.points, pts):
        p.co = (*c, 1)
    sp.use_endpoint_u = True
    sp.order_u = 3
    curve.bevel_depth = 0.75
    curve.bevel_resolution = 1
    curve.resolution_u = 6
    o = bpy.data.objects.new('stem', curve)
    bpy.context.scene.collection.objects.link(o)
    bpy.ops.object.select_all(action='DESELECT')
    o.select_set(True)
    bpy.context.view_layer.objects.active = o
    bpy.ops.object.convert(target='MESH')
    finish(active(), 'matte', 0x3f8f2f)
    for sx, z in ((1, 14), (-1, 22)):
        sphere(5.0, (sx * 4.2, 0, z), 'matte', 0x58b23e, scale=(1.0, 0.45, 0.12), rot=(0, sx * -0.5, 0), seg=12, rings=6)
    for k in range(12):
        a = 2 * math.pi * k / 12
        sphere(3.6, (math.cos(a) * 4.6, math.sin(a) * 4.6, 46.2), 'matte.tint', 0xffffff, scale=(1.0, 0.42, 0.14), rot=(0.18, 0, a), seg=10, rings=6)
    sphere(2.8, (0, 0, 46.8), 'matte', 0xf5b81c, scale=(1, 1, 0.55), seg=14, rings=7)


def cone():
    """Traffic cone: square base, orange body with two reflective white bands."""
    cube((14, 14, 1.4), (0, 0, 0.7), 'plastic', 0xff6a1a, bevel=0.5, segs=3)
    cyl(5.4, 20, (0, 0, 11.4), 'plastic', 0xff6a1a, verts=36, r2=1.1, bevel=0.0)
    for z, r0, r1 in ((8.0, 4.42, 3.75), (13.6, 3.0, 2.35)):
        cyl(r0 + 0.12, 2.6, (0, 0, z), 'plastic', 0xf6f6f2, verts=36, r2=r1 + 0.12)


def tire():
    """Car tyre lying flat: rounded rubber, tread blocks, a steel rim with holes and a hub."""
    torus(7.6, 3.0, (0, 0, 3.0), 'matte', 0x1d1d22, maj=40, mn=14)
    for k in range(36):
        a = 2 * math.pi * k / 36
        cube((1.6, 1.0, 4.4), (math.cos(a) * 10.45, math.sin(a) * 10.45, 3.0), 'matte', 0x16161a, rot=(0, 0, a + (0.25 if k % 2 else -0.25)), bevel=0.25, segs=2)
    lathe([(3.0, 0.8), (5.4, 0.8), (5.6, 1.6), (5.0, 3.0), (5.6, 4.4), (5.4, 5.2), (3.0, 5.2)], 'metal', 0xc9ced6, steps=40)
    cyl(1.6, 4.6, (0, 0, 3.0), 'metal', 0xb8bec8, verts=20, bevel=0.3)
    for k in range(5):
        a = 2 * math.pi * k / 5
        cyl(0.9, 4.0, (math.cos(a) * 2.4, math.sin(a) * 2.4, 3.0), 'matte', 0x2a2a30, verts=12)


def paint_can():
    """Paint tin: steel body with rolled rims, a tinted label band, lid and wire handle."""
    cyl(5.0, 12, (0, 0, 6.2), 'metal', 0xd4d8de, verts=40)
    for z in (0.35, 12.0):
        torus(5.0, 0.38, (0, 0, z), 'metal', 0xc0c5cc, maj=40, mn=8)
    cyl(5.06, 6.4, (0, 0, 6.2), 'matte.tint', 0xffffff, verts=40)
    cyl(4.4, 0.4, (0, 0, 12.25), 'metal', 0xb8bec8, verts=40)
    bpy.ops.mesh.primitive_torus_add(major_radius=5.6, minor_radius=0.18, major_segments=40, minor_segments=6, location=(0, 0, 12.0), rotation=(math.pi / 2, 0, 0))
    h = active()
    h.scale = (1, 1.05, 1)
    finish(h, 'metal', 0x8a9098)
    for sx in (-1, 1):
        cyl(0.55, 1.2, (sx * 5.1, 0, 10.6), 'metal', 0x8a9098, verts=12, rot=(0, math.pi / 2, 0))


def watering_can():
    """Garden watering can: tinted body, long spout with a rose, arched handle."""
    lathe([(0, 0), (6.0, 0), (6.3, 0.5), (6.2, 11.0), (5.4, 12.4), (2.6, 13.0), (0, 13.0)], 'plastic.tint', 0xffffff, steps=40)
    cyl(1.1, 15, (0, -9.2, 10.2), 'plastic.tint', 0xffffff, verts=16, r2=0.7, rot=(-0.95, 0, 0))
    cyl(2.2, 1.6, (0, -15.0, 14.6), 'plastic.tint', 0xffffff, verts=20, r2=1.2, rot=(-0.95 + math.pi, 0, 0), bevel=0.15)
    torus(5.4, 0.8, (0, 2.0, 13.0), 'plastic.tint', 0xffffff, rot=(0, math.pi / 2, 0), maj=36, mn=10, scale=(1, 1.1, 0.9))
    cyl(2.6, 0.6, (0, 0, 13.1), 'plastic', 0xf2f2ee, verts=24)


def apple():
    """Glossy apple with a stem and a leaf."""
    lathe([(0, 0.4), (2.4, 0.2), (5.0, 1.6), (6.4, 4.6), (6.2, 7.8), (4.6, 10.0), (2.0, 10.4), (0.6, 9.4), (0, 9.2)], 'plastic.tint', 0xffffff, steps=40)
    cyl(0.35, 3.0, (0.3, 0, 10.6), 'wood', 0x5a3a1e, verts=10, rot=(0, 0.3, 0))
    sphere(1.8, (1.9, 0, 11.6), 'matte', 0x4fae3a, scale=(1.0, 0.45, 0.12), rot=(0, -0.4, 0), seg=12, rings=6)


def teddy():
    """Plush teddy bear sitting, ~70 m: body, head, muzzle, ears, arms, legs with paw pads, bow."""
    fur = 0xc98b4f
    light = 0xf1d2a8
    sphere(16, (0, 0, 18), 'fabric', fur, scale=(1.0, 0.85, 1.1), sub=1, seg=14, rings=8)
    sphere(8.6, (0, -9.0, 15), 'fabric', light, scale=(1.0, 0.5, 1.2), sub=1, seg=14, rings=8)
    sphere(13, (0, -1.0, 44), 'fabric', fur, scale=(1.0, 0.92, 0.92), sub=1, seg=14, rings=8)
    sphere(5.2, (0, -11.8, 41.5), 'fabric', light, scale=(1.0, 0.7, 0.75), sub=1, seg=14, rings=8)
    sphere(1.9, (0, -15.4, 43.4), 'plastic', 0x2a1a14, scale=(1.3, 0.9, 0.9), sub=1, seg=14, rings=8)
    for sx in (-1, 1):
        sphere(1.6, (sx * 4.6, -11.0, 47.6), 'plastic', 0x15100e, seg=14, rings=8)
        sphere(0.45, (sx * 4.2, -12.4, 48.3), 'glow', 0xffffff, seg=8, rings=6)
        sphere(4.6, (sx * 10.4, 1.0, 54.6), 'fabric', fur, scale=(1.0, 0.55, 1.0), sub=1, seg=14, rings=8)
        sphere(2.8, (sx * 10.4, -1.4, 54.4), 'fabric', light, scale=(1.0, 0.4, 1.0), sub=1, seg=14, rings=8)
        sphere(5.4, (sx * 15.6, -5.0, 22.0), 'fabric', fur, scale=(0.85, 0.8, 1.9), rot=(0.5, sx * -0.4, 0), sub=1, seg=14, rings=8)
        sphere(6.6, (sx * 8.4, -16.0, 6.6), 'fabric', fur, scale=(0.95, 1.6, 0.9), sub=1, seg=14, rings=8)
        sphere(4.0, (sx * 8.4, -25.0, 7.0), 'fabric', light, scale=(1.0, 0.3, 1.1), sub=1, seg=14, rings=8)
    torus(7.4, 1.5, (0, -1.2, 32.6), 'fabric', 0xd8443c, maj=32, mn=10, scale=(1, 0.95, 0.6))
    for sx in (-1, 1):
        sphere(3.6, (sx * 3.8, -9.6, 32.2), 'fabric', 0xd8443c, scale=(1.0, 0.45, 0.75), rot=(0, sx * 0.3, 0), sub=1, seg=14, rings=8)


def leafy(r, loc, scale, seed, color_lo, color_hi, mat='matte', strength=0.22, subdiv=3):
    """A lumpy foliage clump: displaced icosphere, shaded darker underneath."""
    bpy.ops.mesh.primitive_ico_sphere_add(subdivisions=subdiv, radius=r, location=loc)
    o = active()
    o.scale = scale
    tex = bpy.data.textures.new(f'clouds{seed}', 'CLOUDS')
    tex.noise_scale = 0.55
    tex.noise_depth = 2
    m = o.modifiers.new('disp', 'DISPLACE')
    m.texture = tex
    m.strength = r * strength
    m.texture_coords = 'OBJECT'
    bpy.context.view_layer.objects.active = o
    bpy.ops.object.select_all(action='DESELECT')
    o.select_set(True)
    o.location = (loc[0] + seed * 13.7, loc[1], loc[2])
    bpy.ops.object.modifier_apply(modifier=m.name)
    o.location = loc
    finish(o, mat, color_hi, smooth=1.2)
    # Shade by height and facing: dark, cool underside; warm, light top.
    me = o.data
    ca = me.color_attributes['Col']
    lo = lin(color_lo)
    hi = lin(color_hi)
    zmin = min(v.co.z for v in me.vertices)
    zmax = max(v.co.z for v in me.vertices)
    for poly in me.polygons:
        for li in poly.loop_indices:
            v = me.vertices[me.loops[li].vertex_index]
            t = (v.co.z - zmin) / max(1e-6, zmax - zmin)
            t = max(0.0, min(1.0, 0.25 + 0.6 * t + 0.25 * v.normal.z))
            ca.data[li].color = tuple(lo[i] + (hi[i] - lo[i]) * t for i in range(3)) + (1.0,)
    return o


def tree():
    """Stylized garden tree, ~160 m: flared trunk with three limbs, clustered lumpy canopy."""
    lathe([(0, 0), (13, 0), (10, 3), (8.2, 10), (7.4, 40), (6.6, 80), (5.6, 104), (0, 104)], 'wood', 0x7a5232, steps=24)
    for ang, tilt, h in ((0.4, 0.75, 70), (2.5, 0.85, 82), (4.4, 0.7, 92)):
        L = 34
        cx = math.cos(ang) * math.sin(tilt) * L / 2
        cy = math.sin(ang) * math.sin(tilt) * L / 2
        cyl(4.2, L, (cx, cy, h + math.cos(tilt) * L / 2), 'wood', 0x7a5232, verts=14, r2=2.4, rot=(0, tilt, ang))
    clumps = [((0, 0, 128), 36, (1.15, 1.15, 0.85)), ((-28, 8, 112), 24, (1, 1, 0.85)), ((26, -10, 116), 26, (1, 1, 0.85)),
              ((6, 26, 110), 24, (1, 1, 0.85)), ((-6, -24, 118), 22, (1, 1, 0.85)), ((14, 10, 150), 22, (1, 1, 0.8)), ((-16, -6, 148), 20, (1, 1, 0.8))]
    for i, (loc, r, sc) in enumerate(clumps):
        leafy(r, loc, sc, i, 0x2f6e26, 0x8fd457, subdiv=4)


def bush():
    """Hedge bush: a pair of lumpy clumps, about 26 m long and 20 m tall."""
    leafy(11, (0, 0, 10), (1.2, 1.0, 0.9), 1, 0x2c6a24, 0x76c049)
    leafy(9, (8, 2, 13), (1.0, 1.0, 0.85), 2, 0x2c6a24, 0x76c049)
    leafy(8, (-8, -1, 12), (1.0, 1.0, 0.85), 3, 0x2c6a24, 0x76c049)


def fountain():
    """Garden fountain: stone basin with a thick rim, water, pedestal, upper bowl, jet."""
    stone = 0xbdb6a8
    lathe([(0, 0), (30, 0), (31, 1), (31, 7.4), (30, 8.4), (27.6, 8.4), (27.2, 7.2), (27.2, 1.6), (0, 1.6)], 'matte', stone, steps=56)
    cyl(27.3, 0.6, (0, 0, 6.4), 'plastic', 0x5fc8e8, verts=56)
    lathe([(0, 6), (6, 6), (4.2, 9), (3.4, 20), (4.4, 24), (0, 24)], 'matte', stone, steps=32)
    lathe([(0, 24), (4, 24), (11.6, 28.6), (12, 30), (11, 30.4), (3, 27.4), (0, 27.4)], 'matte', stone, steps=40)
    cyl(10.8, 0.4, (0, 0, 29.6), 'plastic', 0x5fc8e8, verts=40)
    lathe([(0, 29), (1.4, 29), (0.9, 33), (0.3, 36.5), (0, 37)], 'glow', 0xc8f4ff, steps=20)
    for k in range(10):
        a = 2 * math.pi * k / 10
        torus(1.6, 0.25, (math.cos(a) * 22, math.sin(a) * 22, 7.05), 'glow', 0xe6fbff, maj=16, mn=4, scale=(1, 1, 0.3))


def coin():
    """Toy gold coin, radius 0.92: raised rim, recessed field and a domed star on both faces;
    axis along glTF +Z (it faces the car), centred on the origin."""
    lathe([(0, -0.09), (0.7, -0.09), (0.76, -0.14), (0.9, -0.14), (0.92, -0.1), (0.92, 0.1), (0.9, 0.14), (0.76, 0.14), (0.7, 0.09), (0, 0.09)],
          'metal', 0xffc93c, steps=40, smooth=0.6)
    for side in (-1, 1):
        pts = []
        for k in range(10):
            ang = math.pi / 2 + k * math.pi / 5
            r = 0.5 if k % 2 == 0 else 0.22
            pts.append((r * math.cos(ang), r * math.sin(ang)))
        base = side * 0.085
        verts = [(x, y, base) for x, y in pts] + [(x * 0.82, y * 0.82, base + side * 0.06) for x, y in pts] + [(0, 0, base + side * 0.1)]
        faces = []
        for k in range(10):
            j = (k + 1) % 10
            quad = (k, j, 10 + j, 10 + k)
            tri = (10 + k, 10 + j, 20)
            faces.append(quad if side > 0 else tuple(reversed(quad)))
            faces.append(tri if side > 0 else tuple(reversed(tri)))
        me = bpy.data.meshes.new('star')
        me.from_pydata(verts, [], faces)
        me.update()
        st = bpy.data.objects.new('star', me)
        bpy.context.scene.collection.objects.link(st)
        finish(st, 'metal', 0xffe27a, smooth=0)
    for o in bpy.context.scene.objects:
        o.rotation_euler = (math.pi / 2, 0, 0)
    bpy.ops.object.select_all(action='SELECT')
    bpy.ops.object.transform_apply(location=True, rotation=True, scale=True)


PROPS = {
    'brick': brick, 'letter_block': letter_block, 'rings': rings, 'top': top, 'duck': duck, 'mushroom': mushroom,
    'daisy': daisy, 'cone': cone, 'tire': tire, 'paint_can': paint_can, 'watering_can': watering_can, 'apple': apple, 'teddy': teddy, 'tree': tree, 'bush': bush, 'fountain': fountain, 'coin': coin,
}

for name, make in PROPS.items():
    if ONLY and name not in ONLY:
        continue
    reset()
    make()
    export(name)
