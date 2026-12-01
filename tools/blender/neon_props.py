"""Neon Şehir street furniture and building kit, modelled in Blender (4.2: Draco export).

One GLB, public/models/neon/props.glb, one joined mesh per prop. Every prop stands on its
origin (ground contact at y = 0) and faces glTF +Z (Blender -Y). The game merges each prop's
primitives into a single geometry and paints it by material name (src/kaos/world/kit.ts):
  dark   near-black painted metal        metal  brushed steel
  paint  body colour, tinted per instance (vending machines, sign frames)
  glow   neon strip, tinted per instance  lamp   warm white LED (not tinted)
  red    red beacon                       glass  dark glossy glass
  grill  dark mesh (fans, vents)          screen the billboard face (UVs kept, atlas cell)

Props (metres):
  lamp      highway lamp: base plate with bolts, tapered pole, neon collar, swept arm,
            LED head reaching 3.3 m over the road (towards +Z), 8.6 m tall
  ac        facade AC unit 1.0 x 0.72 x 0.42 with round fan grill, fins, bracket and pipe
  roofac    rooftop HVAC box 3.2 x 1.6 x 2.2, two big fans on top, vents, glow status strip
  tank      water tank on four legs with ring beams, conical lid and a ladder, 5.6 m
  mast      lattice antenna mast with dish and a red beacon, 14 m
  vend      vending machine 1.0 x 1.9 x 0.8, glowing front, drinks grid, coin panel
  balcony   residential balcony 3.0 x 1.1 slab, glass balustrade with a steel handrail
  board     roadside billboard frame 14 x 12 m screen: frame, back truss, two legs with
            footings, catwalk and four spot lamps; the screen face (material 'screen')
  sign      vertical blade sign 1.2 x 6 m on two brackets, neon outline (tinted)

Usage: blender -b -P neon_props.py -- <out_dir>
"""
import bpy, bmesh, math, os, sys
from mathutils import Vector, Matrix
sys.path.insert(0, os.path.dirname(__file__))
from common import args, reset

OUT = args()[0]
os.makedirs(OUT, exist_ok=True)


def material(name, color, rough=0.4, metal=0.0, emit=None, strength=0.0):
    m = bpy.data.materials.get(name) or bpy.data.materials.new(name)
    m.use_nodes = True
    p = m.node_tree.nodes['Principled BSDF']
    p.inputs['Base Color'].default_value = (*color, 1)
    p.inputs['Roughness'].default_value = rough
    p.inputs['Metallic'].default_value = metal
    if emit is not None:
        p.inputs['Emission Color'].default_value = (*emit, 1)
        p.inputs['Emission Strength'].default_value = strength
    return m


reset()
MAT = {
    'dark': material('dark', (0.03, 0.03, 0.05), 0.45, 0.6),
    'metal': material('metal', (0.42, 0.44, 0.5), 0.3, 1.0),
    'paint': material('paint', (0.8, 0.8, 0.85), 0.35, 0.2),
    'glow': material('glow', (1, 1, 1), 0.3, 0.0, (1, 1, 1), 4.0),
    'lamp': material('lamp', (1.0, 0.92, 0.8), 0.2, 0.0, (1.0, 0.92, 0.8), 6.0),
    'red': material('red', (1.0, 0.1, 0.08), 0.3, 0.0, (1.0, 0.1, 0.08), 5.0),
    'glass': material('glass', (0.04, 0.06, 0.1), 0.05, 0.3),
    'grill': material('grill', (0.015, 0.015, 0.02), 0.7, 0.3),
    'screen': material('screen', (0.1, 0.1, 0.1), 0.3, 0.0),
}
SLOT = list(MAT)


def obj_from_bm(bm, name):
    me = bpy.data.meshes.new(name)
    bm.normal_update()
    bm.to_mesh(me)
    bm.free()
    o = bpy.data.objects.new(name, me)
    bpy.context.scene.collection.objects.link(o)
    for k in SLOT:
        me.materials.append(MAT[k])
    return o


def tag(o, mat):
    """Puts every face of o on material slot `mat` (all objects carry every slot)."""
    me = o.data
    if len(me.materials) == 0:
        for k in SLOT:
            me.materials.append(MAT[k])
    i = SLOT.index(mat)
    for f in me.polygons:
        f.material_index = i
    return o


