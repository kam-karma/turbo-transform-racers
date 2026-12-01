"""Builds one car from its spec.

  blender -b -P tools/blender/carkit/build_car.py -- <car id> [--out path.glb] [--check dir] [--stage body]

Run from the project root (Blender 4.2: the Draco exporter needs its DLL). Writes the GLB and,
with --check, the orthographic check renders (<id>-left/front/back.png) and a beauty shot.
"""
import importlib
import os
import sys

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
sys.path.insert(0, os.path.join(HERE, 'cars'))

import kit_check  # noqa: E402
from kit_core import args, export_glb, reset, tris  # noqa: E402

a = args()
car = a[0]
opt = {a[i]: a[i + 1] for i in range(1, len(a) - 1, 2)}
spec = importlib.import_module(car)
reset()
objs = spec.build(stage=opt.get('--stage', 'all'))
total = 0
for o in sorted(objs, key=lambda o: o.name):
    if o.type == 'MESH':
        t = tris(o)
        total += t
        print(f'  {o.name:16s} {t:6d} tris  mats={[m.name for m in o.data.materials]}')
print('TOTAL TRIS', total)
if '--check' in opt:
    d = opt['--check']
    os.makedirs(d, exist_ok=True)
    kit_check.ortho(spec.REF, d, car)
    kit_check.beauty(os.path.join(d, f'{car}-beauty.png'))
    kit_check.beauty(os.path.join(d, f'{car}-beauty2.png'), az=-145, el=24)
if '--out' in opt:
    objs = spec.finish(objs)
    for o in objs:
        print(f'  final {o.name:14s} {tris(o):6d} tris  mats={[m.name for m in o.data.materials]}')
    print('FINAL TRIS', sum(tris(o) for o in objs))
    export_glb(opt['--out'])
    print('WROTE', opt['--out'], os.path.getsize(opt['--out']))
