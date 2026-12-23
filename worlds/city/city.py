"""Build a walled city from an attack on a test suite, and render it.

blender -b --factory-startup -P worlds/city/city.py -- RESULT.json OUT.png --assets DIR

Every wall section is one deliberate mistake, in code order around the ring,
starting at the bridge and running to the right. A check failed or the test
crashed: the section stands. Nothing noticed: the section is down and the city
burns behind it. A tower means more checks failed on the same mistake, on a log
scale. The river, hills, trees and houses are scenery and measure nothing.
"""
import argparse, json, math, random, sys
import bpy
import numpy as np
from mathutils import Matrix, Vector, noise

args = argparse.ArgumentParser()
args.add_argument('result'); args.add_argument('out'); args.add_argument('--assets', required=True)
args.add_argument('--width', type=int, default=1920); args.add_argument('--height', type=int, default=1080)
args.add_argument('--samples', type=int, default=96); args.add_argument('--blend')
args.add_argument('--map', help='write where each section lands in the picture, as fractions from the top left')
args.add_argument('--turn', type=float, default=0.0, help='turn the ring, in degrees')
a = args.parse_args(sys.argv[sys.argv.index('--') + 1:])

RING, WALL_H, WALL_T, HILL = 150.0, 13.0, 4.2, 24.0
rng = random.Random(713)
bpy.ops.wm.read_factory_settings(use_empty=True)
scene = bpy.context.scene
root = scene.collection

# The attack groups its results by kind of mistake. Walk the code instead. page.mjs sorts the same way.
results = sorted(json.load(open(a.result))['results'], key=lambda r: (r['line'], r['column']))
def noticed(r):
    # A test that fell over noticed the mistake, but falling over is not a check.
    if not r['noticed']: return 0
    return max(1, len([i for i in r['noticed'] if not i.endswith(':stopped')]))
counts = [noticed(r) for r in results]
N = len(counts)

# ---------------------------------------------------------------- land

def road_x(y): return 9 * math.sin(y / 60.0) - 4

def river_y(x): return -192 + 16 * math.sin(x / 88.0) + 7 * math.sin(x / 31.0 + 1)

def land(x, y):
    r = math.hypot(x, y)
    hill = HILL * math.exp(-(r / 74.0) ** 2)
    rough = 0.0 if r < RING + 12 else min(1.0, (r - RING - 12) / 90.0)
    z = hill + rough * (6.0 * noise.noise((x / 95, y / 95, 3.1)) + 2.2 * noise.noise((x / 31, y / 31, 7.7)))
    if y > 60: z += max(0, r - 230) * 0.075 * rough
    if r > RING + 8: z += 1.1 * noise.noise((x / 9, y / 9, 1.7)) + .5 * noise.noise((x / 3.6, y / 3.6, 5.2))
    bank = abs(y - river_y(x))
    z -= 10.0 * math.exp(-(bank / 17.0) ** 4)
    return z

def mesh(name, verts, faces, mats=(), uvs=None, index=None, smooth=False):
    m = bpy.data.meshes.new(name); m.from_pydata(verts, [], faces); m.validate()
    for mat in mats: m.materials.append(mat)
    if uvs:
        layer = m.uv_layers.new(name='UVMap')
        flat = [c for face in uvs for uv in face for c in uv]
        if len(flat) == len(layer.data) * 2: layer.data.foreach_set('uv', flat)
    if index: m.polygons.foreach_set('material_index', index)
    if smooth: m.polygons.foreach_set('use_smooth', [True] * len(m.polygons))
    m.update(); return m

def put(data, name=None, matrix=None):
    o = bpy.data.objects.new(name or data.name, data)
    if matrix is not None: o.matrix_world = matrix
    root.objects.link(o); return o

# ---------------------------------------------------------------- materials

def image(path, color):
    im = bpy.data.images.load(f'{a.assets}/{path}', check_existing=True)
    if not color: im.colorspace_settings.name = 'Non-Color'
    return im