def finish(o, bevel=0.0, segs=1, smooth_deg=None):
    if bevel > 0:
        b = o.modifiers.new('bevel', 'BEVEL'); b.width = bevel; b.segments = segs; b.limit_method = 'ANGLE'
    if smooth_deg is not None:
        for f in o.data.polygons:
            f.use_smooth = True
        o.data.set_sharp_from_angle(angle=math.radians(smooth_deg))
    return o


def box(mat, size, loc, rot=(0, 0, 0), bevel=0.0):
    bpy.ops.mesh.primitive_cube_add(size=1, location=loc, rotation=rot)
    o = bpy.context.active_object
    o.scale = size
    bpy.ops.object.transform_apply(location=False, rotation=False, scale=True)
    return finish(tag(o, mat), bevel)


def cyl(mat, r, depth, loc, rot=(0, 0, 0), verts=16, r2=None, bevel=0.0):
    bpy.ops.mesh.primitive_cone_add(vertices=verts, radius1=r, radius2=r if r2 is None else r2, depth=depth, location=loc, rotation=rot)
    o = bpy.context.active_object
    return finish(tag(o, mat), bevel, smooth_deg=40)


def torus(mat, R, r, loc, rot=(0, 0, 0), seg=24, mseg=6):
    bpy.ops.mesh.primitive_torus_add(major_radius=R, minor_radius=r, major_segments=seg, minor_segments=mseg, location=loc, rotation=rot)
    return finish(tag(bpy.context.active_object, mat), smooth_deg=60)


def tube(mat, pts, r, verts=8):
    """A round tube along a polyline of points (Blender coords)."""
    bm = bmesh.new()
    rings = []
    P = [Vector(p) for p in pts]
    for i, p in enumerate(P):
        t = (P[min(i + 1, len(P) - 1)] - P[max(i - 1, 0)]).normalized()
        a = Vector((0, 0, 1)) if abs(t.z) < 0.9 else Vector((1, 0, 0))
        u = t.cross(a).normalized()
        v = t.cross(u).normalized()
        rings.append([bm.verts.new(p + (u * math.cos(2 * math.pi * k / verts) + v * math.sin(2 * math.pi * k / verts)) * r) for k in range(verts)])
    for i in range(len(rings) - 1):
        for k in range(verts):
            bm.faces.new((rings[i][k], rings[i][(k + 1) % verts], rings[i + 1][(k + 1) % verts], rings[i + 1][k]))
    bm.faces.new(list(reversed(rings[0])))
    bm.faces.new(rings[-1])
    o = obj_from_bm(bm, 'tube')
    return finish(tag(o, mat), smooth_deg=50)


def join(name, parts):
    # bake every part into world space first, so the joined prop keeps its origin at (0, 0, 0)
    for p in parts:
        bpy.ops.object.select_all(action='DESELECT')
        p.select_set(True)
        bpy.context.view_layer.objects.active = p
        for m in list(p.modifiers):
            bpy.ops.object.modifier_apply(modifier=m.name)
        bpy.ops.object.transform_apply(location=True, rotation=True, scale=True)
    bpy.ops.object.select_all(action='DESELECT')
    for p in parts:
        p.select_set(True)
    bpy.context.view_layer.objects.active = parts[0]
    bpy.ops.object.join()
    o = bpy.context.active_object
    o.name = name
    o.data.name = name
    return o


