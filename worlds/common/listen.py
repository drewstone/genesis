"""Is a game's sound clean? python3 listen.py FILE.f32 [NAME] : the samples a game sent to the speakers (RECORD= in safe-browser.cjs).
Numbers find faults; they cannot say whether it is good. A person's ears do that."""
import sys, numpy as np
f = sys.argv[1]; name = sys.argv[2] if len(sys.argv) > 2 else f; sr = 48000
x = np.fromfile(f, dtype='<f4').reshape(-1, 2); x = x[np.argmax(np.abs(x).max(1) > 1e-5):]; m = x.mean(1); n = len(m); peak = np.abs(x).max()
over = np.abs(x).max(1) >= 1.0
# a click: the wave jumps far more than its own neighbourhood does (4th difference against the local level)
d = np.abs(np.diff(m, 4)); w = 480; k = len(d) // w; b = d[:k * w].reshape(k, w); med = np.median(b, 1); loc = np.maximum.reduce([np.roll(med, i) for i in (-2, -1, 0, 1, 2)]); clicks = int(((b.max(1) > 40 * loc + 1e-9) & (b.max(1) > .02)).sum())
# the picture of the sound: energy by band, frame by frame
F = 2048; H = 1024; fr = np.lib.stride_tricks.sliding_window_view(m, F)[::H]; P = np.abs(np.fft.rfft(fr * np.hanning(F), axis=1)) ** 2; q = np.fft.rfftfreq(F, 1 / sr); tot = P.sum() + 1e-12
band = lambda a, z: 100 * P[:, (q >= a) & (q < z)].sum() / tot
# loudness, close to what broadcasters use: tilt up the highs, drop the lows, gate the silence
kw = 1 / (1 + (38 / np.maximum(q, 1)) ** 4) * (1 + 1.5 * (q ** 2 / (q ** 2 + 1500 ** 2))); e = (P * kw).sum(1) / (F * F * 3 / 16); L = 10 * np.log10(e + 1e-12) - .7; g = L > -60; g &= L > (10 * np.log10(np.mean(10 ** (L[g] / 10))) - 10 if g.any() else 0); loud = 10 * np.log10(np.mean(10 ** (L[g] / 10))) if g.any() else -99
# how many separate small hits a second: sudden rises in the harsh band
hb = np.sqrt(P[:, (q >= 2000) & (q < 9000)].sum(1)); rise = int(((hb[1:] > 2 * hb[:-1]) & (hb[1:] > .1 * hb.max())).sum()); flat = np.exp(np.mean(np.log(P + 1e-12), 1)) / (P.mean(1) + 1e-12)
# crackle: moments where the upper sound is a string of spikes and not a tone, a hiss or a rustle. laptop: loudness of what a small speaker can play
def above(f): s = np.fft.rfft(m); s[np.fft.rfftfreq(n, 1 / sr) < f] = 0; return np.fft.irfft(s, n)
u = above(1500); W = 2400; k2 = n // W; uu = u[:k2 * W].reshape(k2, W); r = np.sqrt((uu ** 2).mean(1)); crest = np.abs(uu).max(1) / (r + 1e-9); crackle = 100 * np.mean((crest > 5.5) & (r > .001)); lap = above(170); lap = 10 * np.log10(np.mean(lap ** 2) + 1e-12)
print(f"{name:14} {n / sr:5.1f}s  peak {peak:4.2f}  clipped {1000 * over.mean():6.2f} per 1000  loudness {loud:5.1f}  loud-to-quiet {np.percentile(L, 95) - np.percentile(L, 20):4.1f} dB  | low <200 {band(20, 200):3.0f}%  body 200-2k {band(200, 2000):3.0f}%  harsh 2-9k {band(2000, 9000):3.0f}%  laptop hears {lap:5.1f}  crackle {crackle:3.0f}%  small hits {rise / (n / sr):4.1f}/s")