class Nodes:
    def __init__(self, name):
        self.mat = bpy.data.materials.new(name); self.mat.use_nodes = True
        self.t = self.mat.node_tree; self.t.nodes.clear()
        self.out = self.t.nodes.new('ShaderNodeOutputMaterial')
    def add(self, kind, **props):
        inputs = props.pop('inputs', {}); n = self.t.nodes.new(kind)
        for k, v in props.items(): setattr(n, k, v)
        for k, v in inputs.items():
            if hasattr(v, 'is_output'): self.t.links.new(v, n.inputs[k])
            else: n.inputs[k].default_value = v
        return n
    def math(self, op, x, y=0.0, clamp=False):
        return self.add('ShaderNodeMath', operation=op, use_clamp=clamp, inputs={0: x, 1: y}).outputs[0]
    def mix(self, fac, x, y):
        n = self.add('ShaderNodeMix', data_type='RGBA'); s = self.t.links
        for i, v in ((0, fac), (6, x), (7, y)):
            if hasattr(v, 'is_output'): s.new(v, n.inputs[i])
            else: n.inputs[i].default_value = v
        return n.outputs[2]
    def scan(self, folder, scale, where, tint=None, bump=1.0):
        """Color, roughness and normal from one scanned material."""
        box = where != 'UV'
        co = self.add('ShaderNodeTexCoord').outputs['Object' if box else 'UV'] if where != 'world' else self.add('ShaderNodeNewGeometry').outputs['Position']
        mapped = self.add('ShaderNodeMapping', inputs={0: co, 3: (1 / scale,) * 3}).outputs[0]
        def tex(kind, color):
            n = self.add('ShaderNodeTexImage', inputs={0: mapped}); n.image = image(f'{folder}/{kind}.jpg', color)
            if box: n.projection = 'BOX'; n.projection_blend = 0.25
            return n.outputs[0]
        color = tex('Diffuse', True)
        if tint: color = self.add('ShaderNodeMix', data_type='RGBA', blend_type='MULTIPLY', inputs={0: 1.0, 6: color, 7: (*tint, 1)}).outputs[2]
        height = tex('Displacement', False)
        normal = self.add('ShaderNodeBump', inputs={'Strength': bump, 'Distance': 0.35, 'Height': height}).outputs[0]
        return color, tex('Rough', False), normal
    def snowed(self, base, amount, scale=0.16, steep=0.45):
        """Settle snow on whatever faces up, broken by noise."""
        color, rough, normal = base
        up = self.add('ShaderNodeSeparateXYZ', inputs={0: self.add('ShaderNodeNewGeometry').outputs['Normal']}).outputs[2]
        pos = self.add('ShaderNodeNewGeometry').outputs['Position']
        n = self.add('ShaderNodeTexNoise', inputs={'Vector': pos, 'Scale': scale, 'Detail': 6.0, 'Roughness': 0.65}).outputs[0]
        lie = self.math('SUBTRACT', self.math('ADD', self.math('MULTIPLY', up, 1.0), self.math('MULTIPLY', n, 1.1)), self.math('SUBTRACT', steep + 1.0, amount))
        lie = self.math('MULTIPLY', lie, 4.5, clamp=True)
        white = (0.50, 0.58, 0.71, 1)
        return self.mix(lie, color, white), self.add('ShaderNodeMix', inputs={0: lie, 2: rough, 3: 0.55}).outputs[0], normal
    def surface(self, base, **extra):
        color, rough, normal = base
        s = self.add('ShaderNodeBsdfPrincipled', inputs={'Base Color': color, 'Roughness': rough, 'Normal': normal, **extra})
        self.t.links.new(s.outputs[0], self.out.inputs[0]); return self.mat

def scanned(name, folder, scale, where='Object', tint=None, snow=None, bump=1.0, steep=0.45):
    n = Nodes(name); base = n.scan(folder, scale, where, tint, bump)
    return n.surface(n.snowed(base, snow, steep=steep) if snow is not None else base)

def glow(name, color, strength):
    n = Nodes(name); e = n.add('ShaderNodeEmission', inputs={0: (*color, 1), 1: strength})
    n.t.links.new(e.outputs[0], n.out.inputs[0]); return n.mat

STONE = scanned('wall stone', 'medieval_blocks_02', 5.0, 'world', (.74, .73, .74), .24, 1.8)
KEEP = scanned('keep stone', 'medieval_wall_01', 6.0, 'Object', (.60, .60, .64), .22, 1.6)
SLATE = scanned('slate', 'roof_slates_02', 4.0, 'UV', (.62, .70, .86), .34, 1.3)
CLAY = scanned('clay', 'clay_roof_tiles_02', 4.0, 'UV', (.92, .60, .47), .30, 1.3)
GREY = scanned('grey tile', 'grey_roof_tiles_02', 4.0, 'UV', (.80, .78, .80), .36, 1.3)
PLASTER = [scanned(f'plaster {i}', 'medieval_wall_01', 7.0, 'Object', t, None, .4) for i, t in enumerate([(1.5, 1.35, 1.1), (1.25, 1.02, .78), (1.1, 1.08, 1.05)])]
TIMBER = scanned('timber', 'medieval_wood', 2.5, 'Object', (.42, .32, .25))
ROCK = scanned('rock', 'rock_face_03', 60.0, 'world', (.66, .72, .82), .52, 2.0, .62)
CHAR = scanned('charred', 'medieval_wood', 2.5, 'Object', (.07, .06, .06))
WINDOW = glow('window', (1.0, .47, .13), 4.2)

def ground():
    n = Nodes('ground')
    grass = n.scan('aerial_grass_rock', 34.0, 'world', (.60, .64, .56)); stone = n.scan('cobblestone_floor_001', 5.0, 'world', (.62, .60, .60))
    pos = n.add('ShaderNodeNewGeometry').outputs['Position']; xyz = n.add('ShaderNodeSeparateXYZ', inputs={0: pos})
    flat = n.add('ShaderNodeCombineXYZ', inputs={0: xyz.outputs[0], 1: xyz.outputs[1]}).outputs[0]
    r = n.add('ShaderNodeVectorMath', operation='LENGTH', inputs={0: flat}).outputs[1]
    town = n.math('MULTIPLY', n.math('SUBTRACT', RING + 3, r), .25, clamp=True)
    color = n.mix(town, grass[0], stone[0])
    y = xyz.outputs[1]
    bend = n.math('SUBTRACT', n.math('MULTIPLY', n.math('SINE', n.math('DIVIDE', y, 60.0)), 9.0), 4.0)
    off = n.math('ABSOLUTE', n.math('SUBTRACT', xyz.outputs[0], bend))
    road = n.math('MULTIPLY', n.math('MULTIPLY', n.math('SUBTRACT', 6.5, off), .45, True), n.math('LESS_THAN', y, -RING))
    trod = n.math('MULTIPLY', n.math('SUBTRACT', RING + 17, r), .07, True)
    worn = n.math('MAXIMUM', n.math('MULTIPLY', road, .95), n.math('MULTIPLY', trod, .8))
    snow = n.snowed((n.mix(road, color, (.075, .058, .046, 1)), grass[1], grass[2]), n.math('SUBTRACT', .30, n.math('MULTIPLY', worn, .55)), .075, .60)
    return n.surface(snow)

