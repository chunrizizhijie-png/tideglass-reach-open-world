#!/bin/sh
# Real Chrome screenshots for shots.json. Needs a Chrome/Chromium binary in
# $CHROME (e.g. Playwright's chrome-headless-shell) and the game served:
#   node serve.ts &
#   CHROME=/path/to/chrome-headless-shell sh tools/take-screenshots.sh
# ES modules are blocked on file:// by CORS, so shots go through localhost.
# PNG renders are re-encoded to JPEG so each stays under the 256 KiB cap.
set -eu
cd "$(dirname "$0")/.."
: "${CHROME:?set CHROME to a Chrome/Chromium binary}"
mkdir -p screenshots
for pair in "01-lanternwick-village village" "02-sail-cart-road drive" \
            "03-map-of-the-reach map" "04-lighthouse lighthouse"; do
  set -- $pair
  "$CHROME" --disable-gpu --no-sandbox --hide-scrollbars \
    --window-size=1280,800 --virtual-time-budget=4000 \
    --screenshot="screenshots/$1.png" "http://localhost:8080/?shot=$2"
done
python3 - <<'PY'
from PIL import Image
import glob, os
for png in sorted(glob.glob("screenshots/*.png")):
    jpg = png[:-4] + ".jpg"
    Image.open(png).convert("RGB").save(jpg, quality=84)
    os.remove(png)
    print(jpg, os.path.getsize(jpg), "bytes")
PY
