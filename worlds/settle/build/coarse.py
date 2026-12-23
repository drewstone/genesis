"""Turn the fetched ground into the small grid the game thinks on.

    python3 coarse.py <ground.npz> <land.json> <hill.jpg>

Each cell is 50 m. For every cell: height, height above the nearest river (what a
hydrologist calls a relative elevation model, and what decides which ground floods),
and whether a river runs through it.
"""
import base64
import json
import sys

import numpy as np
from PIL import Image

E0, E1, N0, N1, STEP, CELL = 408000.0, 416800.0, 127300.0, 133900.0, 4.0, 50.0
MAIN = {"River Avon", "River Nadder", "River Wylye", "River Bourne"}


def resample(a, w, h, how=Image.BOX):
    return np.asarray(Image.fromarray(a.astype(np.float32)).resize((w, h), how))


def main():
    d = np.load(sys.argv[1])
    z = d["fine"]
    H, W = z.shape
    w, h = int((E1 - E0) / CELL), int((N1 - N0) / CELL)

    # points every 10 m along the named rivers, with the water height there
    pts, rows = [], []
    for i, name in enumerate(d["names"]):
        q = d["pts"][d["starts"][i]:d["starts"][i + 1]]
        for a, b in zip(q[:-1], q[1:]):
            n = max(1, int(np.hypot(*(b - a)) / 10))
            for k in range(n):
                p = a + (b - a) * k / n
                pts.append((p[0], p[1], 2 if str(name) in MAIN else 1))
    pts = np.array(pts)
    px = ((pts[:, 0] - E0) / STEP).astype(int)
    py = ((N1 - pts[:, 1]) / STEP).astype(int)
    ok = (px > 4) & (py > 4) & (px < W - 5) & (py < H - 5)
    pts, px, py = pts[ok], px[ok], py[ok]
    low = np.min([z[py + j, px + i] for j in range(-4, 5, 2) for i in range(-4, 5, 2)], axis=0)

    river = np.zeros((h, w), np.uint8)
    cx = ((pts[:, 0] - E0) / CELL).astype(int)
    cy = ((N1 - pts[:, 1]) / CELL).astype(int)
    np.maximum.at(river, (cy, cx), pts[:, 2].astype(np.uint8))

    # water height carried outward from the named rivers, weighted by closeness
    big = pts[:, 2] == 2
    bx, by, bz = pts[big, 0], pts[big, 1], low[big]
    keep = slice(None, None, 3)
    bx, by, bz = bx[keep], by[keep], bz[keep]
    ex = E0 + (np.arange(w) + 0.5) * CELL
    ny = N1 - (np.arange(h) + 0.5) * CELL
    water = np.zeros((h, w), np.float32)
    for r in range(h):
        d2 = (ex[:, None] - bx[None]) ** 2 + (ny[r] - by[None]) ** 2 + 900
        g = 1 / d2**2
        water[r] = (g * bz).sum(1) / g.sum(1)
    zc = resample(z, w, h)
    rem = np.clip(zc - water, 0, 200)

    json.dump({
        "w": w, "h": h, "cell": CELL, "e0": E0, "n1": N1,
        "z": base64.b64encode((zc * 100).astype("<u2").tobytes()).decode(),
        "rem": base64.b64encode((np.clip(rem, 0, 650) * 100).astype("<u2").tobytes()).decode(),
        "river": base64.b64encode(river.tobytes()).decode(),
    }, open(sys.argv[2], "w"))

    gy, gx = np.gradient(z, STEP)
    k = 3.0
    lit = np.clip((gx * k * 0.6 + gy * k * 0.5 + 0.62) / np.sqrt((gx * k) ** 2 + (gy * k) ** 2 + 1), 0, 1)
    t = (z - z.min()) / (z.max() - z.min())
    rgb = np.stack([90 + 120 * t, 120 + 80 * t, 70 + 80 * t], -1) * (0.35 + 0.85 * lit[..., None])
    Image.fromarray(np.clip(rgb, 0, 255).astype("uint8")).resize((1320, 990), Image.LANCZOS).save(sys.argv[3], quality=82)
    print("grid", w, h, "wet cells under 1.5 m:", int((rem < 1.5).sum()), "river cells:", int((river == 2).sum()))
    for lv in (0.5, 1, 1.5, 2, 3):
        print("under", lv, "m:", round(float((rem < lv).mean()) * 100, 1), "%")


if __name__ == "__main__":
    main()
