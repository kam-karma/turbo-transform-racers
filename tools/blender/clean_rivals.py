"""Clean the rival LOD cars (public/models/*_lod.glb): drop the broken LOD shards that hang below
the body (faces of body_details under the paint shell that are not tyres), weld duplicates and
give the GLB materials proper values (dark reflective glass, glowing lamps, rough details).
body_paint keeps its name: the game paints it in the racer's colour.

Usage: blender -b -P clean_rivals.py -- <in_dir> <out_dir> [names...]
"""
import bpy, bmesh, math, os, sys
sys.path.insert(0, os.path.dirname(__file__))
from common import args, reset, import_glb, world_bbox

# Shard cut per car: faces of body_details with a corner below `floor` (Blender z) and outside
# the wheel cylinders (y, z, r; mirrored on both flanks), or outside the paint shell's y/x extent,
# are removed. Measured from side renders.
RIVALS = {
    'r245_lod': {'floor': 0.42, 'y': (-2.44, 2.01), 'x': 0.93, 'wheels': [(-1.375, 0.625, 0.42), (1.025, 0.59, 0.41)]},
    'r40_lod': None,
    'rt40_lod': None,
}
MATS = {
    # name: (roughness, metallic, base tint multiplier or None, emission strength)
    'glass': (0.04, 0.3, (0.12, 0.14, 0.18), 0.0),
    'lamp_front': (0.1, 0.0, None, 1.5),
    'lamp_rear': (0.15, 0.0, None, 1.5),
    'details': (0.55, 0.0, None, 0.0),
}


def cut_shards(o, cfg):
    bm = bmesh.new()
    bm.from_mesh(o.data)
    bmesh.ops.remove_doubles(bm, verts=bm.verts, dist=0.00005)
    dead = []
    if cfg is not None:
        M = o.matrix_world
        def stray(p):
            if not cfg['y'][0] <= p.y <= cfg['y'][1] or abs(p.x) > cfg['x']:
                return True
            return p.z < cfg['floor'] and not any(math.hypot(p.y - wy, p.z - wz) <= r for wy, wz, r in cfg['wheels'])
        for f in bm.faces:
            if not any(stray(M @ v.co) for v in f.verts):
                continue
            dead.append(f)
    bmesh.ops.delete(bm, geom=dead, context='FACES')
    bmesh.ops.delete(bm, geom=[v for v in bm.verts if not v.link_faces], context='VERTS')
    bm.to_mesh(o.data)
    bm.free()
    return len(dead)


def tune(mat):
    key = mat.name.split('.')[0]
    if key not in MATS or not mat.use_nodes:
        return
    rough, metal, tint, emit = MATS[key]
    bsdf = next((n for n in mat.node_tree.nodes if n.type == 'BSDF_PRINCIPLED'), None)
    if bsdf is None:
        return
    bsdf.inputs['Roughness'].default_value = rough
    bsdf.inputs['Metallic'].default_value = metal
    if tint is not None and not bsdf.inputs['Base Color'].is_linked:
        bsdf.inputs['Base Color'].default_value = (*tint, 1)
    if emit > 0:
        if not bsdf.inputs['Emission Color'].is_linked:
            bsdf.inputs['Emission Color'].default_value = bsdf.inputs['Base Color'].default_value
        bsdf.inputs['Emission Strength'].default_value = emit


a = args()
src, out = a[0], a[1]
names = a[2:] or list(RIVALS)
os.makedirs(out, exist_ok=True)
for name in names:
    reset()
    _, meshes = import_glb(os.path.join(src, name + '.glb'))
    tris = sum(len(p.vertices) - 2 for o in meshes for p in o.data.polygons)
    cut = 0
    for o in meshes:
        cut += cut_shards(o, RIVALS[name] if o.name == 'body_details' else None)
    for m in bpy.data.materials:
        tune(m)
    after = sum(len(p.vertices) - 2 for o in meshes for p in o.data.polygons)
    mn, mx = world_bbox(meshes)
    path = os.path.join(out, name + '.glb')
    bpy.ops.export_scene.gltf(
        filepath=path, export_format='GLB', use_selection=False, export_apply=True,
        export_image_format='AUTO',
        export_draco_mesh_compression_enable=True, export_draco_mesh_compression_level=6,
        export_draco_position_quantization=14, export_draco_normal_quantization=10,
        export_draco_texcoord_quantization=12)
    print('RIVAL', name, 'shard faces cut', cut, 'tris', tris, '->', after, 'z', round(mn.z, 3), 'bytes', os.path.getsize(path))
