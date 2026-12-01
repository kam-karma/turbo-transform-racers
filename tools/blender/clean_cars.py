"""Clean the Tripo car GLBs for the game and split them into material regions.

Per car: weld UV-seam duplicates (merge by distance), drop loose/degenerate bits, then classify
every face into a role by where it is (wheel cylinders from car-fit.json, height, facing) and the
colour of its texels: paint, glass, trim, chrome, tyre, rim, lamp_front, lamp_rear. Each role gets
its own glTF material (the body texture shared, no roughness/normal maps), the paint material
carries the measured body colour as an extra ("kupaBody"), and the shading is rebuilt with
smooth-by-angle + face-area weighted normals. Exports Draco GLBs (Blender 4.2: 4.3 lacks Draco).

Usage:
  blender -b -P clean_cars.py -- <src_dir> <out_dir> <car-fit.json> [check_dir|-] [names...]
  names default to every car; check_dir gets <name>-check-{front,rear}.png role renders.
"""
import bpy, bmesh, colorsys, json, math, os, sys
import numpy as np
sys.path.insert(0, os.path.dirname(__file__))
from common import args, reset, import_glb, world_bbox
import car_mesh

NAMES = ['hero', 'car-buzul', 'car-cakal', 'car-firtina', 'car-kumbocegi', 'car-magma', 'car-nane',
         'car-pitircik', 'car-roket', 'car-simsek', 'car-tosbik']
# role -> (roughness, metallic, emission strength)
PBR = {
    'paint': (0.32, 0.0, 0.0), 'glass': (0.06, 0.0, 0.0), 'trim': (0.6, 0.0, 0.0), 'chrome': (0.22, 1.0, 0.0),
    'tyre': (0.88, 0.0, 0.0), 'rim': (0.3, 0.6, 0.0), 'lamp_front': (0.2, 0.0, 1.0), 'lamp_rear': (0.25, 0.0, 1.0),
    'detail': (0.3, 0.0, 0.0),
}
CHECK = {
    'paint': (1, .78, .1, 1), 'glass': (.1, .55, 1, 1), 'trim': (.22, .22, .25, 1), 'chrome': (.8, .8, .9, 1),
    'tyre': (.03, .03, .03, 1), 'rim': (1, 0, 1, 1), 'lamp_front': (1, 1, .55, 1), 'lamp_rear': (1, 0, 0, 1),
    'detail': (0, 1, .4, 1),
}
DEFAULT = {
    'dark_v': 0.24,         # darker texels are glass (high) or trim (low)
    'glass_min_h': 0.45,    # glass only above this fraction of the car height
    'glass_hue': None,      # (lo, hi, max_s, min_v): light tinted glass (bubble windows)
    'glass_tone': None,     # (max hue diff, min_s, v_lo, v_hi): glass in a darker body tone
    'white_body': False,    # the body paint is white/grey (no hue to key on)
    'chrome_v': (0.5, 0.8), # grey texels in this value band are chrome (darker greys: trim)
    'lamps': True,
    'wheel_cover': 1.08,    # a part is a wheel when its verts sit inside r * this
    'grow_v': 0.75,         # glass grows over faces darker than this (window reflections)
    'glass_parts': False,   # also turn mostly-dark high parts into glass (separate window panes)
    'glass': True,          # open cars (jeep, buggy) have no glass
    'unglass': [],          # (x0, x1, h0, h1, l0, l1) boxes where glass becomes dark trim
    'detail_white': False,  # white texels are painted details (engine, grille), not body paint
    'force': [],            # (role, x0, x1, h0, h1, l0, l1) boxes in bbox fractions (l: 0 = nose)
}
CARS = {
    'hero': {'id': 'kivilcim'},
    'car-buzul': {'id': 'buzul', 'glass_tone': (18, 0.55, 0.45, 0.8), 'glass_min_h': 0.5, 'hue': 201},
    'car-cakal': {'id': 'cakal', 'glass': False, 'force': [('tyre', 0, 1, 0.3, 1.0, 0.9, 1.0)]},
    'car-firtina': {'id': 'firtina', 'glass_min_h': 0.6},
    'car-kumbocegi': {'id': 'kumbocegi', 'glass': False},
    'car-magma': {'id': 'magma', 'glass_min_h': 0.62, 'unglass': [(0, 1, 0, 0.8, 0.72, 1)], 'detail_white': True},
    'car-nane': {'id': 'nane', 'dark_v': 0.34, 'glass_min_h': 0.4, 'grow_v': 0.85, 'glass_hue': (185, 250, 0.45, 0.25)},
    'car-pitircik': {'id': 'pitircik', 'glass_hue': (180, 240, 0.35, 0.35)},
    'car-roket': {'id': 'roket', 'dark_v': 0.42, 'glass_min_h': 0.62},
    'car-simsek': {'id': 'simsek', 'white_body': True, 'chrome_v': (0.3, 0.62),
                   'force': [('detail', 0.36, 0.64, 0.5, 1.0, 0.36, 0.62)]},
    'car-tosbik': {'id': 'tosbik', 'dark_v': 0.36, 'glass_min_h': 0.55, 'glass_hue': (180, 250, 0.4, 0.3)},
}


