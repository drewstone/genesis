"""Bake the maps the page draws with, all from the fetched ground and rivers.

    python3 bake.py <ground.npz> <data dir>

ground.png  1100x825  R,G height in 16 bits (metres * 256), B distance to water, scaled so
                      every river's bank sits at the same value
flow.png    1100x825  R,G which way the nearest river runs, B distance to the parcel's edge
parcel.png  1100x825  R,G number of the field parcel
light.jpg   2200x1650 R open sky, G small relief, B height above the river (what floods first)
far.png     height of the country around the map, 100 m a pixel
parcels.json          for each parcel: middle, slope, height above river, direction of its strips

Railways and cuttings of the last two centuries are softened out of the ground. The earthworks of
Old Sarum, which are older than the story, are left exactly as surveyed.
"""
import json
import sys
from pathlib import Path

import numpy as np
from PIL import Image, ImageFilter

E0, E1, N0, N1, STEP, CELL = 408000.0, 416800.0, 127300.0, 133900.0, 4.0, 50.0
RISE = 2.6                                   # the page draws heights this much taller
WIDTH = {"River Avon": 17.0, "River Nadder": 14.0, "River Wylye": 10.0, "River Bourne": 8.0}


def scale(a, w, h, how=Image.BICUBIC):
    return np.asarray(Image.fromarray(a.astype(np.float32)).resize((w, h), how))


def blur(a, r):
    """Gaussian by separable convolution."""
    k = np.exp(-0.5 * (np.arange(-int(3 * r), int(3 * r) + 1) / r) ** 2)
    k /= k.sum()
    p = len(k) // 2
    for ax in (0, 1):
        b = np.pad(a, [(p, p) if i == ax else (0, 0) for i in (0, 1)], mode="edge")
        a = np.apply_along_axis(lambda v: np.convolve(v, k, "valid"), ax, b)
    return a.astype(np.float32)


def round_off(q, times=3):
    """Cut the corners of a line, keeping its two ends where they are."""
    for _ in range(times):
        a, b = q[:-1], q[1:]
        cut = np.stack([a * 0.75 + b * 0.25, a * 0.25 + b * 0.75], 1).reshape(-1, 2)
        q = np.concatenate([q[:1], cut, q[-1:]])
    return q