def water():
    n = Nodes('river')
    pos = n.add('ShaderNodeNewGeometry').outputs['Position']
    h = n.add('ShaderNodeTexNoise', inputs={'Vector': pos, 'Scale': .32, 'Detail': 4.0}).outputs[0]
    b = n.add('ShaderNodeBump', inputs={'Strength': .16, 'Distance': .6, 'Height': h}).outputs[0]
    return n.surface(((.006, .016, .024, 1), .07, b), **{'IOR': 1.33})

# ---------------------------------------------------------------- terrain

def grid(name, x0, x1, y0, y1, nx, ny, f, mat):
    xs, ys = np.linspace(x0, x1, nx), np.linspace(y0, y1, ny)
    v = [(x, y, f(x, y)) for y in ys for x in xs]
    q = [(j * nx + i, j * nx + i + 1, (j + 1) * nx + i + 1, (j + 1) * nx + i) for j in range(ny - 1) for i in range(nx - 1)]
    return put(mesh(name, v, q, [mat], smooth=True))

grid('land', -640, 640, -420, 760, 720, 660, land, ground())
put(mesh('river', [(-700, -300, -4.2), (700, -300, -4.2), (700, -120, -4.2), (-700, -120, -4.2)], [(0, 1, 2, 3)], [water()]))

def peaks(x, y):
    far = min(1.0, max(0.0, (y - 620) / 620))
    v, amp, f = 0.0, 1.0, 1 / 560.0
    for o in range(8):
        s = 1 - abs(noise.noise((x * f + 11.3, y * f + 4.7, o * 3.1))); v += amp * s * s; amp *= .47; f *= 2.03
    dip = 1 - .42 * math.exp(-((x - 120) / 420.0) ** 2)
    return -14 + far * dip * (v - .72) * 330
grid('mountains', -2300, 2300, 600, 3000, 620, 330, peaks, ROCK)

# ---------------------------------------------------------------- the wall

class Block:
    """Collect boxes and prisms into one mesh."""
    def __init__(self): self.v, self.f, self.uv, self.m = [], [], [], []
    def poly(self, pts, uv=None, mat=0):
        i = len(self.v); self.v += [tuple(p) for p in pts]; self.f.append(tuple(range(i, i + len(pts))))
        self.uv.append(uv or [(0, 0)] * len(pts)); self.m.append(mat)
    def box(self, M, x, y, z, mat=0, jitter=0.0):
        """x, y, z are (low, high) pairs in the frame M."""
        j = lambda: rng.uniform(-jitter, jitter)
        c = [M @ Vector((x[i] + j(), y[k] + j(), z[l] + j())) for l in (0, 1) for k in (0, 1) for i in (0, 1)]
        for q in ((0, 2, 3, 1), (4, 5, 7, 6), (0, 1, 5, 4), (2, 6, 7, 3), (0, 4, 6, 2), (1, 3, 7, 5)):
            self.poly([c[k] for k in q], mat=mat)
    def cone(self, M, r, z0, z1, sides=12, mat=0, r1=0.0):
        for k in range(sides):
            t0, t1 = 2 * math.pi * k / sides, 2 * math.pi * (k + 1) / sides
            p = [M @ Vector((r * math.cos(t), r * math.sin(t), z0)) for t in (t0, t1)]
            u0, u1, s = r * t0, r * t1, math.hypot(r - r1, z1 - z0)
            if r1:
                q = [M @ Vector((r1 * math.cos(t), r1 * math.sin(t), z1)) for t in (t1, t0)]
                self.poly([*p, *q], [(u0, 0), (u1, 0), (u1, s), (u0, s)], mat)
            else: self.poly([*p, M @ Vector((0, 0, z1))], [(u0, 0), (u1, 0), ((u0 + u1) / 2, s)], mat)
    def done(self, name, mats): return mesh(name, self.v, self.f, mats, self.uv, self.m)

turn = math.radians(a.turn) - math.pi / 2
arc = 2 * math.pi / N
half = RING * math.tan(arc / 2) + .06
def section(i):
    t = turn + arc * (i + .5); p = Vector((RING * math.cos(t), RING * math.sin(t), 0)); p.z = land(p.x, p.y) - 1.5
    return Matrix.Translation(p) @ Matrix.Rotation(t - math.pi / 2, 4, 'Z'), t   # local +y points out of the city

