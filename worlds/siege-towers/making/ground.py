# Turn the mapped wall line and measured heights into src/ground.js.
# usage: python3 -I ground.py <folder with walls.json and t_X_Y.png tiles> <out.js>
# walls.json: OpenStreetMap ways, via Overpass (ODbL). Tiles: Terrain Tiles on AWS, zoom 14, terrarium encoding.
import base64, json, math, sys
import numpy as np
from PIL import Image
src, out = sys.argv[1].rstrip('/') + '/', sys.argv[2]
ways = {e['id']: e for e in json.load(open(src + 'walls.json'))['elements']}
Z, LAT0, LON0 = 14, 41.0244, 28.9294
KX, KY = 111320 * math.cos(math.radians(LAT0)), 111132
tiles = {}

def heights(x, y):  # metres east and north of the origin, any shape
    lat, lon = LAT0 + y / KY, LON0 + x / KX
    n = 2 ** Z * 256
    px = np.clip((lon + 180) / 360 * n - .5, 9507 * 256, 9512 * 256 - 2)
    py = np.clip((1 - np.arcsinh(np.tan(np.radians(lat))) / math.pi) / 2 * n - .5, 6139 * 256, 6144 * 256 - 2)
    i, j = np.floor(px).astype(int), np.floor(py).astype(int)
    u, v = px - i, py - j
    return (big[j - 6139 * 256, i - 9507 * 256] * (1 - u) + big[j - 6139 * 256, i + 1 - 9507 * 256] * u) * (1 - v) + (big[j + 1 - 6139 * 256, i - 9507 * 256] * (1 - u) + big[j + 1 - 6139 * 256, i + 1 - 9507 * 256] * u) * v

big = np.zeros((5 * 256, 5 * 256))
for a in range(5):
    for b in range(5):
        t = np.asarray(Image.open(f'{src}t_{9507 + a}_{6139 + b}.png').convert('RGB')).astype(float)
        big[b * 256:b * 256 + 256, a * 256:a * 256 + 256] = t[..., 0] * 256 + t[..., 1] + t[..., 2] / 256 - 32768
for _ in range(3):  # the survey sees modern roofs and roads; soften them
    big = (big + np.roll(big, 1, 0) + np.roll(big, -1, 0) + np.roll(big, 1, 1) + np.roll(big, -1, 1)) / 5

pts = [(p['lon'], p['lat']) for w in (963913184, 23276324, 23276385, 23276399) for p in ways[w]['geometry']]
xy = np.array([((lo - LON0) * KX, (la - LAT0) * KY) for lo, la in pts])
s = np.r_[0, np.cumsum(np.hypot(*np.diff(xy, axis=0).T))]
FROM, STEP, COUNT = 1300 - 400, 10, 134          # play runs from 1300 m to 1540 m; the rest is scenery at both ends
at = FROM + STEP * np.arange(COUNT)
line = np.c_[np.interp(at, s, xy[:, 0]), np.interp(at, s, xy[:, 1])]
for _ in range(6):
    line[1:-1] = (line[:-2] + 2 * line[1:-1] + line[2:]) / 4
grids = {}
for name, half, n in (('near', 620, 104), ('far', 4600, 92)):
    a = np.linspace(-half, half, n)
    gx, gy = np.meshgrid(a, a)                     # rows run south to north
    grids[name] = (half, n, np.round(heights(gx, gy) * 10).astype('<i2'))
b64 = lambda a: base64.b64encode(a.tobytes()).decode()
with open(out, 'w') as f:
    f.write('// Made by making/ground.py. Wall line: OpenStreetMap contributors, ODbL. Heights: Terrain Tiles (AWS open data).\n')
    f.write('const GROUND = {\n')
    f.write(f'  step: {STEP}, before: 400, line: "{b64(np.round(line * 10).astype("<i2"))}",\n')
    for k, (h, n, g) in grids.items():
        f.write(f'  {k}: {{ half: {h}, n: {n}, h: "{b64(g)}" }},\n')
    f.write('};\n')
print('wall points', len(line), 'near', grids['near'][2].min() / 10, grids['near'][2].max() / 10, 'far', grids['far'][2].min() / 10, grids['far'][2].max() / 10)