def lamp():
    p = []
    p.append(box('dark', (0.7, 0.7, 0.06), (0, 0, 0.03), bevel=0.02))
    for x in (-0.25, 0.25):
        for y in (-0.25, 0.25):
            p.append(cyl('metal', 0.035, 0.08, (x, y, 0.08), verts=8))
    p.append(cyl('dark', 0.2, 0.9, (0, 0, 0.5), verts=8, r2=0.17, bevel=0.01))
    p.append(cyl('dark', 0.13, 7.6, (0, 0, 4.7), verts=10, r2=0.085))
    p.append(cyl('glow', 0.16, 0.12, (0, 0, 1.15), verts=10))
    p.append(cyl('glow', 0.105, 0.08, (0, 0, 6.2), verts=10))
    # arm: rises then sweeps out over the road (Blender -Y = glTF +Z)
    arm = [(0, 0, 8.2)]
    for i in range(1, 9):
        t = i / 8
        arm.append((0, -3.2 * t, 8.2 + 0.55 * math.sin(math.pi * t * 0.9)))
    p.append(tube('dark', [(0, 0, 7.6)] + arm, 0.075, 7))
    p.append(tube('metal', [(0, 0, 7.2), (0, -0.9, 8.15)], 0.035, 6))
    # LED head: a slim tilted housing with a glowing lens underneath and a neon rim
    head = box('dark', (0.42, 1.2, 0.16), (0, -3.35, 8.3), rot=(math.radians(-6), 0, 0), bevel=0.05)
    p.append(head)
    p.append(box('lamp', (0.32, 1.0, 0.03), (0, -3.36, 8.21), rot=(math.radians(-6), 0, 0)))
    p.append(box('glow', (0.44, 0.04, 0.05), (0, -3.95, 8.36), rot=(math.radians(-6), 0, 0)))
    return join('lamp', p)


def ac():
    # kept light: hundreds hang on the facades
    p = []
    p.append(box('paint', (1.0, 0.42, 0.72), (0, 0, 0.36), bevel=0.03))
    p.append(cyl('grill', 0.27, 0.03, (0.18, -0.215, 0.36), rot=(math.radians(90), 0, 0), verts=12))
    p.append(torus('metal', 0.27, 0.02, (0.18, -0.225, 0.36), rot=(math.radians(90), 0, 0), seg=12, mseg=3))
    p.append(box('metal', (0.56, 0.012, 0.03), (0.18, -0.235, 0.36)))
    p.append(box('grill', (0.3, 0.02, 0.5), (-0.3, -0.215, 0.36)))
    p.append(box('metal', (1.05, 0.5, 0.04), (0, 0.04, 0.0)))
    p.append(tube('metal', [(-0.4, 0.1, 0.0), (-0.4, 0.1, -0.3)], 0.025, 4))
    return join('ac', p)


def roofac():
    p = []
    p.append(box('paint', (3.2, 2.2, 1.6), (0, 0, 0.9), bevel=0.05))
    p.append(box('dark', (3.4, 2.4, 0.1), (0, 0, 0.05)))
    for x in (-0.8, 0.8):
        p.append(cyl('dark', 0.62, 0.3, (x, 0, 1.85), verts=14))
        p.append(cyl('grill', 0.56, 0.02, (x, 0, 2.01), verts=14))
        p.append(torus('metal', 0.56, 0.03, (x, 0, 2.0), seg=14, mseg=3))
        for a in range(4):
            p.append(box('metal', (1.1, 0.04, 0.02), (x, 0, 2.03), rot=(0, 0, math.radians(45 * a))))
    for k in range(5):
        p.append(box('grill', (2.6, 0.02, 0.06), (0, -1.11, 0.4 + k * 0.2)))
    p.append(box('glow', (0.6, 0.02, 0.06), (1.1, -1.11, 1.5)))
    return join('roofac', p)


def tank():
    p = []
    for x in (-1.1, 1.1):
        for y in (-1.1, 1.1):
            p.append(box('dark', (0.14, 0.14, 2.4), (x, y, 1.2)))
            p.append(box('metal', (0.3, 0.3, 0.05), (x, y, 0.025)))
    for z in (0.8, 2.2):
        for (sx, sy, x, y) in ((2.36, 0.1, 0, -1.1), (2.36, 0.1, 0, 1.1), (0.1, 2.36, -1.1, 0), (0.1, 2.36, 1.1, 0)):
            p.append(box('dark', (sx, sy, 0.1), (x, y, z)))
    p.append(cyl('paint', 1.5, 2.4, (0, 0, 3.6), verts=18, bevel=0.0))
    for z in (2.7, 3.6, 4.5):
        p.append(torus('metal', 1.52, 0.04, (0, 0, z), seg=18, mseg=3))
    p.append(cyl('dark', 1.58, 0.8, (0, 0, 5.2), verts=18, r2=0.15))
    p.append(cyl('metal', 0.2, 0.2, (0, 0, 5.6), verts=12))
    for z in range(6):
        p.append(box('metal', (0.5, 0.04, 0.04), (0, -1.58, 0.4 + z * 0.8)))
    for x in (-0.25, 0.25):
        p.append(box('metal', (0.05, 0.05, 4.8), (x, -1.58, 2.6)))
    return join('tank', p)


