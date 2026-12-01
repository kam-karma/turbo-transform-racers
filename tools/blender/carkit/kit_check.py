"""Check renders: orthographic side/front/back renders framed exactly like the reference
images (same pixel scale and centre), so tools/blender/carkit/overlay.py can lay them over the
sheets, plus a 3/4 beauty render."""
import math
import os

import bpy
from mathutils import Vector

VIEWS = {
    # name: (camera direction, ref view)
    'left': (Vector((-1, 0, 0)), 'side'),
    'front': (Vector((0, 1, 0)), 'front'),
    'back': (Vector((0, -1, 0)), 'back'),
}


def _camera(name):
    cam = bpy.data.objects.get(name)
    if cam is None:
        cam = bpy.data.objects.new(name, bpy.data.cameras.new(name))
        bpy.context.scene.collection.objects.link(cam)
    return cam


def _setup(engine, res, transparent):
    scn = bpy.context.scene
    scn.render.engine = engine
    scn.render.resolution_x = scn.render.resolution_y = res
    scn.render.film_transparent = transparent
    scn.render.image_settings.file_format = 'PNG'
    scn.render.image_settings.color_mode = 'RGBA'
    if engine == 'BLENDER_WORKBENCH':
        sh = scn.display.shading
        sh.light = 'STUDIO'
        sh.color_type = 'MATERIAL'
        sh.show_specular_highlight = True
        sh.show_cavity = False
    scn.view_settings.view_transform = 'Standard'


def ortho(ref, out_dir, prefix, img_px=1376, res=688):
    """Renders left/front/back at the reference framing (res = img_px / 2 by default)."""
    _setup('BLENDER_WORKBENCH', res, True)
    scn = bpy.context.scene
    cam = _camera('check_cam')
    cam.data.type = 'ORTHO'
    scn.camera = cam
    paths = {}
    for name, (d, view) in VIEWS.items():
        c = img_px / 2
        if view == 'side':
            centre = Vector((0, ref.Y(c), ref.Zs(c)))
            scale = img_px * ref.s
        else:
            v = ref.front if view == 'front' else ref.back
            centre = Vector((0, 0, ref.Zf(c, view)))
            centre.x = -ref.X(c, view) if view == 'back' else ref.X(c, view)
            scale = img_px * v['k'] * ref.s
        cam.data.ortho_scale = scale
        cam.data.clip_start = 0.01
        cam.data.clip_end = 100
        cam.location = centre - d * 20
        cam.rotation_euler = d.to_track_quat('-Z', 'Y').to_euler()
        p = os.path.join(out_dir, f'{prefix}-{name}.png')
        scn.render.filepath = p
        bpy.ops.render.render(write_still=True)
        paths[name] = p
    return paths


def beauty(out_path, res=900, az=35, el=18, dist=9.0, target=(0, 0, 0.55), engine='BLENDER_EEVEE_NEXT'):
    """A lit 3/4 render on a grey ground for a quick look."""
    scn = bpy.context.scene
    try:
        _setup(engine, res, False)
    except TypeError:
        _setup('BLENDER_WORKBENCH', res, False)
    scn.render.resolution_y = int(res * 0.62)
    if scn.world is None:
        scn.world = bpy.data.worlds.new('w')
    scn.world.color = (0.75, 0.78, 0.85)
    if not bpy.data.objects.get('sun'):
        sun = bpy.data.objects.new('sun', bpy.data.lights.new('sun', 'SUN'))
        sun.data.energy = 3.5
        sun.rotation_euler = (math.radians(40), math.radians(10), math.radians(150))
        scn.collection.objects.link(sun)
    cam = _camera('beauty_cam')
    cam.data.type = 'PERSP'
    cam.data.lens = 50
    scn.camera = cam
    a, e = math.radians(az), math.radians(el)
    t = Vector(target)
    cam.location = t + Vector((math.sin(a) * math.cos(e), -math.cos(a) * math.cos(e), math.sin(e))) * dist
    cam.rotation_euler = (t - cam.location).to_track_quat('-Z', 'Y').to_euler()
    scn.render.filepath = out_path
    bpy.ops.render.render(write_still=True)
