#!/bin/sh
# owo: builds the haptics helper. Usage: build.sh [arm64|x64|universal] [output]
# Defaults to the host arch and native/owo-haptics/build/owo-haptics (where dev runs pick it up).
set -eu
here=$(cd "$(dirname "$0")" && pwd)
arch=${1:-$(uname -m)}
output=${2:-$here/build/owo-haptics}
case $arch in
  arm64) targets="arm64" ;;
  x64 | x86_64) targets="x86_64" ;;
  universal) targets="arm64 x86_64" ;;
  *) echo "unsupported arch: $arch" >&2; exit 1 ;;
esac
mkdir -p "$(dirname "$output")"
slices=""
for target in $targets; do
  swiftc -O -target "$target-apple-macos12.0" "$here/main.swift" -o "$output.$target"
  slices="$slices $output.$target"
done
# shellcheck disable=SC2086
lipo -create $slices -output "$output"
rm -f $slices
