"""Fetch the real ground and rivers of the Salisbury valley and put them on one grid.

Ground: the open terrain tiles (z15, about 3 m a pixel here), which carry the
Environment Agency's LIDAR of England under the Open Government Licence v3.
Rivers: OS Open Rivers, Ordnance Survey, Open Government Licence v3.

    python3 ground.py <cache dir> <rivers dir with WatercourseLink.shp/.dbf> <out.npz>

The grid is British National Grid, metres, row 0 at the north edge.
"""
import concurrent.futures as cf
import io
import math
import struct
import sys
import urllib.request
from pathlib import Path

import numpy as np
from PIL import Image

E0, E1, N0, N1 = 408000.0, 416800.0, 127300.0, 133900.0
STEP = 4.0                         # metres a cell on the fine grid
FAR = 16000.0                      # how far the backdrop runs beyond the map
FAR_STEP = 50.0
TILES = "https://s3.amazonaws.com/elevation-tiles-prod/terrarium/{z}/{x}/{y}.png"


def grid_to_lonlat(e, n):
    """National Grid to WGS84: inverse transverse Mercator on Airy, then Helmert."""
    a, b = 6377563.396, 6356256.909
    f0, lat0, lon0, n0, e0 = 0.9996012717, math.radians(49), math.radians(-2), -100000.0, 400000.0
    e2 = 1 - b * b / (a * a)
    k = (a - b) / (a + b)

    def arc(p):
        d, s = p - lat0, p + lat0
        return b * f0 * ((1 + k + 1.25 * k**2 + 1.25 * k**3) * d
                         - (3 * k + 3 * k**2 + 21 / 8 * k**3) * np.sin(d) * np.cos(s)
                         + (15 / 8 * k**2 + 15 / 8 * k**3) * np.sin(2 * d) * np.cos(2 * s)
                         - 35 / 24 * k**3 * np.sin(3 * d) * np.cos(3 * s))

    p = lat0 + (n - n0) / (a * f0)
    for _ in range(8):
        p = p + (n - n0 - arc(p)) / (a * f0)
    s2 = np.sin(p) ** 2
    nu = a * f0 / np.sqrt(1 - e2 * s2)
    rho = a * f0 * (1 - e2) / (1 - e2 * s2) ** 1.5
    h2 = nu / rho - 1
    t, sec, d = np.tan(p), 1 / np.cos(p), e - e0
    lat = (p - t / (2 * rho * nu) * d**2
           + t / (24 * rho * nu**3) * (5 + 3 * t**2 + h2 - 9 * t**2 * h2) * d**4)
    lon = (lon0 + sec / nu * d - sec / (6 * nu**3) * (nu / rho + 2 * t**2) * d**3
           + sec / (120 * nu**5) * (5 + 28 * t**2 + 24 * t**4) * d**5)
    # Airy cartesian to WGS84 cartesian
    v = a / np.sqrt(1 - e2 * np.sin(lat) ** 2)
    x, y, z = v * np.cos(lat) * np.cos(lon), v * np.cos(lat) * np.sin(lon), v * (1 - e2) * np.sin(lat)
    s = 1 - 20.4894e-6
    rx, ry, rz = (math.radians(q / 3600) for q in (0.1502, 0.2470, 0.8421))
    X = 446.448 + s * x - rz * y + ry * z
    Y = -125.157 + rz * x + s * y - rx * z
    Z = 542.060 - ry * x + rx * y + s * z
    A, E2 = 6378137.0, 0.00669437999014
    r = np.hypot(X, Y)
    q = np.arctan2(Z, r * (1 - E2))
    for _ in range(4):
        q = np.arctan2(Z + E2 * A / np.sqrt(1 - E2 * np.sin(q) ** 2) * np.sin(q), r)
    return np.degrees(np.arctan2(Y, X)), np.degrees(q)


def pixel(lon, lat, z):
    n = 2**z * 256
    return (lon + 180) / 360 * n, (1 - np.arcsinh(np.tan(np.radians(lat))) / math.pi) / 2 * n


def fetch(z, x, y, cache):
    f = cache / f"{z}_{x}_{y}.png"
    if not f.exists():
        with urllib.request.urlopen(TILES.format(z=z, x=x, y=y), timeout=30) as r:
            data = r.read()
        Image.open(io.BytesIO(data)).verify()
        f.write_bytes(data)
    a = np.asarray(Image.open(f).convert("RGB"), dtype=np.float32)
    return a[..., 0] * 256 + a[..., 1] + a[..., 2] / 256 - 32768


