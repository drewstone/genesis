"""Cut the recordings the games use into one small file per game.

python3 recordings.py DOWNLOADS [bees siege valley]

DOWNLOADS holds fs/<number>.mp3 (from freesound.org/s/<number>, all CC0) and in/<name>.m.wav (from github.com/sgossner/VCSL, CC0).
Needs numpy and ffmpeg. Writes recordings/<game>.mp3 and recordings/<game>.json: where each sound starts and how long it is, notes with
their true pitch, and the source of everything.

A tick at 0.05 s marks the start, because browsers disagree about how much silence an mp3 begins with. A loop is written with 0.15 s
of itself before and after, so it can be joined away from the edges."""
import glob, json, os, re, subprocess, sys
import numpy as np
SR = 48000; IN = sys.argv[1]; ONLY = sys.argv[2:]; HERE = os.path.dirname(os.path.abspath(__file__)) + '/recordings/'
WHO = dict(l.split('\t')[:2] for l in open(IN + '/fs/sources.tsv').read().split('\n') if '\t' in l)
used = {}
def raw(f, a=0, d=None): return np.frombuffer(subprocess.run(['ffmpeg', '-loglevel', 'error', '-ss', str(a), *(['-t', str(d)] if d else []), '-i', f, '-f', 'f32le', '-ac', '2', '-ar', str(SR), '-'], capture_output=True, check=True).stdout, dtype='<f4').reshape(-1, 2).astype(float)
def fs(i, a=0, d=None): used[f'https://freesound.org/s/{i}/'] = WHO[str(i)]; return raw(f'{IN}/fs/{i}.mp3', a, d)
def nice(n):
    def smooth(m):
        for p in (2, 3, 5):
            while m % p == 0: m //= p
        return m == 1
    n += 4800; return next(m for m in range(n, 2 * n) if smooth(m))
def eq(x, lo=0, hi=0):
    n = nice(len(x)); q = np.fft.rfftfreq(n, 1 / SR); g = np.ones(len(q))
    if lo: g /= np.sqrt(1 + (lo / np.maximum(q, 1e-3)) ** 4)
    if hi: g /= np.sqrt(1 + (q / hi) ** 4)
    return np.fft.irfft(np.fft.rfft(x, n, axis=0) * g[:, None], n, axis=0)[:len(x)]
def pitch(x, r): i = np.arange(int(len(x) / r)) * r; k = np.minimum(i.astype(int), len(x) - 2); f = (i - k)[:, None]; return x[k] * (1 - f) + x[k + 1] * f
def peak(x, v=.8): return x * v / (np.abs(x).max() + 1e-12)
def level(x, v): x = x * v / (np.sqrt((x ** 2).mean()) + 1e-12); a = np.abs(x); return np.where(a < .6, x, np.sign(x) * (.6 + .3 * np.tanh((a - .6) / .3)))   # by its average; a rare loud tip is bent
def fade(x, a=.004, b=.3): n = len(x); return x * np.clip(np.minimum(np.arange(n) / (a * SR), (n - 1 - np.arange(n)) / (b * SR)), 0, 1)[:, None]
def add(o, x, t): i = int(t * SR); x = x[:len(o) - i]; o[i:i + len(x)] += x
def loop(x, cross=.4):                                                # its end already melted into its beginning
    c = int(cross * SR); w = np.sin(np.linspace(0, np.pi / 2, c))[:, None]; o = x[:-c].copy(); o[:c] = x[:c] * w + x[-c:] * w[::-1]; return o
