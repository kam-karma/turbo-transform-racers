"""Car kit core: scene reset, role materials, bmesh <-> object helpers, booleans, smoothing,
export. Everything here is car-agnostic. Units: metres, Blender Z up, nose towards -Y, car's
left side (the game's +X) at +X. See docs/cars/ARAC-KITI.md for the contract.
"""
import math
import sys

import bmesh
import bpy
import mathutils
from mathutils import Vector

# ---------------------------------------------------------------------------------------------
# scene


def args():
    return sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else []


def reset():
    bpy.ops.wm.read_factory_settings(use_empty=True)


# ---------------------------------------------------------------------------------------------
# materials: one per role; the game picks its shader by the material name (carLookMaterials.ts)

def srgb_to_linear(c):
    return c / 12.92 if c <= 0.04045 else ((c + 0.055) / 1.055) ** 2.4


def hex_rgb(h):
    h = h.lstrip('#')
    return tuple(srgb_to_linear(int(h[i:i + 2], 16) / 255) for i in (0, 2, 4))


# role -> (roughness, metallic, emission strength)
ROLE_PBR = {
    'paint': (0.32, 0.0, 0.0),
    'detail': (0.32, 0.0, 0.0),
    'glass': (0.05, 0.2, 0.0),
    'trim': (0.6, 0.0, 0.0),
    'chrome': (0.12, 1.0, 0.0),
    'tyre': (0.88, 0.0, 0.0),
    'rim': (0.3, 0.1, 0.0),
    'lamp_front': (0.08, 0.0, 1.2),
    'lamp_rear': (0.1, 0.0, 1.6),
}


def material(name, hex_color, extras=None):
    """Material named `name` ('paint', 'detail-pink', 'glass', …); the role is the part before
    '-'. Reused when it already exists."""
    m = bpy.data.materials.get(name)
    if m is not None:
        return m
    role = name.split('-')[0]
    rough, metal, emit = ROLE_PBR.get(role, (0.4, 0.0, 0.0))
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    p = m.node_tree.nodes['Principled BSDF']
    rgb = hex_rgb(hex_color)
    p.inputs['Base Color'].default_value = (*rgb, 1)
    p.inputs['Roughness'].default_value = rough
    p.inputs['Metallic'].default_value = metal
    if emit > 0:
        p.inputs['Emission Color'].default_value = (*rgb, 1)
        p.inputs['Emission Strength'].default_value = emit
    m.diffuse_color = (*rgb, 1)
    for k, v in (extras or {}).items():
        m[k] = v
    return m


# ---------------------------------------------------------------------------------------------
# mesh objects


def obj_from_bm(name, bm, mats=()):
    me = bpy.data.meshes.new(name)
    bm.to_mesh(me)
    bm.free()
    o = bpy.data.objects.new(name, me)
    bpy.context.scene.collection.objects.link(o)
    for m in mats:
        me.materials.append(m)
    return o


def bm_of(o):
    bm = bmesh.new()
    bm.from_mesh(o.data)
    return bm


def set_bm(o, bm):
    bm.to_mesh(o.data)
    bm.free()
    o.data.update()


def mat_index(o, m):
    """Index of material `m` on object `o` (appended when missing)."""
    for i, x in enumerate(o.data.materials):
        if x == m:
            return i
    o.data.materials.append(m)
    return len(o.data.materials) - 1


def set_material(o, m):
    o.data.materials.clear()
    o.data.materials.append(m)
    for p in o.data.polygons:
        p.material_index = 0


def apply_modifiers(o):
    """Bakes the modifier stack into the mesh (context free)."""
    dg = bpy.context.evaluated_depsgraph_get()
    ev = o.evaluated_get(dg)
    me = bpy.data.meshes.new_from_object(ev, preserve_all_data_layers=True, depsgraph=dg)
    old = o.data
    o.modifiers.clear()
    o.data = me
    bpy.data.meshes.remove(old)


def boolean(target, cutter, op='DIFFERENCE', keep=False):
    """Exact boolean; faces made from the cutter keep the cutter's materials (window glass,
    dark wheel wells, chrome lamp bowls…)."""
    for m in cutter.data.materials:
        mat_index(target, m)
    mod = target.modifiers.new('bool', 'BOOLEAN')
    mod.operation = op
    mod.solver = 'EXACT'
    mod.object = cutter
    mod.material_mode = 'TRANSFER'
    mod.use_hole_tolerant = False
    apply_modifiers(target)
    if not keep:
        bpy.data.objects.remove(cutter, do_unlink=True)


