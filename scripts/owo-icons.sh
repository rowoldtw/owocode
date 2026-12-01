#!/usr/bin/env bash
# Regenerate OwO Code's icons from assets/owo/app-icon.icon (an Icon Composer project).
# Needs Xcode 26+ (for Icon Composer's ictool). Every channel (stable, nightly, dev) has its own
# OwO project under assets/owo; upstream's assets/dev, assets/nightly and assets/prod stay untouched.
set -euo pipefail

cd "$(git rev-parse --show-toplevel)"
export PATH="$HOME/.local/share/vite-plus/bin:$PATH"

ictool="${ICON_COMPOSER_TOOL:-$(xcode-select -p)/../Applications/Icon Composer.app/Contents/Executables/ictool}"
[[ -x "$ictool" ]] || { echo "can't find Icon Composer's ictool at $ictool" >&2; exit 1; }

vp run icons:export
git checkout -- assets/dev assets/nightly assets/prod

# ictool renders macOS icons edge to edge; macOS icons sit at 824px inside a 1024px canvas.
# These feed the .icns files (dev launcher, DMG volume icon); the app itself uses the project.
render_mac() {
  "$ictool" "$1" --export-image --output-file "$2" \
    --platform macOS --rendition Default --width 824 --height 824 --scale 1 --design-generation 26
  python3 - "$2" <<'PY'
import sys
from PIL import Image
path = sys.argv[1]
art = Image.open(path).convert("RGBA")
canvas = Image.new("RGBA", (1024, 1024), (0, 0, 0, 0))
canvas.paste(art, ((1024 - art.width) // 2, (1024 - art.height) // 2), art)
canvas.save(path)
PY
}
render_mac assets/owo/app-icon.icon assets/owo/owo-macos-1024.png
render_mac assets/owo/dev/app-icon.icon assets/owo/dev/owo-dev-macos-1024.png
render_mac assets/owo/nightly/app-icon.icon assets/owo/nightly/owo-nightly-macos-1024.png

echo "regenerated assets/owo"