def sample(e, n, z, cache):
    """Bilinear heights at National Grid points from one zoom of tiles."""
    lon, lat = grid_to_lonlat(e, n)
    px, py = pixel(lon, lat, z)
    x0, x1 = int(px.min() // 256), int((px.max() + 1) // 256)
    y0, y1 = int(py.min() // 256), int((py.max() + 1) // 256)
    want = [(x, y) for y in range(y0, y1 + 1) for x in range(x0, x1 + 1)]
    with cf.ThreadPoolExecutor(8) as ex:
        got = list(ex.map(lambda t: fetch(z, *t, cache), want))
    big = np.zeros(((y1 - y0 + 1) * 256, (x1 - x0 + 1) * 256), np.float32)
    for (x, y), t in zip(want, got):
        big[(y - y0) * 256:(y - y0 + 1) * 256, (x - x0) * 256:(x - x0 + 1) * 256] = t
    fx, fy = px - x0 * 256 - 0.5, py - y0 * 256 - 0.5
    ix = np.clip(fx.astype(int), 0, big.shape[1] - 2)
    iy = np.clip(fy.astype(int), 0, big.shape[0] - 2)
    ax, ay = (fx - ix).astype(np.float32), (fy - iy).astype(np.float32)
    return ((big[iy, ix] * (1 - ax) + big[iy, ix + 1] * ax) * (1 - ay)
            + (big[iy + 1, ix] * (1 - ax) + big[iy + 1, ix + 1] * ax) * ay)


def rivers(folder):
    """Every watercourse line that touches the map, with its name and form."""
    folder = Path(folder)
    d = (folder / "WatercourseLink.dbf").read_bytes()
    head, rec = struct.unpack("<HH", d[8:12])
    fields, off, p = {}, 1, 32
    while d[p] != 0x0D:
        fields[d[p:p + 11].split(b"\0")[0].decode()] = (off, d[p + 16])
        off += d[p + 16]
        p += 32
    s = (folder / "WatercourseLink.shp").read_bytes()
    x = (folder / "WatercourseLink.shx").read_bytes()
    out = []
    for i in range((len(x) - 100) // 8):
        o = struct.unpack(">i", x[100 + i * 8:104 + i * 8])[0] * 2 + 8
        kind = struct.unpack("<i", s[o:o + 4])[0]
        if kind == 0:
            continue
        bx = struct.unpack("<4d", s[o + 4:o + 36])
        if bx[2] < E0 - 400 or bx[0] > E1 + 400 or bx[3] < N0 - 400 or bx[1] > N1 + 400:
            continue
        parts, pts = struct.unpack("<2i", s[o + 36:o + 44])
        q = o + 44 + 4 * parts
        line = np.frombuffer(s, "<f8", pts * 2, q).reshape(-1, 2)
        row = d[head + i * rec:head + (i + 1) * rec]
        g = {k: row[a:a + w].decode("latin1").strip() for k, (a, w) in fields.items()}
        out.append((g, line))
    return out


def main():
    cache, riv, out = Path(sys.argv[1]), sys.argv[2], sys.argv[3]
    cache.mkdir(parents=True, exist_ok=True)
    w, h = int((E1 - E0) / STEP), int((N1 - N0) / STEP)
    e = E0 + (np.arange(w) + 0.5) * STEP
    n = N1 - (np.arange(h) + 0.5) * STEP
    ee, nn = np.meshgrid(e, n)
    fine = sample(ee, nn, 15, cache)
    fw = int((E1 - E0 + 2 * FAR) / FAR_STEP)
    fh = int((N1 - N0 + 2 * FAR) / FAR_STEP)
    fe = E0 - FAR + (np.arange(fw) + 0.5) * FAR_STEP
    fn = N1 + FAR - (np.arange(fh) + 0.5) * FAR_STEP
    fee, fnn = np.meshgrid(fe, fn)
    far = sample(fee, fnn, 12, cache)
    lines = rivers(riv)
    names, forms, pts, starts = [], [], [], [0]
    for g, line in lines:
        names.append(g.get("name1") or g.get("watercou_1") or "")
        forms.append(g.get("form", ""))
        pts.append(line)
        starts.append(starts[-1] + len(line))
    np.savez_compressed(out, fine=fine.astype(np.float32), far=far.astype(np.float32),
                        pts=np.concatenate(pts), starts=np.array(starts),
                        names=np.array(names), forms=np.array(forms))
    print("fine", fine.shape, float(fine.min()), float(fine.max()))
    print("far", far.shape, float(far.min()), float(far.max()))
    print("rivers", len(lines), sorted(set(names)), sorted(set(forms)))
    print("fields", list(lines[0][0].items())[:12])


if __name__ == "__main__":
    main()
