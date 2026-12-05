#!/usr/bin/env bash
# Rebase owo onto the newest upstream stable tag, test, build a DMG and install it. With an Apple
# Developer ID set up (see OWO.md) the build is signed, carries the update feed, and is published
# as a GitHub release that installed copies update from.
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
# owo's own tests, plus the upstream ones owo's hooks have broken before (the window, the app's
# entry point, the sidebar) and the check that React Compiler still compiles every component.
# `vp run check:changed <tag>` covers everything owo touches, but takes upstream's own failures
# with it, so it stays a thing to run by hand.
(cd apps/desktop && vp test run src/app/DesktopAppIdentity.test.ts src/app/DesktopUserData.test.ts src/app/DesktopClerk.test.ts src/window/DesktopWindow.test.ts)
(cd apps/web && vp test run --project unit src/owo src/main.test.ts src/reactCompilerCoverage.test.ts)
(cd apps/web && vp test run --project browser src/owo src/components/Sidebar.browser.test.tsx)
vp run typecheck

# t3 connect's public ids (clerk key, relay url) get baked in at build time. without them the
# bundled server has connect off and the phone can't reach it. upstream previews use the same file.
set -a
# shellcheck disable=SC1091
source <(grep -E '^T3CODE_[A-Z_]+=' .env.example)
set +a
# automatic updates need a signed app: Squirrel.Mac only installs an update signed by the same
# Apple team as the running app. so the feed and the release only happen for signed builds.
signed=0
if [[ -n "${CSC_LINK:-}${CSC_NAME:-}" ]]; then
  signed=1
  export T3CODE_DESKTOP_SIGNED=true
  export T3CODE_DESKTOP_UPDATE_REPOSITORY=rowoldtw/owocode
fi

# upstream bumps package.json versions after tagging, so stamp the tag's version explicitly
T3CODE_DESKTOP_VERSION="${latest#v}" vp run dist:desktop:dmg:arm64
dmg="$(ls -t release/OwO-Code-*-arm64.dmg | head -1)"
echo "built $dmg"

git tag -f "owo-$latest" HEAD >/dev/null
git push --quiet --force-with-lease origin owo
# the stable tag owo sits on, so `git describe` works in fresh clones of the public repo
git push --quiet origin "refs/tags/$latest" 2>/dev/null || true
git push --quiet --force origin "owo-$latest" "owo-before-$latest" 2>/dev/null || true

if [[ $signed -eq 1 ]]; then
  # the app's feed (electron-updater, GitHub provider) reads latest-mac.yml from the latest release
  # and downloads the zip; the dmg is for fresh installs. one release per upstream stable.
  version="${latest#v}"
  assets=(release/latest-mac.yml "release/OwO-Code-$version-arm64.dmg" "release/OwO-Code-$version-arm64.zip")
  for blockmap in "release/OwO-Code-$version-arm64.dmg.blockmap" "release/OwO-Code-$version-arm64.zip.blockmap"; do
    [[ -f "$blockmap" ]] && assets+=("$blockmap")
  done
  if gh release view "$latest" --repo rowoldtw/owocode >/dev/null 2>&1; then
    gh release upload "$latest" "${assets[@]}" --repo rowoldtw/owocode --clobber
  else
    gh release create "$latest" "${assets[@]}" --repo rowoldtw/owocode \
      --title "OwO Code $version" --notes "OwO Code on T3 Code $latest."
  fi
  echo "published release $latest"
else
  echo "unsigned build: no update feed or release (see OWO.md, \"updates\")"
fi

if [[ $install -eq 1 ]]; then
  # waits for owo to quit if it's open, then swaps the app and reopens it
  if pgrep -afi "^/Applications/owo code.app/Contents/MacOS/owo code( -[^ ]*)*$" >/dev/null; then
    scripts/owo-install.sh --detach "$dmg"
  else
    scripts/owo-install.sh "$dmg"
  fi
fi