def hsv(rgb):
    h, s, v = colorsys.rgb_to_hsv(*rgb)
    return h * 360.0, s, v


def hue_dist(a, b):
    d = abs(a - b) % 360.0
    return min(d, 360.0 - d)


class Sampler:
    def __init__(self, img):
        w, h = img.size
        self.w, self.h = w, h
        self.px = np.array(img.pixels[:], dtype=np.float32).reshape(h, w, 4)

    def at(self, uv):
        x = min(self.w - 1, max(0, int((uv[0] % 1.0) * self.w)))
        y = min(self.h - 1, max(0, int((uv[1] % 1.0) * self.h)))
        return self.px[y, x, :3]

    def face(self, f, uv_layer):
        uvs = [l[uv_layer].uv for l in f.loops]
        cu = sum(u[0] for u in uvs) / len(uvs)
        cv = sum(u[1] for u in uvs) / len(uvs)
        pts = [(cu, cv)] + [(u[0] * 0.65 + cu * 0.35, u[1] * 0.65 + cv * 0.35) for u in uvs]
        return tuple(float(c) for c in np.mean([self.at(p) for p in pts], axis=0))

    def darkest(self, f, uv_layer):
        """Lowest value among the face's corner and centre samples (catches painted outlines)."""
        uvs = [l[uv_layer].uv for l in f.loops]
        cu = sum(u[0] for u in uvs) / len(uvs)
        cv = sum(u[1] for u in uvs) / len(uvs)
        pts = [(cu, cv)] + [(u[0] * 0.8 + cu * 0.2, u[1] * 0.8 + cv * 0.2) for u in uvs]
        return float(min(max(self.at(p)) for p in pts))


def components(bm):
    seen, comps = set(), []
    for f in bm.faces:
        if f.index in seen:
            continue
        stack, comp = [f], []
        seen.add(f.index)
        while stack:
            u = stack.pop()
            comp.append(u)
            for e in u.edges:
                for g in e.link_faces:
                    if g.index not in seen:
                        seen.add(g.index)
                        stack.append(g)
        comps.append(comp)
    return comps


def wheel_cylinders(fit, mn, mx):
    """car-fit wheels (game space fractions) -> Blender (side, y, z, r) cylinders."""
    W, H, L = mx.x - mn.x, mx.z - mn.z, mx.y - mn.y
    out = []
    for w in fit.get('wheels', []) if fit else []:
        if w is None:
            continue
        out.append((1 if w['x'] > 0 else -1, mx.y - w['z'] * L, mn.z + w['y'] * H, w['r'] * L))
    return out


