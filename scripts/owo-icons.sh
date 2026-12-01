#!/usr/bin/env bash
# Regenerate OwO Code's icons from assets/owo/app-icon.icon (an Icon Composer project).
# Needs Xcode 26+ (for Icon Composer's ictool). Upstream's exporter renders every variant, so
# this keeps only OwO's outputs and leaves upstream's dev, nightly and web icons untouched.
set -euo pipefail

cd "$(git rev-parse --show-toplevel)"
export PATH="$HOME/.local/share/vite-plus/bin:$PATH"

ictool="${ICON_COMPOSER_TOOL:-$(xcode-select -p)/../Applications/Icon Composer.app/Contents/Executables/ictool}"
[[ -x "$ictool" ]] || { echo "can't find Icon Composer's ictool at $ictool" >&2; exit 1; }

vp run icons:export
git checkout -- assets/dev assets/nightly assets/prod apps/web/public

# The macOS rendition (padded, with its shadow) feeds the .icns that stays the DMG volume icon.
# ictool renders it edge to edge; macOS icons sit at 824px inside a 1024px canvas.
"$ictool" assets/owo/app-icon.icon --export-image --output-file assets/owo/owo-macos-1024.png \
  --platform macOS --rendition Default --width 824 --height 824 --scale 1 --design-generation 26
python3 - <<'PY'
from PIL import Image
path = "assets/owo/owo-macos-1024.png"
art = Image.open(path).convert("RGBA")
canvas = Image.new("RGBA", (1024, 1024), (0, 0, 0, 0))
canvas.paste(art, ((1024 - art.width) // 2, (1024 - art.height) // 2), art)
canvas.save(path)
PY

echo "regenerated assets/owo"
