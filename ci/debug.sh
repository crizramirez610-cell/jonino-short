set -x
git config user.name "render-bot"
git config user.email "bot@users.noreply.github.com"
cd how-you-invented/engine
mkdir -p ../out/dbg
if [ -s ../../debug-times.txt ]; then
  T=$(cat ../../debug-times.txt)
else
  T=$(python3 - <<'PY'
import json
d = json.load(open('../shorts/stone-circle/timing.json'))
print(','.join(str(round(l['t0'] + min(1.0, (l['t1'] - l['t0']) / 2), 2)) for l in d['lines']))
PY
)
fi
echo "times $T"
start=$(date +%s)
node run.mjs stone-circle.html stills ../out/dbg "$T" || true
echo "seconds $(( $(date +%s) - start ))"
grep -o '"duration": [0-9.]*' ../shorts/stone-circle/timing.json || true
cd ../..
pip install -q numpy || true
python3 ci/sfx.py || echo "SFX FAILED"
git add -f shorts/stone-circle/voice.mp3 shorts/stone-circle/voice_dry.mp3 shorts/stone-circle/words.json || true

if [ -f ci/full.flag ]; then
  # whole film: 4 renders at once on this machine, then join + add the sound
  cd how-you-invented/engine
  N=1927; K=4; per=$(( (N + K - 1) / K )); mkdir -p ../out/film
  for i in 0 1 2 3; do
    f0=$(( i * per )); f1=$(( (i + 1) * per )); if [ $f1 -gt $N ]; then f1=$N; fi
    timeout 36m node run.mjs stone-circle.html film ../out/film/part_$i.mp4 $f0 $f1 > ../out/film/part_$i.log 2>&1 &
  done
  deadline=$(( $(date +%s) + 2100 ))
  while pgrep -f "run.mjs stone-circle.html film" > /dev/null && [ $(date +%s) -lt $deadline ]; do
    sleep 120
    mkdir -p ../../debug
    ( for i in 0 1 2 3; do tail -n 1 ../out/film/part_$i.log; done ) > ../../debug/progress.txt 2>&1 || true
    ( cd ../.. && git add -f debug/progress.txt && git commit -qm progress && git pull -q --rebase && git push -q ) || true
  done
  pkill -f "run.mjs stone-circle.html film" || true
  cd ../..
  ls -la how-you-invented/out/film
  if [ $(ls how-you-invented/out/film/part_*.mp4 2>/dev/null | wc -l) -eq 4 ]; then
    for i in 0 1 2 3; do echo "file '$PWD/how-you-invented/out/film/part_$i.mp4'"; done > list.txt
    ffmpeg -v error -y -f concat -safe 0 -i list.txt -c copy silent.mp4
    mkdir -p release
    ffmpeg -v error -y -i silent.mp4 -i shorts/stone-circle/voice.mp3 -c:v copy -c:a aac -b:a 192k -shortest release/JONINO_stone_circle.mp4
    ffprobe -v error -show_entries format=duration,size:stream=width,height,r_frame_rate -of default=nw=1 release/JONINO_stone_circle.mp4
    git add -f release/JONINO_stone_circle.mp4
  else
    echo "FILM NOT FINISHED in time"
  fi
fi
