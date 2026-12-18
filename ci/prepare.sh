set -e
curl -sL -o kit.zip "$RELEASE_ZIP"
unzip -q kit.zip
cp -r engine-overlay/. how-you-invented/engine/
# narration: made once (free neural voice), saved in the repo, reused by every render job
if [ ! -f shorts/stone-circle/words.json ]; then
  pip install -q edge-tts || true
  python3 ci/voice.py || echo "VOICE FAILED: using the placeholder clock"
fi
mkdir -p how-you-invented/shorts
cp -r shorts/. how-you-invented/shorts/
python3 ci/patch.py
# native 720x1280 (the reference size): 2.25x fewer pixels to draw than the engine default
sed -i 's/W = 1080, H = 1920/W = 720, H = 1280/' how-you-invented/engine/stage.js
sed -i 's/width: 1080, height: 1920/width: 720, height: 1280/' how-you-invented/engine/run.mjs
if [ -f shorts/stone-circle/words.json ]; then
  python3 how-you-invented/scripts/timing.py how-you-invented/shorts/stone-circle --words how-you-invented/shorts/stone-circle/words.json
else
  python3 how-you-invented/scripts/timing.py how-you-invented/shorts/stone-circle --rate 3.3515
fi
# render jobs only: save each finished piece into the repo (parts/)
if [ "$GITHUB_EVENT_NAME" = "workflow_dispatch" ]; then
  chmod +x ci/bin/node
  echo "REAL_NODE=$(command -v node)" >> "$GITHUB_ENV"
  echo "$PWD/ci/bin" >> "$GITHUB_PATH"
fi
