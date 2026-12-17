# Sound effects made from scratch (no downloads): ocean bed, stones, the wave crash, wood knocks, water rushing, splashes, digging.
# Mixes them under the narration. Always starts from voice_dry.mp3 (the clean voice), writes voice.mp3 (voice + effects).
import json, pathlib, shutil, subprocess, wave
import numpy as np

F = pathlib.Path('shorts/stone-circle'); SR = 44100; TOTAL = 64.233
if not (F / 'voice_dry.mp3').exists(): shutil.copy(F / 'voice.mp3', F / 'voice_dry.mp3')
words = json.loads((F / 'words.json').read_text())
lines = [l.strip() for l in (F / 'script.txt').read_text().splitlines() if l.strip() and not l.startswith('[')]
L, k = [], 0
for l in lines: L.append(words[k]['t0']); k += len(l.split())
L.append(TOTAL)
rng = np.random.default_rng(7); N = int(SR * TOTAL); out = np.zeros(N)

def tt(d): return np.arange(int(d * SR)) / SR
def noise(d): return rng.standard_normal(int(d * SR))
def lp(x, fc): X = np.fft.rfft(x); f = np.fft.rfftfreq(len(x), 1 / SR); X[f > fc] = 0; return np.fft.irfft(X, len(x))
def hp(x, fc): X = np.fft.rfft(x); f = np.fft.rfftfreq(len(x), 1 / SR); X[f < fc] = 0; return np.fft.irfft(X, len(x))
def add(t, x, g=1.0):
    i = int(t * SR)
    if 0 <= i < N: j = min(N, i + len(x)); out[i:j] += x[:j - i] * g
def thunk():
    t = tt(0.2); f = rng.uniform(80, 170)
    return np.sin(2 * np.pi * f * t) * np.exp(-t * 26) + 0.6 * lp(noise(0.2), 2200) * np.exp(-t * 40)
def knock():
    t = tt(0.14); f = rng.uniform(450, 800)
    return np.sin(2 * np.pi * f * t) * np.exp(-t * 38) + 0.3 * np.sin(2 * np.pi * f * 2.3 * t) * np.exp(-t * 55)
def splash(d=0.9):
    t = tt(d); return hp(lp(noise(d), 7000), 500) * np.exp(-t * 4.5) * (1 - np.exp(-t * 60))
def crash(d=2.4):
    t = tt(d); return lp(noise(d), 3500) * (1 - np.exp(-t * 7)) * np.exp(-t * 1.5)
def rush(d):
    t = tt(d); return lp(noise(d), 2200) * np.minimum(t / 0.5, 1) * np.minimum((d - t) / 0.6, 1)
def scoop():
    t = tt(0.35); return lp(noise(0.35), 3000) * np.exp(-t * 9) * (1 - np.exp(-t * 80))

# ocean bed under everything (slow swells)
t = tt(TOTAL); bed = lp(noise(TOTAL), 700); bed = bed / bed.std() * (0.10 + 0.06 * np.sin(2 * np.pi * t / 9.0)); out += bed
n = max(1, int((L[2] - L[1]) / 0.2))
for i in range(n): add(L[1] + 0.15 + i * (L[2] - L[1]) / n + rng.uniform(0, 0.05), thunk(), 0.5)    # stones placed
add(L[3], rush(2.8), 0.5)                                                                             # sea drains
add(L[5] + 0.8, crash(), 1.3)                                                                         # the wave
for i in range(9): add(L[5] + 1.3 + i * 0.08, thunk(), 0.55)                                         # stones scatter
for i in range(int((L[7] + 0.6 - L[6]) / 0.11)): add(L[6] + i * 0.11 + rng.uniform(0, 0.03), thunk(), 0.6)   # rebuilding
add(L[7] + 0.8, splash(), 0.5); add(L[7] + 2.4, splash(), 0.45)
for i in range(3): add(L[8] + 0.5 + i * 0.25, thunk(), 0.5)                                          # gap opened
for i in range(8): add(L[9] + 0.1 + i * 0.12, knock(), 0.7)                                          # sticks set
add(L[10], rush(3.0), 0.45)                                                                           # tide through the gate
for i in range(6): add(L[11] + 0.2 + i * 0.3, splash(0.4), 0.25)                                     # small fish
for i in range(4): add(L[12] + 0.3 + i * 0.35, thunk(), 0.4)                                         # big fish bump
for i in range(5): add(L[14] + 0.4 + i * (L[15] - L[14]) / 6, scoop(), 0.5)                          # digging
add(L[17] + 1.2, splash(), 0.8)                                                                       # net goes in
for i in range(6): add(L[18] + 0.8 + i * 0.35, splash(0.4), 0.3)                                    # drips
add(L[19] + 0.5, splash(), 0.4)
out /= max(1.0, np.abs(out).max() / 0.9)
with wave.open('/tmp/sfx.wav', 'wb') as w:
    w.setnchannels(1); w.setsampwidth(2); w.setframerate(SR); w.writeframes((out * 32767).astype(np.int16).tobytes())
subprocess.check_call(['ffmpeg', '-v', 'error', '-y', '-i', str(F / 'voice_dry.mp3'), '-i', '/tmp/sfx.wav', '-filter_complex',
  '[0:a]aformat=channel_layouts=stereo[v];[1:a]aformat=channel_layouts=stereo,volume=0.55[s];[v][s]amix=inputs=2:duration=first:normalize=0,alimiter=limit=0.95[m]',
  '-map', '[m]', '-t', str(TOTAL), '-ar', '44100', '-b:a', '192k', str(F / 'voice.mp3')])
print('SFX mixed into voice.mp3, line starts', [round(x, 1) for x in L])