wall, rubble, gaps = Block(), Block(), []
for i, n in enumerate(counts):
    M, t = section(i)
    if not n:
        gaps.append((i, M, t))
        for _ in range(26):
            s = rng.uniform(.25, .95) * rng.uniform(.6, 1.15)
            R = M @ Matrix.Translation((rng.uniform(-half, half), rng.gauss(0, 2.6), 1.5 + rng.uniform(-.1, .55))) @ Matrix.Rotation(rng.uniform(0, 6.3), 4, Vector((rng.random(), rng.random(), rng.random())).normalized())
            rubble.box(R, (-s, s), (-s * .7, s * .7), (-s * .55, s * .55), jitter=.12 * s)
        continue
    T, H = WALL_T / 2, WALL_H + 1.5
    wall.box(M, (-half, half), (-T, T), (0, H))
    wall.box(M, (-half, half), (-T - .45, T + .45), (0, 3.2))                    # footing
    wall.box(M, (-half, half), (T, T + .5), (H - 1.1, H - .35))                  # outer string course
    for x in (-half * .55, half * .55):                                         # battlements
        wall.box(M, (x - .72, x + .72), (T - .75, T + .35), (H, H + 1.9))
    wall.box(M, (-half, half), (-T, -T + .4), (H, H + .8))
    if n > 1:                                                                   # more checks on the same mistake
        tall = 3.4 * math.log2(n) + 2
        w = 1.35
        wall.box(M, (-w, w), (-w, w), (H, H + tall))
        wall.box(M, (-w - .3, w + .3), (-w - .3, w + .3), (H + tall, H + tall + .7))
        wall.cone(M @ Matrix.Rotation(math.pi / 4, 4, 'Z'), w * 1.62, H + tall + .7, H + tall + 4.2, 4, 1)
    for side in (-1, 1):                                                        # a broken edge where the next section fell
        if not counts[(i + side) % N]:
            for k in range(9):
                z = rng.uniform(0, H * .8); s = rng.uniform(.35, .8)
                wall.box(M @ Matrix.Translation((side * (half + s * .3), rng.uniform(-T + .4, T - .4), z)), (-s, s), (-s, s), (-s * .6, s * .6), jitter=.1)
put(wall.done('wall', [STONE, SLATE])); put(rubble.done('rubble', [STONE]))

# ---------------------------------------------------------------- houses

def house(seed, burnt=False):
    r = random.Random(seed); b = Block(); I = Matrix.Identity(4)
    w, d = r.uniform(5.2, 7.4), r.uniform(7.5, 12.5); h1, h2 = r.uniform(2.6, 3.2), r.choice([2.6, 2.8, 5.2]); jut = r.uniform(.25, .55)
    x, y = w / 2, d / 2
    b.box(I, (-x, x), (-y, y), (-3, h1), 0)
    X, Y, top = x + jut, y + jut * .6, h1 + h2
    b.box(I, (-X, X), (-Y, Y), (h1, top), 1)
    pitch = r.uniform(.95, 1.35); rise = X * pitch; e = .55
    def beam(p, q, s=.13):
        p, q = Vector(p), Vector(q); L = (q - p).length; Z = (q - p).normalized()
        A = Vector((0, 1, 0)) if abs(Z.y) < .9 else Vector((1, 0, 0)); U = Z.cross(A).normalized(); V = Z.cross(U)
        M = Matrix((( *U, 0), (*V, 0), (*Z, 0), (0, 0, 0, 1))).transposed(); M.translation = p
        b.box(M, (-s, s), (-s, s), (0, L), 2)
    for sx in (-1, 1):
        n = max(3, int(d / 2.1))
        for k in range(n + 1):
            yy = -Y + 2 * Y * k / n; beam((sx * X, yy, h1), (sx * X, yy, top))
        for z in (h1, top - .05, (h1 + top) / 2): beam((sx * X, -Y, z), (sx * X, Y, z))
        beam((sx * X, -Y, h1), (sx * X, -Y + 2 * Y / n, top)); beam((sx * X, Y, h1), (sx * X, Y - 2 * Y / n, top))
    for sy in (-1, 1):
        for k in range(5):
            xx = -X + 2 * X * k / 4; beam((xx, sy * Y, h1), (xx, sy * Y, top + rise * (1 - abs(xx) / X) * .96))
        for z in (h1, top, (h1 + top) / 2): beam((-X, sy * Y, z), (X, sy * Y, z))
        b.poly([(-X, sy * Y, top), (X, sy * Y, top), (0, sy * Y, top + rise)][::sy], mat=1)
        beam((-X * .6, sy * (Y + .02), top + rise * .38), (X * .6, sy * (Y + .02), top + rise * .38))
    s = math.hypot(X + e, (X + e) * pitch)
    for sx in (-1, 1):
        lo, hi, th = top - e * pitch, top + rise, .28
        A, B, C, D = (sx * (X + e), -Y - e, lo), (sx * (X + e), Y + e, lo), (0, Y + e, hi), (0, -Y - e, hi)
        L = 2 * (Y + e); q = [A, B, C, D]; uv = [(0, 0), (L, 0), (L, s), (0, s)]
        up = [(p[0], p[1], p[2] + th) for p in q]
        b.poly(up if sx > 0 else up[::-1], uv if sx > 0 else uv[::-1], 3)
        b.poly(q[::-1] if sx > 0 else q, mat=2)
        for k in range(4): g = (k + 1) % 4; b.poly([q[k], q[g], up[g], up[k]], mat=2)
    b.box(I, (-.18, .18), (-Y - e, Y + e), (top + rise + .1, top + rise + .42), 3)
    if r.random() < .8:
        cy = r.uniform(-Y * .6, Y * .6); cx = r.choice([-1, 1]) * X * .38
        b.box(I, (cx - .45, cx + .45), (cy - .45, cy + .45), (top, top + rise + 1.5), 0); b.box(I, (cx - .58, cx + .58), (cy - .58, cy + .58), (top + rise + 1.5, top + rise + 1.75), 0)
    lit = 5
    for sx in (-1, 1):
        for k in range(int(d / 2.4)):
            yy = -Y + 1.5 + k * 2.3
            for z in (h1 + .75, *((h1 + 3.4,) if h2 > 5 else ())):
                on = r.random() < (.34 if not burnt else 1)
                b.box(I, (sx * X - .06, sx * X + .06), (yy - .42, yy + .42), (z, z + 1.05), lit if on else 4)
    for sy in (-1, 1):
        for xx in (-X * .45, X * .45):
            b.box(I, (xx - .4, xx + .4), (sy * Y - .06, sy * Y + .06), (h1 + .75, h1 + 1.8), lit if r.random() < .4 or burnt else 4)
    roof = r.choice([SLATE, SLATE, GREY, CLAY, CLAY]) if not burnt else CHAR
    return b.done(f'house {seed}', [KEEP, r.choice(PLASTER) if not burnt else CHAR, TIMBER if not burnt else CHAR, roof, CHAR, WINDOW])

