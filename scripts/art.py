"""Draws the site's original collage art. Every shape is generated here; no source images.

Run: python3 scripts/art.py   (needs numpy and Pillow)
"""
from pathlib import Path
import numpy as np
from PIL import Image, ImageDraw, ImageFilter

OUT = Path(__file__).resolve().parent.parent / "site" / "art"
CREAM = np.array([240, 230, 207.0])
BLUE = np.array([31, 98, 138.0])
INK = (20, 24, 38)


def blur(a, r):
    lo, hi = float(a.min()), float(a.max())
    span = max(hi - lo, 1e-6)
    # Two 8-bit channels would band, so blur in float mode by downscaling first.
    h, w = a.shape
    k = max(1, int(r // 3))
    im = Image.fromarray(((a - lo) / span).astype(np.float32))
    im = im.resize((max(1, w // k), max(1, h // k)), Image.BOX)
    b = np.asarray(im)
    s = r / k
    n = int(s * 3) + 1
    g = np.exp(-0.5 * (np.arange(-n, n + 1) / s) ** 2)
    g /= g.sum()
    for ax in (0, 1):
        pad = [(n, n) if i == ax else (0, 0) for i in (0, 1)]
        p = np.pad(b, pad, mode="edge")
        b = sum(gi * np.take(p, np.arange(i, i + b.shape[ax]), axis=ax) for i, gi in enumerate(g))
    im = Image.fromarray(b.astype(np.float32)).resize((w, h), Image.BICUBIC)
    return np.asarray(im) * span + lo


def noise(h, w, rng, scale, octaves=5):
    out = np.zeros((h, w), np.float32)
    amp = 1.0
    for _ in range(octaves):
        gh, gw = int(h / scale) + 3, int(w / scale) + 3
        g = Image.fromarray(rng.random((gh, gw)).astype(np.float32) * 2 - 1)
        out += amp * np.asarray(g.resize((w, h), Image.BICUBIC))
        amp *= 0.5
        scale = max(scale / 2, 1.5)
    return out


def puffs(seeds, rng, levels=3):
    """Grow smaller spheres over the lit side of bigger ones, like cumulus."""
    done, layer = [], [(x, y, 0.0, r) for x, y, r in seeds]
    for level in range(levels + 1):
        done += layer
        if level == levels:
            break
        nxt = []
        for x, y, z, r in layer:
            for _ in range(15 if level == 0 else 9):
                a = rng.uniform(-np.pi * 1.08, np.pi * 0.08)
                tilt = rng.uniform(0.0, 1.25)
                rr = r * rng.uniform(0.26, 0.5)
                d = r * 0.86
                nxt.append((x + d * np.cos(a) * np.cos(tilt), y + d * np.sin(a) * np.cos(tilt),
                            z + d * np.sin(tilt), rr))
        layer = nxt
    return done


def cloud(w, h, seeds, seed, light=(0.45, -0.75, 0.5)):
    rng = np.random.default_rng(seed)
    height = np.full((h, w), -1e6, np.float32)
    shade = np.zeros((h, w), np.float32)
    base = min(w, h)
    wx = noise(h, w, rng, base / 9) * base * 0.007 + noise(h, w, rng, base / 60, 3) * base * 0.0028
    wy = noise(h, w, rng, base / 9) * base * 0.007 + noise(h, w, rng, base / 60, 3) * base * 0.0028
    yy, xx = np.mgrid[0:h, 0:w].astype(np.float32)
    xx, yy = xx + wx, yy + wy
    l = np.array(light) / np.linalg.norm(light)
    m = int(base * 0.03)
    for x, y, z, r in puffs(seeds, rng):
        x0, x1 = max(0, int(x - r) - m), min(w, int(x + r) + m)
        y0, y1 = max(0, int(y - r) - m), min(h, int(y + r) + m)
        if x0 >= x1 or y0 >= y1:
            continue
        dx, dy = (xx[y0:y1, x0:x1] - x) / r, (yy[y0:y1, x0:x1] - y) / r
        d2 = dx * dx + dy * dy
        nz = np.sqrt(np.clip(1 - d2, 0, 1))
        zz = np.where(d2 < 1, z + nz * r, -1e6)
        win = zz > height[y0:y1, x0:x1]
        lam = dx * l[0] + dy * l[1] + nz * l[2]
        height[y0:y1, x0:x1][win] = zz[win]
        shade[y0:y1, x0:x1][win] = lam[win]
    mask = height > -1e5
    solid = np.where(mask, height, 0)
    crease = np.clip((solid - blur(solid, base * 0.018)) / (base * 0.022), -1, 1)
    form = blur(np.where(mask, shade, 0.2).astype(np.float32), base * 0.03)
    tone = 0.46 + 0.26 * shade + 0.24 * form + 0.22 * crease + 0.03 * noise(h, w, rng, base / 40)
    return mask, np.clip(tone, 0, 1)


def sky(w=2000, h=1300):
    rng = np.random.default_rng(4)
    # The middle stays open: the sun and the words live there.
    s = [(60, 480, 200), (230, 330, 170), (330, 560, 180), (120, 760, 230), (400, 800, 170),
         (1940, 380, 200), (1790, 250, 150), (1700, 500, 170), (1880, 660, 230), (1620, 760, 160),
         (470, 130, 50), (535, 150, 38), (1390, 150, 55), (1320, 175, 40),
         (250, 1090, 240), (640, 1130, 190), (1000, 1190, 200), (1370, 1140, 190), (1760, 1080, 250)]
    mask, tone = cloud(w, h, s, 11)
    edge = blur(mask.astype(np.float32), 5)
    yy = np.mgrid[0:h, 0:w][0] / h
    lum = edge * np.clip(tone * 1.12 - 0.12, 0, 1) + (1 - edge) * (0.02 + 0.10 * yy)
    y, x = np.mgrid[0:h, 0:w].astype(np.float32)
    cell = 7.0
    u, v = (x + y) / np.sqrt(2) * 2 * np.pi / cell, (x - y) / np.sqrt(2) * 2 * np.pi / cell
    screen = 0.5 + 0.25 * (np.cos(u) + np.cos(v))
    ink = np.clip((screen * 0.86 + 0.07 - lum) * 3.4 + 0.5, 0, 1)
    ink = np.clip(ink * 0.93 + rng.normal(0, 0.045, (h, w)), 0, 1)[..., None]
    rgb = CREAM * (1 - ink) + BLUE * ink
    Image.fromarray(np.clip(rgb, 0, 255).astype(np.uint8)).save(OUT / "sky.webp", quality=46, method=6)


def cutout(name, w, h, seeds, seed, outline=7):
    mask, tone = cloud(w, h, seeds, seed)
    stops = np.array([0.1, 0.4, 0.62, 0.82, 1.0])
    cols = np.array([[92, 96, 122], [146, 146, 162], [205, 192, 176], [244, 229, 198], [255, 249, 228]])
    rgb = np.stack([np.interp(tone, stops, cols[:, i]) for i in range(3)], -1)
    a = Image.fromarray((mask * 255).astype(np.uint8))
    ring = a.filter(ImageFilter.MaxFilter(outline)).filter(ImageFilter.GaussianBlur(1.2))
    soft = np.asarray(a.filter(ImageFilter.GaussianBlur(1.0)), np.float32)[..., None] / 255
    out = rgb * soft + np.array(INK) * (1 - soft)
    im = Image.fromarray(np.clip(out, 0, 255).astype(np.uint8)).convert("RGBA")
    im.putalpha(ring)
    im.save(OUT / name, quality=80, method=6)


def grass(w=2400, h=420):
    rng = np.random.default_rng(8)
    s = 2
    im = Image.new("RGBA", (w * s, h * s), (0, 0, 0, 0))
    d = ImageDraw.Draw(im)
    top = lambda x: h * (0.12 + 0.5 * ((x - w / 2) / (w / 2)) ** 2)
    for y in np.arange(0, h, 2.2):
        for x in rng.uniform(-10, w * 1.02, 520):
            yy = top(max(x, 0)) + y + rng.uniform(0, 5)
            if yy > h + 24:
                continue
            ln, lean = rng.uniform(9, 24), rng.normal(3, 6)
            t = np.clip(rng.normal(0.5, 0.22) - y / h * 0.18, 0, 1)
            c = tuple(int(p + (q - p) * t) for p, q in zip((38, 58, 20), (166, 172, 84)))
            d.line([(x * s, yy * s), ((x + lean * 0.4) * s, (yy - ln * 0.6) * s), ((x + lean) * s, (yy - ln) * s)],
                   fill=c + (255,), width=3)
    im = im.resize((w, h), Image.LANCZOS)
    a = im.getchannel("A").point(lambda v: 255 if v > 90 else 0)
    rim = a.filter(ImageFilter.MaxFilter(9)).filter(ImageFilter.GaussianBlur(1))
    paper = Image.new("RGBA", (w, h), (246, 240, 224, 255))
    paper.putalpha(rim)
    paper.alpha_composite(im)
    paper.save(OUT / "grass.webp", quality=74, method=6)


if __name__ == "__main__":
    OUT.mkdir(parents=True, exist_ok=True)
    sky()
    cutout("cloud-tower.webp", 1000, 1300,
           [(740, 420, 180), (900, 330, 150), (560, 580, 170), (820, 620, 260), (640, 800, 220),
            (930, 900, 280), (420, 1010, 190), (700, 1130, 280), (220, 1210, 170), (980, 1220, 260), (380, 1240, 200)], 21)
    cutout("cloud-bank.webp", 1500, 620,
           [(260, 360, 170), (430, 270, 150), (120, 520, 150), (420, 520, 210), (700, 470, 130),
            (850, 400, 110), (900, 570, 160), (1130, 510, 120), (1290, 580, 110), (640, 620, 170)], 34)
    grass()
    for p in sorted(OUT.glob("*.webp")):
        print(p.name, p.stat().st_size // 1024, "KB")
