"""Reference-vs-model overlay (plain Python + Pillow, outside Blender).

  python tools/blender/carkit/overlay.py <ref_dir> <car_id> <render_dir> <prefix> <out.png>

For each view (left, front, back): the reference, the model render blended on top, and the
model's silhouette outline in cyan; the three panels side by side, plus the reference
silhouette outline in magenta so proportions can be compared at a glance.
"""
import sys

from PIL import Image, ImageChops, ImageFilter, ImageOps


def outline(mask, color):
    edge = mask.filter(ImageFilter.MaxFilter(5))
    edge = ImageChops.subtract(edge, mask)
    layer = Image.new('RGBA', mask.size, color)
    layer.putalpha(edge)
    return layer


def panel(ref_path, render_path):
    ref = Image.open(ref_path).convert('RGBA')
    ren = Image.open(render_path).convert('RGBA').resize(ref.size, Image.LANCZOS)
    alpha = ren.getchannel('A').point(lambda a: 255 if a > 100 else 0)
    gray = ImageOps.grayscale(ref.convert('RGB'))
    ref_mask = gray.point(lambda v: 255 if v < 225 else 0).filter(ImageFilter.MedianFilter(5))
    out = ref.copy()
    blend = ren.copy()
    blend.putalpha(ren.getchannel('A').point(lambda a: int(a * 0.55)))
    out.alpha_composite(blend)
    out.alpha_composite(outline(ref_mask, (255, 0, 200, 255)))
    out.alpha_composite(outline(alpha, (0, 220, 255, 255)))
    return out.convert('RGB')


def main():
    ref_dir, car, ren_dir, prefix, out = sys.argv[1:6]
    views = ['left', 'front', 'back']
    panels = [panel(f'{ref_dir}/car-{car}-{v}.png', f'{ren_dir}/{prefix}-{v}.png') for v in views]
    w, h = panels[0].size
    stem = out.rsplit('.', 1)[0]
    for v, p in zip(views, panels):
        p.crop((int(w * 0.05), int(h * 0.27), int(w * 0.95), int(h * 0.76))).save(f'{stem}-{v}.jpg', quality=90)
    sheet = Image.new('RGB', (w * 3, h), 'white')
    for i, p in enumerate(panels):
        sheet.paste(p, (i * w, 0))
    sheet = sheet.crop((0, int(h * 0.25), w * 3, int(h * 0.78))).resize((w * 3 // 2, int(h * 0.53) // 2), Image.LANCZOS)
    sheet.save(out, quality=90)


if __name__ == '__main__':
    main()