homes = [house(k) for k in range(26)]; ruins = [house(100 + k, True) for k in range(6)]
gap_at = [Vector((RING * math.cos(t), RING * math.sin(t))) for _, _, t in gaps]
burning = []
def near_gap(p): return min((g - p).length for g in gap_at) if gap_at else 1e9
r = 34.0
while r < RING - 9:
    n = max(6, int(2 * math.pi * r / 10.4)); off = random.Random(int(r * 10)).random() * 6
    avenues = [math.radians(d) + turn for d in (0, 72, 144, 216, 288)]
    for k in range(n):
        rng = random.Random(int(r * 10) * 1000 + k)     # each plot rolls its own dice, so another result moves no house
        t = off + 2 * math.pi * k / n + rng.gauss(0, .012)
        if any(abs(math.remainder(t - v, 2 * math.pi)) * r < 5.2 for v in avenues): continue
        rr = r + rng.gauss(0, .9); x, y = rr * math.cos(t), rr * math.sin(t); p = Vector((x, y))
        luck = rng.random(); close = r > RING - 40 and near_gap(p) < 30
        face = t + (0 if rng.random() < .62 else math.pi / 2) + rng.gauss(0, .07)
        s = rng.uniform(.9, 1.12)
        M = Matrix.Translation((x, y, land(x, y))) @ Matrix.Rotation(face, 4, 'Z') @ Matrix.Diagonal((s, s, s * rng.uniform(.95, 1.15), 1))
        hot = close and luck < .34
        put(rng.choice(ruins if hot else homes), 'house', M)
        if hot: burning.append(Vector((x, y, land(x, y) + 5)))
    r += 13.6

# ---------------------------------------------------------------- the citadel

rng = random.Random(1); k = Block(); base = Matrix.Translation((0, 0, land(0, 0) - 5)) @ Matrix.Rotation(math.radians(14), 4, 'Z')
def slit(M, x, y, z, along_x, h=1.9):
    if rng.random() < .42: k.box(M, (x - (.24 if along_x else .1), x + (.24 if along_x else .1)), (y - (.1 if along_x else .24), y + (.1 if along_x else .24)), (z, z + h), 2)
def mass(M, x, y, z0, z1, bays, spire=0.0):
    """A stone volume with buttresses, string courses, slits and a parapet."""
    k.box(M, (-x, x), (-y, y), (z0, z1))
    for f in (.36, .70): k.box(M, (-x - .3, x + .3), (-y - .3, y + .3), (z0 + (z1 - z0) * f, z0 + (z1 - z0) * f + .55))
    k.box(M, (-x - .7, x + .7), (-y - .7, y + .7), (z1 - .5, z1 + .7))
    for q in range(bays + 1):
        u = -1 + 2 * q / bays
        for g in (-1, 1):
            for f, out in ((.55, 1.5), (.86, .8)):
                top = z0 + (z1 - z0) * f
                k.box(M, (u * x - .6, u * x + .6), sorted((g * y, g * (y + out))), (z0, top)); k.box(M, sorted((g * x, g * (x + out))), (u * y - .6, u * y + .6), (z0, top))
            if q < bays:
                m = u + 1 / bays
                for f in (.18, .46, .78): slit(M, m * x, g * (y + .02), z0 + (z1 - z0) * f, True); slit(M, g * (x + .02), m * y, z0 + (z1 - z0) * f, False)
    for sx in np.arange(-x, x + .1, 1.9):
        for g in (-y - .3, y + .3): k.box(M, (sx - .5, sx + .5), (g - .35, g + .35), (z1 + .7, z1 + 1.9))
    for sy in np.arange(-y, y + .1, 1.9):
        for g in (-x - .3, x + .3): k.box(M, (g - .35, g + .35), (sy - .5, sy + .5), (z1 + .7, z1 + 1.9))
    if spire:
        R = M @ Matrix.Rotation(math.pi / 8, 4, 'Z'); w = min(x, y)
        k.cone(R, w * 1.02, z1 + .7, z1 + spire, 8, 1)
        for u in (-1, 1):
            for v in (-1, 1): k.cone(M @ Matrix.Translation((u * (x - .3), v * (y - .3), 0)), .85, z1 + .7, z1 + 3.2, 6, 0, .75); k.cone(M @ Matrix.Translation((u * (x - .3), v * (y - .3), 0)), 1.0, z1 + 3.2, z1 + spire * .38, 6, 1)
