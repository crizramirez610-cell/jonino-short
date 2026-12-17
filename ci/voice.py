# Makes the narration for the JONINO Short with the free edge-tts neural voice, then fits it to EXACTLY 64.233 s
# (= 1927 frames at 30 fps). Writes shorts/stone-circle/voice.mp3 and words.json (word start/end times for the captions).
import asyncio, json, pathlib, re, subprocess, sys
import edge_tts

VOICE = 'en-US-AndrewNeural'
FOLDER = pathlib.Path('shorts/stone-circle')
START, TARGET_LAST, TOTAL = 0.08, 63.933, 64.233
lines = [l.strip() for l in (FOLDER / 'script.txt').read_text().splitlines() if l.strip() and not l.startswith('[')]
script_words = [w for l in lines for w in l.split()]
text = ' '.join(lines)

async def gen(rate):
    try: c = edge_tts.Communicate(text, VOICE, rate=rate, boundary='WordBoundary')
    except TypeError: c = edge_tts.Communicate(text, VOICE, rate=rate)
    audio, ev = bytearray(), []
    async for ch in c.stream():
        if ch['type'] == 'audio': audio += ch['data']
        elif ch['type'] == 'WordBoundary': ev.append((ch['offset'] / 1e7, (ch['offset'] + ch['duration']) / 1e7, ch['text']))
    return bytes(audio), ev

def dur(path):
    return float(subprocess.check_output(['ffprobe', '-v', 'error', '-show_entries', 'format=duration', '-of', 'csv=p=0', path]).decode().strip())

def words_from(ev, adur):
    if len(ev) == len(script_words):
        print('word boundaries match the script 1:1')
        return [{'w': w, 't0': e[0], 't1': e[1]} for w, e in zip(script_words, ev)]
    print(f'WARNING: {len(ev)} boundaries vs {len(script_words)} script words: spreading words by letter count')
    t0 = ev[0][0] if ev else 0.1; t1 = ev[-1][1] if ev else adur - 0.1
    wt = [len(re.sub(r'\W', '', w)) + 1 + (5 if re.search(r'[.!?]$', w) else 2 if w.endswith(',') else 0) for w in script_words]
    k = (t1 - t0) / sum(wt); t = t0; out = []
    for w, x in zip(script_words, wt):
        out.append({'w': w, 't0': t, 't1': t + x * k * 0.85}); t += x * k
    return out

def run(rate, name):
    a, ev = asyncio.run(gen(rate)); p = f'/tmp/{name}.mp3'; open(p, 'wb').write(a)
    w = words_from(ev, dur(p)); return p, w

p0, w0 = run('+0%', 'p0')
span0 = w0[-1]['t1'] - w0[0]['t0']; want = TARGET_LAST - START
pct = max(-30, min(40, round((span0 / want - 1) * 100)))
print(f'natural speech span {span0:.2f} s, wanted {want:.2f} s, voice rate {pct:+d}%')
p1, w1 = run(f'{pct:+d}%', 'p1')
span1 = w1[-1]['t1'] - w1[0]['t0']; f = want / span1; o1 = w1[0]['t0']
words = [{'w': w['w'], 't0': round(START + (w['t0'] - o1) * f, 3), 't1': round(START + (w['t1'] - o1) * f, 3)} for w in w1]
print(f'second pass span {span1:.2f} s, fine stretch x{f:.4f}')
subprocess.check_call(['ffmpeg', '-v', 'error', '-y', '-i', p1, '-af', f'atrim=start={o1:.3f},asetpts=PTS-STARTPTS,atempo={1 / f:.5f},adelay=80|80,apad=whole_dur={TOTAL}',
                       '-t', str(TOTAL), '-ac', '2', '-ar', '44100', '-b:a', '192k', str(FOLDER / 'voice.mp3')])
(FOLDER / 'words.json').write_text(json.dumps(words))
print('voice.mp3 seconds', dur(str(FOLDER / 'voice.mp3')), 'last word ends', words[-1]['t1'], 'frames', round((words[-1]['t1'] + 0.3) * 30))