def join(objs, name):
    """Joins objects into the first one (context free via bmesh)."""
    objs = [o for o in objs if o is not None]
    if not objs:
        return None
    base = objs[0]
    bm = bmesh.new()
    mats = []
    for o in objs:
        tmp = bmesh.new()
        tmp.from_mesh(o.data)
        tmp.transform(o.matrix_world)
        remap = []
        for m in o.data.materials:
            if m not in mats:
                mats.append(m)
            remap.append(mats.index(m))
        for f in tmp.faces:
            f.material_index = remap[f.material_index] if remap else 0
        me = bpy.data.meshes.new('tmp')
        tmp.to_mesh(me)
        tmp.free()
        bm.from_mesh(me)
        bpy.data.meshes.remove(me)
    out = obj_from_bm(name, bm, mats)
    for o in objs:
        bpy.data.objects.remove(o, do_unlink=True)
    out.name = name
    out.data.name = name
    return out


def separate_by_material(o, groups):
    """Splits `o` into objects by material role: groups = {object name: [material names]}.
    Faces of other materials stay in `o`. Returns {name: object}."""
    out = {}
    for name, mat_names in groups.items():
        idx = {i for i, m in enumerate(o.data.materials) if m is not None and m.name in mat_names}
        if not idx:
            continue
        bm = bm_of(o)
        pick = [f for f in bm.faces if f.material_index in idx]
        if not pick:
            bm.free()
            continue
        new = bmesh.new()
        vmap = {}
        mats = [o.data.materials[i] for i in sorted(idx)]
        for f in pick:
            vs = []
            for v in f.verts:
                if v.index not in vmap:
                    vmap[v.index] = new.verts.new(v.co)
                vs.append(vmap[v.index])
            nf = new.faces.new(vs)
            nf.material_index = mats.index(o.data.materials[f.material_index])
            nf.smooth = f.smooth
        bmesh.ops.delete(bm, geom=pick, context='FACES_ONLY')
        loose = [v for v in bm.verts if not v.link_faces]
        bmesh.ops.delete(bm, geom=loose, context='VERTS')
        set_bm(o, bm)
        sep = obj_from_bm(name, new, mats)
        sep.matrix_world = o.matrix_world.copy()
        out[name] = sep
    return out


def smooth_by_angle(o, deg=40):
    """Smooth shading with sharp edges above `deg` (crisp boolean cuts, soft panels)."""
    me = o.data
    for p in me.polygons:
        p.use_smooth = True
    me.set_sharp_from_angle(angle=math.radians(deg))


def clean(o, dist=1e-5):
    bm = bm_of(o)
    bmesh.ops.remove_doubles(bm, verts=bm.verts, dist=dist)
    bmesh.ops.dissolve_degenerate(bm, edges=bm.edges, dist=dist)
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    set_bm(o, bm)


def tris(o):
    return sum(len(p.vertices) - 2 for p in o.data.polygons)


def bvh_of(objs):
    """BVH over world-space faces of objects (raycasts for lamps, windows, seams)."""
    bm = bmesh.new()
    for o in objs:
        t = bmesh.new()
        t.from_mesh(o.data)
        t.transform(o.matrix_world)
        me = bpy.data.meshes.new('tmp')
        t.to_mesh(me)
        t.free()
        bm.from_mesh(me)
        bpy.data.meshes.remove(me)
    tree = mathutils.bvhtree.BVHTree.FromBMesh(bm)
    bm.free()
    return tree


def cast(tree, origin, direction):
    """First hit (point, normal) along `direction` from `origin`, or (None, None)."""
    d = Vector(direction).normalized()
    hit, nrm, _i, _d = tree.ray_cast(Vector(origin), d)
    if hit is None:
        return None, None
    if nrm.dot(d) > 0:
        nrm = -nrm
    return hit, nrm


# ---------------------------------------------------------------------------------------------
# export


def normalise(objs, length):
    """Scales the car about the ground centre so its bounding length becomes `length`."""
    mn, mx = world_bbox(objs)
    k = length / (mx.y - mn.y)
    cy = (mn.y + mx.y) / 2
    for o in objs:
        o.location = Vector((o.location.x * k, (o.location.y - cy) * k, o.location.z * k))
        o.data.transform(mathutils.Matrix.Scale(k, 4))
        o.data.update()
    return k


def world_bbox(objs):
    mn = Vector((1e9, 1e9, 1e9))
    mx = Vector((-1e9, -1e9, -1e9))
    for o in objs:
        if o.type != 'MESH':
            continue
        for v in o.data.vertices:
            p = o.matrix_world @ v.co
            mn = Vector(map(min, mn, p))
            mx = Vector(map(max, mx, p))
    return mn, mx


def export_glb(path, draco=True):
    bpy.ops.export_scene.gltf(
        filepath=path, export_format='GLB', use_selection=False, export_apply=True, export_extras=True,
        export_yup=True, export_texcoords=True, export_normals=True,
        export_draco_mesh_compression_enable=draco, export_draco_mesh_compression_level=6,
        export_draco_position_quantization=14, export_draco_normal_quantization=10,
        export_draco_texcoord_quantization=12)