at = lambda x, y, turn=0: base @ Matrix.Translation((x, y, 0)) @ Matrix.Rotation(math.radians(turn), 4, 'Z')
mass(at(0, 0), 25, 19, -4, 14, 9)                       # terrace
mass(at(-3, 1), 16, 11, 10, 31, 6)                      # great hall
b_roof = 12.0
for g in (-1, 1): k.poly([at(-3, 1) @ Vector(p) for p in ([(-16, g * 11.5, 31.6), (16, g * 11.5, 31.6), (16, 0, 31.6 + b_roof), (-16, 0, 31.6 + b_roof)][::-g])], [(0, 0), (32, 0), (32, 16), (0, 16)][::-g], 1)
for g in (-16, 16): k.poly([at(-3, 1) @ Vector(p) for p in ((g, -11, 31), (g, 11, 31), (g, 0, 31 + b_roof))])
mass(at(14, 3), 6.4, 6.4, 0, 58, 3, 30)                 # the great tower
mass(at(-20, -6), 4.6, 4.6, 0, 40, 2, 19)
mass(at(-17, 12), 3.8, 3.8, 0, 47, 2, 21)
mass(at(21, -14), 4.2, 4.2, 0, 27, 2, 0)
mass(at(-6, -17), 3.4, 3.4, 0, 25, 2, 12)
mass(at(4, 16), 3.2, 3.2, 0, 38, 2, 17)
put(k.done('citadel', [KEEP, SLATE, WINDOW]))

# A bridge on the road in
k = Block(); by = river_y(road_x(-192)); bx = road_x(by); B = Matrix.Translation((bx, by, 0))
k.box(B, (-4.2, 4.2), (-25, 25), (-1.2, .9))
for g in (-4.2, 4.2):
    k.box(B, (g - .35, g + .35), (-25, 25), (.9, 2.0))
    for v in range(-24, 25, 4): k.box(B, (g - .55, g + .55), (v - .55, v + .55), (.9, 2.7))
for v in (-13, 0, 13): k.box(B, (-5.2, 5.2), (v - 1.8, v + 1.8), (-9, -1.0)); k.cone(B @ Matrix.Translation((-5.2, v, 0)), 1.8, -9, -.6, 8, 0, 1.5); k.cone(B @ Matrix.Translation((5.2, v, 0)), 1.8, -9, -.6, 8, 0, 1.5)
put(k.done('bridge', [STONE]))

# ---------------------------------------------------------------- fire and smoke

def volume(name, smoke):
    n = Nodes(name)
    o = n.add('ShaderNodeTexCoord').outputs['Object']; z = n.add('ShaderNodeSeparateXYZ', inputs={0: o}).outputs[2]
    seed = n.math('MULTIPLY', n.add('ShaderNodeObjectInfo').outputs['Random'], 90.0)
    def cloud(stretch, scale, detail, shift=0.0):
        w = n.add('ShaderNodeVectorMath', operation='MULTIPLY', inputs={0: o, 1: stretch}).outputs[0]
        w = n.add('ShaderNodeVectorMath', operation='ADD', inputs={0: w, 1: n.add('ShaderNodeCombineXYZ', inputs={1: shift, 2: seed}).outputs[0]}).outputs[0]
        return n.add('ShaderNodeTexNoise', inputs={'Vector': w, 'Scale': scale, 'Detail': detail, 'Roughness': .62})
    # Push the axis sideways as it climbs, so nothing rises in a straight line.
    push = n.add('ShaderNodeVectorMath', operation='SUBTRACT', inputs={0: cloud((1, 1, 1.4), 1.5, 2.0, 31.0).outputs[1], 1: (.5, .5, .5)}).outputs[0]
    push = n.add('ShaderNodeVectorMath', operation='SCALE', inputs={0: push, 'Scale': n.math('MULTIPLY', z, 1.5 if not smoke else 1.1)}).outputs[0]
    s = n.add('ShaderNodeSeparateXYZ', inputs={0: n.add('ShaderNodeVectorMath', operation='ADD', inputs={0: o, 1: push}).outputs[0]})
    r = n.add('ShaderNodeVectorMath', operation='LENGTH', inputs={0: n.add('ShaderNodeCombineXYZ', inputs={0: s.outputs[0], 1: s.outputs[1]}).outputs[0]}).outputs[1]
    if smoke:
        width = n.math('ADD', .13, n.math('MULTIPLY', z, .62))
        f = cloud((3.0, 3.0, 4.2), 1.6, 7.0).outputs[0]
        body = n.math('SUBTRACT', n.math('MULTIPLY', f, 2.3), n.math('ADD', .55, n.math('DIVIDE', r, width)))
        thin = n.math('DIVIDE', .0075, n.math('MULTIPLY', width, width))
        fade = n.math('MULTIPLY', n.math('MULTIPLY', n.math('SUBTRACT', 1.0, z, True), 2.2, True), n.math('MULTIPLY', z, 14.0, True))
        dens = n.math('MULTIPLY', n.math('MULTIPLY', body, 3.0, True), n.math('MULTIPLY', fade, thin))
        v = n.add('ShaderNodeVolumePrincipled', inputs={'Color': (.30, .27, .27, 1), 'Density': dens, 'Anisotropy': .35})
    else:
        f = cloud((1.5, 1.5, .85), 1.9, 6.0).outputs[0]
        edge = n.math('SUBTRACT', n.math('MULTIPLY', f, 2.5), n.math('ADD', .62, n.math('ADD', n.math('MULTIPLY', r, .95), n.math('MULTIPLY', z, .85))))
        heat = n.math('MULTIPLY', edge, 2.6, True)
        ramp = n.add('ShaderNodeValToRGB', inputs={0: heat}); e = ramp.color_ramp.elements
        e[0].color = (.75, .035, .002, 1); e[1].color = (1, .50, .12, 1); m = e.new(.5); m.color = (1, .17, .012, 1)
        v = n.add('ShaderNodeEmission', inputs={0: ramp.outputs[0], 1: n.math('MULTIPLY', n.math('POWER', heat, 1.4), 2.3)})
    n.t.links.new(v.outputs[0], n.out.inputs['Volume']); return n.mat