def old_ground(z):
    """Take out what is narrow, deep and modern."""
    h, w = z.shape
    small = scale(z, w // 4, h // 4, Image.BOX)
    med = np.asarray(Image.fromarray(small).filter(ImageFilter.MedianFilter(11)))
    med = scale(blur(med, 1.5), w, h)
    odd = z - med
    soft = np.tanh(odd / 0.7) * 0.7
    e = E0 + (np.arange(w) + 0.5) * STEP
    n = N1 - (np.arange(h) + 0.5) * STEP
    r = np.hypot(e[None] - 413740, n[:, None] - 132680)
    keep = np.clip((470 - r) / 90, 0, 1)
    return med + soft * (1 - keep) + odd * keep


def nearest(pts, w, h, step):
    """For every pixel the index of the nearest point, by jump flooding."""
    idx = np.full((h, w), -1, np.int32)
    x = np.clip(((pts[:, 0] - E0) / step).astype(int), 0, w - 1)
    y = np.clip(((N1 - pts[:, 1]) / step).astype(int), 0, h - 1)
    idx[y, x] = np.arange(len(pts))
    ee = E0 + (np.arange(w) + 0.5) * step
    nn = N1 - (np.arange(h) + 0.5) * step
    ee, nn = np.meshgrid(ee, nn)

    def dist(i):
        d = np.hypot(pts[i, 0] - ee, pts[i, 1] - nn) * pts[i, 2]
        return np.where(i < 0, 1e9, d)

    best = dist(idx)
    s = 512
    while s:
        for dy in (-s, 0, s):
            for dx in (-s, 0, s):
                if not (dx or dy):
                    continue
                o = np.full_like(idx, -1)
                y0, y1, x0, x1 = max(0, dy), min(h, h + dy), max(0, dx), min(w, w + dx)
                o[y0:y1, x0:x1] = idx[y0 - dy:y1 - dy, x0 - dx:x1 - dx]
                d = dist(o)
                m = d < best
                idx[m], best[m] = o[m], d[m]
        s //= 2
    return idx, best


def open_sky(z):
    """How much sky each point sees, on the taller ground."""
    h, w = z.shape
    t = z * RISE
    px = 8.0
    sky = np.zeros_like(t)
    for a in np.arange(16) / 16 * 2 * np.pi:
        up = np.zeros_like(t)
        for d in (1, 2, 3, 5, 8, 12, 18, 27, 40, 60):
            dx, dy = int(round(np.cos(a) * d)), int(round(np.sin(a) * d))
            q = np.pad(t, ((60, 60), (60, 60)), mode="edge")[60 + dy:60 + dy + h, 60 + dx:60 + dx + w]
            up = np.maximum(up, (q - t) / (np.hypot(dx, dy) * px))
        sky += 1 - up / np.sqrt(1 + up * up)
    return sky / 16


def main():
    d = np.load(sys.argv[1])
    out = Path(sys.argv[2])
    land = json.load(open(out / "land.json"))
    w, h, step = 1100, 825, 8.0
    z4 = old_ground(d["fine"])
    z = scale(z4, w, h, Image.BOX)

    pts, way = [], []
    for i, name in enumerate(d["names"]):
        q = d["pts"][d["starts"][i]:d["starts"][i + 1]]
        half = WIDTH.get(str(name), 4.0)
        q = round_off(q)                 # the survey's line has corners; water does not
        for a, b in zip(q[:-1], q[1:]):
            ln = np.hypot(*(b - a))
            n = max(1, int(ln / 5))
            for k in range(n):
                p = a + (b - a) * k / n
                if E0 < p[0] < E1 and N0 < p[1] < N1:
                    pts.append((p[0], p[1], 16.0 / half))
                    way.append(((b - a)[0] / (ln + 1e-6), -(b - a)[1] / (ln + 1e-6)))
    pts, way = np.array(pts), np.array(way)
    idx, dist = nearest(pts, w, h, step)
    fx, fy = blur(way[idx, 0], 2), blur(way[idx, 1], 2)

    import base64
    zc = np.frombuffer(base64.b64decode(land["z"]), "<u2").reshape(land["h"], land["w"]) / 100
    rc = np.frombuffer(base64.b64decode(land["rem"]), "<u2").reshape(land["h"], land["w"]) / 100
    level = scale(blur(zc - rc, 1.2), 2200, 1650)
    rem = np.clip(z4 - level, 0, 6.5)

    # parcels: a loose grid of furlongs, long along the contour
    rng = np.random.default_rng(4)
    gw, gh, size = 40, 30, 220.0
    gy, gx = np.gradient(blur(z, 6), step)
    sx = (np.arange(gw)[None] + 0.5 + (rng.random((gh, gw)) - 0.5) * 0.8) * size
    sy = (np.arange(gh)[:, None] + 0.5 + (rng.random((gh, gw)) - 0.5) * 0.8) * size
    ix, iy = np.clip((sx / step).astype(int), 0, w - 1), np.clip((sy / step).astype(int), 0, h - 1)
    ang = np.arctan2(gy[iy, ix], gx[iy, ix]) + np.pi / 2 + (rng.random((gh, gw)) - 0.5) * 0.7
    yy, xx = np.mgrid[0:h, 0:w]
    X, Y = (xx + 0.5) * step, (yy + 0.5) * step
    wob = blur(rng.standard_normal((h, w)), 5) * 300
    X, Y = X + wob, Y + blur(rng.standard_normal((h, w)), 5) * 300
    cx, cy = (X / size).astype(int), (Y / size).astype(int)
    d1, d2, own = np.full((h, w), 1e9), np.full((h, w), 1e9), np.zeros((h, w), np.int32)
    for j in range(-2, 3):
        for i in range(-2, 3):
            a, b = np.clip(cx + i, 0, gw - 1), np.clip(cy + j, 0, gh - 1)
            dx, dy, t = X - sx[b, a], Y - sy[b, a], ang[b, a]
            u, v = dx * np.cos(t) + dy * np.sin(t), -dx * np.sin(t) + dy * np.cos(t)
            r = np.hypot(u * 0.72, v * 1.25)
            k = b * gw + a
            new = r < d1
            second = ~new & (r < d2) & (k != own)
            d2 = np.where(new & (k != own), d1, np.where(second, r, d2))
            own, d1 = np.where(new, k, own), np.where(new, r, d1)
    edge = np.clip((d2 - d1) * 0.5, 0, 63)
    slope = np.hypot(gx, gy)
    remw = scale(rem, w, h, Image.BOX)
    info = []
    count = np.bincount(own.ravel(), minlength=gw * gh)
    mean = lambda v: np.bincount(own.ravel(), v.ravel(), gw * gh) / np.maximum(count, 1)
    mx, my, ms, mr, mz = mean(xx * step / 100), mean(yy * step / 100), mean(slope), mean(remw), mean(z)
    for k in range(gw * gh):
        info.append([round(float(v), 3) for v in (mx[k], my[k], ms[k], mr[k], mz[k], ang.ravel()[k] % np.pi, count[k])])

    sky = open_sky(z)
    fine = blur(z4, 0.8)
    fine = fine - blur(fine, 5)          # what is too small for the 8 m ground: banks, ditches, old tracks
    u8 = lambda a: np.clip(np.round(a), 0, 255).astype(np.uint8)
    zi = np.round(z * 256).astype(np.uint16)
    Image.fromarray(np.stack([zi >> 8, zi & 255, u8(dist * 2)], -1).astype(np.uint8)).save(out / "ground.png", optimize=True)
    Image.fromarray(np.stack([u8(fx * 127 + 128), u8(fy * 127 + 128), u8(edge * 4)], -1)).save(out / "flow.png", optimize=True)
    Image.fromarray(np.stack([own >> 8, own & 255, own * 0], -1).astype(np.uint8)).save(out / "parcel.png", optimize=True)
    light = np.stack([u8(scale(sky, 2200, 1650) * 255), u8(128 + fine * 80), u8(np.sqrt(rem / 6.5) * 255)], -1)
    Image.fromarray(light).save(out / "light.jpg", quality=84, subsampling=0, optimize=True)
    far = d["far"]
    far = scale(far, far.shape[1] // 2, far.shape[0] // 2, Image.BOX)
    Image.fromarray(u8((far - 10) / 262 * 255)).save(out / "far.png", optimize=True)
    json.dump({"w": gw, "h": gh, "far": [far.shape[1], far.shape[0]], "p": info}, open(out / "parcels.json", "w"), separators=(",", ":"))
    for f in sorted(out.iterdir()):
        print(f.name, f.stat().st_size // 1024, "KB")


if __name__ == "__main__":
    main()
