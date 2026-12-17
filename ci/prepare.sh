set -e
curl -sL -o kit.zip "$RELEASE_ZIP"
unzip -q kit.zip
cp -r engine-overlay/. how-you-invented/engine/
mkdir -p how-you-invented/shorts
cp -r shorts/. how-you-invented/shorts/
python3 ci/patch.py
# native 720x1280 (the reference size): 2.25x fewer pixels to draw than the engine default
sed -i 's/W = 1080, H = 1920/W = 720, H = 1280/' how-you-invented/engine/stage.js
sed -i 's/width: 1080, height: 1920/width: 720, height: 1280/' how-you-invented/engine/run.mjs
# word clock from the script. rate 3.3515 makes the film 64.23 s = 1927 frames at 30 fps
python3 how-you-invented/scripts/timing.py how-you-invented/shorts/stone-circle --rate 3.3515