def mast():
    p = []
    h = 13.0
    w0, w1 = 0.9, 0.25
    corners = [(-1, -1), (1, -1), (1, 1), (-1, 1)]
    for (cx, cy) in corners:
        p.append(tube('dark', [(cx * w0, cy * w0, 0), (cx * w1, cy * w1, h)], 0.06, 4))
    n = 7
    for i in range(n):
        z0, z1 = h * i / n, h * (i + 1) / n
        a0 = w0 + (w1 - w0) * i / n
        a1 = w0 + (w1 - w0) * (i + 1) / n
        for k in range(4):
            c0, c1 = corners[k], corners[(k + 1) % 4]
            p.append(tube('metal', [(c0[0] * a0, c0[1] * a0, z0), (c1[0] * a1, c1[1] * a1, z1)], 0.03, 3))
    p.append(cyl('dark', 0.06, 2.0, (0, 0, h + 1.0), verts=8))
    p.append(cyl('red', 0.14, 0.22, (0, 0, h + 2.1), verts=12))
    p.append(cyl('red', 0.11, 0.18, (0, 0, h * 0.55), verts=12))
    # dish on a bracket, facing +Z (glTF)
    bpy.ops.mesh.primitive_uv_sphere_add(segments=12, ring_count=6, radius=0.9, location=(0, -0.9, h * 0.7))
    d = bpy.context.active_object
    bm = bmesh.new(); bm.from_mesh(d.data)
    bmesh.ops.delete(bm, geom=[v for v in bm.verts if v.co.y < -0.35], context='VERTS')
    bm.to_mesh(d.data); bm.free()
    d.scale = (1, 0.5, 1)
    d.rotation_euler = (math.radians(15), 0, 0)
    bpy.ops.object.transform_apply(location=False, rotation=True, scale=True)
    tag(d, 'paint')
    s = d.modifiers.new('solid', 'SOLIDIFY'); s.thickness = 0.04
    finish(d, smooth_deg=60)
    p.append(d)
    p.append(tube('metal', [(0, -0.3, h * 0.7), (0, -0.95, h * 0.7 + 0.05)], 0.04, 6))
    return join('mast', p)


def vend():
    p = []
    p.append(box('paint', (1.0, 0.8, 1.9), (0, 0, 0.95), bevel=0.03))
    p.append(box('glass', (0.66, 0.02, 1.25), (-0.1, -0.405, 1.15)))
    for r in range(5):
        for c in range(4):
            p.append(box('glow', (0.11, 0.02, 0.18), (-0.33 + c * 0.155, -0.41, 0.7 + r * 0.23)))
    p.append(box('dark', (0.22, 0.03, 0.9), (0.36, -0.41, 1.2), bevel=0.01))
    p.append(box('lamp', (0.12, 0.035, 0.08), (0.36, -0.42, 1.45)))
    p.append(box('dark', (0.6, 0.06, 0.22), (-0.1, -0.41, 0.25), bevel=0.02))
    p.append(box('glow', (1.02, 0.03, 0.06), (0, -0.41, 1.86)))
    p.append(box('dark', (1.04, 0.84, 0.06), (0, 0, 0.03)))
    return join('vend', p)


def balcony():
    p = []
    p.append(box('dark', (3.0, 1.1, 0.18), (0, -0.55, 0.0)))
    p.append(box('glass', (2.9, 0.03, 0.95), (0, -1.07, 0.56)))
    p.append(box('metal', (3.0, 0.07, 0.06), (0, -1.07, 1.06)))
    for x in (-1.47, 1.47):
        p.append(box('glass', (0.03, 1.05, 0.95), (x, -0.55, 0.56)))
        p.append(box('metal', (0.06, 1.1, 0.06), (x, -0.55, 1.06)))
    p.append(box('glow', (2.9, 0.03, 0.03), (0, -1.1, 0.07)))
    return join('balcony', p)