def body_colour(samples, cfg, hue_hint):
    """Area-weighted dominant paint colour of the candidate faces."""
    if cfg['white_body']:
        pick = [(c, a) for c, a, (h, s, v) in samples if s < 0.15 and v > 0.72]
    else:
        bins = np.zeros(36)
        for c, a, (h, s, v) in samples:
            if s > 0.3 and v > 0.3:
                bins[int(h // 10) % 36] += a
        smooth = bins + 0.5 * (np.roll(bins, 1) + np.roll(bins, -1))
        peak = (int(np.argmax(smooth)) + 0.5) * 10
        if hue_dist(peak, hue_hint) > 40:
            print('  ! dominant hue', peak, 'differs from catalog hue', hue_hint)
        pick = [(c, a) for c, a, (h, s, v) in samples if s > 0.3 and v > 0.3 and hue_dist(h, peak) < 16]
    if not pick:
        return (0.8, 0.8, 0.8)
    cols = np.array([c for c, _ in pick])
    return tuple(float(x) for x in np.median(cols, axis=0))


def find_wheels(o, comps, mn, mx, fit_wheels):
    """Ground-touching, round-in-side-view parts on either flank are wheels: (side, y, z, r, x_in, x_out).
    Quadrants without such a part fall back to the car-fit cylinder."""
    W, H = mx.x - mn.x, mx.z - mn.z
    cx = (mn.x + mx.x) / 2
    M = o.matrix_world
    found = []
    for comp in comps:
        vs = [M @ v.co for f in comp for v in f.verts]
        x0, x1 = min(p.x for p in vs), max(p.x for p in vs)
        y0, y1 = min(p.y for p in vs), max(p.y for p in vs)
        z0, z1 = min(p.z for p in vs), max(p.z for p in vs)
        dy, dz = y1 - y0, z1 - z0
        side = 1 if (x0 + x1) / 2 > cx else -1
        if z0 > mn.z + 0.05 * H or abs((x0 + x1) / 2 - cx) < 0.18 * W or dz > 0.8 * H or dz < 0.12 * H:
            continue
        if not 0.72 < dy / dz < 1.38:
            continue
        x_in = min(abs(x0 - cx), abs(x1 - cx))
        x_out = max(abs(x0 - cx), abs(x1 - cx))
        found.append((side, (y0 + y1) / 2, (z0 + z1) / 2, max(dy, dz) / 2, x_in, x_out))
    for side, wy, wz, r in fit_wheels:
        if not any(f[0] == side and math.hypot(f[1] - wy, f[2] - wz) < r for f in found):
            found.append((side, wy, wz, r, 0.2 * W, 0.5 * W))
    return found


def forced(cfg, c, mn, mx):
    W, H, L = mx.x - mn.x, mx.z - mn.z, mx.y - mn.y
    fx, fh, fl = (c.x - mn.x) / W, (c.z - mn.z) / H, (c.y - mn.y) / L
    for role, x0, x1, h0, h1, l0, l1 in cfg['force']:
        if x0 <= fx <= x1 and h0 <= fh <= h1 and l0 <= fl <= l1:
            return role
    return None


def classify(o, bm, sampler, cfg, mn, mx, fit_wheels, hue_hint, uv):
    W, H, L = mx.x - mn.x, mx.z - mn.z, mx.y - mn.y
    cx = (mn.x + mx.x) / 2
    M = o.matrix_world
    comps = components(bm)
    wheels = find_wheels(o, comps, mn, mx, fit_wheels) if fit_wheels else []
    print('  wheels', [(s, round(y, 3), round(z, 3), round(r, 3)) for s, y, z, r, *_ in wheels])
    wheel_of = {}
    for comp in comps:
        vs = [M @ v.co for f in comp for v in f.verts]
        for wi, (side, wy, wz, r, x_in, _) in enumerate(wheels):
            inside = sum(1 for p in vs if (p.x - cx) * side > x_in - 0.04 * W and math.hypot(p.y - wy, p.z - wz) <= r * cfg['wheel_cover'])
            if inside >= 0.97 * len(vs):
                for f in comp:
                    wheel_of[f.index] = wi
                break
    roles, samples, info, dark = {}, [], {}, {}
    for f in bm.faces:
        rgb = sampler.face(f, uv)
        h, s, v = hsv(rgb)
        c = M @ f.calc_center_median()
        n = (M.to_3x3() @ f.normal).normalized()
        hf = (c.z - mn.z) / H
        lf = (c.y - mn.y) / L  # 0 = nose (Blender -Y), 1 = tail
        info[f.index] = (h, s, v, hf)
        dark[f.index] = sampler.darkest(f, uv)
        force = forced(cfg, c, mn, mx)
        if force is not None and force != 'detail':
            roles[f.index] = 'rim' if force == 'tyre' and v >= 0.5 else force
            continue
        if f.index in wheel_of:
            _, wy, wz, r, *_ = wheels[wheel_of[f.index]]
            outer = math.hypot(c.y - wy, c.z - wz) >= 0.7 * r
            roles[f.index] = 'tyre' if outer and v < 0.6 and not (s > 0.5 and v > 0.45) else 'rim'
            continue
        # tyre faces welded into a bigger part: dark, deep inside a wheel cylinder, outboard
        in_wheel = any((c.x - cx) * side > x_in and math.hypot(c.y - wy, c.z - wz) < r * 0.95 for side, wy, wz, r, x_in, _ in wheels)
        if in_wheel and v < 0.35:
            roles[f.index] = 'tyre'
            continue
        role = 'paint'
        gh = cfg['glass_hue']
        gd = cfg['glass_tone']
        if v < cfg['dark_v'] and s < 0.65:
            role = 'glass' if cfg['glass'] and hf >= cfg['glass_min_h'] and n.z > -0.25 else 'trim'
        elif gh is not None and gh[0] <= h <= gh[1] and s <= gh[2] and v >= gh[3] and hf >= cfg['glass_min_h']:
            role = 'glass'
        elif gd is not None and hue_dist(h, hue_hint) < gd[0] and s >= gd[1] and gd[2] <= v <= gd[3] and hf >= cfg['glass_min_h']:
            role = 'glass'
        elif s < 0.12 and not cfg['white_body'] and cfg['chrome_v'][0] <= v < cfg['chrome_v'][1]:
            role = 'chrome'
        elif s < 0.12 and v < cfg['chrome_v'][0]:
            role = 'trim'
        elif cfg['white_body'] and s < 0.12 and cfg['chrome_v'][0] <= v < cfg['chrome_v'][1]:
            role = 'chrome'
        if force == 'detail' and role == 'paint':
            role = 'detail'
        if cfg['detail_white'] and role == 'paint' and s < 0.15 and v > 0.62:
            role = 'detail'
        if cfg['lamps'] and role in ('paint', 'chrome'):
            if lf < 0.16 and -n.y > 0.45 and v > 0.8 and s < 0.4 and abs(c.x - cx) > 0.14 * W:
                role = 'lamp_front'
            elif lf > 0.84 and n.y > 0.35 and hue_dist(h, 0) < 22 and s > 0.55 and v > 0.45 and hue_dist(hue_hint, 0) > 35:
                role = 'lamp_rear'
        roles[f.index] = role
        if role == 'paint':
            samples.append((rgb, f.calc_area(), (h, s, v)))
    if cfg['glass'] and samples:
        body = hsv(body_colour(samples, cfg, hue_hint))
        if cfg['glass_parts']:
            glass_parts(comps, roles, info, body, cfg)
        grow_glass(bm, roles, info, body, cfg)
    for f in bm.faces:
        if roles[f.index] == 'glass' and forced({'force': [('x',) + b for b in cfg['unglass']]}, M @ f.calc_center_median(), mn, mx):
            roles[f.index] = 'trim'
    despeckle(bm, roles)
    if samples:
        grow_lamps(bm, roles, info, dark, hsv(body_colour(samples, cfg, hue_hint)), cfg)
    return roles, samples, wheels


def grow_lamps(bm, roles, info, dark, body, cfg, rings=3):
    """Lamps take in the dark rim painted around them, including faces that only partly hold it
    (the lamp shader turns dark texels into a chrome bezel and body-coloured ones into paint), so
    no black cartoon outline stays on the paint."""
    for _ in range(rings):
        add = {}
        for f in bm.faces:
            r = roles[f.index]
            if r not in ('lamp_front', 'lamp_rear'):
                continue
            for e in f.edges:
                for g in e.link_faces:
                    h, s, v, _ = info[g.index]
                    outline = dark[g.index] < 0.4 or ((v < 0.55 or s < 0.18) and not body_like(h, s, v, body, cfg['white_body']))
                    if roles[g.index] in ('paint', 'chrome', 'trim') and outline:
                        add[g.index] = r
        roles.update(add)


def body_like(h, s, v, body, white):
    bh, bs, bv = body
    if white:
        return s < 0.18 and v > 0.62
    return hue_dist(h, bh) < 22 and s > 0.6 * bs and v > 0.55 * bv


def glass_parts(comps, roles, info, body, cfg):
    """Window panes modelled as their own parts: a high part that is mostly dark, non-body
    coloured becomes glass (its non-body faces)."""
    for comp in comps:
        cand = [f for f in comp if roles[f.index] in ('paint', 'chrome', 'trim') and info[f.index][3] >= cfg['glass_min_h']
                and info[f.index][2] < 0.6 and not body_like(*info[f.index][:3], body, cfg['white_body'])]
        area = sum(f.calc_area() for f in comp)
        if area > 0 and sum(f.calc_area() for f in cand) >= 0.6 * area:
            for f in cand:
                roles[f.index] = 'glass'


def grow_glass(bm, roles, info, body, cfg):
    """Windows carry painted reflections: grow glass from its dark seeds over neighbouring faces
    that are high enough, not too bright and not body-coloured."""
    front = [f for f in bm.faces if roles[f.index] == 'glass']
    while front:
        nxt = []
        for f in front:
            for e in f.edges:
                for g in e.link_faces:
                    i = g.index
                    if roles[i] not in ('paint', 'chrome', 'trim'):
                        continue
                    h, s, v, hf = info[i]
                    if hf < cfg['glass_min_h'] or v > cfg['grow_v'] or body_like(h, s, v, body, cfg['white_body']):
                        continue
                    roles[i] = 'glass'
                    nxt.append(g)
        front = nxt


def despeckle(bm, roles, passes=2):
    """A face whose edge neighbours mostly agree on another role takes theirs (no lone triangles)."""
    for _ in range(passes):
        change = {}
        for f in bm.faces:
            nb = [g.index for e in f.edges for g in e.link_faces if g is not f]
            if len(nb) < 2:
                continue
            votes = {}
            for i in nb:
                votes[roles[i]] = votes.get(roles[i], 0) + 1
            best, k = max(votes.items(), key=lambda t: t[1])
            if best != roles[f.index] and k >= max(2, len(nb) - 1) and votes.get(roles[f.index], 0) == 0:
                change[f.index] = best
        roles.update(change)


def make_material(role, img, body_hex):
    m = bpy.data.materials.new(role)
    m.use_nodes = True
    nt = m.node_tree
    bsdf = next(n for n in nt.nodes if n.type == 'BSDF_PRINCIPLED')
    tex = nt.nodes.new('ShaderNodeTexImage')
    tex.image = img
    nt.links.new(tex.outputs['Color'], bsdf.inputs['Base Color'])
    rough, metal, emit = PBR[role]
    bsdf.inputs['Roughness'].default_value = rough
    bsdf.inputs['Metallic'].default_value = metal
    if emit > 0:
        nt.links.new(tex.outputs['Color'], bsdf.inputs['Emission Color'])
        bsdf.inputs['Emission Strength'].default_value = emit
    m.diffuse_color = CHECK[role]
    if role == 'paint':
        m['kupaBody'] = body_hex
    return m


def clean(o):
    bm = bmesh.new()
    bm.from_mesh(o.data)
    before = (len(bm.verts), len(bm.faces))
    bmesh.ops.remove_doubles(bm, verts=bm.verts, dist=0.00005)
    bmesh.ops.dissolve_degenerate(bm, dist=1e-6, edges=bm.edges)
    loose = [v for v in bm.verts if not v.link_faces]
    bmesh.ops.delete(bm, geom=loose, context='VERTS')
    bm.faces.ensure_lookup_table()
    bm.verts.ensure_lookup_table()
    nm = sum(1 for e in bm.edges if not e.is_manifold)
    print('  clean', o.name, 'verts/faces', before, '->', (len(bm.verts), len(bm.faces)), 'non-manifold edges', nm)
    return bm


def tris(o):
    return sum(len(p.vertices) - 2 for p in o.data.polygons)


def render_check(meshes, out_dir, name, mn, mx):
    scn = bpy.context.scene
    scn.render.engine = 'BLENDER_WORKBENCH'
    scn.display.shading.light = 'STUDIO'
    scn.display.shading.color_type = 'MATERIAL'
    scn.display.shading.show_cavity = False
    scn.render.resolution_x, scn.render.resolution_y = 480, 320
    size = max(mx - mn)
    c = (mn + mx) / 2
    cam = bpy.data.objects.new('cam', bpy.data.cameras.new('cam'))
    cam.data.type = 'ORTHO'
    cam.data.ortho_scale = size * 1.35
    scn.collection.objects.link(cam)
    scn.camera = cam
    import mathutils
    for tag, d in {'front': (-1.6, -2.4, 1.1), 'rear': (1.6, 2.4, 1.1)}.items():
        cam.location = c + mathutils.Vector(d) * size
        cam.rotation_euler = (c - cam.location).to_track_quat('-Z', 'Y').to_euler()
        scn.render.filepath = os.path.join(out_dir, f'{name}-check-{tag}.png')
        bpy.ops.render.render(write_still=True)


def process(name, src_dir, out_dir, fits, check_dir):
    cfg = dict(DEFAULT, **CARS[name])
    reset()
    _, meshes = import_glb(os.path.join(src_dir, name + '.glb'))
    mn, mx = world_bbox(meshes)
    fit = fits.get(cfg['id'])
    wheels = wheel_cylinders(fit, mn, mx) if cfg['id'] != 'nane' else []
    hue_hint = cfg.get('hue', fit_hue(cfg['id']))
    src_mat = meshes[0].data.materials[0]
    img = next(n.image for n in src_mat.node_tree.nodes if n.type == 'TEX_IMAGE' and n.image and n.image.name.endswith('basecolor'))
    sampler = Sampler(img)
    per_obj, all_samples, before_tris = [], [], 0
    for o in meshes:
        before_tris += tris(o)
        if o.name != 'stock_spoiler':
            o.name = 'body'
            o.data.name = 'body'
        bm = clean(o)
        hidden = car_mesh.remove_hidden(bm)
        filled = car_mesh.fill_holes(bm)
        print('  repair', o.name, 'hidden faces removed', hidden, 'hole faces added', filled)
        uv = bm.loops.layers.uv.active
        roles, samples, found = classify(o, bm, sampler, cfg, mn, mx, wheels, hue_hint, uv)
        car_mesh.wheel_uv(bm, o.matrix_world, found, (mn.x + mx.x) / 2, roles)
        per_obj.append((o, bm, roles))
        all_samples += samples
    body = body_colour(all_samples, cfg, hue_hint)
    body_hex = '#%02x%02x%02x' % tuple(int(round(c * 255)) for c in body)
    print('  body colour', body_hex, 'hue %.0f' % hsv(body)[0], 'catalog hue', hue_hint)
    mats = {}
    counts = {}
    for o, bm, roles in per_obj:
        o.data.materials.clear()
        used = sorted(set(roles.values()), key=list(PBR).index)
        for r in used:
            mats.setdefault(r, make_material(r, img, body_hex))
            o.data.materials.append(mats[r])
        for f in bm.faces:
            f.material_index = used.index(roles[f.index])
            f.smooth = True
            counts[roles[f.index]] = counts.get(roles[f.index], 0) + 1
        bm.to_mesh(o.data)
        bm.free()
        o.data.uv_layers[0].active_render = True
        o.data.uv_layers.active_index = 0
        bpy.context.view_layer.objects.active = o
        for x in bpy.context.view_layer.objects:
            x.select_set(x is o)
        bpy.ops.object.shade_smooth_by_angle(angle=math.radians(42), keep_sharp_edges=True)
        wn = o.modifiers.new('wn', 'WEIGHTED_NORMAL')
        wn.mode = 'FACE_AREA'
        wn.keep_sharp = True
        wn.weight = 50
    print('  roles', counts)
    after_tris = sum(tris(o) for o in meshes)
    for im in list(bpy.data.images):
        if im is not img:
            bpy.data.images.remove(im)
    for m in list(bpy.data.materials):
        if m.users == 0:
            bpy.data.materials.remove(m)
    if check_dir:
        render_check(meshes, check_dir, name, mn, mx)
    out = os.path.join(out_dir, name + '.glb')
    bpy.ops.export_scene.gltf(
        filepath=out, export_format='GLB', use_selection=False, export_apply=True, export_extras=True,
        export_image_format='JPEG', export_image_quality=90,
        export_draco_mesh_compression_enable=True, export_draco_mesh_compression_level=6,
        export_draco_position_quantization=14, export_draco_normal_quantization=10,
        export_draco_texcoord_quantization=12)
    print('RESULT', name, 'tris', before_tris, '->', after_tris, 'bytes', os.path.getsize(out))


CATALOG_HUE = {'kivilcim': 48, 'kumbocegi': 205, 'pitircik': 322, 'roket': 272, 'tosbik': 28, 'nane': 158,
               'firtina': 2, 'cakal': 118, 'buzul': 192, 'simsek': 212, 'magma': 14}


def fit_hue(car_id):
    return CATALOG_HUE.get(car_id, 0)


a = args()
src_dir, out_dir, fit_path = a[0], a[1], a[2]
check_dir = a[3] if len(a) > 3 and a[3] != '-' else None
names = a[4:] or NAMES
with open(fit_path) as fh:
    fits = json.load(fh)
os.makedirs(out_dir, exist_ok=True)
if check_dir:
    os.makedirs(check_dir, exist_ok=True)
for nm in names:
    print('CAR', nm)
    process(nm, src_dir, out_dir, fits, check_dir)
