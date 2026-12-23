"""Turn the downloaded CC0 scans into the small files the page carries.

  python3 -I assets.py <download dir> <out dir>

The download dir holds, from polyhaven.com (all CC0):
  japanese_camphor_bark_{diff,nor_gl,disp,arm}_4k.jpg   autumn_forest_01_2k.hdr
"""
import sys
import numpy as np
from PIL import Image, ImageFilter

src, out = sys.argv[1], sys.argv[2]
Image.MAX_IMAGE_PIXELS = None
X, Y, S = 1500, 900, 2048  # a piece of the 1.8 m scan with a good run of deep cracks


def bark():
    n = "japanese_camphor_bark"
    box = (X, Y, X + S, Y + S)
    d = Image.open(f"{src}/{n}_diff_4k.jpg").convert("RGB").crop(box)
    d.save(f"{out}/bark.webp", quality=72, method=6)
    nor = Image.open(f"{src}/{n}_nor_gl_4k.jpg").convert("RGB").crop(box)
    ao = Image.open(f"{src}/{n}_arm_4k.jpg").convert("RGB").crop(box).split()[0]
    r, g, _ = nor.split()  # the third channel can be worked out, so carry shade in it
    Image.merge("RGB", (r, g, ao)).save(f"{out}/bark_n.webp", quality=74, method=6)
    h = Image.open(f"{src}/{n}_disp_4k.jpg").convert("L").crop(box).resize((512, 512), Image.LANCZOS)
    a = np.asarray(h, np.float32)
    lo, hi = np.percentile(a, [0.5, 99.5])
    Image.fromarray(np.uint8(np.clip((a - lo) / (hi - lo), 0, 1) * 255)).save(f"{out}/bark_h.webp", quality=85, method=6)


def read_hdr(path):
    f = open(path, "rb")
    while f.readline().strip():
        pass
    h, w = [int(v) for v in f.readline().split()[1::2]]
    b = np.frombuffer(f.read(), np.uint8)
    img = np.zeros((h, w, 4), np.uint8)
    p = 0
    for y in range(h):
        assert b[p] == 2 and b[p + 1] == 2, "expected run-length rows"
        p += 4
        for c in range(4):
            x = 0
            while x < w:
                n = int(b[p]); p += 1
                if n > 128:
                    img[y, x:x + n - 128, c] = b[p]; p += 1; x += n - 128
                else:
                    img[y, x:x + n, c] = b[p:p + n]; p += n; x += n
    e = np.ldexp(1.0, img[..., 3].astype(int) - 136)
    return img[..., :3] * e[..., None]


def down(a, k):
    h, w, c = a.shape
    return a[:h // k * k, :w // k * k].reshape(h // k, k, w // k, k, c).mean((1, 3))


def forest():
    a = read_hdr(f"{src}/autumn_forest_01_2k.hdr").astype(np.float32)
    env = down(a, 8)  # 256 x 128
    m = np.clip(env.max(2) / 16.0, 1 / 255, 1)
    m = np.ceil(np.sqrt(m) * 255) / 255
    rgb = np.sqrt(np.clip(env / (16.0 * (m * m)[..., None]), 0, 1))
    Image.fromarray(np.uint8(np.dstack([rgb, m]) * 255 + 0.5), "RGBA").save(f"{out}/env.webp", lossless=True, exact=True)
    # what stands behind the tree, thrown far out of focus: average inside a disc, in light not in pixels
    view = np.roll(a, 300, 1)[250:640, 200:893]
    H, W = view.shape[:2]
    r = 15
    yy, xx = np.mgrid[-r:r + 1, -r:r + 1]
    k = (xx ** 2 + yy ** 2 <= r * r).astype(np.float32)
    k[(xx ** 2 + yy ** 2) > (r - 2) ** 2] *= 1.5
    k /= k.sum()
    pad = np.zeros((H, W, 3), np.float32) + view
    K = np.zeros((H, W), np.float32)
    K[:2 * r + 1, :2 * r + 1] = k
    K = np.roll(K, (-r, -r), (0, 1))
    F = np.fft.rfft2(K)
    b = np.stack([np.fft.irfft2(np.fft.rfft2(np.minimum(pad[..., c], 12)) * F, (H, W)) for c in range(3)], 2)
    b = np.clip(b, 0, None)[r:-r, r:-r]
    b = b / (1 + b * 0.55)
    im = Image.fromarray(np.uint8(np.clip(b, 0, 1) ** (1 / 2.2) * 255))
    im.resize((1024, 576), Image.BICUBIC).filter(ImageFilter.GaussianBlur(1)).save(f"{out}/forest.webp", quality=80, method=6)


{"bark": bark, "forest": forest}[sys.argv[3]]()