class Pack:
    def __init__(s, name): s.name = name; s.x = [np.zeros((int(.05 * SR), 2)), np.full((24, 2), .9), np.zeros((int(.25 * SR) - 24, 2))]; s.at = .3; s.cut = {}; s.notes = {}
    def put(s, k, x, mono=False):
        x = np.repeat(x.mean(1)[:, None], 2, 1) if mono else x; s.cut[k] = [round(s.at, 4), round(len(x) / SR, 4)]; s.x += [x, np.zeros((int(.06 * SR), 2))]; s.at += (len(x) + int(.06 * SR)) / SR
    def ring(s, k, x, mono=False): p = int(.15 * SR); s.put(k, np.concatenate([x[-p:], x, x[:p]]), mono); s.cut[k] = [round(s.cut[k][0] + .15, 4), round(len(x) / SR, 4), 1]
    def voice(s, kind, pat, want, secs, v=.8, lo=0, hi=0):             # notes, at the pitch they really have
        got = {}
        for f in glob.glob(f'{IN}/in/{pat}'):
            m = re.search(r'_([A-G])(s?)(\d)_', f)
            if not m: continue
            x = raw(f); a = np.abs(x.mean(1)); x = x[max(0, np.argmax(a > .03 * a.max()) - 150):]; w = x[int(.15 * SR):int(.15 * SR) + 32768].mean(1); P = np.abs(np.fft.rfft(w * np.hanning(len(w)), 65536)); q = np.fft.rfftfreq(65536, 1 / SR); hz = lambda n: 440 * 2 ** ((n - 69) / 12)
            n = 'C D EF G A B'.index(m[1]) + bool(m[2]) + 12 * (int(m[3]) + 1); n = max((n + 12 * o for o in (-1, 0, 1, 2)), key=lambda n: sum(P[np.abs(q - hz(n) * h) < hz(n) * .03].max() / h for h in (1, 2, 3)))
            near = lambda f: P[np.abs(q - f) < max(3, f * .02)].max(); top = max(near(hz(n) * h) for h in (1, 2, 3))     # a weak lowest tone hides an octave: overtones halfway between these give it away
            if max(near(hz(n) * h) for h in (.5, 1.5, 2.5)) > top / 10: n -= 12
            b = np.abs(q - hz(n)) < hz(n) * .045; got[69 + 12 * np.log2(q[b][P[b].argmax()] / 440)] = x
        for n in sorted({min(got, key=lambda g: abs(g - w)) for w in want}): k = f'{kind}{n:.2f}'; s.put(k, peak(fade(eq(got[n][:int(secs * SR)], lo, hi) if lo or hi else got[n][:int(secs * SR)], .002, .25), v), True); s.notes.setdefault(kind, []).append([round(float(n), 2), k])
        used['https://github.com/sgossner/VCSL'] = 'Versilian Studios'
    def save(s):
        x = np.concatenate(s.x); assert np.abs(x).max() < 1; subprocess.run(['ffmpeg', '-loglevel', 'error', '-y', '-f', 'f32le', '-ar', str(SR), '-ac', '2', '-i', '-', '-map_metadata', '-1', '-c:a', 'libmp3lame', '-b:a', '96k', '-joint_stereo', '1', HERE + s.name + '.mp3'], input=x.astype('<f4').tobytes(), check=True)
        json.dump({'cut': s.cut, 'notes': s.notes, 'sources': [{'by': b, 'at': u, 'licence': 'CC0'} for u, b in sorted(used.items())]}, open(HERE + s.name + '.json', 'w'), indent=1); print(s.name, round(s.at, 1), 's', os.path.getsize(HERE + s.name + '.mp3') // 1024, 'KB', len(s.cut), 'sounds'); used.clear()
def stones(a, d): return peak(fade(eq(pitch(fs(554148, a, d), .55), 55, 2200), .02, .9)[:int(4.4 * SR)], .8)    # recorded a hand away, it clicks; lower and duller it is a wall coming down across a field

def siege():
    p = Pack('siege'); p.put('gun', peak(fade(fs(553240, 69.72, 4.5), .004, 1.5), .9)); o = np.zeros((int(6.5 * SR), 2)); add(o, peak(pitch(fs(553240, 75.99, 4.6), .7), .8), 0); add(o, peak(eq(pitch(fs(867030, 0, 3.4), .6), 0, 500), .42), .02); p.put('great', peak(fade(o, .003, 2), .95))
    p.put('wall0', stones(0, 4)); p.put('wall1', stones(4, 3.4)); p.ring('davul', peak(loop(eq(fs(812197, 13.62, 17.22), 45, 9000), .04), .85)); p.ring('crowd', level(loop(eq(fs(563011, 1, 9.4), 180, 2600)), .14))
    o = np.zeros((int(6.4 * SR), 2)); add(o, peak(fade(fs(457209, .75, 2.3), .005, .6), .75), 0); add(o, peak(fade(eq(fs(186374, 1.28, 6), 50, 8000), .004, 1.6), .65), .36); add(o, peak(fade(eq(fs(260555, 0, 4.5), 60, 6000), .01, .8), .5), .2); p.put('burn', peak(fade(o, .003, 1.4), .9))
    for k, (i, a) in enumerate([(568790, .66), (568790, 2.61), (568790, 8.12), (568790, 16.12), (568790, 17.32), (440069, .15)]): p.put(f'steel{k}', peak(fade(eq(fs(i, a, .8), 250, 9000), .003, .4), .7))
    for k, a in enumerate((2.0, 5.25, 9.2)): p.put(f'step{k}', peak(fade(fs(770083, a, 1.5), .03, .3), .7), True)
    for k, a in enumerate((.45, 5.2, 9.6)): p.put(f'cry{k}', peak(fade(eq(fs(866009, a, 1.0), 250, 3200), .03, .55), .7), True)
    p.put('bell', peak(fade(eq(fs(481969, 10.85, 1.95), 120), .003, 1.2), .8)); p.put('bow', peak(fade(fs(384919, 0, .5), .002, .2), .7), True)
    for k, a in enumerate((.25, 4.92, 6.86)): p.put(f'dig{k}', peak(fade(fs(353907, a, 1.0), .01, .35), .7), True)
    p.save()
def bees():
    p = Pack('bees'); p.ring('hive', level(loop(eq(fs(641909, 2, 14), 150, 7000)), .14)); p.ring('hornet', level(loop(eq(fs(827925, 62.6, 5.2), 90, 6500), .35), .16)); p.put('land', peak(eq(fade(fs(521956, 1.95, .6), .002, .3), 0, 3000))); p.put('kick', peak(eq(fade(fs(347488, .06, .9), .002, .4), 0, 420)), True); p.put('kill', peak(fade(fs(347479, .17, 1.5), .002, .7), .9)); p.put('davul', peak(fade(fs(347488, .06, 1.6), .002, .8), .9))
    for k, a in enumerate((.25, .91, 1.09, 1.53)): p.put(f'bite{k}', peak(fade(fs(521956, a, .22), .004, .1), .6), True)
    p.voice('harp', 'EWHarp*_v3_*.m.wav', range(38, 87, 4), 2.2); p.put('bell', peak(fade(raw(f'{IN}/in/chimes_C3_f_rr1.m.wav', 0, 5), .002, 2), .8), True); p.save()
def valley():
    p = Pack('valley'); p.voice('harp', 'EWHarp*_v3_*.m.wav', [53, 55, *range(58, 90, 3)], 1.9); p.voice('alto', 'AltRecorder*.m.wav', range(64, 80, 2), .95); p.voice('tenor', 'TenRecorder*.m.wav', range(64, 80, 2), .95); p.voice('psaltery', 'BowedPsaltery*.m.wav', range(76, 93, 3), .95, .8, 0, 5200)
    for k, f in (('drum', 'HDrumL_Hit_v2_rr1_Sum'), ('soft', 'HDrumL_HitMuted_v2_rr1_Sum'), ('tap', 'HDrumS_HitMuted_v2_rr1_Sum')): p.put(k, peak(fade(raw(f'{IN}/in/{f}.m.wav', 0, 1.1), .002, .4)), True)
    p.ring('river', level(loop(eq(fs(349067, 3, 7), 120, 7000)), .12)); p.ring('flood', level(loop(eq(fs(801042, 20, 8), 40, 5000)), .14)); p.ring('rain', level(loop(eq(fs(662204, 20, 7), 200, 9000)), .1)); p.ring('wind', level(loop(eq(fs(858679, 30, 8), 90, 4000)), .1)); p.ring('people', level(loop(eq(fs(637466, 10, 7), 180, 1900)), .1))
    x = eq(fs(276536, 0, 40), 1700, 9000); w = int(6 * SR); e = np.cumsum((x ** 2).mean(1)); i = int((e[w:] - e[:-w])[::480].argmax() * 480); p.put('lark', peak(fade(x[i:i + w], .3, .8), .7), True)
    p.put('bell', peak(fade(eq(fs(481969, 10.85, 1.95), 120), .003, 1.2), .8)); p.put('coin', peak(fade(fs(510735, .54, .9), .002, .3), .6), True); p.put('crack', peak(fade(eq(fs(873248, .2, 2.2), 60, 6000), .004, .8), .8)); p.put('stones', stones(0, 4))
    for k, a in enumerate((1.31, 5.34, 7.38, 9.32)): p.put(f'hammer{k}', peak(fade(fs(204946, a, .32), .002, .12), .7), True)
    for k, a in enumerate((.25, 4.92, 6.86)): p.put(f'dig{k}', peak(fade(fs(353907, a, 1.0), .01, .35), .7), True)
    p.save()
for f in (siege, bees, valley):
    if not ONLY or f.__name__ in ONLY: f()
