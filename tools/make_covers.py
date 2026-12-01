"""CrazyGames covers: key art (art/covers/raw) + the game logo (public/ui/logo.png).

Usage: python tools/make_covers.py
"""
from PIL import Image, ImageFilter
import os

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
RAW = os.path.join(ROOT, 'art', 'covers', 'raw')
OUT = os.path.join(ROOT, 'release', 'crazygames')
LOGO = Image.open(os.path.join(ROOT, 'public', 'ui', 'logo.png')).convert('RGBA')

# (source, size, logo width as share of the cover width, logo centre x/y as shares)
COVERS = {
    'cover-landscape-1920x1080.png': ('land-v1.jpg', (1920, 1080), 0.34, 0.215, 0.42),
    'cover-portrait-800x1200.png': ('port-v1.jpg', (800, 1200), 0.8, 0.5, 0.215),
    'cover-square-800x800.png': ('sq-v1.jpg', (800, 800), 0.47, 0.5, 0.155),
}


def fit(im, size):
    """Scale to cover `size`, centre crop."""
    w, h = size
    s = max(w / im.width, h / im.height)
    im = im.resize((round(im.width * s), round(im.height * s)), Image.LANCZOS)
    x, y = (im.width - w) // 2, (im.height - h) // 2
    return im.crop((x, y, x + w, y + h))


def with_shadow(logo, blur):
    """Logo over a soft dark glow so it reads on bright sky."""
    pad = blur * 3
    canvas = Image.new('RGBA', (logo.width + pad * 2, logo.height + pad * 2), (0, 0, 0, 0))
    alpha = logo.split()[3].point(lambda a: int(a * 0.55))
    shadow = Image.new('RGBA', logo.size, (30, 12, 60, 255))
    shadow.putalpha(alpha)
    canvas.paste(shadow, (pad, pad + blur // 2), shadow)
    canvas = canvas.filter(ImageFilter.GaussianBlur(blur))
    canvas.alpha_composite(logo, (pad, pad))
    return canvas


os.makedirs(OUT, exist_ok=True)
for name, (src, size, share, cx, cy) in COVERS.items():
    art = fit(Image.open(os.path.join(RAW, src)).convert('RGB'), size).convert('RGBA')
    lw = round(size[0] * share)
    # Scale at 2x then down (sharper edges), as for the taxi covers.
    big = LOGO.resize((lw * 2, round(LOGO.height * lw * 2 / LOGO.width)), Image.LANCZOS)
    logo = big.resize((lw, round(big.height / 2)), Image.LANCZOS)
    glow = with_shadow(logo, max(6, lw // 45))
    x = round(size[0] * cx - glow.width / 2)
    y = round(size[1] * cy - glow.height / 2)
    art.alpha_composite(glow, (x, y))
    art.convert('RGB').save(os.path.join(OUT, name), optimize=True)
    print(name, size)