def drum(name, mat, bottom, top, tall=1.0):
    b = Block(); b.cone(Matrix.Identity(4), bottom, 0, tall, 14, 0, top)
    ring = lambda q, z: [(q * math.cos(2 * math.pi * i / 14), q * math.sin(2 * math.pi * i / 14), z) for i in range(14)]
    b.poly(ring(bottom, 0)[::-1]); b.poly(ring(top, tall)); return b.done(name, [mat])
flame, smoke = drum('flame', volume('fire', False), 1.0, .75), drum('smoke', volume('smoke', True), 1.0, 1.0)

def lamp(p, watts, size, color=(1.0, .36, .09)):
    l = bpy.data.lights.new('fire light', 'POINT'); l.energy = watts; l.color = color; l.shadow_soft_size = size
    o = bpy.data.objects.new('fire light', l); o.location = p; root.objects.link(o)

for i, M, t in gaps:
    inside = M @ Vector((rng.uniform(-1, 1), -rng.uniform(3, 7), 1.2))
    h = rng.choice([8, 10, 13, 17]) * rng.uniform(.8, 1.2); w = rng.uniform(3.6, 5.8)
    put(flame, 'flame', Matrix.Translation(inside) @ Matrix.Rotation(rng.uniform(0, 6.3), 4, 'Z') @ Matrix.Diagonal((w, w, h, 1)))
    lamp(inside + Vector((0, 0, 5)), rng.uniform(1300, 2500), 1.8)
for p in burning:
    h = rng.uniform(13, 24); w = rng.uniform(5.5, 8.5)
    put(flame, 'flame', Matrix.Translation(p) @ Matrix.Diagonal((w, w, h, 1))); lamp(p + Vector((0, 0, 5)), rng.uniform(1600, 3600), 2.0)
wind = Matrix.Identity(4); wind[0][2] = .95; wind[1][2] = .55
# Few and thin: smoke is mood here, and must not hide the wall.
for p in burning[::6]:
    w, h = rng.uniform(34, 52), rng.uniform(90, 150)
    put(smoke, 'smoke', Matrix.Translation(p) @ wind @ Matrix.Diagonal((w, w, h, 1)))

# ---------------------------------------------------------------- trees

rng = random.Random(2)
def borrow(path):
    with bpy.data.libraries.load(path) as (src, dst): dst.objects = src.objects
    return [o for o in dst.objects if o and o.type == 'MESH' and not o.name.lower().startswith('ground')]
trees = []
for name in ('fir_tree_01',):
    try: trees += borrow(f'{a.assets}/{name}/{name}.blend')
    except Exception as error: print('no trees from', name, error)
kinds = sorted({(o.data.name, max(o.dimensions), len(o.data.polygons)) for o in trees}); print('tree meshes', kinds)
whole = [o for o in trees if o.name.split('.')[0].endswith('LOD2') and max(o.dimensions) > 10]
if whole:
    placed = 0
    while placed < 7500:
        x, y = rng.uniform(-620, 620), rng.uniform(-330, 740); q = math.hypot(x, y)
        if q < RING + 24 or abs(y - river_y(x)) < 24 or (y < 0 and abs(x - road_x(y)) < 13): continue
        if y < -236 and abs(x) < 62: continue
        if noise.noise((x / 85, y / 85, 9.0)) < (.02 if y < 40 else -.10) + .10 * rng.random(): continue
        src = rng.choice(whole); s = rng.uniform(8, 19) / max(src.dimensions)
        put(src.data, 'fir', Matrix.Translation((x, y, land(x, y) - .3)) @ Matrix.Rotation(rng.uniform(0, 6.3), 4, 'Z') @ Matrix.Diagonal((s, s, s, 1))); placed += 1

# ---------------------------------------------------------------- light and camera

