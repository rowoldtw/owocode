#!/usr/bin/env bash
# Rebase owo onto the newest upstream stable tag, test, build an unsigned DMG and install it.
#   scripts/owo-update.sh            update to the newest stable (or just rebuild if already there)
#   scripts/owo-update.sh --no-install   build only
set -euo pipefail

cd "$(git rev-parse --show-toplevel)"
export PATH="$HOME/.local/share/vite-plus/bin:$PATH"

install=1
[[ "${1:-}" == "--no-install" ]] && install=0

if [[ -d .git/rebase-merge || -d .git/rebase-apply ]]; then
  echo "a rebase is still in progress. finish it (git rebase --continue) and rerun." >&2
  exit 1
fi
if [[ -n "$(git status --porcelain)" ]]; then
  echo "working tree isn't clean. commit or stash first." >&2
  exit 1
fi
[[ "$(git branch --show-current)" == "owo" ]] || { echo "switch to the owo branch first." >&2; exit 1; }

git fetch --quiet upstream --tags

stable_tags() { git tag --list 'v[0-9]*.[0-9]*.[0-9]*' | grep -E '^v[0-9]+\.[0-9]+\.[0-9]+$' | sort -V; }
latest="$(stable_tags | tail -1)"
current="$(git describe --tags --abbrev=0 --match 'v[0-9]*.[0-9]*.[0-9]*' --exclude 'v*-*' HEAD)"

echo "owo is on $current, newest stable is $latest"

if [[ "$current" != "$latest" ]]; then
  # never go backwards: ~/.t3 migrations only move forward
  if [[ "$(printf '%s\n%s\n' "$current" "$latest" | sort -V | tail -1)" != "$latest" ]]; then
    echo "newest stable ($latest) is older than $current, refusing." >&2
    exit 1
  fi
  git tag -f "owo-before-$latest" HEAD >/dev/null
  echo "rebasing owo onto $latest (backup tag: owo-before-$latest)"
  if ! git rebase --onto "$latest" "$current" owo; then
    echo
    echo "rebase stopped on conflicts. fix them, git rebase --continue, then rerun this script." >&2
    echo "to bail out: git rebase --abort" >&2
    exit 1
  fi
fi

vp i
(cd apps/desktop && vp test run src/app/DesktopAppIdentity.test.ts src/app/DesktopUserData.test.ts src/app/DesktopClerk.test.ts)
vp run typecheck

# upstream bumps package.json versions after tagging, so stamp the tag's version explicitly
T3CODE_DESKTOP_VERSION="${latest#v}" vp run dist:desktop:dmg:arm64
dmg="$(ls -t release/owo-code-*-arm64.dmg | head -1)"
echo "built $dmg"

git tag -f "owo-$latest" HEAD >/dev/null
git push --quiet --force-with-lease origin owo
git push --quiet --force origin "owo-$latest" "owo-before-$latest" 2>/dev/null || true

if [[ $install -eq 1 ]]; then
  if pgrep -f "/Applications/owo code.app/" >/dev/null; then
    echo "quit owo code first, then install: open \"$dmg\"" >&2
    exit 0
  fi
  mnt="$(mktemp -d)"
  hdiutil attach -quiet -nobrowse -mountpoint "$mnt" "$dmg"
  # old DMGs stay in release/. only reinstall one of the same upstream version (migrations).
  rm -rf "/Applications/owo code.app"
  cp -R "$mnt/owo code.app" /Applications/
  hdiutil detach -quiet "$mnt"
  xattr -dr com.apple.quarantine "/Applications/owo code.app" 2>/dev/null || true
  echo "installed /Applications/owo code.app"
fi
