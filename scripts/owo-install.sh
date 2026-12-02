#!/usr/bin/env bash
# Install an OwO Code DMG into /Applications. If owo is running, wait for it to quit first,
# then swap the app and reopen it. Run detached (scripts/owo-install.sh --detach <dmg>) when
# calling it from inside owo, so quitting the app doesn't take this script down with it.
set -euo pipefail

app="/Applications/OwO Code.app"
log="$HOME/Library/Logs/owo-install.log"

if [[ "${1:-}" == "--detach" ]]; then
  # launchd jobs can't read ~/Documents (macOS privacy rules), where the repo lives, so the job
  # runs from copies of this script and the dmg outside it.
  stage="$HOME/Library/Caches/owo-install"
  mkdir -p "$stage"
  cp "$0" "$stage/owo-install.sh"
  cp "$2" "$stage/owo.dmg"
  launchctl remove dev.owo.install 2>/dev/null || true
  # removal is asynchronous; submitting under the same label before it's gone silently fails
  for _ in $(seq 1 50); do launchctl list dev.owo.install >/dev/null 2>&1 || break; sleep 0.1; done
  launchctl submit -l dev.owo.install -o "$log" -e "$log" -- /bin/bash "$stage/owo-install.sh" --from-launchd "$stage/owo.dmg"
  echo "installer waiting in the background. quit OwO Code (cmd+q) and it reopens on the new build. log: $log"
  exit 0
fi

if [[ "${1:-}" == "--from-launchd" ]]; then
  # a submitted launchd job restarts whenever it exits, so always unregister on the way out
  trap 'launchctl remove dev.owo.install 2>/dev/null || true' EXIT
  shift
fi
dmg="$1"
[[ -f "$dmg" ]] || { echo "no dmg at $dmg" >&2; exit 1; }

# -i: the app was called "owo code" before the rename, and APFS paths ignore case anyway
# only the app itself (with any --flags), not its server child (same binary, given a script path)
running() { pgrep -afi "^/Applications/owo code.app/Contents/MacOS/owo code( -[^ ]*)*$" >/dev/null; }
reopen=0
if running; then
  reopen=1
  echo "$(date) waiting for OwO Code to quit"
  for _ in $(seq 1 1800); do running || break; sleep 1; done
  running && { echo "$(date) OwO Code still running after 30 min, giving up" >&2; exit 1; }
  sleep 2
fi

mnt="$(mktemp -d)"
hdiutil attach -quiet -nobrowse -readonly -mountpoint "$mnt" "$dmg"
rm -rf "$app" "/Applications/owo code.app" # the latter: pre-rename installs on case-sensitive disks
cp -R "$mnt/OwO Code.app" /Applications/
hdiutil detach -quiet "$mnt"
# unsigned builds look like a new app to the keychain each time, so every build asks for the
# password to read the "t3code Safe Storage" item. a stable local identity (your Apple
# Development cert) lets "Always Allow" stick across builds. OWO_SIGN_IDENTITY overrides.
identity="${OWO_SIGN_IDENTITY:-$(security find-identity -v -p codesigning | awk '/"(Apple Development|Developer ID Application):/ {print $2; exit}')}"
if [[ -n "$identity" ]]; then
  codesign --force --deep --sign "$identity" "$app" || echo "$(date) couldn't sign with $identity, app stays ad-hoc" >&2
fi
xattr -dr com.apple.quarantine "$app" 2>/dev/null || true
echo "$(date) installed $(/usr/libexec/PlistBuddy -c 'Print CFBundleShortVersionString' "$app/Contents/Info.plist") from $dmg"

if [[ $reopen -eq 1 ]]; then open "$app"; fi