world = bpy.data.worlds.new('dusk'); scene.world = world; world.use_nodes = True; t = world.node_tree
sky = t.nodes.new('ShaderNodeTexEnvironment'); sky.image = bpy.data.images.load(f'{a.assets}/qwantani_dusk_2_puresky.hdr')
spin = t.nodes.new('ShaderNodeMapping'); spin.inputs[2].default_value = (0, 0, math.radians(200)); co = t.nodes.new('ShaderNodeTexCoord')
cool = t.nodes.new('ShaderNodeMix'); cool.data_type = 'RGBA'; cool.blend_type = 'MULTIPLY'; cool.inputs[0].default_value = 1; cool.inputs[7].default_value = (.50, .68, 1.0, 1)
bg = next(n for n in t.nodes if n.type == 'BACKGROUND'); bg.inputs[1].default_value = .27
t.links.new(co.outputs['Generated'], spin.inputs[0]); t.links.new(spin.outputs[0], sky.inputs[0]); t.links.new(sky.outputs[0], cool.inputs[6]); t.links.new(cool.outputs[2], bg.inputs[0])
moon = bpy.data.lights.new('moon', 'SUN'); moon.energy = 3.0; moon.color = (.52, .70, 1.0); moon.angle = .02
fill = bpy.data.lights.new('fill', 'SUN'); fill.energy = .42; fill.color = (.46, .62, 1.0); fill.angle = .6
o = bpy.data.objects.new('fill', fill); o.rotation_euler = (math.radians(52), 0, math.radians(-38)); root.objects.link(o)
o = bpy.data.objects.new('moon', moon); o.rotation_euler = (math.radians(62), 0, math.radians(-142)); root.objects.link(o)

cam = bpy.data.cameras.new('camera'); eye = bpy.data.objects.new('camera', cam); root.objects.link(eye); scene.camera = eye
eye.location = (-34, -366, 92); target = Vector((2, 0, 31)); eye.rotation_euler = (target - eye.location).to_track_quat('-Z', 'Y').to_euler()
cam.lens = 33; cam.clip_end = 6000; cam.dof.use_dof = True; cam.dof.focus_distance = 262; cam.dof.aperture_fstop = .035

# ---------------------------------------------------------------- render

c = scene.cycles; scene.render.engine = 'CYCLES'; c.samples = a.samples; c.use_denoising = True; c.use_adaptive_sampling = True
c.max_bounces = 6; c.volume_bounces = 1; c.transparent_max_bounces = 24; c.sample_clamp_indirect = 6
prefs = bpy.context.preferences.addons['cycles'].preferences
try:
    prefs.compute_device_type = 'METAL'; prefs.get_devices()
    for d in prefs.devices: d.use = d.type == 'METAL'
    c.device = 'GPU'
except TypeError: pass
scene.render.resolution_x, scene.render.resolution_y = a.width, a.height
scene.view_settings.view_transform = 'AgX'; scene.view_settings.look = 'AgX - High Contrast'; scene.view_settings.exposure = .42
layer = scene.view_layers[0]; layer.use_pass_mist = True
world.mist_settings.start = 260; world.mist_settings.depth = 2700; world.mist_settings.falloff = 'LINEAR'

g = bpy.data.node_groups.new('finish', 'CompositorNodeTree'); scene.compositing_node_group = g
g.interface.new_socket('Image', in_out='OUTPUT', socket_type='NodeSocketColor')
L = g.nodes.new('CompositorNodeRLayers'); out = g.nodes.new('NodeGroupOutput')
air = g.nodes.new('ShaderNodeMix'); air.data_type = 'RGBA'; air.inputs[7].default_value = (.030, .058, .108, 1)
thin = g.nodes.new('ShaderNodeMath'); thin.operation = 'MULTIPLY'; thin.inputs[1].default_value = .80
g.links.new(L.outputs['Mist'], thin.inputs[0]); g.links.new(thin.outputs[0], air.inputs[0]); g.links.new(L.outputs['Image'], air.inputs[6])
shine = g.nodes.new('CompositorNodeGlare')
for key, value in (('Type', 'Bloom'), ('Threshold', 1.4), ('Strength', .32), ('Size', .55), ('Quality', 'High')):
    if key in shine.inputs:
        try: shine.inputs[key].default_value = value
        except TypeError as error: print('glare', key, error)
g.links.new(air.outputs[2], shine.inputs['Image']); g.links.new(shine.outputs['Image'], out.inputs[0])

print(f'{N} sections, {len(gaps)} down, {len(burning)} houses alight, {len(root.objects)} objects')
if a.map:
    from bpy_extras.object_utils import world_to_camera_view
    scene.render.resolution_x, scene.render.resolution_y = a.width, a.height; bpy.context.view_layer.update()
    spots = []
    for i, n in enumerate(counts):
        M, _ = section(i); p = [world_to_camera_view(scene, eye, M @ Vector((x, WALL_T / 2, z))) for x in (-half, half) for z in (1.5, WALL_H + 1.5)]
        xs, ys = [q.x for q in p], [1 - q.y for q in p]
        spots.append([round(v, 4) for v in (min(xs), min(ys), max(xs), max(ys), p[0].z)])
    json.dump(spots, open(a.map, 'w'))
if a.blend: bpy.ops.wm.save_as_mainfile(filepath=a.blend)
scene.render.image_settings.file_format = 'PNG'; scene.render.filepath = a.out
bpy.ops.render.render(write_still=True)
