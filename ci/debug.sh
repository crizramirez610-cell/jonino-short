set -x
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
# keep the narration in the repo so every render job uses the same audio
git add -f shorts/stone-circle/voice.mp3 shorts/stone-circle/words.json || true