def board():
    p = []
    W, H, base = 14.0, 12.0, 0.0
    # screen face: a quad with UVs, slightly in front of the frame (glTF +Z)
    bm = bmesh.new()
    uv = bm.loops.layers.uv.new('UVMap')
    vs = [bm.verts.new(v) for v in ((-W / 2, -0.32, base), (W / 2, -0.32, base), (W / 2, -0.32, base + H), (-W / 2, -0.32, base + H))]
    f = bm.faces.new(vs)
    for loop, t in zip(f.loops, ((0, 0), (1, 0), (1, 1), (0, 1))):
        loop[uv].uv = t
    so = obj_from_bm(bm, 'screen')
    tag(so, 'screen')
    p.append(so)
    t = 0.35
    p.append(box('dark', (W + 2 * t, 0.6, t), (0, 0, base - t / 2), bevel=0.04))
    p.append(box('dark', (W + 2 * t, 0.6, t), (0, 0, base + H + t / 2), bevel=0.04))
    for x in (-W / 2 - t / 2, W / 2 + t / 2):
        p.append(box('dark', (t, 0.6, H + 2 * t), (x, 0, base + H / 2), bevel=0.04))
    p.append(box('glow', (W + 0.2, 0.04, 0.08), (0, -0.31, base - 0.05)))
    p.append(box('glow', (W + 0.2, 0.04, 0.08), (0, -0.31, base + H + 0.05)))
    for x in (-W / 2 - 0.05, W / 2 + 0.05):
        p.append(box('glow', (0.08, 0.04, H + 0.2), (x, -0.31, base + H / 2)))
    p.append(box('dark', (W, 0.1, H), (0, 0.28, base + H / 2)))
    # back truss
    for x in [-W / 2 + k * W / 3 for k in range(4)]:
        p.append(box('metal', (0.12, 0.12, H), (x, 0.6, base + H / 2)))
    for z in (base + 1.0, base + H / 2, base + H - 1.0):
        p.append(box('metal', (W, 0.12, 0.12), (0, 0.6, z)))
    for k in range(3):
        x0 = -W / 2 + k * W / 3
        p.append(tube('metal', [(x0, 0.6, base + 1.0), (x0 + W / 3, 0.6, base + H - 1.0)], 0.05, 3))
    # catwalk and spot lamps on arms
    p.append(box('grill', (W, 0.9, 0.06), (0, -0.85, base - 0.45)))
    p.append(box('metal', (W, 0.04, 0.04), (0, -1.28, base + 0.4)))
    for x in (-W / 2 + 2, -W / 6, W / 6, W / 2 - 2):
        p.append(tube('dark', [(x, -0.3, base - 0.3), (x, -1.6, base - 0.2)], 0.05, 4))
        p.append(cyl('dark', 0.16, 0.36, (x, -1.65, base - 0.15), rot=(math.radians(-60), 0, 0), verts=8))
        p.append(cyl('lamp', 0.12, 0.02, (x, -1.82, base - 0.05), rot=(math.radians(-60), 0, 0), verts=8))
    return join('board', p)


def sign():
    p = []
    w, h = 1.2, 6.0
    p.append(box('paint', (0.3, w, h), (0, 0, h / 2), bevel=0.04))
    for side in (-1, 1):
        p.append(box('glow', (0.06, w + 0.06, 0.06), (side * 0.17, 0, 0.0)))
        p.append(box('glow', (0.06, w + 0.06, 0.06), (side * 0.17, 0, h)))
        p.append(box('glow', (0.06, 0.06, h), (side * 0.17, w / 2, h / 2)))
        p.append(box('glow', (0.06, 0.06, h), (side * 0.17, -w / 2, h / 2)))
        for k in range(5):
            p.append(box('glow', (0.05, 0.6, 0.6), (side * 0.16, 0, 0.8 + k * 1.1)))
    for z in (0.8, h - 0.8):
        p.append(box('metal', (0.12, 0.12, 0.12), (0, w / 2 + 0.25, z)))
        p.append(box('metal', (0.08, 0.5, 0.08), (0, w / 2 + 0.25, z)))
    return join('sign', p)


for build in (lamp, ac, roofac, tank, mast, vend, balcony, board, sign):
    o = build()
    o.location = (0, 0, 0)

for o in bpy.context.scene.objects:
    o.select_set(o.type == 'MESH')
path = os.path.join(OUT, 'props.glb')
bpy.ops.export_scene.gltf(filepath=path, export_format='GLB', export_apply=True, export_yup=True, export_materials='EXPORT',
                          export_draco_mesh_compression_enable=True, export_draco_mesh_compression_level=7)
print('exported', path)
